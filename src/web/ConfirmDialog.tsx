import { InlineNotification, Modal, Stack } from '@carbon/react';
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';

interface Props {
  heading: string;
  /** The button that does it, and what it says meanwhile. */
  action: string;
  actionRunning: string;
  /** For example "Journey not deleted". */
  failureTitle: string;
  children: ReactNode;
  /** Does it. When it fails, the dialog says so and stays open. */
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

/** Asks before something is deleted for good. */
export function ConfirmDialog(props: Props) {
  const { heading, action, actionRunning, failureTitle, children, onConfirm, onCancel } = props;
  const [isRunning, setIsRunning] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  // "Back" can hide the tab or page this dialog is in. Left open, it would still keep what is shown instead from scrolling,
  // and be there again later.
  const cancel = useEffectEvent(onCancel);
  useEffect(() => {
    const leave = () => cancel();
    window.addEventListener('hashchange', leave);
    return () => window.removeEventListener('hashchange', leave);
  }, []);

  async function confirm() {
    if (isRunning) return;
    setIsRunning(true);
    setHasFailed(false);
    try {
      await onConfirm();
    } catch {
      setHasFailed(true);
      setIsRunning(false);
    }
  }

  return (
    <Modal
      open
      danger
      size="sm"
      modalHeading={heading}
      // Not Carbon's `loadingStatus`: it disables the button, which would lose the focus when the deletion fails.
      primaryButtonText={isRunning ? actionRunning : action}
      secondaryButtonText="Cancel"
      onRequestClose={onCancel}
      onRequestSubmit={confirm}
    >
      <Stack gap={5}>
        <p>{children}</p>
        {hasFailed && (
          <InlineNotification
            className="notification"
            kind="error"
            role="alert"
            title={failureTitle}
            subtitle="The local server did not do it. Check that Voyage Eye is still running, then try again."
            lowContrast
            hideCloseButton
          />
        )}
      </Stack>
    </Modal>
  );
}
