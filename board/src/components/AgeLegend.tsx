import { AGE_STEP_LABELS, type AgeStep } from '../age';

/** The scale of the age frame: six steps from lime (today) to red (a month or more). */
export function AgeLegend() {
  return (
    <span className="legend">
      <b>In state:</b>
      {AGE_STEP_LABELS.map((label, step) => (
        <span key={label} data-age={step as AgeStep}>
          <i />
          {label}
        </span>
      ))}
    </span>
  );
}
