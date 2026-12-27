import { Column, FormGroup, RadioButton, RadioButtonGroup, Stack, TextInput } from '@carbon/react';
import { useMemo, useRef, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import type { Path } from '../core/path.ts';
import { credits } from '../scene/credits.ts';
import { DEFAULT_LOOK, LOOKS, type LookId } from '../scene/looks.ts';
import type { VideoProject } from '../scene/project.ts';
import { CreditsPanel } from './CreditsPanel.tsx';
import { ExportPanel } from './ExportPanel.tsx';
import { usePreview } from './use-preview.ts';
import { useSettled } from './use-settled.ts';
import { useVideoExport } from './use-video-export.ts';
import { VideoPreview } from './VideoPreview.tsx';
import { nameError } from './video-text.ts';

const FROM_ID = 'video-from';
const TO_ID = 'video-to';

export function VideoEditor({ journey, path }: { journey: SavedJourney; path: Path }) {
  const [from, setFrom] = useState(journey.calls.at(0)?.station.name ?? '');
  const [to, setTo] = useState(journey.calls.at(-1)?.station.name ?? '');
  const [look, setLook] = useState<LookId>(DEFAULT_LOOK);
  const fromError = nameError(from);
  const toError = nameError(to);
  const isValid = !fromError && !toError;

  const [fromName, toName] = [from.trim(), to.trim()];
  const project = useMemo<VideoProject>(
    () => ({ journey, path, from: fromName, to: toName, look }),
    [journey, path, fromName, toName, look],
  );
  const previewProject = useSettled(project, isValid);

  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = usePreview(canvas, previewProject);
  const { state, start, cancel } = useVideoExport();
  const isExporting = state.status === 'working';

  function exportVideo() {
    if (!isValid) return document.getElementById(fromError ? FROM_ID : TO_ID)?.focus();
    preview.pause();
    start(project);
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
          <FormGroup legendText="Names in the title">
            <Stack gap={5}>
              <p className="helper-text">Shorter names are easier to read, such as “Paris”.</p>
              <TextInput
                id={FROM_ID}
                labelText="From"
                autoComplete="off"
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                invalid={Boolean(fromError)}
                invalidText={fromError}
                disabled={isExporting}
              />
              <TextInput
                id={TO_ID}
                labelText="To"
                autoComplete="off"
                value={to}
                onChange={(event) => setTo(event.target.value)}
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
            onChange={(value) => setLook(value as LookId)}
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
