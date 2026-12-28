import { useEffect, useState } from 'react';
import { pixelsOf } from '../core/video.ts';
import { checkSupport, type ExportChoice, type ExportSupport } from './export-choice.ts';

/** One answer for each choice: the page and the export wait for the same one. */
const answers = new Map<string, Promise<ExportSupport>>();

export function exportSupportOf({ size, fps }: ExportChoice): Promise<ExportSupport> {
  const key = `${size} ${fps}`;
  let answer = answers.get(key);
  if (!answer) {
    answer = import('../export/export-video.ts').then(({ canExportVideo }) =>
      checkSupport({ size, fps }, (choice) => canExportVideo({ ...pixelsOf(choice.size), fps: choice.fps })),
    );
    answers.set(key, answer);
    // Asked again next time.
    answer.catch(() => answers.delete(key));
  }
  return answer;
}

/** Whether this browser can encode such a file. Undefined until it has answered. */
export function useExportSupport({ size, fps }: ExportChoice): ExportSupport | undefined {
  const [answer, setAnswer] = useState<{ size: string; fps: number; support: ExportSupport }>();

  useEffect(() => {
    let isCurrent = true;
    exportSupportOf({ size, fps })
      .then((support) => isCurrent && setAnswer({ size, fps, support }))
      // The export itself will meet the same problem, and say so.
      .catch(() => {});
    return () => {
      isCurrent = false;
    };
  }, [size, fps]);

  // Not the answer for the choice before.
  return answer?.size === size && answer.fps === fps ? answer.support : undefined;
}
