import { Button } from '@carbon/react';
import { useState } from 'react';
import { SettingsDialog } from './SettingsDialog.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { COVERAGE_ADDRESS, useAddress, useIsCoverageOpen } from './use-open-journey.ts';

const SETTINGS_ID = 'open-settings';

/** On every page. */
export function TopBar({ onJourneysAdded }: { onJourneysAdded: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const isCoverageOpen = useIsCoverageOpen();
  const focusAfterRender = useFocusAfterRender();

  // "Back" can open another page, or the question whether to stop an export, which would be behind the panel. It closes in
  // the same render: nothing behind an open panel can receive the focus.
  const address = useAddress();
  const [lastAddress, setLastAddress] = useState(address);
  if (address !== lastAddress) {
    setLastAddress(address);
    setIsOpen(false);
  }

  return (
    <header className="top-bar">
      <h1>
        {/* Any address that is not a journey shows the list of journeys. */}
        <a href="#journeys" className="top-bar__logo">
          <span className="cds--visually-hidden">Voyage Eye</span>
        </a>
      </h1>
      <div className="top-bar__actions">
        <Button kind="ghost" size="md" href={COVERAGE_ADDRESS} aria-current={isCoverageOpen ? 'page' : undefined}>
          What is covered
        </Button>
        <Button id={SETTINGS_ID} kind="ghost" size="md" onClick={() => setIsOpen(true)}>
          Settings
        </Button>
      </div>
      <SettingsDialog
        isOpen={isOpen}
        onJourneysAdded={onJourneysAdded}
        onClose={() => {
          setIsOpen(false);
          // After Escape the browser has already given the focus back, and this comes later: it may have moved on.
          // But Safari does not focus a button that is clicked, so there it has nothing to give it back to.
          const { activeElement, body } = document;
          if (activeElement === body || activeElement?.closest('dialog')) focusAfterRender(SETTINGS_ID);
        }}
      />
    </header>
  );
}
