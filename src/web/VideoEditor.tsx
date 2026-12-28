import { Button, FormGroup, InlineNotification, Stack, TextInput } from '@carbon/react';
import { useMemo, useRef, useState } from 'react';
import type { StationRef } from '../core/journey.ts';
import type { VideoName, VideoText } from '../core/video.ts';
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
import type { VideoExport } from './use-video-export.ts';
import { useVideoFormat } from './use-video-format.ts';
import type { VideoOptionsState } from './use-video-options.ts';
import { VideoPreview } from './VideoPreview.tsx';
import { changedName, nameError } from './video-text.ts';

const FROM_ID = 'video-from';
const TO_ID = 'video-to';
const CHOICES_ID = 'video-choices';
const EXPORT_ID = 'video-export';
const CREDITS_ID = 'video-credits';
/** Always the same list: a new one would load the preview again. */
const NOTHING_HIDDEN: VideoText[] = [];

interface Props {
  legs: VideoLeg[];
  videoOptions: VideoOptionsState;
  videoExport: VideoExport;
  /** The tab is open. Otherwise the preview rests. */
  isShown: boolean;
}

/** The choices for the video in the column. Its preview, its file and its credits next to them. */
export function VideoEditor({ legs, videoOptions, videoExport, isShown }: Props) {
  const { options, change, saveState, retry } = videoOptions;
  const start = legs.at(0)?.leg.calls.at(0)?.station;
  const end = legs.at(-1)?.leg.calls.at(-1)?.station;
  const [from, setFrom] = useTypedName(start, options.from);
  const [to, setTo] = useTypedName(end, options.to);
  const look = lookFor(options.look);
  const routeColour = routeColourFor(look, options.routeColour);
  const { length = 'normal', hiddenTexts = NOTHING_HIDDEN } = options;
  const { state, start: startExport, cancel } = videoExport;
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
  const preview = usePreview(canvas, previewProject, isShown);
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
      <div className="journey-page__column">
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
        </Stack>
        <p role="status" className="cds--visually-hidden">
          {saveState.kind === 'saved-again' && 'Choices saved.'}
        </p>
      </div>
      <div className="journey-page__main journey-page__main--video">
        <Stack gap={7}>
          <VideoPreview
            canvas={canvas}
            preview={preview}
            description={`The video, from ${previewProject.from} to ${previewProject.to}`}
            isLocked={isExporting}
          />
          <div className="video-output">
            <section aria-labelledby={EXPORT_ID}>
              <Stack gap={6}>
                <h3 id={EXPORT_ID} className="journey-heading">
                  Export
                </h3>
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
              </Stack>
            </section>
            <section aria-labelledby={CREDITS_ID}>
              <Stack gap={6}>
                <h3 id={CREDITS_ID} className="journey-heading">
                  Credits
                </h3>
                <CreditsPanel project={project} />
              </Stack>
            </section>
          </div>
        </Stack>
      </div>
    </>
  );
}

/**
 * What is typed for one end of the journey, also when it cannot be a name. When the journey starts or ends elsewhere, it
 * begins again with the name of that station.
 */
function useTypedName(station: StationRef | undefined, saved: VideoName | undefined) {
  const stationId = station?.id;
  const name = (saved?.stationId === stationId ? saved?.name : undefined) ?? station?.name ?? '';
  const [typed, setTyped] = useState({ stationId, text: name });
  if (typed.stationId !== stationId) setTyped({ stationId, text: name });
  return [typed.text, (text: string) => setTyped({ stationId, text })] as const;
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
