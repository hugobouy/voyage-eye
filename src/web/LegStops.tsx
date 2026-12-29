import { Button } from '@carbon/react';
import { useState } from 'react';
import type { Call } from '../core/journey.ts';

/** With more stops than this, those in the middle are folded. */
const MAX_IN_SIGHT = 4;

/** The stops of a leg on a line, which has the colour of the route. */
export function LegStops({ calls }: { calls: Call[] }) {
  const [isUnfolded, setIsUnfolded] = useState(false);
  const [first, ...others] = calls;
  const last = others.pop();
  const isFolded = calls.length > MAX_IN_SIGHT && !isUnfolded;
  return (
    <ol className="leg-stops">
      {first && <li className="leg-stops__end">{first.station.name}</li>}
      {calls.length > MAX_IN_SIGHT && (
        <li className="leg-stops__fold">
          <Button kind="ghost" size="sm" aria-expanded={isUnfolded} onClick={() => setIsUnfolded(!isUnfolded)}>
            {isUnfolded ? 'Fewer stops' : `${others.length} more stops`}
          </Button>
        </li>
      )}
      {!isFolded &&
        // biome-ignore lint/suspicious/noArrayIndexKey: a train can stop twice at a station, and a row has no state
        others.map(({ station }, index) => <li key={index}>{station.name}</li>)}
      {last && <li className="leg-stops__end">{last.station.name}</li>}
    </ol>
  );
}
