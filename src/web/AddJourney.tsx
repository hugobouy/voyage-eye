import { Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react';
import { useState } from 'react';
import { JourneyForm } from './JourneyForm.tsx';
import { TrainSearch } from './TrainSearch.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';

const HAND_TAB = 1;
/** In the form to enter a journey by hand, the field after the type of transport, which is a train already. */
const FIRST_FIELD_ID = 'serviceDate';

/** The two ways to add a journey. Both forms stay on the page, to keep what was typed in them. */
export function AddJourney({ deletedIds, onSaved }: { deletedIds: ReadonlySet<string>; onSaved: () => void }) {
  const [tab, setTab] = useState(0);
  const focusAfterRender = useFocusAfterRender();

  function enterByHand() {
    setTab(HAND_TAB);
    focusAfterRender(FIRST_FIELD_ID);
  }

  return (
    <section aria-labelledby="add-journey">
      <h2 id="add-journey" className="section-heading">
        Add a journey
      </h2>
      <Tabs selectedIndex={tab} onChange={({ selectedIndex }) => setTab(selectedIndex)}>
        <TabList aria-label="Ways to add a journey">
          <Tab>Find a train</Tab>
          <Tab>Enter by hand</Tab>
        </TabList>
        <TabPanels>
          <TabPanel className="add-journey__panel">
            <TrainSearch deletedIds={deletedIds} onSaved={onSaved} onEnterByHand={enterByHand} />
          </TabPanel>
          <TabPanel className="add-journey__panel">
            <JourneyForm onSaved={onSaved} />
          </TabPanel>
        </TabPanels>
      </Tabs>
    </section>
  );
}
