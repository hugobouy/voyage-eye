import { useEffect, useRef, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { routeName } from './journey-text.ts';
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
  const [announcement, setAnnouncement] = useState('');
  // A form keeps the function it was given when saving started, and the panel may be closed since.
  const isStillOpen = useRef(isOpen);
  useEffect(() => {
    isStillOpen.current = isOpen;
  }, [isOpen]);

  function finish(journey: SavedJourney) {
    onSaved();
    if (isStillOpen.current) openJourney(journey.id);
    // The user is doing something else.
    else setAnnouncement(`${routeName(journey)} saved.`);
  }

  return (
    <>
      <SidePanel title="Add a journey" isOpen={isOpen} onClose={onClose}>
        <LegForms
          id="journey"
          target={NEW_JOURNEY}
          deletedIds={deletedIds}
          label="Ways to add a journey"
          onSaved={finish}
        />
      </SidePanel>
      <p role="status" className="cds--visually-hidden">
        {announcement}
      </p>
    </>
  );
}
