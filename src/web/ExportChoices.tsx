import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { VIDEO_FPS, VIDEO_SIZES, type VideoFps, type VideoSize } from '../core/video.ts';
import type { ExportChoice } from './export-choice.ts';
import { sizeText } from './video-text.ts';

interface Props {
  choice: ExportChoice;
  onChange: (change: Partial<ExportChoice>) => void;
  disabled: boolean;
}

/** What the exported file is like. The preview does not change. */
export function ExportChoices({ choice, onChange, disabled }: Props) {
  return (
    <>
      <RadioButtonGroup
        legendText="Size"
        name="video-size"
        orientation="vertical"
        valueSelected={choice.size}
        onChange={(value) => onChange({ size: value as VideoSize })}
        disabled={disabled}
      >
        {VIDEO_SIZES.map((size) => (
          <RadioButton key={size} id={`video-size-${size}`} value={size} labelText={sizeText(size)} />
        ))}
      </RadioButtonGroup>
      <RadioButtonGroup
        legendText="Frames per second"
        name="video-fps"
        orientation="vertical"
        valueSelected={choice.fps}
        onChange={(value) => onChange({ fps: Number(value) as VideoFps })}
        disabled={disabled}
      >
        {VIDEO_FPS.map((fps) => (
          <RadioButton key={fps} id={`video-fps-${fps}`} value={fps} labelText={String(fps)} />
        ))}
      </RadioButtonGroup>
    </>
  );
}
