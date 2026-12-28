import { expect, it, vi } from 'vitest';
import type { SavedLeg } from '../core/api.ts';
import type { Path, ViaPoint } from '../core/path.ts';
import { ApiFailure } from './api.ts';
import { createLegRoutes } from './leg-routes.ts';

function leg(id: string, stations = ['Lille', 'Lens'], via: ViaPoint[] = []): SavedLeg {
  const calls = stations.map((name) => ({
    station: { id: name, name, position: [3, 50] as [number, number], timeZone: 'Europe/Paris' },
  }));
  return {
    id,
    mode: 'rail',
    serviceName: id,
    serviceDate: '2026-12-17',
    calls,
    provenance: { kind: 'manual', sourceId: 'manual' },
    via,
  };
}

const pathOf = (distance: number): Path => ({ line: [[3, 50]], distance, passes: [0, 0] });
const viaAt = (lng: number): ViaPoint[] => [{ position: [lng, 50], afterCall: 0 }];
const noRoute = new ApiFailure('path-not-found', 'No route');
const noServer = new ApiFailure('unreachable', 'No answer');

/** A server that answers when the test says so. */
function setUp() {
  const searches: { legId: string; signal: AbortSignal; answer: PromiseWithResolvers<Path> }[] = [];
  const saves: { legId: string; via: ViaPoint[]; answer: PromiseWithResolvers<void> }[] = [];
  const onViaSaved = vi.fn();
  const onOutdated = vi.fn();
  const onSettled = vi.fn();
  const routes = createLegRoutes({
    findPath(legId, signal) {
      const answer = Promise.withResolvers<Path>();
      searches.push({ legId, signal, answer });
      return answer.promise;
    },
    saveVia({ id: legId }, via) {
      const answer = Promise.withResolvers<void>();
      saves.push({ legId, via, answer });
      return answer.promise;
    },
    onViaSaved,
    onOutdated,
    onSettled,
  });
  const change = (legId: string, via: ViaPoint[]) => routes.change(legId, { via, path: null });
  const settled = () => new Promise((resolve) => setTimeout(resolve));
  return {
    routes,
    searches,
    saves,
    onViaSaved,
    onOutdated,
    onSettled,
    change,
    async found(index: number, distance: number) {
      searches[index]?.answer.resolve(pathOf(distance));
      await settled();
    },
    async notFound(index: number, error: Error) {
      searches[index]?.answer.reject(error);
      await settled();
    },
    async saved(index: number, error?: Error) {
      if (error) saves[index]?.answer.reject(error);
      else saves[index]?.answer.resolve();
      await settled();
    },
    kindOf: (legId: string) => routes.current().get(legId)?.status.kind,
    distanceOf: (legId: string) => routes.current().get(legId)?.route.path?.distance,
    asked: () => searches.map(({ legId }) => legId),
  };
}

it('finds each leg once, also after they were moved, and only the new or changed ones again', async () => {
  const { routes, found, distanceOf, kindOf, asked } = setUp();
  routes.setLegs([leg('a'), leg('b')]);
  await found(1, 200);
  expect([kindOf('a'), kindOf('b')]).toEqual(['finding', 'found']);
  await found(0, 100);

  routes.setLegs([leg('b'), leg('a')]);
  expect(asked()).toEqual(['a', 'b']);
  expect([distanceOf('a'), distanceOf('b')]).toEqual([100, 200]);

  routes.setLegs([leg('b', ['Lille', 'Arras']), leg('a'), leg('c')]);
  expect(asked()).toEqual(['a', 'b', 'b', 'c']);
  expect([distanceOf('a'), distanceOf('b')]).toEqual([100, undefined]);
});

it('ignores the answer for a leg that was changed or removed meanwhile', async () => {
  const { routes, searches, found, distanceOf } = setUp();
  routes.setLegs([leg('a'), leg('b')]);
  routes.setLegs([leg('a', ['Lille', 'Arras'])]);
  expect(searches.map(({ signal }) => signal.aborted)).toEqual([true, true, false]);

  await found(0, 100);
  await found(1, 200);
  expect(distanceOf('a')).toBeUndefined();
  expect(routes.current().has('b')).toBe(false);
  await found(2, 300);
  expect(distanceOf('a')).toBe(300);
});

it('keeps the other legs when one has no route, and tries again only what can work', async () => {
  const { routes, found, notFound, kindOf, distanceOf, asked } = setUp();
  routes.setLegs([leg('a'), leg('b'), leg('c')]);
  await found(0, 100);
  await notFound(1, noRoute);
  await notFound(2, noServer);
  expect([kindOf('a'), kindOf('b'), kindOf('c')]).toEqual(['found', 'failed', 'failed']);
  expect(distanceOf('a')).toBe(100);

  routes.retry();
  expect(asked()).toEqual(['a', 'b', 'c', 'c']);
});

it('saves via points one request at a time, then finds the line of that leg only', async () => {
  const { routes, saves, change, saved, found, asked, onViaSaved } = setUp();
  routes.setLegs([leg('a'), leg('b')]);
  await found(0, 100);
  await found(1, 200);

  const [first, second, third] = [viaAt(1), viaAt(2), viaAt(3)];
  change('a', first);
  change('a', second);
  change('a', third);
  expect(saves.map(({ via }) => via)).toEqual([first]);
  await saved(0);
  expect(saves.map(({ via }) => via)).toEqual([first, third]);
  expect(asked()).toEqual(['a', 'b']);
  await saved(1);
  expect(asked()).toEqual(['a', 'b', 'a']);
  expect(onViaSaved.mock.calls).toEqual([
    ['a', first],
    ['a', third],
  ]);

  // The page then has the leg with these points, which is nothing new.
  routes.setLegs([leg('a', undefined, viaAt(3)), leg('b')]);
  expect(asked()).toHaveLength(3);
});

it('keeps via points that could not be saved, until they are', async () => {
  const { routes, saves, change, saved, kindOf } = setUp();
  routes.setLegs([leg('a'), leg('b')]);
  change('a', viaAt(1));
  await saved(0, noServer);
  expect(kindOf('a')).toBe('failed');

  // The journey is read again, without them.
  routes.setLegs([leg('b'), leg('a')]);
  expect(routes.current().get('a')?.route.via).toEqual(viaAt(1));
  routes.retry();
  expect(saves.map(({ via }) => via)).toEqual([viaAt(1), viaAt(1)]);
});

it('takes the via points saved in another tab', () => {
  const { routes, asked } = setUp();
  routes.setLegs([leg('a')]);
  routes.setLegs([leg('a', undefined, viaAt(1))]);
  expect(routes.current().get('a')?.route.via).toEqual(viaAt(1));
  expect(asked()).toEqual(['a', 'a']);
});

it('does not save via points for the stations a leg had before', async () => {
  const { routes, saves, change, saved, onViaSaved } = setUp();
  routes.setLegs([leg('a')]);
  change('a', viaAt(1));
  change('a', viaAt(2));
  routes.setLegs([leg('a', ['Lille', 'Arras'])]);
  await saved(0);
  expect(saves).toHaveLength(1);
  expect(onViaSaved).not.toHaveBeenCalled();
  expect(routes.current().get('a')?.route.via).toEqual([]);
});

it('says that the journey is out of date when the leg was changed or removed in another tab', async () => {
  const { routes, change, saved, onOutdated, kindOf } = setUp();
  routes.setLegs([leg('a'), leg('b')]);
  change('a', viaAt(1));
  await saved(0, noServer);
  expect(onOutdated).not.toHaveBeenCalled();
  change('a', viaAt(2));
  await saved(1, new ApiFailure('conflict', 'Other stations'));
  expect(onOutdated).toHaveBeenCalledTimes(1);
  // Until the journey was read again.
  expect(kindOf('a')).toBe('failed');
  change('b', viaAt(1));
  await saved(2, new ApiFailure('not-found', 'No such leg'));
  expect(onOutdated).toHaveBeenCalledTimes(2);

  // The page already knows.
  change('a', viaAt(3));
  routes.setLegs([leg('a', ['Lille', 'Arras'])]);
  await saved(3, new ApiFailure('conflict', 'Other stations'));
  expect(onOutdated).toHaveBeenCalledTimes(2);
});

it('says once that several routes were found, also after the page is closed', async () => {
  const { routes, searches, found, notFound, onSettled } = setUp();
  routes.setLegs([leg('a'), leg('b'), leg('c')]);
  routes.close();
  expect(searches.map(({ signal }) => signal.aborted)).toEqual([false, false, false]);
  await found(1, 200);
  await notFound(2, noRoute);
  expect(onSettled).not.toHaveBeenCalled();
  await found(0, 100);
  expect(onSettled).toHaveBeenCalledTimes(1);
  expect(routes.current().size).toBe(0);
});

it('saves the last via points after the page is closed, and finds the line for the list', async () => {
  const { routes, saves, change, saved, found, notFound, asked, onSettled } = setUp();
  routes.setLegs([leg('a')]);
  change('a', viaAt(1));
  change('a', viaAt(2));
  routes.close();
  await saved(0);
  await saved(1);
  expect(saves.map(({ via }) => via)).toEqual([viaAt(1), viaAt(2)]);
  expect(asked()).toEqual(['a', 'a']);
  // The browser ends the search for the route before, which was aborted.
  await notFound(0, new Error('aborted'));
  expect(onSettled).not.toHaveBeenCalled();
  await found(1, 100);
  expect(onSettled).toHaveBeenCalledTimes(1);
});
