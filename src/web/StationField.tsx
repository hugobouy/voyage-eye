import { Button, ComboBox, InlineLoading } from '@carbon/react';
import { type ComponentProps, type KeyboardEvent, useEffect, useRef } from 'react';
import type { Station } from '../core/api.ts';
import { countryName, type StationEntry, stationForText, stationText } from './journey-form.ts';
import { type SearchStatus, useStationSearch } from './use-station-search.ts';

const messages: Record<SearchStatus, string> = {
  idle: '',
  'too-short': 'Type at least 2 letters.',
  searching: 'Searching…',
  slow: 'Still searching. The first search can take several seconds, while the station list is downloaded.',
  found: 'Choose a station from the list.',
  'no-match': 'No station found with this name.',
  unavailable: 'The station list could not be downloaded. Check your internet connection.',
  unreachable: 'Cannot reach the local server. Check that Voyage Eye is still running.',
};

type DownshiftActions = NonNullable<ComponentProps<typeof ComboBox<Station | string>>['downshiftActions']>;

interface Props {
  entry: StationEntry;
  label: string;
  error: string | undefined;
  onChange: (change: Omit<StationEntry, 'key'>) => void;
}

export function StationField({ entry, label, error, onChange }: Props) {
  const { text, station } = entry;
  const { status, stations, retry } = useStationSearch(station ? null : text);
  const input = useRef<HTMLInputElement>(null);
  const actions: DownshiftActions = useRef(undefined);

  // Leaving the field chooses the highlighted station. So highlight one only when there is no doubt: "edinburgh"
  // and Tab must not silently mean "Edinburgh Park". This also clears the highlight Carbon keeps from the last list.
  useEffect(() => {
    const isOpen = input.current?.getAttribute('aria-expanded') === 'true';
    if (isOpen) actions.current?.setHighlightedIndex(stations.length === 1 ? 0 : -1);
  }, [stations]);

  const isSearching = status === 'searching' || status === 'slow';
  const hasFailed = status === 'unavailable' || status === 'unreachable';
  // Never offer a list found for an earlier text: leaving the field could choose a station from it.
  const items = station || status === 'found' ? stations : [];
  const message = station ? '' : messages[status];

  return (
    // Enter chooses a station here. It must not also send the form.
    // biome-ignore lint/a11y/noStaticElementInteractions: only stops an event of the field inside
    <div onKeyDown={keepEnterInField}>
      <ComboBox<Station | string>
        id={entry.key}
        ref={input}
        downshiftActions={actions}
        titleText={label}
        placeholder="Type the name of a station"
        autoComplete="off"
        // Without this, Carbon erases what was typed when no station is chosen. The form reports it instead.
        allowCustomValue
        items={items}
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
        {status === 'found' ? countFound(stations.length) : message}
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

function StationOption({ station }: { station: Station | string }) {
  if (typeof station === 'string') return station;
  return (
    <>
      {station.name}, <span className="secondary-text">{countryName(station)}</span>
    </>
  );
}

function keepEnterInField(event: KeyboardEvent) {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault();
}

function countFound(count: number): string {
  return count === 1 ? '1 station found.' : `${count} stations found.`;
}
