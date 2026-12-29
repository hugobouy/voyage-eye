import { Layers } from '@carbon/icons-react';
import { Button, Link } from '@carbon/react';
import { type FocusEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import type { LookId } from '../scene/looks.ts';
import { LookChoice } from './LookChoice.tsx';

interface Props {
  look: LookId;
  /** Missing while the look cannot be changed. */
  onChange: ((look: LookId) => void) | undefined;
}

/** A button on the map that opens the five looks. Its parent is the map: a click there only closes the choice. */
export function MapLook({ look, onChange }: Props) {
  const [wantsOpen, setIsOpen] = useState(false);
  const isOpen = wantsOpen && onChange !== undefined;
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!isOpen) return;
    panel.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
    // Outside the map. The focus goes where the user clicked.
    const closeOutside = ({ target }: PointerEvent) => {
      if (target instanceof Node && !root.current?.contains(target)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [isOpen]);

  function close() {
    setIsOpen(false);
    button.current?.focus();
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key !== 'Escape' || !isOpen) return;
    event.stopPropagation();
    close();
  }

  function handleBlur({ relatedTarget }: FocusEvent) {
    if (relatedTarget && !root.current?.contains(relatedTarget)) setIsOpen(false);
  }

  return (
    // With a tabIndex, a click between two choices keeps the focus in here, and does not close them.
    // biome-ignore lint/a11y/noStaticElementInteractions: it only listens to what happens inside
    <div ref={root} className="map-look" tabIndex={-1} onKeyDown={handleKey} onBlur={handleBlur}>
      {/* Over the map, or the click that closes the choice would also add a via point. */}
      {isOpen && <div className="map-look__backdrop" onClick={close} aria-hidden />}
      <div className="map-look__parts">
        <Button
          ref={button}
          className="map-look__button"
          kind="tertiary"
          size="md"
          renderIcon={Layers}
          disabled={!onChange}
          aria-expanded={isOpen}
          aria-controls={isOpen ? panelId : undefined}
          onClick={() => setIsOpen(!isOpen)}
        >
          Map look
        </Button>
        {isOpen && (
          <div ref={panel} id={panelId} className="map-look__panel">
            <LookChoice legend="Look of the map and of the video" name="map-look" look={look} onChange={onChange} />
            <p className="helper-text">
              Saved with the journey. Small maps:{' '}
              <Link href="https://www.openstreetmap.org/copyright" inline size="sm">
                © OpenStreetMap contributors
              </Link>
              ,{' '}
              <Link href="https://openmaptiles.org/" inline size="sm">
                © OpenMapTiles
              </Link>
              ,{' '}
              <Link href="https://openfreemap.org/" inline size="sm">
                OpenFreeMap
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
