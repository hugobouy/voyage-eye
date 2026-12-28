import { Button, Form, InlineNotification, RadioButton, RadioButtonGroup, Stack, TextInput } from '@carbon/react';
import { type FormEvent, useRef, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import type { TextFormat } from '../core/format.ts';
import { MODES, type Mode } from '../core/journey.ts';
import { MAX_LEGS } from '../core/legs.ts';
import { ApiFailure, type FailureCode, failureCode, type SaveTarget, saveByHand } from './api.ts';
import {
  changeMode,
  emptyForm,
  errorsFromServer,
  type JourneyForm as FormContent,
  type FormErrors,
  firstWrongField,
  formAfter,
  formOf,
  MAX_TEXT,
  toNewLeg,
  validate,
} from './journey-form.ts';
import { describeDates, journeyName, localDate } from './journey-text.ts';
import type { LegFormProps } from './LegForms.tsx';
import { describeLostVia } from './leg-text.ts';
import { MODE_TEXTS } from './mode-text.ts';
import { StationList } from './StationList.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useFormat } from './use-settings.ts';

/** Saving a journey does not look for its route, so it never gives the two errors about routes. */
type SaveFailureCode = Exclude<FailureCode, 'path-not-found' | 'rail-network-unavailable'>;

const failureMessages: Record<SaveFailureCode, string> = {
  'invalid-request': 'The local server did not accept what you entered. Check it.',
  forbidden: 'Open this page at 127.0.0.1, with the same port, and try again.',
  'not-found': 'The local server is of another version than this page. Restart Voyage Eye.',
  conflict: `A journey has at most ${MAX_LEGS} legs.`,
  'stations-unavailable': 'The station list could not be downloaded. Check your internet connection, then save again.',
  internal: 'Something went wrong in the local server. Its log has the details.',
  unreachable: 'Cannot reach the local server. Check that Voyage Eye is still running, then save again.',
};

const LEG_GONE = 'This journey, or this leg of it, no longer exists. It may have been deleted in another tab.';

type Outcome = { kind: 'saved'; journey: SavedJourney } | { kind: 'failed'; message: string } | null;

export const dateFieldId = (id: string): string => `${id}-serviceDate`;

/** A new journey, one more leg, or the change of a leg, entered by hand. */
export function JourneyForm({ id, target, saveLock: sharedLock, onSaved }: LegFormProps) {
  const [form, setForm] = useState(() => startForm(target));
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  // Locks at once, unlike the state above: a second submit before the next render would save the journey twice.
  const ownLock = useRef(false);
  const saveLock = sharedLock ?? ownLock;
  const [outcome, setOutcome] = useState<Outcome>(null);
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();
  const texts = MODE_TEXTS[form.mode];
  const isJourney = target.kind === 'new-journey';
  const changed = target.kind === 'change' ? target.leg : undefined;
  const { mode, stationIds } = toNewLeg(form);
  const lostVia = changed && describeLostVia(changed, changed.via.length, { mode, stationIds });

  /** Changes the form, and removes the messages of the fields that changed. */
  function change(update: (form: FormContent) => FormContent) {
    setForm(update);
    setErrors((current) => withoutCorrected(current, form, update(form)));
  }

  function showErrors(found: FormErrors) {
    setErrors(found);
    const field = firstWrongField(form, found);
    // Stations have their own ids already.
    if (field) focusAfterRender(field in form ? `${id}-${field}` : field);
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
      const saved = await saveByHand(toNewLeg(form), target);
      if (isJourney) {
        const nextForm = emptyForm();
        // Keep what was typed while the journey was being saved.
        setForm((current) => (current === form ? nextForm : current));
        setOutcome({ kind: 'saved', journey: saved });
      }
      onSaved(saved);
    } catch (error) {
      const refused = error instanceof ApiFailure ? errorsFromServer(form, error.field) : {};
      showErrors(refused);
      if (Object.keys(refused).length === 0) {
        const code = failureCode(error) as SaveFailureCode;
        setOutcome({ kind: 'failed', message: code === 'not-found' && !isJourney ? LEG_GONE : failureMessages[code] });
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
          name={`${id}-mode`}
          valueSelected={form.mode}
          onChange={(value) => change((current) => changeMode(current, value as Mode))}
        >
          {MODES.map((mode) => (
            <RadioButton key={mode} id={`${id}-mode-${mode}`} value={mode} labelText={MODE_TEXTS[mode].label} />
          ))}
        </RadioButtonGroup>
        <TextInput
          id={dateFieldId(id)}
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
          id={`${id}-serviceName`}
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
          id={`${id}-operator`}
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
        <StationList addButtonId={`${id}-add-stop`} form={form} errors={errors} onChange={change} />
        {lostVia && (
          <InlineNotification
            className="notification"
            kind="warning"
            role="status"
            title="Via points"
            subtitle={lostVia}
            lowContrast
            hideCloseButton
          />
        )}
        {changed?.provenance.kind === 'scheduled' && (
          <p className="helper-text">
            If you save this form, the leg will say “Entered by hand”: its planned times and its timetable are not kept.
          </p>
        )}
        {outcome && (
          <InlineNotification
            className="notification"
            kind={outcome.kind === 'saved' ? 'success' : 'error'}
            role={outcome.kind === 'saved' ? 'status' : 'alert'}
            title={outcome.kind === 'saved' ? 'Journey saved' : `${isJourney ? 'Journey' : 'Leg'} not saved`}
            subtitle={outcome.kind === 'saved' ? describeSaved(outcome.journey, format) : outcome.message}
            lowContrast
            onCloseButtonClick={() => {
              setOutcome(null);
              focusAfterRender(`${id}-save`);
            }}
          />
        )}
        <Button id={`${id}-save`} type="submit" aria-disabled={isSaving}>
          {isSaving ? 'Saving…' : isJourney ? 'Save journey' : 'Save leg'}
        </Button>
      </Stack>
    </Form>
  );
}

function startForm(target: SaveTarget): FormContent {
  switch (target.kind) {
    case 'new-journey':
      return emptyForm();
    case 'new-leg':
      return formAfter(target.previous);
    case 'change':
      return formOf(target.leg);
  }
}

function describeSaved(journey: SavedJourney, format: TextFormat): string {
  return `${journeyName(journey)}, ${describeDates(journey, format)}.`;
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
