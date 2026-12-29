import { useEffect, useRef, useState } from 'react';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import { lookFor, routeColourFor, withLook } from '../scene/looks.ts';
import type { SaveTarget } from './api.ts';
import type { Notice } from './JourneyTabs.tsx';
import { LegEditor } from './LegEditor.tsx';
import { ADD_LEG_ID, changeButtonId, LEGS_HEADING_ID, LegList, legHeadingId } from './LegList.tsx';
import type { LegRoute } from './leg-routes.ts';
import { RouteEditor } from './RouteEditor.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import type { VideoOptionsState } from './use-video-options.ts';
import type { Route } from './via-points.ts';

interface Props {
  journey: SavedJourney;
  legRoutes: LegRoute[];
  videoOptions: VideoOptionsState;
  /** Nothing can be changed meanwhile, as on the tab of the video: the file would no longer match the journey. */
  isExporting: boolean;
  onChangeRoute: (legId: string, route: Route) => void;
  onRetry: () => void;
  onChanged: (journey: SavedJourney) => void;
  /** The journey is no longer as shown here. */
  onOutdated: () => void;
  onNotice: (notice: Notice | null) => void;
}

type Editing = Exclude<SaveTarget, { kind: 'new-journey' }>;

/** The legs of a journey, or the form that adds or changes one, next to the map of all of them. */
export function RouteTab(props: Props) {
  const { journey, legRoutes, videoOptions, isExporting, onChangeRoute, onRetry, onChanged, onOutdated, onNotice } =
    props;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  // The same, for an answer that arrives after "Cancel" was pressed.
  const openForm = useRef<Editing | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const focusAfterRender = useFocusAfterRender();
  const [zoomTo, setZoomTo] = useState<{ legId: string | null } | null>(null);
  const selected = legRoutes.find(({ leg }) => leg.id === selectedId) ?? legRoutes[0];
  // Kept even when the user has not chosen it: otherwise moving the first leg would select another one.
  if (selected && selected.leg.id !== selectedId) setSelectedId(selected.leg.id);

  // A leg removed in another tab takes its buttons with it, and the focus if one of them had it.
  const legIds = journey.legs.map(({ id }) => id).join(' ');
  // biome-ignore lint/correctness/useExhaustiveDependencies: looks again each time a leg comes or goes
  useEffect(() => {
    if (document.activeElement === document.body) document.getElementById(LEGS_HEADING_ID)?.focus();
  }, [legIds]);

  function edit(target: Editing | null) {
    openForm.current = target;
    setEditing(target);
    onNotice(null);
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
    onNotice(null);
    onChanged(changed);
  }

  function finish(target: Editing, saved: SavedJourney) {
    show(saved);
    const leg = target.kind === 'change' ? saved.legs.find(({ id }) => id === target.leg.id) : saved.legs.at(-1);
    if (!leg) return;
    const done = target.kind === 'change' ? 'changed' : 'added';
    // The user may be busy with something else by now, but thinks that nothing was saved.
    if (openForm.current !== target) {
      const text = `${leg.serviceName} was already being saved when you pressed Cancel.`;
      onNotice({ kind: 'info', title: `Leg ${done}`, text });
      return;
    }
    edit(null);
    setSelectedId(leg.id);
    // The leg may be far from what the map shows.
    setZoomTo({ legId: null });
    setAnnouncement(`${leg.serviceName} ${done}.`);
    focusAfterRender(legHeadingId(leg.id));
  }

  function cancel(target: Editing) {
    edit(null);
    focusAfterRender(target.kind === 'change' ? changeButtonId(target.leg.id) : ADD_LEG_ID);
    // The form may have failed because the journey changed in another tab.
    onOutdated();
  }

  if (!selected) return null;

  const { options, change } = videoOptions;
  const look = lookFor(options.look);
  const colours = { look, routeColour: routeColourFor(look, options.routeColour) };

  return (
    <RouteEditor
      journeyId={journey.id}
      legRoutes={legRoutes}
      selected={selected}
      colours={colours}
      onChangeLook={(next) => change(withLook(colours, next))}
      zoomTo={zoomTo}
      isFormOpen={editing !== null}
      isExporting={isExporting}
      onChange={(route) => {
        onNotice(null);
        onChangeRoute(selected.leg.id, route);
      }}
    >
      {(viaPoints) => (
        <>
          {editing ? (
            <LegEditor target={editing} onSaved={(saved) => finish(editing, saved)} onCancel={() => cancel(editing)} />
          ) : (
            <LegList
              journey={journey}
              legRoutes={legRoutes}
              selectedId={selected.leg.id}
              viaPoints={viaPoints}
              isLocked={isExporting}
              onSelect={select}
              onRetry={onRetry}
              onAdd={() => {
                const previous = journey.legs.at(-1);
                if (previous) edit({ kind: 'new-leg', journeyId: journey.id, previous });
              }}
              onEdit={editLeg}
              onChanged={show}
              onOutdated={onOutdated}
            />
          )}
          <p role="status" className="cds--visually-hidden">
            {announcement}
          </p>
        </>
      )}
    </RouteEditor>
  );
}
