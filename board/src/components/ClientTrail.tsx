import { Fragment } from 'react';
import { hasClientActivity, type ClientActivity } from '../clientActivity';
import { ClientIcon } from './ClientIcon';

export interface ClientTrailProps {
  activity: ClientActivity;
  className?: string;
}

/** Colorful client-and-session chain shown in TaskDetail and TicketDialog headers, or 8-char legacy session fallback. */
export function ClientTrail({ activity, className }: ClientTrailProps) {
  if (!hasClientActivity(activity)) {
    return null;
  }

  const trailClass = className ? `cli-trail ${className}` : 'cli-trail';

  if (activity.steps.length === 0 && activity.legacySession !== null) {
    return (
      <span className={trailClass}>
        <span className="cli-sess-badge">
          <span className="cli-act-lbl">Claimed</span>
          <span className="cli-sess-hash">session {activity.legacySession}</span>
        </span>
      </span>
    );
  }

  return (
    <span className={trailClass}>
      {activity.steps.map((step, index) => (
        <Fragment key={`${step.kind}-${step.client}-${index}`}>
          {index > 0 && (
            <span className="cli-trail-arrow" aria-hidden="true">
              &rarr;
            </span>
          )}
          <span className="cli-sess-badge" data-c={step.clientMeta.key}>
            <span className="cli-act-lbl">{step.label}</span>
            <ClientIcon client={step.client} size={13} />
            <span className="cli-sess-name">{step.clientMeta.name}</span>
            {step.session && <span className="cli-sess-hash">{step.session}</span>}
          </span>
        </Fragment>
      ))}
    </span>
  );
}
