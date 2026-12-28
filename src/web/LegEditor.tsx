import { Button } from '@carbon/react';
import { useEffect, useRef } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { formatDate, type TextFormat } from '../core/format.ts';
import type { SaveTarget } from './api.ts';
import { describeRoute, endDate } from './journey-text.ts';
import { LegForms } from './LegForms.tsx';
import { useFormat } from './use-settings.ts';

const HEADING_ID = 'leg-editor';

interface Props {
  target: Exclude<SaveTarget, { kind: 'new-journey' }>;
  onSaved: (journey: SavedJourney) => void;
  onCancel: () => void;
}

/** The two forms, to add a leg to a journey or to change one. */
export function LegEditor({ target, onSaved, onCancel }: Props) {
  const saveLock = useRef(false);
  const format = useFormat();
  // The button that opened it is gone, and has lost the focus.
  useEffect(() => document.getElementById(HEADING_ID)?.focus(), []);

  return (
    <section aria-labelledby={HEADING_ID} className="leg-editor">
      <div>
        <div className="leg-editor__header">
          <h3 id={HEADING_ID} className="journey-heading" tabIndex={-1}>
            {target.kind === 'change' ? `Change ${target.leg.serviceName}` : 'Add a leg'}
          </h3>
          <Button kind="tertiary" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
        <p className="journey-line">{describeTarget(target, format)}</p>
      </div>
      <LegForms
        id="leg"
        target={target}
        saveLock={saveLock}
        label={target.kind === 'change' ? 'Ways to change the leg' : 'Ways to add a leg'}
        onSaved={onSaved}
      />
    </section>
  );
}

function describeTarget(target: Props['target'], format: TextFormat): string {
  if (target.kind === 'change') return `${formatDate(target.leg.serviceDate, format)}, ${describeRoute(target.leg)}`;
  const { previous } = target;
  return `The journey so far ends at ${previous.calls.at(-1)?.station.name}, on ${formatDate(endDate(previous), format)}.`;
}
