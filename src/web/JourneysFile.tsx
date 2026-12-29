import { Button, InlineNotification } from '@carbon/react';
import { type ChangeEvent, useRef, useState } from 'react';
import { addJourneysFromFile, getJourneysFile } from './api.ts';
import { download } from './export-file.ts';
import { localDate } from './journey-text.ts';
import { describeAdded, describeFailure, describeSaved, type FileResult } from './journeys-file-text.ts';

/** Saves all journeys to a file, and adds back those of a file. For the settings. `onAdded` is called when there are new ones. */
export function JourneysFile({ onAdded }: { onAdded: () => void }) {
  const [result, setResult] = useState<FileResult | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const isWorking = useRef(false);

  /** One at a time. The message before disappears first, so that the same one is announced again. */
  async function run(step: 'save' | 'add', work: () => Promise<FileResult>) {
    if (isWorking.current) return;
    isWorking.current = true;
    setResult(null);
    setResult(await work().catch((error) => describeFailure(step, error)));
    isWorking.current = false;
  }

  async function save(): Promise<FileResult> {
    const file = await getJourneysFile();
    const name = `voyage-eye-journeys-${localDate(new Date())}.json`;
    if (file.journeys.length > 0) download(new Blob([JSON.stringify(file)], { type: 'application/json' }), name);
    return describeSaved(file.journeys.length, name);
  }

  function addFrom({ target }: ChangeEvent<HTMLInputElement>) {
    const file = target.files?.[0];
    if (!file) return;
    run('add', async () => {
      const counts = await addJourneysFromFile(file);
      if (counts.added > 0) onAdded();
      return describeAdded(counts);
    });
    // Otherwise choosing the same file again would do nothing.
    target.value = '';
  }

  return (
    <fieldset className="choice journeys-file" aria-describedby="journeys-file-help">
      <legend className="choice__legend">Backup of your journeys</legend>
      <div className="journeys-file__buttons">
        <Button kind="tertiary" size="md" onClick={() => run('save', save)}>
          Save to a file
        </Button>
        <Button kind="tertiary" size="md" onClick={() => input.current?.click()}>
          Add from a file
        </Button>
      </div>
      {/* Opened by the button, which has the look and the focus of the others. */}
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="File of journeys"
        hidden
        onChange={addFrom}
      />
      <p id="journeys-file-help" className="helper-text choice__help">
        The file has all your journeys, but not the timetables. Add it here again, or on another computer: the journeys
        you already have do not change.
      </p>
      {result && (
        <InlineNotification
          className="notification"
          kind={result.kind}
          role={result.kind === 'error' ? 'alert' : 'status'}
          title={result.title}
          subtitle={result.text}
          lowContrast
          hideCloseButton
        />
      )}
    </fieldset>
  );
}
