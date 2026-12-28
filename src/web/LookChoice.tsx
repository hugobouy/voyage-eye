import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { LOOKS, type LookId } from '../scene/looks.ts';

interface Props {
  look: LookId;
  onChange: (look: LookId) => void;
  disabled: boolean;
}

export function LookChoice({ look, onChange, disabled }: Props) {
  return (
    <RadioButtonGroup
      legendText="Look"
      name="video-look"
      orientation="vertical"
      valueSelected={look}
      onChange={(value) => onChange(value as LookId)}
      disabled={disabled}
    >
      {Object.entries(LOOKS).map(([id, { label }]) => (
        <RadioButton key={id} id={`video-look-${id}`} value={id} labelText={label} />
      ))}
    </RadioButtonGroup>
  );
}
