import { Select, SelectItem } from '@carbon/react';
import { VIDEO_FPS, VIDEO_SIZES, type VideoFps, type VideoSize } from '../core/video.ts';
import type { ExportChoice } from './export-choice.ts';
import { sizeLabel } from './video-text.ts';

interface Props {
  choice: ExportChoice;
  onChange: (change: Partial<ExportChoice>) => void;
  disabled: boolean;
}

/** What the exported file is like. The preview does not change. */
export function ExportChoices({ choice, onChange, disabled }: Props) {
  return (
    <>
      <Select
        id="video-size"
        className="video-output__size"
        labelText="Size"
        value={choice.size}
        onChange={({ target }) => onChange({ size: target.value as VideoSize })}
        disabled={disabled}
      >
        {VIDEO_SIZES.map((size) => (
          <SelectItem key={size} value={size} text={sizeLabel(size)} />
        ))}
      </Select>
      <Select
        id="video-fps"
        className="video-output__fps"
        labelText="Frames per second"
        value={choice.fps}
        onChange={({ target }) => onChange({ fps: Number(target.value) as VideoFps })}
        disabled={disabled}
      >
        {VIDEO_FPS.map((fps) => (
          <SelectItem key={fps} value={fps} text={String(fps)} />
        ))}
      </Select>
    </>
  );
}
