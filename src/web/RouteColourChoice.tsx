import { RadioButton, RadioButtonGroup } from '@carbon/react';
import { LOOKS, type LookId, type RouteColourId, routeColoursOf } from '../scene/looks.ts';

/** For the colour of the look, which is saved as no colour at all. */
const FROM_LOOK = 'look';

interface Props {
  look: LookId;
  /** Missing for the colour of the look. */
  colour: RouteColourId | undefined;
  onChange: (colour: RouteColourId | undefined) => void;
  isDisabled: boolean;
}

export function RouteColourChoice({ look, colour, onChange, isDisabled }: Props) {
  const { label, route, routeLabel } = LOOKS[look];
  const choices = [
    { id: FROM_LOOK, label: `${routeLabel}, as in ${label}`, route },
    ...routeColoursOf(look).map(([id, other]) => ({ id, ...other })),
  ];
  return (
    <RadioButtonGroup
      legendText="Colour of the route"
      name="video-route-colour"
      orientation="vertical"
      valueSelected={colour ?? FROM_LOOK}
      onChange={(value) => onChange(value === FROM_LOOK ? undefined : (value as RouteColourId))}
      disabled={isDisabled}
    >
      {choices.map((choice) => (
        <RadioButton
          key={choice.id}
          id={`video-route-colour-${choice.id}`}
          value={choice.id}
          labelText={
            <span className="colour-choice">
              {/* A colour of the video, not of the page. */}
              <span className="colour-choice__swatch" style={{ backgroundColor: choice.route }} />
              {choice.label}
            </span>
          }
        />
      ))}
    </RadioButtonGroup>
  );
}
