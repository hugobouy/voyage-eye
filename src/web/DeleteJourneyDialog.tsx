import type { SavedJourney } from '../core/api.ts';
import { deleteJourney, failureCode } from './api.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { describeDates, describeLegs, describeRoute, journeyName } from './journey-text.ts';
import { useFormat } from './use-settings.ts';

interface Props {
  journey: SavedJourney;
  onCancel: () => void;
  onDeleted: () => void;
}

export function DeleteJourneyDialog({ journey, onCancel, onDeleted }: Props) {
  const format = useFormat();
  const [first, ...others] = journey.legs;

  async function remove() {
    try {
      await deleteJourney(journey.id);
    } catch (error) {
      // Already gone, for example deleted in another tab.
      if (failureCode(error) !== 'not-found') throw error;
    }
    onDeleted();
  }

  return (
    <ConfirmDialog
      heading="Delete this journey?"
      action="Delete"
      actionRunning="Deleting…"
      failureTitle="Journey not deleted"
      onConfirm={remove}
      onCancel={onCancel}
    >
      {journeyName(journey)}, {describeDates(journey, format)},{' '}
      {first && others.length === 0 ? describeRoute(first) : describeLegs(journey)}. This cannot be undone.
    </ConfirmDialog>
  );
}
