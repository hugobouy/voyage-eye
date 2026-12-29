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
  disabled: boolean;
}

export function TextsChoice({ hidden, onChange, disabled }: Props) {
  return (
    <CheckboxGroup
      disabled={disabled}
      className="texts-choice"
      legendText={
        <>
          Show in the video <span className="choice__detail">the map credit always stays</span>
        </>
      }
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
