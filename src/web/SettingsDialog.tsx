import { Choice } from './Choice.tsx';
import { JourneysFile } from './JourneysFile.tsx';
import { SidePanel } from './SidePanel.tsx';
import { SETTING_LABELS } from './settings.ts';
import { changeSettings, useSettings } from './use-settings.ts';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onJourneysAdded: () => void;
}

/** Each choice applies at once, so there is nothing to save. */
export function SettingsDialog({ isOpen, onClose, onJourneysAdded }: Props) {
  const { settings, isKept } = useSettings();
  const { theme, format } = settings;
  return (
    <SidePanel title="Settings" isOpen={isOpen} focusOn="input:checked" onClose={onClose}>
      <div className="form-parts">
        <Choice
          kind="segments"
          legend="Dates"
          name="setting-date"
          value={format.date}
          options={optionsOf(SETTING_LABELS.date)}
          help="In the app, in videos and in their credits. Fields where you enter a date follow the language of your browser, not this setting."
          onChange={(date) => changeSettings({ format: { ...format, date } })}
        />
        <Choice
          kind="segments"
          legend="Distances"
          name="setting-distance"
          value={format.distance}
          options={optionsOf(SETTING_LABELS.distance)}
          help="In the app, in videos and in their credits."
          onChange={(distance) => changeSettings({ format: { ...format, distance } })}
        />
        <Choice
          kind="segments"
          legend="Appearance"
          name="setting-theme"
          value={theme}
          options={optionsOf(SETTING_LABELS.theme)}
          help="System is the appearance of your computer, also when it changes."
          onChange={(value) => changeSettings({ theme: value })}
        />
        <p role="status" className="helper-text">
          {!isKept && 'This browser does not let the page save your settings. They will be lost when you close it.'}
        </p>
        <JourneysFile onAdded={onJourneysAdded} />
      </div>
    </SidePanel>
  );
}

function optionsOf<Id extends string>(labels: Record<Id, string>) {
  return (Object.keys(labels) as Id[]).map((id) => ({ id, content: labels[id] }));
}
