import { ArrowLeft } from '@carbon/icons-react';
import {
  Button,
  Column,
  Grid,
  InlineNotification,
  Link,
  SkeletonText,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@carbon/react';
import type { ReactNode } from 'react';
import type { CountryCoverage, Coverage, CoveredTimetable } from '../core/api.ts';
import { formatDate } from '../core/format.ts';
import { countryName } from './journey-form.ts';
import { useCoverage } from './use-coverage.ts';
import { COVERAGE_ADDRESS } from './use-open-journey.ts';
import { useFormat } from './use-settings.ts';

export const COVERAGE_HEADING_ID = 'coverage-heading';

/** For the train search. What is typed there stays while the page is open. */
export function CoverageLink({ size }: { size?: 'sm' }) {
  return (
    <Link href={COVERAGE_ADDRESS} inline {...(size && { size })}>
      What is covered
    </Link>
  );
}

interface Props {
  backLabel: string;
  onBack: () => void;
}

/** Where trains can be found, where their routes follow the rails, and what this computer has of both. */
export function CoverageView({ backLabel, onBack }: Props) {
  const { state, retry } = useCoverage();
  return (
    <section aria-labelledby={COVERAGE_HEADING_ID} aria-busy={state.status === 'loading'}>
      <Grid>
        <Column sm={4} md={8} lg={12} className="page-section">
          <Stack gap={7}>
            <Button className="back-button" kind="ghost" size="md" renderIcon={ArrowLeft} onClick={onBack}>
              {backLabel}
            </Button>
            <Stack gap={5}>
              <h2 id={COVERAGE_HEADING_ID} className="page-title" tabIndex={-1}>
                What is covered
              </h2>
              <p>
                Trains are found in the timetables saved on this computer. Any other train, and every ferry or bus, is
                entered by hand. The route of a train follows the rails where the app has railway data. The line of a
                ferry or a bus is only indicative.
              </p>
            </Stack>
            {state.status === 'loading' && <SkeletonText paragraph lineCount={6} />}
            {state.status === 'failed' && (
              <>
                <InlineNotification
                  className="notification"
                  kind="error"
                  role="alert"
                  title="Coverage not loaded"
                  subtitle={
                    state.code === 'unreachable'
                      ? 'Cannot reach the local server. Check that Voyage Eye is still running.'
                      : 'Something went wrong in the local server. Its log has the details.'
                  }
                  lowContrast
                  hideCloseButton
                />
                <Button
                  kind="tertiary"
                  size="md"
                  onClick={() => {
                    retry();
                    document.getElementById(COVERAGE_HEADING_ID)?.focus();
                  }}
                >
                  Try again
                </Button>
              </>
            )}
            {state.status === 'ready' && <Content coverage={state.coverage} />}
            <Sources />
          </Stack>
        </Column>
      </Grid>
    </section>
  );
}

function Content({ coverage: { countries, timetables, hasRailNetwork } }: { coverage: Coverage }) {
  const withoutCopy = new Set(timetables.filter(({ saved }) => !saved).map(({ name }) => name));
  const hasNone = withoutCopy.size === timetables.length;
  const commands = <Commands key="commands" needsRailways={!hasRailNetwork} />;
  return (
    <>
      {hasNone && (
        <InlineNotification
          className="notification"
          kind="info"
          role="status"
          title="No timetable on this computer yet"
          subtitle="Trains cannot be searched until you add some, as described below. Entering a journey by hand works."
          lowContrast
          hideCloseButton
        />
      )}
      {!hasRailNetwork && (
        <InlineNotification
          className="notification"
          kind="warning"
          role="status"
          title="No railway data on this computer"
          subtitle="No train has a route until you add it, as described below. Ferries and buses do not need it."
          lowContrast
          hideCloseButton
        />
      )}
      {hasNone && commands}
      {/* Without any copy, the message above says it once for all of them. */}
      <Countries countries={countries} withoutCopy={hasNone ? new Set() : withoutCopy} />
      <Timetables timetables={timetables} />
      {!hasNone && commands}
    </>
  );
}

function Countries({ countries, withoutCopy }: { countries: CountryCoverage[]; withoutCopy: ReadonlySet<string> }) {
  const list = (names: string[]) =>
    names.map((name) => (withoutCopy.has(name) ? `${name} (no copy yet)` : name)).join(', ');
  return (
    <Section id="coverage-countries" title="Countries">
      <Table aria-labelledby="coverage-countries" className="coverage-table">
        <TableHead>
          <TableRow>
            <TableHeader>Country</TableHeader>
            <TableHeader>Find a train</TableHeader>
            <TableHeader>Route on the rails</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {countries.map(({ country, domestic, international, missing, ...railways }) => (
            <TableRow key={country}>
              <th scope="row">{countryName(country)}</th>
              <TableCell>
                {domestic.length > 0 && <p>{list(domestic)}</p>}
                {international.length > 0 && (
                  <p>
                    {domestic.length > 0 ? 'International trains' : 'International trains only'}: {list(international)}
                  </p>
                )}
                {domestic.length + international.length === 0 && <p>By hand only</p>}
                {missing.map(({ name, reason }) => (
                  <p key={name} className="helper-text">
                    Missing: {name}, {reason}
                  </p>
                ))}
              </TableCell>
              <TableCell>{describeRailways(railways)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  );
}

function describeRailways({ hasRailways, railwaysOnlyIn }: Pick<CountryCoverage, 'hasRailways' | 'railwaysOnlyIn'>) {
  if (!hasRailways) return 'No';
  return railwaysOnlyIn.length > 0 ? `Only in ${railwaysOnlyIn.join(', ')}` : 'Yes';
}

function Timetables({ timetables }: { timetables: CoveredTimetable[] }) {
  const format = useFormat();
  return (
    <Section id="coverage-timetables" title="Timetables on this computer">
      <p>
        These are days when a copy was saved. They do not promise that every day between is covered: the search says so
        for the date you ask. A timetable is what was planned, not proof that a train ran.
      </p>
      <Table aria-labelledby="coverage-timetables" className="coverage-table">
        <TableHead>
          <TableRow>
            <TableHeader>Timetable</TableHeader>
            <TableHeader>First copy</TableHeader>
            <TableHeader>Last copy</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {timetables.map(({ name, saved }) => (
            <TableRow key={name}>
              <th scope="row">{name}</th>
              {saved ? (
                <>
                  <TableCell>{formatDate(saved.first, format)}</TableCell>
                  <TableCell>{formatDate(saved.last, format)}</TableCell>
                </>
              ) : (
                <TableCell colSpan={2}>No copy yet</TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="helper-text">
        A timetable that has not changed is not saved again. Copies from the archive have the day when the archive got
        them.
      </p>
    </Section>
  );
}

function Commands({ needsRailways }: { needsRailways: boolean }) {
  return (
    <Section id="coverage-commands" title={needsRailways ? 'Add timetables and railways' : 'Add timetables'}>
      <p>Run these commands in the folder of Voyage Eye, then load this page again.</p>
      <dl className="commands">
        <Command text="node scripts/snapshot.mjs">
          Saves the current timetables. Run it regularly, because operators remove past days from theirs.
        </Command>
        <Command text="scripts/daily-snapshot.sh install">Does the same every day by itself, on a Mac.</Command>
        <Command text="node scripts/archive.mjs">
          Adds older days of 2026 from a public archive, for the timetables that it has.
        </Command>
        {needsRailways && (
          <Command text="scripts/rail-network.sh">
            Prepares the railways. It needs the program osmium, and downloads several gigabytes, after asking you.
          </Command>
        )}
      </dl>
    </Section>
  );
}

/** The credits that the licences of the data ask for. A map or a video also has its own, on it. */
function Sources() {
  return (
    <Section id="coverage-sources" title="Where the data comes from">
      <dl className="sources">
        <Source name="Stations" href="https://github.com/trainline-eu/stations">
          Trainline, ODbL
        </Source>
        <Source name="Railways" href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors, ODbL
        </Source>
        <Source name="Map" href="https://openfreemap.org/">
          OpenFreeMap © OpenMapTiles, with data from OpenStreetMap
        </Source>
      </dl>
    </Section>
  );
}

function Source({ name, href, children }: { name: string; href: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>
        <Link href={href} inline>
          {children}
        </Link>
      </dd>
    </div>
  );
}

function Command({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div>
      <dt>
        <code>{text}</code>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <Stack gap={5}>
        <h3 id={id} className="journey-heading">
          {title}
        </h3>
        {children}
      </Stack>
    </section>
  );
}
