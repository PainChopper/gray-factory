import { Fragment } from 'react';
import type { Role } from '../model';
import { BLEND_COLORS, legendOf, NO_TICKETS } from './roles';

/** The mixtures of two roles, from all of the one to all of the other. */
export function RoleRamp({ from, to }: { from: Role; to: Role }) {
  return <i className="graph-ramp" style={{ background: `linear-gradient(90deg in oklab,${BLEND_COLORS[from]},${BLEND_COLORS[to]})` }} />;
}

interface RoleLegendProps {
  color: 'role' | 'blend';
  /** The role chosen by a tap or a key. */
  picked: Role | null;
  /** The role under the mouse. */
  onOver: (role: Role | null) => void;
  onPick: (role: Role | null) => void;
}

/** The colours of the roles under the graph; pointing at a role or choosing it lights its tasks. */
export function RoleLegend({ color, picked, onOver, onPick }: RoleLegendProps) {
  return (
    <div className="graph-roles" role="group" aria-label="Roles: point at one to see its tasks">
      {legendOf(color).map(({ role, color: dot, ramp }) => (
        <Fragment key={role}>
          {ramp && <RoleRamp from={ramp[0]} to={ramp[1]} />}
          <button
            type="button"
            aria-pressed={picked === role}
            onPointerEnter={(event) => {
              if (event.pointerType !== 'touch') onOver(role);
            }}
            onPointerLeave={(event) => {
              if (event.pointerType !== 'touch') onOver(null);
            }}
            onClick={() => onPick(picked === role ? null : role)}
          >
            <i style={{ background: dot }} />
            {role.toLowerCase()}
          </button>
        </Fragment>
      ))}
      <span>
        <i style={{ background: NO_TICKETS[color] }} />
        no tickets
      </span>
    </div>
  );
}
