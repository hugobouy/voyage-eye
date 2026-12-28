import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { LOOKS, type LookId } from '../scene/looks.ts';

interface Props {
  look: LookId;
  onChange: (look: LookId) => void;
  isDisabled: boolean;
}

export function LookChoice({ look, onChange, isDisabled }: Props) {
  return (
    <RadioButtonGroup
      legendText="Look"
      name="video-look"
      orientation="vertical"
      valueSelected={look}
      onChange={(value) => onChange(value as LookId)}
      disabled={isDisabled}
    >
      {Object.entries(LOOKS).map(([id, { label }]) => (
        <RadioButton key={id} id={`video-look-${id}`} value={id} labelText={label} />
      ))}
    </RadioButtonGroup>
  );
}
