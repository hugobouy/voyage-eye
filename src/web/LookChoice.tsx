import { LOOKS, type LookId } from '../scene/looks.ts';
import { Choice } from './Choice.tsx';
import atlas from './map-looks/atlas.webp';
import blueprint from './map-looks/blueprint.webp';
import countryside from './map-looks/countryside.webp';
import night from './map-looks/night.webp';
import paper from './map-looks/paper.webp';

// Made by scripts/map-looks.mjs. Their sources must be named near them: MapLook.tsx does, and so does the preview.
const PICTURES: Record<LookId, string> = { atlas, countryside, night, paper, blueprint };
const LOOK_IDS = Object.keys(LOOKS) as LookId[];

interface Props {
  legend: string;
  name: string;
  look: LookId;
  onChange: (look: LookId) => void;
  disabled?: boolean;
}

/** The five looks, as small maps. */
export function LookChoice({ look, ...others }: Props) {
  return (
    <Choice
      {...others}
      kind="pictures"
      value={look}
      options={LOOK_IDS.map((id) => ({
        id,
        content: (
          <>
            <img src={PICTURES[id]} alt="" width={120} height={72} />
            <span>{LOOKS[id].label}</span>
          </>
        ),
      }))}
    />
  );
}
