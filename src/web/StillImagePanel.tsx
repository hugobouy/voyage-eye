import { Button, InlineLoading, InlineNotification, Stack } from '@carbon/react';
import type { VideoSize } from '../core/video.ts';
import type { StillImageState } from './use-still-image.ts';
import { sizeText } from './video-text.ts';

interface Props {
  state: StillImageState;
  size: VideoSize;
  isExporting: boolean;
  /** Without a preview, nobody knows which frame it would be. */
  hasPreview: boolean;
  onSave: () => void;
}

export function StillImagePanel({ state, size, isExporting, hasPreview, onSave }: Props) {
  const isWorking = state.status === 'working';
  return (
    <Stack gap={5}>
      <Button
        kind="tertiary"
        size="md"
        disabled={isExporting || !hasPreview}
        // Not disabled while working: it would lose the focus.
        onClick={() => !isWorking && onSave()}
        aria-describedby="still-image-help"
      >
        Save still image
      </Button>
      <p id="still-image-help" className="helper-text">
        PNG, {sizeText(size)}, of the moment shown in the preview.
        {isExporting && ' Not possible while the video is being exported.'}
      </p>
      {isWorking && <InlineLoading description="Making the image…" aria-live="off" />}
      {state.status === 'failed' && (
        <InlineNotification
          className="notification"
          kind="error"
          role="alert"
          title="Image not saved"
          subtitle={
            state.cause === 'map'
              ? 'The map could not be loaded. Check your internet connection, then try again.'
              : 'Something went wrong while making the image. Close other tabs to free memory, then try again.'
          }
          lowContrast
          hideCloseButton
        />
      )}
      {state.status === 'done' && (
        <InlineNotification
          className="notification"
          kind="success"
          role="status"
          title="Image saved"
          subtitle={`Your browser saves it as ${state.fileName}.`}
          lowContrast
          hideCloseButton
        />
      )}
      <p role="status" className="cds--visually-hidden">
        {isWorking && 'Making the image…'}
      </p>
    </Stack>
  );
}
