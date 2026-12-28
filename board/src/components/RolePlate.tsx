import type { Role } from '../model';

/** The role name on its coloured plate. */
export function RolePlate({ role }: { role: Role }) {
  return (
    <span className="rolep" data-role={role}>
      {role}
    </span>
  );
}
