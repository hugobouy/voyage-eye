import { Column, InlineNotification, Stack } from '@carbon/react';
import { useEffect, useRef, useState } from 'react';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import type { ViaPoint } from '../core/path.ts';
import type { SaveTarget } from './api.ts';
import { JourneyPage } from './JourneyPage.tsx';
import { LegEditor } from './LegEditor.tsx';
import { ADD_LEG_ID, changeButtonId, LEGS_HEADING_ID, LegList, legHeadingId } from './LegList.tsx';
import { RouteEditor } from './RouteEditor.tsx';
import { NOW_AS_SAVED } from './route-text.ts';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import type { JourneyUpdate } from './use-journey.ts';
import { useLegRoutes } from './use-leg-routes.ts';
import { closeJourney } from './use-open-journey.ts';
import type { Route } from './via-points.ts';

interface Props {
  id: string;
  /** The user comes back from the video, and expects to be on the button that opened it. */
  isBackFromVideo: boolean;
  /** The legs or their routes changed, so the list of journeys is out of date. Also called after leaving the page. */
  onChanged: () => void;
}

export function RouteView({ id, isBackFromVideo, onChanged }: Props) {
  return (
    <JourneyPage id={id} title="Route" backLabel="Back to journeys" onBack={closeJourney}>
      {(journey, update) => (
        <JourneyEditor journey={journey} update={update} isBackFromVideo={isBackFromVideo} onChanged={onChanged} />
      )}
    </JourneyPage>
  );
}

interface EditorProps extends Omit<Props, 'id'> {
  journey: SavedJourney;
  update: JourneyUpdate;
}

/** What happened to the journey that the user did not expect. */
interface Notice {
  kind: 'error' | 'info';
  title: string;
  text: string;
}

type Editing = Exclude<SaveTarget, { kind: 'new-journey' }>;

/** The legs of a journey, next to the map of all of them or to the form that adds or changes one. */
function JourneyEditor({ journey, update, isBackFromVideo, onChanged }: EditorProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  // The same, for an answer that arrives after "Cancel" was pressed.
  const openForm = useRef<Editing | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const focusAfterRender = useFocusAfterRender();
  // Here rather than next to the map, so that no route is asked for again after a form was open.
  // The first functions given are kept, which is fine: what they call does not change.
  const { legRoutes, change, retry } = useLegRoutes(journey, onChanged, showVia, refuseVia);
  const [zoomTo, setZoomTo] = useState<{ legId: string } | null>(null);
  const selected = legRoutes.find(({ leg }) => leg.id === selectedId) ?? legRoutes[0];
  // Kept even when the user has not chosen it: otherwise moving the first leg would select another one.
  if (selected && selected.leg.id !== selectedId) setSelectedId(selected.leg.id);

  // A leg removed in another tab takes its buttons with it, and the focus if one of them had it.
  const legIds = journey.legs.map(({ id }) => id).join(' ');
  // biome-ignore lint/correctness/useExhaustiveDependencies: looks again each time a leg comes or goes
  useEffect(() => {
    if (document.activeElement === document.body) document.getElementById(LEGS_HEADING_ID)?.focus();
  }, [legIds]);

  function showVia(legId: string, via: ViaPoint[]) {
    update.setVia(legId, via);
    // Can also come after the user went back to the list: the distance there is no longer the right one.
    onChanged();
  }

  function refuseVia() {
    setNotice({ kind: 'error', title: 'Via points not saved', text: NOW_AS_SAVED });
    refresh();
  }

  function edit(target: Editing | null) {
    openForm.current = target;
    setEditing(target);
    setNotice(null);
    // The map opens again after the form, on the whole journey.
    setZoomTo(null);
  }

  function editLeg(leg: SavedLeg) {
    // The form warns about the via points shown on the page. The last ones may not be saved yet.
    const via = legRoutes.find((each) => each.leg.id === leg.id)?.route.via ?? leg.via;
    edit({ kind: 'change', journeyId: journey.id, leg: { ...leg, via } });
  }

  function select(legId: string) {
    setSelectedId(legId);
    setZoomTo({ legId });
  }

  function show(changed: SavedJourney) {
    setNotice(null);
    update.replace(changed);
    onChanged();
  }

  function finish(target: Editing, saved: SavedJourney) {
    show(saved);
    const leg = target.kind === 'change' ? saved.legs.find(({ id }) => id === target.leg.id) : saved.legs.at(-1);
    if (!leg) return;
    const done = target.kind === 'change' ? 'changed' : 'added';
    // The user may be busy with something else by now, but thinks that nothing was saved.
    if (openForm.current !== target) {
      const text = `${leg.serviceName} was already being saved when you pressed Cancel.`;
      setNotice({ kind: 'info', title: `Leg ${done}`, text });
      return;
    }
    edit(null);
    setSelectedId(leg.id);
    setAnnouncement(`${leg.serviceName} ${done}.`);
    focusAfterRender(legHeadingId(leg.id));
  }

  function cancel(target: Editing) {
    edit(null);
    focusAfterRender(target.kind === 'change' ? changeButtonId(target.leg.id) : ADD_LEG_ID);
    // The form may have failed because the journey changed in another tab.
    refresh();
  }

  function refresh() {
    update.refresh();
    onChanged();
  }

  function changeRoute(legId: string, route: Route) {
    setNotice(null);
    change(legId, route);
  }

  if (!selected) return null;

  return (
    <>
      <Column sm={4} md={8} lg={5} className="page-section">
        <Stack gap={5}>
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
                focusAfterRender(LEGS_HEADING_ID);
              }}
            />
          )}
          <LegList
            journey={journey}
            legRoutes={legRoutes}
            selectedId={selected.leg.id}
            isLocked={editing !== null}
            onSelect={select}
            onAdd={() => {
              const previous = journey.legs.at(-1);
              if (previous) edit({ kind: 'new-leg', journeyId: journey.id, previous });
            }}
            onEdit={editLeg}
            onChanged={show}
            onOutdated={refresh}
          />
        </Stack>
        <p role="status" className="cds--visually-hidden">
          {announcement}
        </p>
      </Column>
      {editing ? (
        <Column sm={4} md={8} lg={{ span: 8, offset: 6 }} className="page-section">
          <LegEditor target={editing} onSaved={(saved) => finish(editing, saved)} onCancel={() => cancel(editing)} />
        </Column>
      ) : (
        <RouteEditor
          journeyId={journey.id}
          legRoutes={legRoutes}
          selected={selected}
          zoomTo={zoomTo}
          onChange={(route) => changeRoute(selected.leg.id, route)}
          onRetry={retry}
          isBackFromVideo={isBackFromVideo}
        />
      )}
    </>
  );
}
