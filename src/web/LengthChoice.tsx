import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { VIDEO_LENGTHS, type VideoLength } from '../core/video.ts';
import { secondsFor } from '../scene/project.ts';

const LABELS: Record<VideoLength, string> = { short: 'Short', normal: 'Normal', long: 'Long' };

interface Props {
  length: VideoLength;
  /** More legs make every length longer. */
  legCount: number;
  onChange: (length: VideoLength) => void;
  isDisabled: boolean;
}

export function LengthChoice({ length, legCount, onChange, isDisabled }: Props) {
  return (
    <RadioButtonGroup
      legendText="Length"
      name="video-length"
      orientation="vertical"
      valueSelected={length}
      onChange={(value) => onChange(value as VideoLength)}
      disabled={isDisabled}
    >
      {VIDEO_LENGTHS.map((id) => (
        <RadioButton
          key={id}
          id={`video-length-${id}`}
          value={id}
          labelText={`${LABELS[id]}, ${secondsFor(legCount, id)} seconds`}
        />
      ))}
    </RadioButtonGroup>
  );
}
