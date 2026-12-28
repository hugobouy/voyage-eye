import { useRef } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { LegForms } from './LegForms.tsx';
import { SidePanel } from './SidePanel.tsx';
import { openJourney } from './use-open-journey.ts';

const NEW_JOURNEY = { kind: 'new-journey' } as const;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  deletedIds: ReadonlySet<string>;
  onSaved: () => void;
}

/** The two ways to add a journey, which starts with one leg. Opens the journey once it is saved. */
export function AddJourney({ isOpen, onClose, deletedIds, onSaved }: Props) {
  const saveLock = useRef(false);

  function finish(journey: SavedJourney) {
    onSaved();
    openJourney(journey.id);
  }

  return (
    // The panel stays open while saving: the user then sees a failure, and is never taken away later from something else.
    <SidePanel title="Add a journey" isOpen={isOpen} closeLock={saveLock} onClose={onClose}>
      <LegForms
        id="journey"
        target={NEW_JOURNEY}
        saveLock={saveLock}
        deletedIds={deletedIds}
        label="Ways to add a journey"
        onSaved={finish}
      />
    </SidePanel>
  );
}
