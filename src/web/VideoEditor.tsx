import { FormGroup, TextInput } from '@carbon/react';
import { useMemo, useRef, useState } from 'react';
import type { StationRef } from '../core/journey.ts';
import type { VideoName, VideoText } from '../core/video.ts';
import { lookFor, routeColourFor, withLook } from '../scene/looks.ts';
import type { VideoLeg, VideoProject } from '../scene/project.ts';
import { ExportPanel } from './ExportPanel.tsx';
import { exportChoiceOf } from './export-choice.ts';
import { LengthChoice } from './LengthChoice.tsx';
import { LookChoice } from './LookChoice.tsx';
import { RouteColourChoice } from './RouteColourChoice.tsx';
import { TextsChoice } from './TextsChoice.tsx';
import { useExportSupport } from './use-export-support.ts';
import { usePreview } from './use-preview.ts';
import { useSettled } from './use-settled.ts';
import { useStillImage } from './use-still-image.ts';
import type { VideoExport } from './use-video-export.ts';
import { useVideoFormat } from './use-video-format.ts';
import type { VideoOptionsState } from './use-video-options.ts';
import { VideoPreview } from './VideoPreview.tsx';
import { changedName, nameError } from './video-text.ts';

const FROM_ID = 'video-from';
const TO_ID = 'video-to';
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
  const { options, change } = videoOptions;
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
  const isExporting = state.status === 'working';

  function changeFrom(text: string) {
    setFrom(text);
    change({ from: changedName(text, start, options.from) });
  }

  function changeTo(text: string) {
    setTo(text);
    change({ to: changedName(text, end, options.to) });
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
        <div className="video-choices">
          <FormGroup legendText="Names in the title">
            <div className="name-fields">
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
            </div>
          </FormGroup>
          <LookChoice
            legend="Map look"
            name="video-look"
            look={look}
            onChange={(next) => change(withLook({ look, routeColour }, next))}
            disabled={isExporting}
          />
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
        </div>
      </div>
      <div className="journey-page__main journey-page__main--video">
        <VideoPreview
          canvas={canvas}
          preview={preview}
          description={`The video, from ${previewProject.from} to ${previewProject.to}`}
          isLocked={isExporting}
        />
        <ExportPanel
          project={project}
          state={state}
          choice={exportChoice}
          support={exportSupport}
          stillImage={stillImage.state}
          hasPreview={preview.status === 'ready'}
          onChoose={change}
          onExport={exportVideo}
          onCancel={cancel}
          onSaveImage={saveStillImage}
        />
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
