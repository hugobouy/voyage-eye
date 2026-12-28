import { Button, InlineNotification, Stack } from '@carbon/react';
import type { FailureCode } from './api.ts';
import { failureMessage, failureTitle } from './route-text.ts';
import { useFormat } from './use-settings.ts';

/** The choices for the video could not be saved. Said on the tab that is open, since the look can be chosen on both. */
export function ChoicesNotSaved({ code, onRetry }: { code: FailureCode; onRetry: () => void }) {
  const format = useFormat();
  const failure = { step: 'save-video', code } as const;
  return (
    <Stack gap={5}>
      <InlineNotification
        className="notification"
        kind="error"
        role="alert"
        title={failureTitle(failure)}
        subtitle={failureMessage(failure, [], format)}
        lowContrast
        hideCloseButton
      />
      {code !== 'not-found' && (
        <Button kind="tertiary" size="md" onClick={onRetry}>
          Try again
        </Button>
      )}
    </Stack>
  );
}
