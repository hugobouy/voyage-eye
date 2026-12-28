import { Modal, RadioButton, RadioButtonGroup, Stack } from '@carbon/react';
import { SETTING_LABELS, type Settings } from './settings.ts';
import { changeSettings, useSettings } from './use-settings.ts';

/** Each choice applies at once, so there is nothing to save. */
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { settings, isKept } = useSettings();
  const { theme, format } = settings;
  return (
    <Modal
      open
      passiveModal
      size="sm"
      modalHeading="Settings"
      // Otherwise "Close" has the focus, and the first Escape only hides its tooltip.
      selectorPrimaryFocus="input:checked"
      onRequestClose={onClose}
    >
      <Stack gap={6}>
        <Choice
          name="theme"
          title="Appearance"
          labels={SETTING_LABELS.theme}
          value={theme}
          onChange={(value: Settings['theme']) => changeSettings({ theme: value })}
        />
        <Choice
          name="date"
          title="Dates"
          labels={SETTING_LABELS.date}
          value={format.date}
          help="In the app, in videos and in their credits. Fields where you enter a date follow the language of your browser, not this setting."
          onChange={(date: Settings['format']['date']) => changeSettings({ format: { ...format, date } })}
        />
        <Choice
          name="distance"
          title="Distances"
          labels={SETTING_LABELS.distance}
          value={format.distance}
          help="In the app, in videos and in their credits."
          onChange={(distance: Settings['format']['distance']) => changeSettings({ format: { ...format, distance } })}
        />
        <p role="status" className="helper-text">
          {!isKept && 'This browser does not let the page save your settings. They will be lost when you close it.'}
        </p>
      </Stack>
    </Modal>
  );
}

interface ChoiceProps<Option extends string> {
  name: string;
  title: string;
  labels: Record<Option, string>;
  value: Option;
  help?: string;
  onChange: (value: Option) => void;
}

function Choice<Option extends string>({ name, title, labels, value, help, onChange }: ChoiceProps<Option>) {
  return (
    <RadioButtonGroup
      legendText={title}
      name={`setting-${name}`}
      orientation="vertical"
      valueSelected={value}
      helperText={help}
      onChange={(chosen) => onChange(chosen as Option)}
    >
      {Object.entries<string>(labels).map(([option, label]) => (
        <RadioButton key={option} id={`setting-${name}-${option}`} value={option} labelText={label} />
      ))}
    </RadioButtonGroup>
  );
}
