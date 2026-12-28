import type { SavedLeg } from '../core/api.ts';
import { courseOf, isSameCourse } from '../core/legs.ts';
import type { Path, ViaPoint } from '../core/path.ts';
import { ApiFailure, failureCode } from './api.ts';
import type { RouteFailure } from './route-text.ts';
import type { Route } from './via-points.ts';

export type RouteStatus = { kind: 'finding' } | { kind: 'found' } | { kind: 'failed'; failure: RouteFailure };

/** A leg with its via points and its line, as they are on the page. */
export interface LegRoute {
  leg: SavedLeg;
  route: Route;
  status: RouteStatus;
}

export interface LegRoutesOptions {
  findPath: (legId: string, signal: AbortSignal) => Promise<Path>;
  saveVia: (leg: SavedLeg, via: ViaPoint[]) => Promise<void>;
  onViaSaved: (legId: string, via: ViaPoint[]) => void;
  /** Via points were refused, because their leg was changed or removed in another tab. */
  onOutdated: () => void;
  /** No request is running any more, so the server has the sketch of each route it found. Also after `close`. */
  onSettled: () => void;
}

interface Entry {
  current: LegRoute;
  /** The via points the server has. Others than those of the route are not saved yet. */
  saved: ViaPoint[];
  isSaving: boolean;
  /** The leg was removed, or now goes elsewhere: nothing of it may be saved any more. */
  isDropped: boolean;
  search?: AbortController;
}

/**
 * The routes of all legs of a journey, without React. Each is found once, then again only when that leg changes. A change
 * of via points shows at once, then is saved, then the new line is asked for.
 */
export function createLegRoutes({ findPath, saveVia, onViaSaved, onOutdated, onSettled }: LegRoutesOptions) {
  const entries = new Map<string, Entry>();
  const listeners = new Set<() => void>();
  let running = 0;
  let snapshot: ReadonlyMap<string, LegRoute> = new Map();

  const isKept = (entry: Entry) => entries.get(entry.current.leg.id) === entry;

  function publish() {
    snapshot = new Map([...entries].map(([id, { current }]) => [id, current]));
    for (const listener of listeners) listener();
  }

  /** An answer can arrive after its leg is gone. */
  function set(entry: Entry, change: Partial<LegRoute>) {
    if (!isKept(entry)) return;
    entry.current = { ...entry.current, ...change };
    publish();
  }

  async function find(entry: Entry) {
    const search = new AbortController();
    entry.search = search;
    const { signal } = search;
    try {
      const path = await findPath(entry.current.leg.id, signal);
      if (signal.aborted) return;
      set(entry, { route: { ...entry.current.route, path }, status: { kind: 'found' } });
    } catch (error) {
      if (signal.aborted) return;
      const failure = toFailure('find', error);
      const { route } = entry.current;
      set(entry, {
        route: failure.code === 'path-not-found' ? { ...route, path: null } : route,
        status: { kind: 'failed', failure },
      });
    }
  }

  async function update(entry: Entry) {
    running += 1;
    await saveAndFind(entry);
    running -= 1;
    if (running === 0) onSettled();
  }

  /** Saves what is not saved yet, then finds the line. Also used to try again. */
  async function saveAndFind(entry: Entry) {
    entry.search?.abort();
    set(entry, { status: { kind: 'finding' } });
    // One request at a time, so that they arrive in order. The loop already running will send the newest points.
    if (entry.isSaving) return;
    entry.isSaving = true;
    while (entry.saved !== entry.current.route.via && !entry.isDropped) {
      const sent = entry.current.route.via;
      const { leg } = entry.current;
      try {
        await saveVia(leg, sent);
        entry.saved = sent;
        if (!entry.isDropped) onViaSaved(leg.id, sent);
      } catch (error) {
        if (sent !== entry.current.route.via) continue;
        entry.isSaving = false;
        const failure = toFailure('save', error);
        set(entry, { status: { kind: 'failed', failure } });
        if (isKept(entry) && (failure.code === 'conflict' || failure.code === 'not-found')) onOutdated();
        return;
      }
    }
    entry.isSaving = false;
    if (!entry.isDropped) await find(entry);
  }

  function drop(entry: Entry) {
    entry.isDropped = true;
    entry.search?.abort();
    entries.delete(entry.current.leg.id);
  }

  return {
    /** Shows these legs. Those that go the same way as before keep their route. */
    setLegs(legs: SavedLeg[]) {
      for (const entry of [...entries.values()]) {
        const leg = legs.find(({ id }) => id === entry.current.leg.id);
        if (leg && isSameRoute(entry, leg)) entry.current = { ...entry.current, leg };
        else drop(entry);
      }
      for (const leg of legs) {
        if (entries.has(leg.id)) continue;
        const entry = { current: routeToFind(leg), saved: leg.via, isSaving: false, isDropped: false };
        entries.set(leg.id, entry);
        update(entry);
      }
      publish();
    },
    change(legId: string, route: Route) {
      const entry = entries.get(legId);
      if (!entry) return;
      set(entry, { route });
      update(entry);
    },
    /** All legs whose route may be found the next time: what failed for one, such as the server, often did for others. */
    retry() {
      for (const entry of [...entries.values()]) if (canRetry(entry.current.status)) update(entry);
    },
    /** What has started goes on to the end: the via points are saved, and the list of journeys needs the routes. */
    close() {
      entries.clear();
      publish();
    },
    current: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** A leg whose route is not asked for yet. */
export const routeToFind = (leg: SavedLeg): LegRoute => ({
  leg,
  route: { via: leg.via, path: null },
  status: { kind: 'finding' },
});

/** Without a railway nearby, only a change of the leg or of its via points helps. */
export const canRetry = (status: RouteStatus): boolean =>
  status.kind === 'failed' && status.failure.code !== 'path-not-found';

/** Whether a leg just read from the server still has this route. Its via points can be changed in another tab. */
function isSameRoute({ current, saved }: Entry, leg: SavedLeg): boolean {
  if (!isSameCourse(courseOf(current.leg), courseOf(leg))) return false;
  const isUnsaved = saved !== current.route.via;
  return isUnsaved || haveSamePoints(saved, leg.via);
}

function haveSamePoints(a: ViaPoint[], b: ViaPoint[]): boolean {
  const flat = (via: ViaPoint[]) => via.flatMap(({ position, afterCall }) => [...position, afterCall]).join();
  return flat(a) === flat(b);
}

function toFailure(step: RouteFailure['step'], error: unknown): RouteFailure {
  return { step, code: failureCode(error), failure: error instanceof ApiFailure ? error.failure : undefined };
}
