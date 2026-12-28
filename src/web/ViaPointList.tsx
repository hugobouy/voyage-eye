import { TrashCan } from '@carbon/icons-react';
import { Button } from '@carbon/react';
import type { Call, Mode } from '../core/journey.ts';
import type { ViaPoint } from '../core/path.ts';
import { describeViaPoint, NEAR_RAILWAY } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import { useFormat } from './use-settings.ts';
import { MAX_VIA_POINTS } from './via-points.ts';

const HEADING_ID = 'via-points';

interface Props {
  mode: Mode;
  /** "leg 2 (Bus 9)", when the journey has several. Seen from its place in the card, so only for screen readers. */
  legName: string | undefined;
  calls: Call[];
  via: ViaPoint[];
  onRemove: (index: number) => void;
}

/** In the card of the selected leg: its via points, or how to correct its line with one. */
export function ViaPointList({ mode, legName, calls, via, onRemove }: Props) {
  const focusAfterRender = useFocusAfterRender();
  const format = useFormat();
  const hasSome = via.length > 0;

  function remove(index: number) {
    onRemove(index);
    const neighbour = Math.min(index, via.length - 2);
    focusAfterRender(neighbour >= 0 ? removeButtonId(neighbour) : HEADING_ID);
  }

  return (
    <div className="via-points">
      <h5 id={HEADING_ID} className="via-points__heading" tabIndex={-1}>
        {hasSome ? 'Via points' : 'Not the right line?'}
        {legName && <span className="cds--visually-hidden">{` ${hasSome ? 'of' : 'For'} ${legName}`}</span>}
      </h5>
      {hasSome ? (
        <ol aria-labelledby={HEADING_ID}>
          {via.map((point, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a via point is known by its number, and a row has no state
            <li key={index} className="via-points__row">
              <span className="via-points__number" aria-hidden>
                {index + 1}
              </span>
              <span className="via-points__text">{describeViaPoint(calls, point, index)}</span>
              <Button
                id={removeButtonId(index)}
                kind="ghost"
                size="sm"
                hasIconOnly
                renderIcon={TrashCan}
                iconDescription={`Remove via point ${index + 1}`}
                tooltipAlignment="end"
                onClick={() => remove(index)}
              />
            </li>
          ))}
        </ol>
      ) : (
        <p className="helper-text">
          {mode === 'rail'
            ? 'Zoom in and click the railway your train took. The route then passes there.'
            : 'Click the map on the way you went. The line then passes there.'}
        </p>
      )}
      {/* The map says it too, where it has room for it. */}
      <p className="helper-text via-points__more">
        {mode === 'rail' &&
          `“Add at the map centre” works once you are close: a via point must be within ${NEAR_RAILWAY[format.distance]} of a railway. `}
        Drag a via point to move it. The arrow keys move the map.{' '}
        {via.length >= MAX_VIA_POINTS && `This route has ${MAX_VIA_POINTS}, the most it can have.`}
      </p>
    </div>
  );
}

function removeButtonId(index: number): string {
  return `remove-via-${index}`;
}
