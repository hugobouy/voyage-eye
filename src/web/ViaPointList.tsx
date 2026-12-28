import { TrashCan } from '@carbon/icons-react';
import { Button, ContainedList, ContainedListItem, Stack } from '@carbon/react';
import type { Call, Mode } from '../core/journey.ts';
import type { ViaPoint } from '../core/path.ts';
import { describeViaPoint } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';

const HEADING_ID = 'via-points';

interface Props {
  mode: Mode;
  /** "leg 2 (Bus 9)", when the journey has several. */
  legName: string | undefined;
  calls: Call[];
  via: ViaPoint[];
  onRemove: (index: number) => void;
}

/** How to correct the line of the selected leg, then the via points that do. */
export function ViaPointList({ mode, legName, calls, via, onRemove }: Props) {
  const focusAfterRender = useFocusAfterRender();

  function remove(index: number) {
    onRemove(index);
    const neighbour = Math.min(index, via.length - 2);
    focusAfterRender(neighbour >= 0 ? removeButtonId(neighbour) : HEADING_ID);
  }

  return (
    <Stack gap={via.length > 0 ? 3 : 1}>
      <h3 id={HEADING_ID} className="journey-heading" tabIndex={-1}>
        {via.length > 0
          ? `Via points${legName ? ` of ${legName}` : ''}`
          : `Not the right line${legName ? ` for ${legName}` : ''}?`}
      </h3>
      {via.length === 0 && (
        <p className="journey-line secondary-text">
          {mode === 'rail'
            ? 'Zoom in and click the railway your train took. The route then passes there.'
            : 'Click the map on the way you went. The line then passes there.'}
        </p>
      )}
      {via.length > 0 && (
        <ContainedList aria-labelledby={HEADING_ID}>
          {via.map((point, index) => {
            const label = describeViaPoint(calls, point, index);
            return (
              <ContainedListItem
                // biome-ignore lint/suspicious/noArrayIndexKey: a via point is known by its number, and a row has no state
                key={index}
                action={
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
                }
              >
                {label}
              </ContainedListItem>
            );
          })}
        </ContainedList>
      )}
    </Stack>
  );
}

function removeButtonId(index: number): string {
  return `remove-via-${index}`;
}
