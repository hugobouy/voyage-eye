import { Button } from '@carbon/react';
import { useState } from 'react';
import { SettingsDialog } from './SettingsDialog.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';

const SETTINGS_ID = 'open-settings';

/** On every page. */
export function TopBar() {
  const [isOpen, setIsOpen] = useState(false);
  const focusAfterRender = useFocusAfterRender();
  return (
    <header className="top-bar">
      <h1>
        {/* Any address that is not a journey shows the list of journeys. */}
        <a href="#journeys" className="top-bar__logo">
          <span className="cds--visually-hidden">Voyage Eye</span>
        </a>
      </h1>
      <Button id={SETTINGS_ID} className="top-bar__settings" kind="ghost" size="md" onClick={() => setIsOpen(true)}>
        Settings
      </Button>
      {isOpen && (
        <SettingsDialog
          onClose={() => {
            setIsOpen(false);
            focusAfterRender(SETTINGS_ID);
          }}
        />
      )}
    </header>
  );
}
