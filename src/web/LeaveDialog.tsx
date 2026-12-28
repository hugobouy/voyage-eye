import { Modal } from '@carbon/react';

interface Props {
  onStay: () => void;
  onLeave: () => void;
}

/** Asks before leaving a journey whose video is being exported. */
export function LeaveDialog({ onStay, onLeave }: Props) {
  return (
    <Modal
      open
      danger
      size="sm"
      modalHeading="Stop the export?"
      primaryButtonText="Stop and leave"
      secondaryButtonText="Stay"
      onRequestClose={onStay}
      onRequestSubmit={onLeave}
    >
      <p>The video of this journey is still being exported. Leaving the journey stops it, and no file is saved.</p>
    </Modal>
  );
}
