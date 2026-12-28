import { firstLeg } from '../core/journey.ts';
import { JourneyPage } from './JourneyPage.tsx';
import { RouteEditor } from './RouteEditor.tsx';
import { closeJourney } from './use-open-journey.ts';

interface Props {
  id: string;
  /** The user comes back from the video, and expects to be on the button that opened it. */
  isBackFromVideo: boolean;
}

export function RouteView({ id, isBackFromVideo }: Props) {
  return (
    <JourneyPage id={id} title="Route" backLabel="Back to journeys" onBack={closeJourney}>
      {(journey) => <RouteEditor journeyId={id} leg={firstLeg(journey)} isBackFromVideo={isBackFromVideo} />}
    </JourneyPage>
  );
}
