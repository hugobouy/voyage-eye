import { useState } from 'react';
import type { TextFormat } from '../core/format.ts';
import { useFormat } from './use-settings.ts';
import type { ExportState } from './use-video-export.ts';

/**
 * The way to write dates and distances in the video. A setting changed during an export waits, also once the file is
 * there: the preview and the credits must match it. The next change of the setting applies.
 */
export function useVideoFormat(status: ExportState['status']): TextFormat {
  const setting = useFormat();
  const [last, setLast] = useState({ setting, format: setting });
  const isChanged = setting !== last.setting;
  const isKept = status === 'working' || (status === 'done' && !isChanged);
  const format = isKept ? last.format : setting;
  if (isChanged || format !== last.format) setLast({ setting, format });
  return format;
}
