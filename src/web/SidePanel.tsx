import { Close } from '@carbon/icons-react';
import { Button } from '@carbon/react';
import { type KeyboardEvent, type ReactNode, useId, useLayoutEffect, useRef } from 'react';

interface Props {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  /** Stays on the page while the panel is closed, to keep what was typed. */
  children: ReactNode;
}

/**
 * A panel over the right side of the page. Carbon has none that is stable. This is the browser's own dialog: while it is
 * open nothing behind it can be reached, Escape closes it, and the focus then goes back to where it was.
 */
export function SidePanel({ title, isOpen, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();

  // Before the effects that move the focus: nothing on the page can receive it as long as the panel is open.
  useLayoutEffect(() => {
    if (!isOpen) return dialog.current?.close();
    dialog.current?.showModal();
    // Otherwise the button that closes the panel has it.
    heading.current?.focus();
  }, [isOpen]);

  return (
    <dialog
      ref={dialog}
      className="side-panel"
      aria-labelledby={headingId}
      onClose={onClose}
      onKeyDownCapture={handleEscape}
    >
      <div className="side-panel__header">
        <h2 id={headingId} ref={heading} className="section-heading" tabIndex={-1}>
          {title}
        </h2>
        <Button kind="ghost" size="md" renderIcon={Close} onClick={onClose}>
          Close
        </Button>
      </div>
      {children}
    </dialog>
  );
}

/** With a list of stations open, Escape only closes the list. Otherwise it closes the panel, and the field keeps its text. */
function handleEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  const hasOpenList = event.target instanceof Element && event.target.getAttribute('aria-expanded') === 'true';
  if (hasOpenList) event.preventDefault();
  else event.stopPropagation();
}
