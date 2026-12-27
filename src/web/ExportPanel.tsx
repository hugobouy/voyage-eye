import { Button, InlineNotification, ProgressBar, Stack } from '@carbon/react';
import { useEffect, useRef } from 'react';
import type { ExportState } from './use-video-export.ts';
import { progressText } from './video-text.ts';

interface Props {
  state: ExportState;
  onExport: () => void;
  onCancel: () => void;
}

export function ExportPanel({ state, onExport, onCancel }: Props) {
  const exportButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const isWorking = state.status === 'working';

  // Each button replaces the other. When the one that is gone had the focus, nothing has it any more.
  const wasWorking = useRef(isWorking);
  useEffect(() => {
    if (wasWorking.current === isWorking) return;
    wasWorking.current = isWorking;
    if (document.activeElement === document.body) (isWorking ? cancelButton : exportButton).current?.focus();
  }, [isWorking]);

  return (
    <Stack gap={5}>
      {isWorking ? (
        <>
          <ProgressBar label="Exporting the video" value={state.percent} helperText={progressText(state.percent)} />
          <Button key="cancel" ref={cancelButton} kind="tertiary" size="md" onClick={onCancel}>
            Cancel
          </Button>
        </>
      ) : (
        <Button
          key="export"
          ref={exportButton}
          size="md"
          disabled={state.status === 'unsupported'}
          onClick={onExport}
          aria-describedby="export-help"
        >
          Export video
        </Button>
      )}
      <p id="export-help" className="helper-text">
        MP4, 3840 × 2160, 60 frames per second. Keep this page open until the file is saved.
      </p>
      {state.status === 'unsupported' && (
        <InlineNotification
          className="notification"
          kind="warning"
          role="status"
          title="This browser cannot export the video"
          subtitle="It cannot encode H.264 in 4K at 60 frames per second. Open this page in a recent version of Chrome on a computer."
          lowContrast
          hideCloseButton
        />
      )}
      {state.status === 'failed' && (
        <InlineNotification
          className="notification"
          kind="error"
          role="alert"
          title="Video not exported"
          subtitle={
            state.cause === 'map'
              ? 'The map could not be loaded. Check your internet connection, then export again.'
              : 'Something went wrong while making the file. Close other tabs to free memory, then export again.'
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
          title="Video exported"
          subtitle={`Your browser saves it as ${state.fileName}.`}
          lowContrast
          hideCloseButton
        />
      )}
      <p role="status" className="cds--visually-hidden">
        {isWorking && 'Exporting the video.'}
        {state.status === 'cancelled' && 'Export cancelled.'}
      </p>
    </Stack>
  );
}
