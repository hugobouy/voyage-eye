import { useCallback, useEffect, useRef, useState } from 'react';
import type { SavedLeg } from '../core/api.ts';
import { ApiFailure, failureCode, findPath, saveViaPoints } from './api.ts';
import type { RouteFailure } from './route-text.ts';
import type { Route } from './via-points.ts';

export type RouteStatus = { kind: 'finding' } | { kind: 'found' } | { kind: 'failed'; failure: RouteFailure };

/** The route of a leg. A change shows at once, then is saved, then the new line is asked for. */
export function useRoute(journeyId: string, { id: legId, via }: SavedLeg) {
  const [route, setRoute] = useState<Route>({ via, path: null });
  const [status, setStatus] = useState<RouteStatus>({ kind: 'finding' });
  const wanted = useRef(via);
  const saved = useRef(via);
  const isSaving = useRef(false);
  const isOpen = useRef(false);
  const search = useRef<AbortController>(undefined);

  const find = useCallback(async () => {
    const controller = new AbortController();
    search.current = controller;
    try {
      const path = await findPath(journeyId, legId, controller.signal);
      if (controller.signal.aborted) return;
      setRoute((current) => ({ ...current, path }));
      setStatus({ kind: 'found' });
    } catch (error) {
      if (controller.signal.aborted) return;
      const failure = toFailure('find', error);
      if (failure.code === 'path-not-found') setRoute((current) => ({ ...current, path: null }));
      setStatus({ kind: 'failed', failure });
    }
  }, [journeyId, legId]);

  /** Saves what is not saved yet, then finds the line. Also used to try again. */
  const update = useCallback(async () => {
    search.current?.abort();
    setStatus({ kind: 'finding' });
    // One request at a time, so that they arrive in order. The loop already running will send the newest points.
    if (isSaving.current) return;
    isSaving.current = true;
    while (saved.current !== wanted.current) {
      const sent = wanted.current;
      try {
        await saveViaPoints(journeyId, legId, sent);
        saved.current = sent;
      } catch (error) {
        if (sent !== wanted.current) continue;
        isSaving.current = false;
        setStatus({ kind: 'failed', failure: toFailure('save', error) });
        return;
      }
    }
    isSaving.current = false;
    if (isOpen.current) await find();
  }, [journeyId, legId, find]);

  useEffect(() => {
    isOpen.current = true;
    update();
    return () => {
      isOpen.current = false;
      search.current?.abort();
    };
  }, [update]);

  function change(next: Route) {
    setRoute(next);
    wanted.current = next.via;
    update();
  }

  return { route, status, change, retry: update };
}

function toFailure(step: RouteFailure['step'], error: unknown): RouteFailure {
  return { step, code: failureCode(error), failure: error instanceof ApiFailure ? error.failure : undefined };
}
