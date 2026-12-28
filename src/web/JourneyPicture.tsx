import type { SavedJourney } from '../core/api.ts';
import { lookFor, lookOf, routeColourFor } from '../scene/looks.ts';
import { PICTURE, sketchLegs } from './journey-sketch.ts';

/** The route of a journey in the colours of its video. Hidden from screen readers: the text next to it says as much. */
export function JourneyPicture({ journey }: { journey: SavedJourney }) {
  const id = lookFor(journey.video?.look);
  const look = lookOf({ look: id, routeColour: routeColourFor(id, journey.video?.routeColour) });
  return (
    <svg
      className="journey-tile__picture"
      viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
      // Its border changes the proportions a little. The land must still reach the edges.
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <rect width="100%" height="100%" fill={look.land} />
      <g fill="none" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        {sketchLegs(journey).map(({ id, points, kind }) => (
          <polyline
            key={id}
            points={points}
            stroke={kind === 'unknown' ? look.routeAhead : look.route}
            // Close to the dashes of the video, for a line of this width.
            strokeDasharray={kind === 'dashed' ? '2 9' : undefined}
          />
        ))}
      </g>
    </svg>
  );
}
