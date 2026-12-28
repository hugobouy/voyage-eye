import { LegForms } from './LegForms.tsx';

const NEW_JOURNEY = { kind: 'new-journey' } as const;

/** The two ways to add a journey, which starts with one leg. */
export function AddJourney({ deletedIds, onSaved }: { deletedIds: ReadonlySet<string>; onSaved: () => void }) {
  return (
    <section aria-labelledby="add-journey">
      <h2 id="add-journey" className="section-heading">
        Add a journey
      </h2>
      <LegForms
        id="journey"
        target={NEW_JOURNEY}
        deletedIds={deletedIds}
        label="Ways to add a journey"
        onSaved={onSaved}
      />
    </section>
  );
}
