import { Button, Column, FormGroup, InlineNotification, Stack, TextInput } from '@carbon/react';
import { useMemo, useRef, useState } from 'react';
import type { VideoText } from '../core/video.ts';
import { LOOKS, type LookId, lookFor, routeColourFor } from '../scene/looks.ts';
import type { VideoLeg, VideoProject } from '../scene/project.ts';
import type { FailureCode } from './api.ts';
import { CreditsPanel } from './CreditsPanel.tsx';
import { ExportChoices } from './ExportChoices.tsx';
import { ExportPanel } from './ExportPanel.tsx';
import { exportChoiceOf } from './export-choice.ts';
import { LengthChoice } from './LengthChoice.tsx';
import { LookChoice } from './LookChoice.tsx';
import { RouteColourChoice } from './RouteColourChoice.tsx';
import { failureMessage, failureTitle } from './route-text.ts';
import { StillImagePanel } from './StillImagePanel.tsx';
import { TextsChoice } from './TextsChoice.tsx';
import { useExportSupport } from './use-export-support.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { usePreview } from './use-preview.ts';
import { useFormat } from './use-settings.ts';
import { useSettled } from './use-settled.ts';
import { useStillImage } from './use-still-image.ts';
import { useVideoExport } from './use-video-export.ts';
import { useVideoFormat } from './use-video-format.ts';
import type { VideoOptionsState } from './use-video-options.ts';
import { VideoPreview } from './VideoPreview.tsx';
import { changedName, nameError } from './video-text.ts';

const FROM_ID = 'video-from';
const TO_ID = 'video-to';
const CHOICES_ID = 'video-choices';
/** Always the same list: a new one would load the preview again. */
const NOTHING_HIDDEN: VideoText[] = [];

interface Props {
  legs: VideoLeg[];
  videoOptions: VideoOptionsState;
}

export function VideoEditor({ legs, videoOptions }: Props) {
  const { options, change, saveState, retry } = videoOptions;
  const start = legs.at(0)?.leg.calls.at(0)?.station;
  const end = legs.at(-1)?.leg.calls.at(-1)?.station;
  // What is typed, also when it cannot be a name.
  const [from, setFrom] = useState(options.from?.name ?? start?.name ?? '');
  const [to, setTo] = useState(options.to?.name ?? end?.name ?? '');
  const look = lookFor(options.look);
  const routeColour = routeColourFor(look, options.routeColour);
  const { length = 'normal', hiddenTexts = NOTHING_HIDDEN } = options;
  const { state, start: startExport, cancel } = useVideoExport();
  const format = useVideoFormat(state.status);
  const fromError = nameError(from);
  const toError = nameError(to);
  const isValid = !fromError && !toError;

  const [fromName, toName] = [from.trim(), to.trim()];
  const project = useMemo<VideoProject>(
    () => ({ legs, from: fromName, to: toName, look, routeColour, length, hiddenTexts, format }),
    [legs, fromName, toName, look, routeColour, length, hiddenTexts, format],
  );
  const previewProject = useSettled(project, isValid);

  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = usePreview(canvas, previewProject);
  const exportChoice = exportChoiceOf(options);
  const exportSupport = useExportSupport(exportChoice);
  const stillImage = useStillImage();
  const focusAfterRender = useFocusAfterRender();
  const isExporting = state.status === 'working';

  function changeFrom(text: string) {
    setFrom(text);
    change({ from: changedName(text, start, options.from) });
  }

  function changeTo(text: string) {
    setTo(text);
    change({ to: changedName(text, end, options.to) });
  }

  function changeLook(next: LookId) {
    // The other colours are made for light looks or for dark ones.
    const isSameTone = LOOKS[next].tone === LOOKS[look].tone;
    change({ look: next, routeColour: isSameTone ? routeColour : undefined });
  }

  function saveAgain() {
    retry();
    // The button is gone until the answer.
    focusAfterRender(CHOICES_ID);
  }

  const focusWrongName = () => document.getElementById(fromError ? FROM_ID : TO_ID)?.focus();

  function exportVideo() {
    if (!isValid) return focusWrongName();
    preview.pause();
    startExport(project, exportChoice);
  }

  function saveStillImage() {
    if (!isValid) return focusWrongName();
    preview.pause();
    // What the preview shows, also when a choice was made a moment ago.
    stillImage.save(previewProject, preview.frame, exportChoice.size);
  }

  return (
    <>
      <Column sm={4} md={8} lg={11} className="page-section">
        <VideoPreview
          canvas={canvas}
          preview={preview}
          description={`The video, from ${previewProject.from} to ${previewProject.to}`}
          isLocked={isExporting}
        />
      </Column>
      <Column sm={4} md={8} lg={5} className="page-section">
        <Stack gap={7}>
          <h3 id={CHOICES_ID} className="journey-heading" tabIndex={-1}>
            Choices
          </h3>
          {saveState.kind === 'failed' && <NotSaved code={saveState.code} onRetry={saveAgain} />}
          <FormGroup legendText="Names in the title">
            <Stack gap={5}>
              <p className="helper-text">Shorter names are easier to read, such as “Paris”.</p>
              <TextInput
                id={FROM_ID}
                labelText="From"
                autoComplete="off"
                value={from}
                onChange={(event) => changeFrom(event.target.value)}
                invalid={Boolean(fromError)}
                invalidText={fromError}
                disabled={isExporting}
              />
              <TextInput
                id={TO_ID}
                labelText="To"
                autoComplete="off"
                value={to}
                onChange={(event) => changeTo(event.target.value)}
                invalid={Boolean(toError)}
                invalidText={toError}
                disabled={isExporting}
              />
            </Stack>
          </FormGroup>
          <LookChoice look={look} onChange={changeLook} disabled={isExporting} />
          <RouteColourChoice
            look={look}
            colour={routeColour}
            onChange={(next) => change({ routeColour: next })}
            disabled={isExporting}
          />
          <LengthChoice
            length={length}
            legCount={legs.length}
            onChange={(next) => change({ length: next })}
            disabled={isExporting}
          />
          <TextsChoice hidden={hiddenTexts} onChange={(next) => change({ hiddenTexts: next })} disabled={isExporting} />
          <ExportChoices choice={exportChoice} onChange={change} disabled={isExporting} />
          <ExportPanel
            state={state}
            choice={exportChoice}
            support={exportSupport}
            isBlocked={stillImage.state.status === 'working'}
            onExport={exportVideo}
            onCancel={cancel}
          />
          <StillImagePanel
            state={stillImage.state}
            size={exportChoice.size}
            isExporting={isExporting}
            hasPreview={preview.status === 'ready'}
            onSave={saveStillImage}
          />
          <CreditsPanel project={project} />
        </Stack>
        <p role="status" className="cds--visually-hidden">
          {saveState.kind === 'saved-again' && 'Choices saved.'}
        </p>
      </Column>
    </>
  );
}

function NotSaved({ code, onRetry }: { code: FailureCode; onRetry: () => void }) {
  const format = useFormat();
  const failure = { step: 'save-video', code } as const;
  return (
    <Stack gap={5}>
      <InlineNotification
        className="notification"
        kind="error"
        role="alert"
        title={failureTitle(failure)}
        subtitle={failureMessage(failure, [], format)}
        lowContrast
        hideCloseButton
      />
      {code !== 'not-found' && (
        <Button kind="tertiary" size="md" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Stack>
  );
}
