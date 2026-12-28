import { Add, ArrowDown, ArrowUp, TrashCan } from '@carbon/icons-react';
import { Button, FormGroup, Stack } from '@carbon/react';
import { useState } from 'react';
import {
  addStop,
  canAddStop,
  canMoveStop,
  type FormErrors,
  type JourneyForm,
  moveStop,
  removeStop,
  type StationEntry,
  stationLabel,
  updateStation,
} from './journey-form.ts';
import { MODE_TEXTS } from './mode-text.ts';
import { StationField } from './StationField.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';

interface Props {
  /** Of the button to add a stop. */
  addButtonId: string;
  form: JourneyForm;
  errors: FormErrors;
  onChange: (change: (form: JourneyForm) => JourneyForm) => void;
}

/** Departure, stops and arrival, in travel order. */
export function StationList({ addButtonId, form, errors, onChange }: Props) {
  const [announcement, setAnnouncement] = useState('');
  const focusAfterRender = useFocusAfterRender();
  const texts = MODE_TEXTS[form.mode];
  const lastIndex = form.stations.length - 1;

  function add() {
    const added = addStop(form);
    onChange(() => added.form);
    setAnnouncement(`Stop ${lastIndex} added.`);
    focusAfterRender(added.key);
  }

  function move(entry: StationEntry, index: number, by: -1 | 1) {
    const moved = moveStop(form, index, by);
    onChange(() => moved);
    setAnnouncement(`${entry.station?.name ?? 'Stop'} is now stop ${index + by} of ${lastIndex - 1}.`);
    // At the end of the list the button used is disabled and would lose the focus.
    const next = canMoveStop(moved, index + by, by) ? by : -by;
    focusAfterRender(moveButtonId(entry.key, next));
  }

  function remove(index: number) {
    const remaining = removeStop(form, index);
    onChange(() => remaining);
    setAnnouncement(`${stationLabel(form, index, form.mode)} removed.`);
    const isStillAStop = index < remaining.stations.length - 1;
    const following = remaining.stations[index];
    focusAfterRender(isStillAStop && following ? removeButtonId(following.key) : addButtonId);
  }

  return (
    <FormGroup legendText={texts.places}>
      <Stack gap="1.25rem">
        <p className="helper-text">{texts.placesHelp}</p>
        {form.stations.map((entry, index) => {
          const label = stationLabel(form, index, form.mode);
          const isStop = index > 0 && index < lastIndex;
          return (
            <div key={entry.key}>
              {index === lastIndex && canAddStop(form) && (
                <Button
                  id={addButtonId}
                  className="add-stop wide-button"
                  kind="tertiary"
                  size="md"
                  renderIcon={Add}
                  onClick={add}
                >
                  Add a stop
                </Button>
              )}
              <div className="station-row">
                <div className="station-row__field">
                  <StationField
                    mode={form.mode}
                    entry={entry}
                    label={label}
                    error={errors[entry.key]}
                    onChange={(change) => onChange((current) => updateStation(current, entry.key, change))}
                  />
                </div>
                {isStop && (
                  <div className="station-row__actions">
                    <Button
                      id={moveButtonId(entry.key, -1)}
                      kind="ghost"
                      size="md"
                      hasIconOnly
                      renderIcon={ArrowUp}
                      iconDescription={`Move ${label.toLowerCase()} up`}
                      disabled={!canMoveStop(form, index, -1)}
                      onClick={() => move(entry, index, -1)}
                    />
                    <Button
                      id={moveButtonId(entry.key, 1)}
                      kind="ghost"
                      size="md"
                      hasIconOnly
                      renderIcon={ArrowDown}
                      iconDescription={`Move ${label.toLowerCase()} down`}
                      disabled={!canMoveStop(form, index, 1)}
                      onClick={() => move(entry, index, 1)}
                    />
                    <Button
                      id={removeButtonId(entry.key)}
                      kind="ghost"
                      size="md"
                      hasIconOnly
                      renderIcon={TrashCan}
                      iconDescription={`Remove ${label.toLowerCase()}`}
                      tooltipAlignment="end"
                      onClick={() => remove(index)}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </Stack>
      <p role="status" className="cds--visually-hidden">
        {announcement}
      </p>
    </FormGroup>
  );
}

function moveButtonId(key: string, by: number): string {
  return `${key}-${by < 0 ? 'up' : 'down'}`;
}

function removeButtonId(key: string): string {
  return `${key}-remove`;
}
