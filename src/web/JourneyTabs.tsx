import { InlineNotification, Stack, Tab, TabList, TabPanel, TabPanels, Tabs } from '@carbon/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { SavedJourney } from '../core/api.ts';
import type { ViaPoint } from '../core/path.ts';
import { ChoicesNotSaved } from './ChoicesNotSaved.tsx';
import { ExportNews } from './ExportNews.tsx';
import { describeDates } from './journey-text.ts';
import { RouteTab } from './RouteTab.tsx';
import { describeLength, NOW_AS_SAVED } from './route-text.ts';
import type { JourneyUpdate } from './use-journey.ts';
import { useLegRoutes } from './use-leg-routes.ts';
import { type OpenJourney, showJourney } from './use-open-journey.ts';
import { useFormat } from './use-settings.ts';
import { useTabScroll } from './use-tab-scroll.ts';
import { useVideoExport } from './use-video-export.ts';
import { useVideoOptions } from './use-video-options.ts';
import { VideoTab } from './VideoTab.tsx';

const VIEWS: OpenJourney['view'][] = ['route', 'video'];

interface Props {
  journey: SavedJourney;
  update: JourneyUpdate;
  view: OpenJourney['view'];
  isHidden: boolean;
  onChanged: () => void;
  onExporting: (isExporting: boolean) => void;
}

/** What happened to the journey that the user did not expect. */
export interface Notice {
  kind: 'error' | 'info';
  title: string;
  text: string;
}

/**
 * The tabs Route and Video of a journey. What both need is here: the routes, the choices for the video and its export,
 * which goes on while the user looks at the other tab.
 */
export function JourneyTabs({ journey, update, view, isHidden, onChanged, onExporting }: Props) {
  const [notice, setNotice] = useState<Notice | null>(null);
  // The first functions given are kept, which is fine: what they call does not change.
  const { legRoutes, change, retry } = useLegRoutes(journey, onChanged, showVia, refuseVia);
  const [lastSaved, setLastSaved] = useState<SavedJourney | null>(null);
  const videoOptions = useVideoOptions(journey, (saved) => {
    onChanged();
    setLastSaved(saved);
  });
  const { saveState } = videoOptions;
  const videoExport = useVideoExport();
  const format = useFormat();
  const length = describeLength(legRoutes, format);
  const isExporting = videoExport.state.status === 'working';
  const tabs = useRef<HTMLDivElement>(null);
  // Each tab has a large map to load, so it waits until it is opened. Then it stays, as the user left it.
  const [opened, setOpened] = useState([view]);
  if (!opened.includes(view)) setOpened(VIEWS);

  useEffect(() => {
    onExporting(isExporting);
    return () => onExporting(false);
  }, [isExporting, onExporting]);

  const showOtherLegs = useEffectEvent((saved: SavedJourney) => {
    if (coursesOf(saved) === coursesOf(journey)) return;
    setNotice({ kind: 'info', title: 'Journey changed', text: NOW_AS_SAVED });
    refresh();
  });
  // The choices are saved also when another tab changed the legs. Without this, the video would still have the old ones.
  useEffect(() => {
    if (lastSaved) showOtherLegs(lastSaved);
  }, [lastSaved]);

  // Before the focus moves, see below.
  useTabScroll(tabs, view);

  function focusTab() {
    const tab = tabs.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    tab?.focus({ preventScroll: true });
    // Someone who uses the mouse finds the column where it was. With the keyboard, the focus must be seen.
    if (tab?.matches(':focus-visible')) tab.scrollIntoView({ block: 'nearest' });
  }

  // What had the focus may be in the tab that is now hidden, or be the button of that tab.
  const lastView = useRef(view);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the other tab is opened
  useEffect(() => {
    if (view === lastView.current) return;
    lastView.current = view;
    const { activeElement, body } = document;
    if (!activeElement || activeElement === body || activeElement.closest('[hidden], [role="tab"]')) focusTab();
  }, [view]);

  function showVia(legId: string, via: ViaPoint[]) {
    update.setVia(legId, via);
    // Can also come after the user went back to the list: the distance there is no longer the right one.
    onChanged();
  }

  function refuseVia() {
    setNotice({ kind: 'error', title: 'Via points not saved', text: NOW_AS_SAVED });
    refresh();
  }

  function refresh() {
    update.refresh();
    onChanged();
  }

  return (
    <>
      <p className="journey-page__facts">
        {describeDates(journey, format)}
        {length && `, ${length}`}
      </p>
      <Tabs
        selectedIndex={VIEWS.indexOf(view)}
        onChange={({ selectedIndex }) => showJourney({ id: journey.id, view: VIEWS[selectedIndex] ?? 'route' })}
      >
        <div ref={tabs} className="journey-page__tabs">
          <Stack gap={5}>
            <TabList aria-label="Parts of the journey">
              <Tab>Route</Tab>
              <Tab>Video</Tab>
            </TabList>
            {view === 'route' && <ExportNews state={videoExport.state} />}
            {/* On both, since the look can be chosen on both. */}
            {saveState.kind === 'failed' && (
              <ChoicesNotSaved
                code={saveState.code}
                onRetry={() => {
                  videoOptions.retry();
                  // The button is gone until the answer.
                  focusTab();
                }}
              />
            )}
            {notice && (
              <InlineNotification
                className="notification"
                kind={notice.kind}
                role={notice.kind === 'error' ? 'alert' : 'status'}
                title={notice.title}
                subtitle={notice.text}
                lowContrast
                onCloseButtonClick={() => {
                  setNotice(null);
                  focusTab();
                }}
              />
            )}
          </Stack>
          <p role="status" className="cds--visually-hidden">
            {saveState.kind === 'saved-again' && 'Choices saved.'}
          </p>
        </div>
        <TabPanels>
          <TabPanel className="journey-page__panel">
            {opened.includes('route') && (
              <RouteTab
                journey={journey}
                legRoutes={legRoutes}
                videoOptions={videoOptions}
                isExporting={isExporting}
                onChangeRoute={change}
                onRetry={retry}
                onChanged={(changed) => {
                  update.replace(changed);
                  onChanged();
                }}
                onOutdated={refresh}
                onNotice={setNotice}
              />
            )}
          </TabPanel>
          <TabPanel className="journey-page__panel">
            {opened.includes('video') && (
              <VideoTab
                legRoutes={legRoutes}
                videoOptions={videoOptions}
                videoExport={videoExport}
                isShown={view === 'video' && !isHidden}
                onRetry={retry}
              />
            )}
          </TabPanel>
        </TabPanels>
      </Tabs>
    </>
  );
}

/** What the line and the texts of the video depend on, to compare. */
const coursesOf = ({ legs }: SavedJourney): string =>
  JSON.stringify(
    legs.map(({ id, mode, serviceName, serviceDate, calls }) => [id, mode, serviceName, serviceDate, calls]),
  );
