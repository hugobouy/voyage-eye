import { useEffect, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import type { VideoOptions } from '../core/video.ts';
import { type FailureCode, failureCode, saveVideoOptions } from './api.ts';
import { createNewestSaver } from './newest-saver.ts';

export type VideoOptionsState = ReturnType<typeof useVideoOptions>;

/** The options of the video, as chosen on this page. Each change is saved, also when the user leaves right after it. */
export function useVideoOptions({ id, video = {} }: SavedJourney) {
  // The page of another journey is another component, so the id never changes.
  const [options, setOptions] = useState(video);
  const [failure, setFailure] = useState<FailureCode | null>(null);
  const [saver] = useState(() =>
    createNewestSaver(options, {
      save: (newest) => saveVideoOptions(id, newest),
      onSettled: (error) => setFailure(error === undefined ? null : failureCode(error)),
    }),
  );

  useEffect(() => {
    window.addEventListener('pagehide', saver.flushAtOnce);
    return () => {
      window.removeEventListener('pagehide', saver.flushAtOnce);
      saver.flush();
    };
  }, [saver]);

  return {
    options,
    failure,
    change(changes: Partial<VideoOptions>) {
      const next = { ...options, ...changes };
      setOptions(next);
      saver.change(next);
    },
    retry() {
      setFailure(null);
      saver.flush();
    },
  };
}
