import { Button, Form, InlineNotification, RadioButton, RadioButtonGroup, Stack, TextInput } from '@carbon/react';
import { type FormEvent, useRef, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { firstLeg, MODES, type Mode } from '../core/journey.ts';
import { ApiFailure, type FailureCode, failureCode, saveJourney } from './api.ts';
import {
  changeMode,
  emptyForm,
  errorsFromServer,
  type JourneyForm as FormContent,
  type FormErrors,
  firstWrongField,
  MAX_TEXT,
  toNewJourney,
  validate,
} from './journey-form.ts';
import { formatDate, localDate } from './journey-text.ts';
import { MODE_TEXTS } from './mode-text.ts';
import { StationList } from './StationList.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';

/** Saving a journey does not look for its route, so it never gives the two errors about routes. */
type SaveFailureCode = Exclude<FailureCode, 'path-not-found' | 'rail-network-unavailable'>;

const failureMessages: Record<SaveFailureCode, string> = {
  'invalid-request': 'The local server did not accept this journey. Check what you entered.',
  forbidden: 'Open this page at 127.0.0.1, with the same port, and try again.',
  'not-found': 'The local server is of another version than this page. Restart Voyage Eye.',
  'stations-unavailable': 'The station list could not be downloaded. Check your internet connection, then save again.',
  internal: 'Something went wrong in the local server. Its log has the details.',
  unreachable: 'Cannot reach the local server. Check that Voyage Eye is still running, then save again.',
};

type Outcome = { kind: 'saved' | 'failed'; message: string } | null;

export function JourneyForm({ onSaved }: { onSaved: () => void }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  // Locks at once, unlike the state above: a second submit before the next render would save the journey twice.
  const saveLock = useRef(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const focusAfterRender = useFocusAfterRender();
  const texts = MODE_TEXTS[form.mode];

  /** Changes the form, and removes the messages of the fields that changed. */
  function change(update: (form: FormContent) => FormContent) {
    setForm(update);
    setErrors((current) => withoutCorrected(current, form, update(form)));
  }

  function showErrors(found: FormErrors) {
    setErrors(found);
    const field = firstWrongField(form, found);
    if (field) focusAfterRender(field);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saveLock.current) return;
    setOutcome(null);

    const found = validate(form, localDate(new Date()));
    showErrors(found);
    if (Object.keys(found).length > 0) return;

    saveLock.current = true;
    setIsSaving(true);
    try {
      const saved = await saveJourney(toNewJourney(form));
      const nextForm = emptyForm();
      // Keep what was typed while the journey was being saved.
      setForm((current) => (current === form ? nextForm : current));
      setOutcome({ kind: 'saved', message: describeSaved(saved) });
      onSaved();
    } catch (error) {
      const refused = error instanceof ApiFailure ? errorsFromServer(form, error.field) : {};
      showErrors(refused);
      if (Object.keys(refused).length === 0) {
        setOutcome({ kind: 'failed', message: failureMessages[failureCode(error) as SaveFailureCode] });
      }
    } finally {
      saveLock.current = false;
      setIsSaving(false);
    }
  }

  return (
    <Form noValidate onSubmit={submit} aria-label="Enter by hand">
      <Stack gap={7}>
        <RadioButtonGroup
          legendText="Type of transport"
          name="mode"
          valueSelected={form.mode}
          onChange={(value) => change((current) => changeMode(current, value as Mode))}
        >
          {MODES.map((mode) => (
            <RadioButton key={mode} id={`mode-${mode}`} value={mode} labelText={MODE_TEXTS[mode].label} />
          ))}
        </RadioButtonGroup>
        <TextInput
          id="serviceDate"
          type="date"
          labelText="Date of departure"
          value={form.serviceDate}
          onChange={(event) => {
            const serviceDate = event.target.value;
            change((current) => ({ ...current, serviceDate }));
          }}
          invalid={Boolean(errors.serviceDate)}
          invalidText={errors.serviceDate}
        />
        <TextInput
          id="serviceName"
          labelText={texts.serviceLabel}
          maxLength={MAX_TEXT}
          helperText={texts.serviceHelp}
          autoComplete="off"
          value={form.serviceName}
          onChange={(event) => {
            const serviceName = event.target.value;
            change((current) => ({ ...current, serviceName }));
          }}
          invalid={Boolean(errors.serviceName)}
          invalidText={errors.serviceName}
        />
        <TextInput
          id="operator"
          labelText="Operator (optional)"
          maxLength={MAX_TEXT}
          helperText={texts.operatorHelp}
          autoComplete="off"
          value={form.operator}
          onChange={(event) => {
            const operator = event.target.value;
            change((current) => ({ ...current, operator }));
          }}
          invalid={Boolean(errors.operator)}
          invalidText={errors.operator}
        />
        <StationList form={form} errors={errors} onChange={change} />
        {outcome && (
          <InlineNotification
            className="notification"
            kind={outcome.kind === 'saved' ? 'success' : 'error'}
            role={outcome.kind === 'saved' ? 'status' : 'alert'}
            title={outcome.kind === 'saved' ? 'Journey saved' : 'Journey not saved'}
            subtitle={outcome.message}
            lowContrast
            onCloseButtonClick={() => {
              setOutcome(null);
              focusAfterRender('save-journey');
            }}
          />
        )}
        <Button id="save-journey" type="submit" aria-disabled={isSaving}>
          {isSaving ? 'Saving…' : 'Save journey'}
        </Button>
      </Stack>
    </Form>
  );
}

function describeSaved(journey: SavedJourney): string {
  const { serviceName, serviceDate } = firstLeg(journey);
  return `${serviceName}, ${formatDate(serviceDate)}.`;
}

function withoutCorrected(errors: FormErrors, before: FormContent, after: FormContent): FormErrors {
  // The messages name a train, a ferry or a bus.
  if (before.mode !== after.mode) return {};
  const remaining = { ...errors };
  for (const field of ['serviceDate', 'serviceName', 'operator'] as const) {
    if (before[field] !== after[field]) delete remaining[field];
  }
  for (const entry of before.stations) {
    if (!after.stations.includes(entry)) delete remaining[entry.key];
  }
  return remaining;
}
