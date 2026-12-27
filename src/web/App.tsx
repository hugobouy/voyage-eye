import { Column, Grid, Link } from '@carbon/react';
import { JourneyForm } from './JourneyForm.tsx';
import { JourneyList } from './JourneyList.tsx';
import { useJourneys } from './use-journeys.ts';

export function App() {
  const { state, reload, forget } = useJourneys();

  return (
    <Grid as="main" className="page">
      <Column sm={4} md={8} lg={16}>
        <h1 className="page-heading">Voyage Eye</h1>
      </Column>
      <Column sm={4} md={8} lg={7} className="page-section">
        <JourneyForm onSaved={reload} />
      </Column>
      <Column sm={4} md={8} lg={{ span: 8, offset: 8 }} className="page-section">
        <JourneyList state={state} onRetry={reload} onDeleted={forget} />
      </Column>
      <Column sm={4} md={8} lg={16} className="page-section">
        <p className="helper-text">
          Stations:{' '}
          <Link href="https://github.com/trainline-eu/stations" inline size="sm">
            Trainline, ODbL
          </Link>
        </p>
      </Column>
    </Grid>
  );
}
