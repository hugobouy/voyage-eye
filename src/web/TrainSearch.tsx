import { Button, Form, InlineLoading, InlineNotification, TextInput } from '@carbon/react';
import { type FormEvent, useState } from 'react';
import type { FailureCode, SaveTarget } from './api.ts';
import { CoverageLink } from './CoverageView.tsx';
import {
  emptyTrainForm,
  type FormErrors,
  firstWrongField,
  type StationEntry,
  stationLabel,
  type TrainForm,
  trainFormAfter,
  trainFormOf,
  updateStation,
  validateTrainForm,
} from './journey-form.ts';
import { localDate } from './journey-text.ts';
import type { LegFormProps } from './LegForms.tsx';
import { StationField } from './StationField.tsx';
import { TrainResults } from './TrainResults.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useTrainSearch } from './use-train-search.ts';

interface Props extends LegFormProps {
  deletedIds: ReadonlySet<string> | undefined;
  onEnterByHand: () => void;
}

export function TrainSearch({ id, target, saveLock, deletedIds, onSaved, onEnterByHand }: Props) {
  const [form, setForm] = useState(() => startForm(target));
  const dateId = `${id}-train-date`;
  const [errors, setErrors] = useState<FormErrors>({});
  const { state, start } = useTrainSearch();
  const focusAfterRender = useFocusAfterRender();

  function changeDate(serviceDate: string) {
    setForm((current) => ({ ...current, serviceDate }));
    setErrors(({ serviceDate: _, ...others }) => others);
  }

  function changeStation(key: string, change: Omit<StationEntry, 'key'>) {
    setForm((current) => updateStation(current, key, change));
    setErrors(({ [key]: _, ...others }) => others);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateTrainForm(form, localDate(new Date()));
    setErrors(found);
    const wrong = firstWrongField(form, found);
    if (wrong) return focusAfterRender(wrong === 'serviceDate' ? dateId : wrong);

    const from = form.stations.at(0)?.station;
    const to = form.stations.at(-1)?.station;
    if (!from || !to) return;
    const field = await start({ query: { date: form.serviceDate, from: from.id, to: to.id }, from, to });
    // A saved leg can have a station that is not in the list. It is filled in, but trains cannot be searched there.
    const unknown = field === 'from' ? form.stations.at(0) : field === 'to' ? form.stations.at(-1) : undefined;
    if (unknown) setErrors({ [unknown.key]: 'This station is not in the station list. Choose another one nearby.' });
  }

  return (
    <div className="form-parts">
      <Form noValidate onSubmit={submit} aria-label="Find a train">
        <div className="form-parts">
          <p className="note">
            Trains can be found in France, Spain, Italy and on Eurostar. Enter other journeys by hand. Countries and
            dates: <CoverageLink />
          </p>
          <TextInput
            id={dateId}
            type="date"
            labelText="Date of departure"
            value={form.serviceDate}
            onChange={(event) => changeDate(event.target.value)}
            invalid={Boolean(errors.serviceDate)}
            invalidText={errors.serviceDate}
          />
          {form.stations.map((entry, index) => (
            <StationField
              key={entry.key}
              entry={entry}
              label={stationLabel(form, index)}
              error={errors[entry.key]}
              onChange={(change) => changeStation(entry.key, change)}
            />
          ))}
          <Button className="wide-button" type="submit">
            Find trains
          </Button>
        </div>
      </Form>
      {state.status === 'searching' && <InlineLoading description="Reading the timetables…" />}
      {state.status === 'failed' && (
        <InlineNotification
          className="notification"
          kind="error"
          role="alert"
          title="Trains not searched"
          subtitle={failureMessage(state.code)}
          lowContrast
          hideCloseButton
        />
      )}
      {state.status === 'done' && (
        <TrainResults
          // Another answer starts afresh: nothing of it is saved yet.
          key={Object.values(state.search.query).join(' ')}
          headingId={`${id}-trains-found`}
          target={target}
          saveLock={saveLock}
          search={state.search}
          result={state.result}
          deletedIds={deletedIds}
          onSaved={onSaved}
          onEnterByHand={onEnterByHand}
        />
      )}
    </div>
  );
}

function startForm(target: SaveTarget): TrainForm {
  switch (target.kind) {
    case 'new-journey':
      return emptyTrainForm();
    case 'new-leg':
      return trainFormAfter(target.previous);
    case 'change':
      return trainFormOf(target.leg);
  }
}

function failureMessage(code: FailureCode): string {
  switch (code) {
    case 'unreachable':
      return 'Cannot reach the local server. Check that Voyage Eye is still running, then search again.';
    case 'stations-unavailable':
      return 'The station list could not be downloaded. Check your internet connection, then search again.';
    case 'forbidden':
      return 'Open this page at 127.0.0.1, with the same port, and try again.';
    case 'invalid-request':
      return 'The local server did not accept this search. Check the date and the stations.';
    case 'not-found':
      return 'The local server is of another version than this page. Restart Voyage Eye.';
    default:
      return 'Something went wrong in the local server. Its log has the details.';
  }
}
