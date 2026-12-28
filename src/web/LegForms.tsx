import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react';
import { type RefObject, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import type { SaveTarget } from './api.ts';
import { dateFieldId, JourneyForm } from './JourneyForm.tsx';
import { TrainSearch } from './TrainSearch.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';

const HAND_TAB = 1;

export interface LegFormProps {
  /** Starts the ids of the fields. The forms can be on the page twice: hidden for a new journey, and shown for a leg. */
  id: string;
  target: SaveTarget;
  /** True while something is being saved, when only one thing may be: a second save would add a second leg. */
  saveLock?: RefObject<boolean>;
  onSaved: (journey: SavedJourney) => void;
}

interface Props extends LegFormProps {
  /** Journeys deleted since the page was opened: their trains can be saved again. */
  deletedIds?: ReadonlySet<string>;
  label: string;
}

/** The two ways to enter a leg. Both forms stay on the page, to keep what was typed in them. */
export function LegForms({ deletedIds, label, ...form }: Props) {
  const { id, target } = form;
  // A timetable cannot be corrected, so a train from one is searched again.
  const startsByHand = target.kind === 'change' && target.leg.provenance.kind === 'manual';
  const [tab, setTab] = useState(startsByHand ? HAND_TAB : 0);
  const focusAfterRender = useFocusAfterRender();

  function enterByHand() {
    setTab(HAND_TAB);
    // The field after the type of transport, which is a train already.
    focusAfterRender(dateFieldId(id));
  }

  return (
    <Tabs selectedIndex={tab} onChange={({ selectedIndex }) => setTab(selectedIndex)}>
      <TabList aria-label={label}>
        <Tab>Find a train</Tab>
        <Tab>Enter by hand</Tab>
      </TabList>
      <TabPanels>
        <TabPanel className="add-journey__panel">
          <TrainSearch {...form} deletedIds={deletedIds} onEnterByHand={enterByHand} />
        </TabPanel>
        <TabPanel className="add-journey__panel">
          <JourneyForm {...form} />
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}
