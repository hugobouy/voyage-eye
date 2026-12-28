import { Column } from '@carbon/react';
import { useEffect, useRef, useState } from 'react';
import type { SavedJourney, SavedLeg } from '../core/api.ts';
import { firstLeg } from '../core/journey.ts';
import { courseOf } from '../core/legs.ts';
import type { ViaPoint } from '../core/path.ts';
import type { SaveTarget } from './api.ts';
import { JourneyPage } from './JourneyPage.tsx';
import { LegEditor } from './LegEditor.tsx';
import { ADD_LEG_ID, changeButtonId, LEGS_HEADING_ID, LegList, legHeadingId } from './LegList.tsx';
import { RouteEditor } from './RouteEditor.tsx';
import { useFocusAfterRender } from './use-focus-after-render.ts';
import type { JourneyUpdate } from './use-journey.ts';
import { closeJourney } from './use-open-journey.ts';

interface Props {
  id: string;
  /** The user comes back from the video, and expects to be on the button that opened it. */
  isBackFromVideo: boolean;
  /** The legs changed, so the list of journeys is out of date. */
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

type Editing = Exclude<SaveTarget, { kind: 'new-journey' }>;

/** The legs of a journey, next to the route of the selected one or to the form that adds or changes one. */
function JourneyEditor({ journey, update, isBackFromVideo, onChanged }: EditorProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  // The same, for an answer that arrives after "Cancel" was pressed.
  const openForm = useRef<Editing | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const focusAfterRender = useFocusAfterRender();
  // By leg. Kept here because the route of a leg leaves the page when another one is selected.
  const unsavedVia = useRef(new Map<string, ViaPoint[]>());
  const selected = journey.legs.find((leg) => leg.id === selectedId) ?? firstLeg(journey);

  // A leg removed in another tab takes its buttons with it, and the focus if one of them had it.
  const legIds = journey.legs.map(({ id }) => id).join(' ');
  // biome-ignore lint/correctness/useExhaustiveDependencies: looks again each time a leg comes or goes
  useEffect(() => {
    if (document.activeElement === document.body) document.getElementById(LEGS_HEADING_ID)?.focus();
  }, [legIds]);

  function edit(target: Editing | null) {
    openForm.current = target;
    setEditing(target);
  }

  function show(changed: SavedJourney) {
    update.replace(changed);
    onChanged();
  }

  function finish(target: Editing, saved: SavedJourney) {
    show(saved);
    const leg = target.kind === 'change' ? saved.legs.find(({ id }) => id === target.leg.id) : saved.legs.at(-1);
    // The user may be busy with something else by now.
    if (openForm.current !== target || !leg) return;
    // Via points not saved yet were for the stations of before.
    if (target.kind === 'change' && courseKey(leg) !== courseKey(target.leg)) unsavedVia.current.delete(leg.id);
    edit(null);
    setSelectedId(leg.id);
    setAnnouncement(`${leg.serviceName} ${target.kind === 'change' ? 'changed' : 'added'}.`);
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

  return (
    <>
      <Column sm={4} md={8} lg={5} className="page-section">
        <LegList
          journey={journey}
          selectedId={selected.id}
          isLocked={editing !== null}
          onSelect={setSelectedId}
          onAdd={() => {
            const previous = journey.legs.at(-1);
            if (previous) edit({ kind: 'new-leg', journeyId: journey.id, previous });
          }}
          onEdit={(leg) => edit({ kind: 'change', journeyId: journey.id, leg })}
          onChanged={show}
          onOutdated={refresh}
        />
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
          // Other stations are another route, with nothing to keep of the one before.
          key={`${selected.id} ${courseKey(selected)}`}
          journeyId={journey.id}
          leg={selected}
          isOnlyLeg={journey.legs.length === 1}
          unsavedVia={unsavedVia.current}
          onViaSaved={(via) => update.setVia(selected.id, via)}
          isBackFromVideo={isBackFromVideo}
        />
      )}
    </>
  );
}

const courseKey = (leg: SavedLeg) => JSON.stringify(courseOf(leg));
