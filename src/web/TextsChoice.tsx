import { Checkbox, CheckboxGroup } from '@carbon/react';
import { VIDEO_TEXTS, type VideoText } from '../core/video.ts';

const LABELS: Record<VideoText, string> = {
  date: 'Date',
  train: 'Train, ferry or bus',
  distance: 'Distance',
  'made-with': '“Made with Voyage Eye”',
};

interface Props {
  hidden: VideoText[];
  onChange: (hidden: VideoText[]) => void;
  isDisabled: boolean;
}

export function TextsChoice({ hidden, onChange, isDisabled }: Props) {
  return (
    <CheckboxGroup
      disabled={isDisabled}
      legendText="Texts in the video"
      helperText="The credit of the map always stays: its licence asks for it."
    >
      {VIDEO_TEXTS.map((text) => (
        <Checkbox
          key={text}
          id={`video-text-${text}`}
          labelText={LABELS[text]}
          checked={!hidden.includes(text)}
          onChange={(_, { checked }) =>
            onChange(VIDEO_TEXTS.filter((other) => (other === text ? !checked : hidden.includes(other))))
          }
        />
      ))}
    </CheckboxGroup>
  );
}
