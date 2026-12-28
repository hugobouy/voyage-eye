import {
  Button,
  Column,
  FormGroup,
  InlineNotification,
  RadioButton,
  RadioButtonGroup,
  Stack,
  TextInput,
} from '@carbon/react';
import { useMemo, useRef, useState } from 'react';
import type { StationRef } from '../core/journey.ts';
import { MAX_VIDEO_NAME, type VideoName } from '../core/video.ts';
import { credits } from '../scene/credits.ts';
import { LOOKS, lookFor } from '../scene/looks.ts';
import type { VideoLeg, VideoProject } from '../scene/project.ts';
import type { FailureCode } from './api.ts';
import { CreditsPanel } from './CreditsPanel.tsx';
import { ExportPanel } from './ExportPanel.tsx';
import { failureMessage, failureTitle } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { usePreview } from './use-preview.ts';
import { useSettled } from './use-settled.ts';
import { useVideoExport } from './use-video-export.ts';
import type { VideoOptionsState } from './use-video-options.ts';
import { VideoPreview } from './VideoPreview.tsx';
import { nameError } from './video-text.ts';

const FROM_ID = 'video-from';
const TO_ID = 'video-to';
const CHOICES_ID = 'video-choices';

interface Props {
  legs: VideoLeg[];
  videoOptions: VideoOptionsState;
}

export function VideoEditor({ legs, videoOptions }: Props) {
  const { options, change, failure, retry } = videoOptions;
  const start = legs.at(0)?.leg.calls.at(0)?.station;
  const end = legs.at(-1)?.leg.calls.at(-1)?.station;
  // What is typed, also when it cannot be a name.
  const [from, setFrom] = useState(options.from?.name ?? start?.name ?? '');
  const [to, setTo] = useState(options.to?.name ?? end?.name ?? '');
  const look = lookFor(options.look);
  const fromError = nameError(from);
  const toError = nameError(to);
  const isValid = !fromError && !toError;

  const [fromName, toName] = [from.trim(), to.trim()];
  const project = useMemo<VideoProject>(
    () => ({ legs, from: fromName, to: toName, look }),
    [legs, fromName, toName, look],
  );
  const previewProject = useSettled(project, isValid);

  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = usePreview(canvas, previewProject);
  const { state, start: startExport, cancel } = useVideoExport();
  const focusAfterRender = useFocusAfterRender();
  const isExporting = state.status === 'working';

  function changeFrom(text: string) {
    setFrom(text);
    if (text.trim().length <= MAX_VIDEO_NAME) change({ from: changedName(text, start) });
  }

  function changeTo(text: string) {
    setTo(text);
    if (text.trim().length <= MAX_VIDEO_NAME) change({ to: changedName(text, end) });
  }

  function saveAgain() {
    retry();
    // The button is gone until the answer.
    focusAfterRender(CHOICES_ID);
  }

  function exportVideo() {
    if (!isValid) return document.getElementById(fromError ? FROM_ID : TO_ID)?.focus();
    preview.pause();
    startExport(project);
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
      <Column id={CHOICES_ID} tabIndex={-1} sm={4} md={8} lg={5} className="page-section">
        <Stack gap={7}>
          {failure && <NotSaved code={failure} onRetry={saveAgain} />}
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
          <RadioButtonGroup
            legendText="Look"
            name="video-look"
            orientation="vertical"
            valueSelected={look}
            onChange={(value) => change({ look: String(value) })}
            disabled={isExporting}
          >
            {Object.entries(LOOKS).map(([id, { label }]) => (
              <RadioButton key={id} id={`video-look-${id}`} value={id} labelText={label} />
            ))}
          </RadioButtonGroup>
          <ExportPanel state={state} onExport={exportVideo} onCancel={cancel} />
          <CreditsPanel text={credits(project)} />
        </Stack>
      </Column>
    </>
  );
}

function NotSaved({ code, onRetry }: { code: FailureCode; onRetry: () => void }) {
  const failure = { step: 'save-video', code } as const;
  return (
    <Stack gap={5}>
      <InlineNotification
        className="notification"
        kind="error"
        role="alert"
        title={failureTitle(failure)}
        subtitle={failureMessage(failure, [])}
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

/** Undefined for the name of the station itself. An empty field means the same: it is how to get that name back. */
function changedName(text: string, station: StationRef | undefined): VideoName | undefined {
  const name = text.trim();
  return station && name && name !== station.name ? { name, stationId: station.id } : undefined;
}
