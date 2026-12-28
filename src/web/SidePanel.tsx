import { Button } from '@carbon/react';
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useId,
  useLayoutEffect,
  useRef,
} from 'react';

interface Props {
  title: string;
  isOpen: boolean;
  /** While true, the user cannot close the panel, nor leave it by a link. */
  closeLock?: RefObject<boolean>;
  /** A selector for what receives the focus when the panel opens, instead of its title. */
  focusOn?: string;
  onClose: () => void;
  /** Stays on the page while the panel is closed, to keep what was typed. */
  children: ReactNode;
}

/**
 * A panel over the right side of the page. Carbon has none that is stable. This is the browser's own dialog: while it is
 * open nothing behind it can be reached, Escape closes it, and the focus then goes back to where it was.
 */
export function SidePanel({ title, isOpen, closeLock, focusOn, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();

  // Before the effects that move the focus: nothing on the page can receive it as long as the panel is open.
  useLayoutEffect(() => {
    if (!isOpen) return dialog.current?.close();
    dialog.current?.showModal();
    // Otherwise the button that closes the panel has it.
    const first = focusOn && dialog.current?.querySelector<HTMLElement>(focusOn);
    (first || heading.current)?.focus();
  }, [isOpen, focusOn]);

  function handleEscape(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    // With a list of stations open, Escape only closes the list.
    const hasOpenList = event.target instanceof Element && event.target.getAttribute('aria-expanded') === 'true';
    if (hasOpenList || closeLock?.current) event.preventDefault();
    // Otherwise the field would lose its text.
    if (!hasOpenList) event.stopPropagation();
  }

  function handleClick(event: MouseEvent) {
    if (closeLock?.current && event.target instanceof Element && event.target.closest('a')) event.preventDefault();
  }

  return (
    <dialog
      ref={dialog}
      className="side-panel"
      aria-labelledby={headingId}
      // Escape again, when nothing inside has the focus.
      onCancel={(event) => closeLock?.current && event.preventDefault()}
      // Also comes after the page itself closed the panel.
      onClose={() => isOpen && onClose()}
      onClickCapture={handleClick}
      onKeyDownCapture={handleEscape}
    >
      <div className="side-panel__header">
        <h2 id={headingId} ref={heading} className="section-heading" tabIndex={-1}>
          {title}
        </h2>
        <Button kind="tertiary" size="md" onClick={() => closeLock?.current || onClose()}>
          Close
        </Button>
      </div>
      {children}
    </dialog>
  );
}
