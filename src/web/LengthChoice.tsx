import { VIDEO_LENGTHS, type VideoLength } from '../core/video.ts';
import { secondsFor } from '../scene/project.ts';
import { Choice } from './Choice.tsx';

const LABELS: Record<VideoLength, string> = { short: 'Short', normal: 'Normal', long: 'Long' };

interface Props {
  length: VideoLength;
  /** More legs make every length longer. */
  legCount: number;
  onChange: (length: VideoLength) => void;
  disabled: boolean;
}

export function LengthChoice({ length, legCount, onChange, disabled }: Props) {
  return (
    <Choice
      kind="segments"
      legend="Length"
      name="video-length"
      value={length}
      options={VIDEO_LENGTHS.map((id) => ({
        id,
        title: LABELS[id],
        content: (
          <>
            <span aria-hidden>{secondsFor(legCount, id)} s</span>
            <span className="cds--visually-hidden">{`${LABELS[id]}, ${secondsFor(legCount, id)} seconds`}</span>
          </>
        ),
      }))}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
