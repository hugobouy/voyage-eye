import { Button } from '@carbon/react';
import { useEffect, useRef } from 'react';
import { PAGE_HEADING_ID } from './JourneyPage.tsx';
import { openVideo } from './use-open-journey.ts';

interface Props {
  journeyId: string;
  /** Every route is found and saved. */
  isReady: boolean;
  isBackFromVideo: boolean;
}

export function CreateVideoButton({ journeyId, isReady, isBackFromVideo }: Props) {
  const button = useRef<HTMLButtonElement>(null);

  // The button cannot have the focus before the route is found. By then the user may have gone elsewhere.
  useEffect(() => {
    const isWaiting = document.activeElement?.id === PAGE_HEADING_ID;
    if (isBackFromVideo && isReady && isWaiting) button.current?.focus();
  }, [isBackFromVideo, isReady]);

  return (
    <Button ref={button} size="md" disabled={!isReady} onClick={() => openVideo(journeyId)}>
      Create video
    </Button>
  );
}
