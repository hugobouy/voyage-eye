import { Button, ComboBox, InlineLoading } from '@carbon/react';
import { type ComponentProps, type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { Mode } from '../core/journey.ts';
import { countryName, type KnownStation, type StationEntry, stationForText, stationText } from './journey-form.ts';
import { MODE_TEXTS } from './mode-text.ts';
import { type SearchStatus, useStationSearch } from './use-station-search.ts';

const messages: Record<Exclude<SearchStatus, 'found' | 'no-match'>, string> = {
  idle: '',
  'too-short': 'Type at least 2 letters.',
  searching: 'Searching…',
  slow: 'Still searching. The first search can take several seconds, while the station list is downloaded.',
  unavailable: 'The station list could not be downloaded. Check your internet connection.',
  unreachable: 'Cannot reach the local server. Check that Voyage Eye is still running.',
};

type DownshiftActions = NonNullable<ComponentProps<typeof ComboBox<KnownStation | string>>['downshiftActions']>;

interface Props {
  mode?: Mode;
  entry: StationEntry;
  label: string;
  error: string | undefined;
  onChange: (change: Omit<StationEntry, 'key'>) => void;
}

export function StationField({ mode = 'rail', entry, label, error, onChange }: Props) {
  const { text, station } = entry;
  const { status, stations, retry } = useStationSearch(station ? null : text, mode);
  const [initialStation] = useState(station ?? undefined);
  const input = useRef<HTMLInputElement>(null);
  const actions: DownshiftActions = useRef(undefined);

  // Leaving the field chooses the highlighted station. So highlight one only when there is no doubt: "edinburgh"
  // and Tab must not silently mean "Edinburgh Park". This also clears the highlight Carbon keeps from the last list.
  useEffect(() => {
    const isOpen = input.current?.getAttribute('aria-expanded') === 'true';
    if (isOpen) actions.current?.setHighlightedIndex(stations.length === 1 ? 0 : -1);
  }, [stations]);

  const [isListOpen, setIsListOpen] = useState(false);
  // The list can open below the window, or grow beyond it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: other stations make another list
  useEffect(() => {
    if (isListOpen) document.getElementById(listId(input.current))?.scrollIntoView({ block: 'nearest' });
  }, [isListOpen, stations]);

  const isSearching = status === 'searching' || status === 'slow';
  const hasFailed = status === 'unavailable' || status === 'unreachable';
  // Never offer a list found for an earlier text: leaving the field could choose a station from it.
  const found: KnownStation[] = station || status === 'found' ? stations : [];
  // A station filled in from a saved leg was not searched, but the list must have it for Carbon to know it as chosen.
  const items = station && !found.some(({ id }) => id === station.id) ? [station] : found;
  const message = station ? '' : describeStatus(status, mode);

  return (
    // Enter chooses a station here. It must not also send the form.
    // biome-ignore lint/a11y/noStaticElementInteractions: only stops an event of the field inside
    <div onKeyDown={keepEnterInField}>
      <ComboBox<KnownStation | string>
        id={entry.key}
        ref={input}
        downshiftActions={actions}
        downshiftProps={{ onIsOpenChange: ({ isOpen }) => setIsListOpen(isOpen) }}
        titleText={label}
        placeholder={`Type the name of a ${MODE_TEXTS[mode].searched}`}
        autoComplete="off"
        // Without this, Carbon erases what was typed when no station is chosen. The form reports it instead.
        allowCustomValue
        items={items}
        initialSelectedItem={initialStation}
        itemToString={(item) => (item && typeof item !== 'string' ? stationText(item) : (item ?? ''))}
        itemToElement={(item) => <StationOption station={item} />}
        onInputChange={(newText) => onChange({ text: newText, station: stationForText(newText, station, stations) })}
        onChange={({ selectedItem }) => {
          if (selectedItem && typeof selectedItem !== 'string') {
            onChange({ text: stationText(selectedItem), station: selectedItem });
          }
        }}
        invalid={Boolean(error)}
        invalidText={error}
        helperText={isSearching ? <InlineLoading description={message} /> : message}
      />
      <p role="status" className="cds--visually-hidden">
        {status === 'found' ? countFound(stations.length, mode) : message}
      </p>
      {hasFailed && (
        <Button
          kind="ghost"
          size="sm"
          onClick={() => {
            retry();
            input.current?.focus();
            actions.current?.openMenu();
          }}
        >
          Try again
        </Button>
      )}
    </div>
  );
}

const listId = (input: HTMLInputElement | null): string => input?.getAttribute('aria-controls') ?? '';

function StationOption({ station }: { station: KnownStation | string }) {
  if (typeof station === 'string') return station;
  const { name, country } = station;
  if (!country) return name;
  return (
    <>
      {name}, <span className="secondary-text">{countryName(country)}</span>
    </>
  );
}

function keepEnterInField(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
}

function describeStatus(status: SearchStatus, mode: Mode): string {
  if (status === 'found') return `Choose a ${MODE_TEXTS[mode].searched} from the list.`;
  return status === 'no-match' ? MODE_TEXTS[mode].notFound : messages[status];
}

function countFound(count: number, mode: Mode): string {
  const { searched } = MODE_TEXTS[mode];
  return count === 1 ? `1 ${searched} found.` : `${count} ${searched}s found.`;
}
