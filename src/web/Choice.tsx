import { type ReactNode, useId } from 'react';

interface Props<Id extends string> {
  /** How the options are drawn: next to each other in one bar, as small pictures, or as round colours. */
  kind: 'segments' | 'pictures' | 'swatches';
  legend: string;
  /** Said after the legend, where the options themselves only show a colour. */
  detail?: string;
  /** Unique on the page. */
  name: string;
  value: Id;
  options: { id: Id; content: ReactNode; title?: string }[];
  /** Below the options. */
  help?: string;
  onChange: (id: Id) => void;
  disabled?: boolean;
}

/**
 * One choice among a few, all of them in sight. These are the browser's own radio buttons, which fill their option and draw
 * its state, so the keyboard and screen readers work as everywhere. Its look is in theme.scss.
 */
export function Choice<Id extends string>(props: Props<Id>) {
  const { kind, legend, detail, name, value, options, help, onChange, disabled } = props;
  const helpId = useId();
  return (
    <fieldset className={`choice choice--${kind}`} disabled={disabled} aria-describedby={help && helpId}>
      <legend className="choice__legend">
        {legend}
        {detail && <span className="choice__detail"> {detail}</span>}
      </legend>
      <div className="choice__options">
        {options.map(({ id, content, title }) => (
          <label key={id} className="choice__option" title={title}>
            <input
              type="radio"
              className="choice__input"
              name={name}
              value={id}
              checked={id === value}
              onChange={() => onChange(id)}
            />
            {content}
          </label>
        ))}
      </div>
      {help && (
        <p id={helpId} className="helper-text choice__help">
          {help}
        </p>
      )}
    </fieldset>
  );
}
