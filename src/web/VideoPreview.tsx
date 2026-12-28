import { PauseFilled, PlayFilledAlt } from '@carbon/icons-react';
import { Button, InlineLoading, InlineNotification, Slider, Stack } from '@carbon/react';
import { type KeyboardEvent, type RefObject, useRef } from 'react';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import type { Preview } from './use-preview.ts';
import { formatTime } from './video-text.ts';

const PREVIEW_ID = 'video-preview';
/** A tenth of a second for the arrow keys, a whole one with Shift. */
const SLIDER_STEP = 6;
const SLIDER_SHIFT_STEPS = 10;

interface Props {
  canvas: RefObject<HTMLCanvasElement | null>;
  preview: Preview;
  /** For people who cannot see the picture. */
  description: string;
  isLocked: boolean;
}

export function VideoPreview({ canvas, preview, description, isLocked }: Props) {
  const { status, frame, lastFrame, isPlaying } = preview;
  const focusAfterRender = useFocusAfterRender();
  // Carbon's slider only moves by whole steps if its length is a number of steps, which the last frame is not: the
  // arrow keys would get stuck. So its end is one further, and still means the last frame.
  const sliderEnd = lastFrame + 1;
  const toFrame = (value: number) => Math.min(value, lastFrame);
  const isDisabled = isLocked || status !== 'ready';
  // Carbon's slider also reports the values we give it, a little late. Only listen when the user moves it.
  const isMovedByUser = useRef(false);

  function takeSlider() {
    if (isDisabled) return;
    isMovedByUser.current = true;
    preview.pause();
  }

  function togglePlay() {
    isMovedByUser.current = false;
    if (isPlaying) preview.pause();
    else preview.play();
  }

  return (
    <Stack gap={5}>
      {status === 'failed' && (
        <>
          <InlineNotification
            className="notification"
            kind="error"
            role="alert"
            title="Preview not loaded"
            subtitle="The map comes from the internet. Check your connection, then try again."
            lowContrast
            hideCloseButton
          />
          <Button
            kind="tertiary"
            size="md"
            onClick={() => {
              preview.retry();
              focusAfterRender(PREVIEW_ID);
            }}
          >
            Load the preview again
          </Button>
        </>
      )}
      <section
        id={PREVIEW_ID}
        aria-label="Preview"
        tabIndex={-1}
        className="video-preview"
        hidden={status === 'failed'}
      >
        <canvas
          ref={canvas}
          width={1920}
          height={1080}
          role="img"
          aria-label={description}
          className="video-preview__canvas"
        />
        {status === 'loading' && (
          <InlineLoading className="video-preview__loading" description="Loading the preview…" aria-live="off" />
        )}
      </section>
      <div className="video-controls">
        <Button
          kind="tertiary"
          size="md"
          renderIcon={isPlaying ? PauseFilled : PlayFilledAlt}
          disabled={isDisabled}
          onClick={togglePlay}
        >
          {isPlaying ? 'Pause' : 'Play'}
        </Button>
        <p className="journey-line">
          {formatTime(frame, lastFrame)} of {formatTime(lastFrame, lastFrame)}
        </p>
      </div>
      <Slider
        className="video-slider"
        labelText="Position in the video"
        hideTextInput
        min={0}
        max={sliderEnd}
        step={SLIDER_STEP}
        stepMultiplier={SLIDER_SHIFT_STEPS}
        value={frame === lastFrame ? sliderEnd : frame}
        formatLabel={(value) => formatTime(toFrame(value), lastFrame)}
        disabled={isDisabled}
        onMouseDownCapture={takeSlider}
        onTouchStartCapture={takeSlider}
        onKeyDownCapture={(event: KeyboardEvent) => event.key.startsWith('Arrow') && takeSlider()}
        onChange={({ value }) => isMovedByUser.current && value !== undefined && preview.seek(toFrame(value))}
      />
      <p role="status" className="cds--visually-hidden">
        {status === 'loading' && 'Loading the preview…'}
        {status === 'ready' && 'Preview ready.'}
      </p>
    </Stack>
  );
}
