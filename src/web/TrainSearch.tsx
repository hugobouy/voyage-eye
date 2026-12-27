import { Button, Form, InlineLoading, InlineNotification, Stack, TextInput } from '@carbon/react';
import { type FormEvent, useState } from 'react';
import type { FailureCode } from './api.ts';
import {
  emptyTrainForm,
  type FormErrors,
  firstWrongField,
  type StationEntry,
  stationLabel,
  updateStation,
  validateTrainForm,
} from './journey-form.ts';
import { localDate } from './journey-text.ts';
import { StationField } from './StationField.tsx';
import { TrainResults } from './TrainResults.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useTrainSearch } from './use-train-search.ts';

/** The other form has a field "serviceDate" too, and ids are unique on a page. */
const DATE_ID = 'train-date';

interface Props {
  deletedIds: ReadonlySet<string>;
  onSaved: () => void;
  onEnterByHand: () => void;
}

export function TrainSearch({ deletedIds, onSaved, onEnterByHand }: Props) {
  const [form, setForm] = useState(emptyTrainForm);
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

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validateTrainForm(form, localDate(new Date()));
    setErrors(found);
    const wrong = firstWrongField(form, found);
    if (wrong) return focusAfterRender(wrong === 'serviceDate' ? DATE_ID : wrong);

    const from = form.stations.at(0)?.station;
    const to = form.stations.at(-1)?.station;
    if (from && to) start({ query: { date: form.serviceDate, from: from.id, to: to.id }, from, to });
  }

  return (
    <Stack gap={7}>
      <Form noValidate onSubmit={submit} aria-label="Find a train">
        <Stack gap={7}>
          <TextInput
            id={DATE_ID}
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
          <Button type="submit">Find trains</Button>
        </Stack>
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
          search={state.search}
          result={state.result}
          deletedIds={deletedIds}
          onSaved={onSaved}
          onEnterByHand={onEnterByHand}
        />
      )}
    </Stack>
  );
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
