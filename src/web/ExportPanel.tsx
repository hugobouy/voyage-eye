import { Button, InlineLoading, InlineNotification } from '@carbon/react';
import { useLayoutEffect, useRef } from 'react';
import type { VideoProject } from '../scene/project.ts';
import { CreditsButtons } from './CreditsButtons.tsx';
import { ExportChoices } from './ExportChoices.tsx';
import { ExportProgress, ExportResult } from './ExportNews.tsx';
import type { ExportChoice, ExportSupport } from './export-choice.ts';
import type { StillImageState } from './use-still-image.ts';
import type { ExportState } from './use-video-export.ts';
import { exportChoiceText } from './video-text.ts';

const HELP_ID = 'export-help';

interface Props {
  /** For its credits. */
  project: VideoProject;
  state: ExportState;
  choice: ExportChoice;
  /** Undefined as long as it is not known. */
  support: ExportSupport | undefined;
  stillImage: StillImageState;
  /** Without a preview, nobody knows which frame the still image would be. */
  hasPreview: boolean;
  onChoose: (change: Partial<ExportChoice>) => void;
  onExport: () => void;
  onCancel: () => void;
  onSaveImage: () => void;
}

/**
 * All that leaves the app: the video, a still image and the credits. One row of controls, then what they do or did. The
 * preview above gives the room for it, so it never moves out of sight.
 */
export function ExportPanel(props: Props) {
  const { project, state, choice, support, stillImage, hasPreview, onChoose, onExport, onCancel, onSaveImage } = props;
  const exportButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const warning = useRef<HTMLDivElement>(null);
  const isWorking = state.status === 'working';
  const isUnsupported = !isWorking && support?.isSupported === false;
  const isMakingImage = stillImage.status === 'working';

  // Each button replaces the other. When the one that is gone had the focus, nothing has it any more. The export button
  // also loses it when it is disabled, which the warning explains.
  const wasWorking = useRef(isWorking);
  useLayoutEffect(() => {
    const { activeElement, body } = document;
    const isButtonGone = wasWorking.current !== isWorking && activeElement === body;
    const isButtonDisabled = isUnsupported && activeElement === exportButton.current;
    wasWorking.current = isWorking;
    if (!isButtonGone && !isButtonDisabled) return;
    (isWorking ? cancelButton : isUnsupported ? warning : exportButton).current?.focus();
  }, [isWorking, isUnsupported]);

  return (
    <section aria-label="Export" className="video-output">
      <div className="video-output__row">
        <ExportChoices choice={choice} onChange={onChoose} disabled={isWorking} />
        {isWorking ? (
          <Button key="cancel" ref={cancelButton} kind="tertiary" size="md" onClick={onCancel}>
            Cancel
          </Button>
        ) : (
          <Button
            key="export"
            ref={exportButton}
            size="md"
            // Both need much memory.
            disabled={isMakingImage || isUnsupported}
            onClick={onExport}
            aria-describedby={HELP_ID}
          >
            Export video
          </Button>
        )}
        <Button
          kind="tertiary"
          size="md"
          disabled={isWorking || !hasPreview}
          // Not disabled while working: it would lose the focus.
          onClick={() => !isMakingImage && onSaveImage()}
          aria-describedby={HELP_ID}
        >
          Save a still image
        </Button>
        <CreditsButtons project={project} />
      </div>
      {isWorking ? (
        <ExportProgress
          percent={state.percent}
          helpId={HELP_ID}
          help="Keep this page open until the file is saved. A still image can only be saved after that."
        />
      ) : isMakingImage ? (
        <div id={HELP_ID}>
          <InlineLoading description="Making the image…" aria-live="off" />
        </div>
      ) : (
        <p id={HELP_ID} className="helper-text">
          MP4, {exportChoiceText(choice)}. Keep this page open until the file is saved. The still image is a PNG of the
          moment shown.
        </p>
      )}
      {isUnsupported && (
        <div ref={warning} tabIndex={-1}>
          <InlineNotification
            className="notification"
            kind="warning"
            role="status"
            title={
              support.alternative
                ? 'This browser cannot export the video as chosen'
                : 'This browser cannot export the video'
            }
            subtitle={
              support.alternative
                ? `It cannot encode ${exportChoiceText(choice)}. It can do ${exportChoiceText(support.alternative)}: choose that above.`
                : `It cannot encode H.264 in ${exportChoiceText(choice)}, nor anything smaller. Open this page in a recent version of Chrome on a computer.`
            }
            lowContrast
            hideCloseButton
          />
        </div>
      )}
      <ExportResult state={state} />
      <StillImageResult state={stillImage} />
      <p role="status" className="cds--visually-hidden">
        {isWorking && 'Exporting the video.'}
        {state.status === 'cancelled' && 'Export cancelled.'}
        {isMakingImage && 'Making the image…'}
      </p>
    </section>
  );
}

function StillImageResult({ state }: { state: StillImageState }) {
  if (state.status === 'failed') {
    return (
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
    );
  }
  if (state.status !== 'done') return null;
  return (
    <InlineNotification
      className="notification"
      kind="success"
      role="status"
      title="Image saved"
      subtitle={`Your browser saves it as ${state.fileName}.`}
      lowContrast
      hideCloseButton
    />
  );
}
