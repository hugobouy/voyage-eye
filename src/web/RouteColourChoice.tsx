import { LOOKS, type LookId, type RouteColourId, routeColoursOf } from '../scene/looks.ts';
import { Choice } from './Choice.tsx';

/** For the colour of the look, which is saved as no colour at all. */
const FROM_LOOK = 'look';

interface Props {
  look: LookId;
  /** Missing for the colour of the look. */
  colour: RouteColourId | undefined;
  onChange: (colour: RouteColourId | undefined) => void;
  disabled: boolean;
}

export function RouteColourChoice({ look, colour, onChange, disabled }: Props) {
  const { label, route, routeLabel } = LOOKS[look];
  const choices: { id: RouteColourId | typeof FROM_LOOK; label: string; route: string }[] = [
    { id: FROM_LOOK, label: `${routeLabel}, as in ${label}`, route },
    ...routeColoursOf(look).map(([id, other]) => ({ id, label: other.label, route: other.route })),
  ];
  const value = colour ?? FROM_LOOK;
  return (
    <Choice
      kind="swatches"
      legend="Route colour"
      detail={choices.find(({ id }) => id === value)?.label}
      name="video-route-colour"
      value={value}
      options={choices.map((choice) => ({
        id: choice.id,
        title: choice.label,
        content: (
          <>
            {/* A colour of the video, not of the page. */}
            <span className="choice__swatch" style={{ backgroundColor: choice.route }} />
            <span className="cds--visually-hidden">{choice.label}</span>
          </>
        ),
      }))}
      onChange={(id) => onChange(id === FROM_LOOK ? undefined : id)}
      disabled={disabled}
    />
  );
}
