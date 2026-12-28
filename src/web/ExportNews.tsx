import { InlineNotification, ProgressBar } from '@carbon/react';
import { useState } from 'react';
import type { ExportState } from './use-video-export.ts';
import { progressText } from './video-text.ts';

/** For the tab "Route": an export that was running when it was opened, until the tab is left. */
export function ExportNews({ state }: { state: ExportState }) {
  const [wasRunning] = useState(state.status === 'working');
  if (!wasRunning) return null;
  if (state.status !== 'working') return <ExportResult state={state} />;
  return (
    <>
      <ExportProgress percent={state.percent} />
      <p className="helper-text">
        The journey cannot be changed until the file is saved. To cancel the export, open the tab Video.
      </p>
    </>
  );
}

interface ProgressProps {
  percent: number;
  helpId?: string;
  help?: string;
}

export function ExportProgress({
  percent,
  helpId,
  help = 'Keep this page open until the file is saved.',
}: ProgressProps) {
  return (
    <div className="export-progress">
      <ProgressBar type="inline" label="Exporting the video" value={percent} />
      <p className="helper-text">{progressText(percent)}</p>
      <p id={helpId} className="helper-text">
        {help}
      </p>
    </div>
  );
}

/** How an export ended. Nothing if it was cancelled, or has not ended. */
export function ExportResult({ state }: { state: ExportState }) {
  if (state.status === 'failed') {
    return (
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
    );
  }
  if (state.status !== 'done') return null;
  return (
    <InlineNotification
      className="notification"
      kind="success"
      role="status"
      title="Video exported"
      subtitle={`Your browser saves it as ${state.fileName}.`}
      lowContrast
      hideCloseButton
    />
  );
}
