import { InlineNotification, Modal, Stack } from '@carbon/react';
import { useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import { firstLeg } from '../core/journey.ts';
import { deleteJourney, failureCode } from './api.ts';
import { describeRoute, formatDate } from './journey-text.ts';

interface Props {
  journey: SavedJourney;
  onCancel: () => void;
  onDeleted: () => void;
}

export function DeleteJourneyDialog({ journey, onCancel, onDeleted }: Props) {
  const leg = firstLeg(journey);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  async function confirm() {
    if (isDeleting) return;
    setIsDeleting(true);
    setHasFailed(false);
    try {
      await deleteJourney(journey.id);
      onDeleted();
    } catch (error) {
      // Already gone, for example deleted in another tab.
      if (failureCode(error) === 'not-found') return onDeleted();
      setHasFailed(true);
      setIsDeleting(false);
    }
  }

  return (
    <Modal
      open
      danger
      size="sm"
      modalHeading="Delete this journey?"
      // Not Carbon's `loadingStatus`: it disables the button, which would lose the focus when the deletion fails.
      primaryButtonText={isDeleting ? 'Deleting…' : 'Delete'}
      secondaryButtonText="Cancel"
      onRequestClose={onCancel}
      onRequestSubmit={confirm}
    >
      <Stack gap={5}>
        <p>
          {leg.serviceName}, {formatDate(leg.serviceDate)}, {describeRoute(leg)}. This cannot be undone.
        </p>
        {hasFailed && (
          <InlineNotification
            className="notification"
            kind="error"
            role="alert"
            title="Journey not deleted"
            subtitle="The local server did not do it. Check that Voyage Eye is still running, then try again."
            lowContrast
            hideCloseButton
          />
        )}
      </Stack>
    </Modal>
  );
}
