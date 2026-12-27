import { TrashCan } from '@carbon/icons-react';
import { Button, ContainedList, ContainedListItem, Stack } from '@carbon/react';
import type { Call } from '../core/journey.ts';
import type { ViaPoint } from '../core/path.ts';
import { describeViaPoint } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';

const HEADING_ID = 'via-points';

interface Props {
  calls: Call[];
  via: ViaPoint[];
  onRemove: (index: number) => void;
}

export function ViaPointList({ calls, via, onRemove }: Props) {
  const focusAfterRender = useFocusAfterRender();

  function remove(index: number) {
    onRemove(index);
    const neighbour = Math.min(index, via.length - 2);
    focusAfterRender(neighbour >= 0 ? removeButtonId(neighbour) : HEADING_ID);
  }

  return (
    <Stack gap={5}>
      <h3 id={HEADING_ID} className="journey-heading" tabIndex={-1}>
        Via points
      </h3>
      {via.length === 0 && <p>None. Add one where the line does not follow the way the train went.</p>}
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
