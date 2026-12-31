import './SettingsLink.css';

/** The link of the balloon to the window where the look is switched off too. */
export function SettingsLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="ny-link" onClick={onClick}>
      Visual settings
    </button>
  );
}
