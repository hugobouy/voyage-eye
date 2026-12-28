import { useEffect, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { type VideoOptions, withoutOldNames } from '../core/video.ts';
import { type FailureCode, failureCode, saveVideoOptions } from './api.ts';
import { createNewestSaver } from './newest-saver.ts';

export type VideoOptionsState = ReturnType<typeof useVideoOptions>;

type SaveState = { kind: 'quiet' | 'retrying' | 'saved-again' } | { kind: 'failed'; code: FailureCode };

/** For each journey whose page was left: the end of its last save. */
const lastSaves = new Map<string, Promise<void>>();

/** To wait for before reading a journey. Otherwise a page could start from old options, and then save them again. */
export async function videoOptionsSaved(id: string): Promise<void> {
  await lastSaves.get(id);
}

/**
 * The options of the video, as chosen on this page. Each change is saved, also when the user leaves right after it.
 * `onSaved` gets the journey as it now is on the server. The first one is kept, and can be called after the page was left.
 */
export function useVideoOptions({ id, legs, video = {} }: SavedJourney, onSaved: (saved: SavedJourney) => void) {
  // The page of another journey is another component, so the id never changes.
  const [options, setOptions] = useState(video);
  // The server forgets a name when that end of the journey gets another station. So does this page, or the name would be
  // saved again with the next choice.
  const kept = withoutOldNames(options, legs);
  if (kept.from !== options.from || kept.to !== options.to) setOptions(kept);
  const [saveState, setSaveState] = useState<SaveState>({ kind: 'quiet' });
  const [saver] = useState(() => {
    let saved: SavedJourney | undefined;
    return createNewestSaver(options, {
      save: async (newest) => {
        saved = await saveVideoOptions(id, newest);
      },
      onSettled: (error) => {
        setSaveState((current) => {
          if (error !== undefined) return { kind: 'failed', code: failureCode(error) };
          return current.kind === 'quiet' ? current : { kind: 'saved-again' };
        });
        if (error === undefined && saved) onSaved(saved);
      },
    });
  });

  useEffect(() => {
    window.addEventListener('pagehide', saver.flushAtOnce);
    return () => {
      window.removeEventListener('pagehide', saver.flushAtOnce);
      lastSaves.set(id, saver.flush());
    };
  }, [id, saver]);

  return {
    options,
    saveState,
    change(changes: Partial<VideoOptions>) {
      const next = { ...options, ...changes };
      setOptions(next);
      saver.change(next);
    },
    retry() {
      setSaveState({ kind: 'retrying' });
      saver.flush();
    },
  };
}
