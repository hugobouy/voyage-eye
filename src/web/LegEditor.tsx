import { Button } from '@carbon/react';
import { useEffect, useRef } from 'react';
import type { SavedJourney } from '../core/api.ts';
import type { SaveTarget } from './api.ts';
import { describeRoute, endDate, formatDate } from './journey-text.ts';
import { LegForms } from './LegForms.tsx';

const HEADING_ID = 'leg-editor';

interface Props {
  target: Exclude<SaveTarget, { kind: 'new-journey' }>;
  onSaved: (journey: SavedJourney) => void;
  onCancel: () => void;
}

/** The two forms, to add a leg to a journey or to change one. */
export function LegEditor({ target, onSaved, onCancel }: Props) {
  const saveLock = useRef(false);
  // The button that opened it is gone, and has lost the focus.
  useEffect(() => document.getElementById(HEADING_ID)?.focus(), []);

  return (
    <section aria-labelledby={HEADING_ID}>
      <h3 id={HEADING_ID} className="section-heading" tabIndex={-1}>
        {target.kind === 'change' ? `Change ${target.leg.serviceName}` : 'Add a leg'}
      </h3>
      <p className="journey-line">{describeTarget(target)}</p>
      <Button kind="ghost" size="md" onClick={onCancel}>
        Cancel
      </Button>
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

function describeTarget(target: Props['target']): string {
  if (target.kind === 'change') return `${formatDate(target.leg.serviceDate)}, ${describeRoute(target.leg)}`;
  const { previous } = target;
  return `The journey so far ends at ${previous.calls.at(-1)?.station.name}, on ${formatDate(endDate(previous))}.`;
}
