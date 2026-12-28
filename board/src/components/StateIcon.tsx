import type { ItemState } from '../model';

export interface StateMeta {
  label: ItemState;
  title: string;
  description: string;
  scope: 'Tasks & tickets' | 'Tasks only' | 'Tickets only';
}

export const STATE_META: Record<ItemState, StateMeta> = {
  NEW: {
    label: 'NEW',
    title: 'New',
    description: 'Fresh item, work has not started yet',
    scope: 'Tasks & tickets',
  },
  IN_PROGRESS: {
    label: 'IN_PROGRESS',
    title: 'In progress',
    description: 'Actively being worked on right now',
    scope: 'Tasks & tickets',
  },
  IN_REVIEW: {
    label: 'IN_REVIEW',
    title: 'In review',
    description: 'Waiting for verification or owner acceptance',
    scope: 'Tasks only',
  },
  PAUSED: {
    label: 'PAUSED',
    title: 'Paused',
    description: 'Temporarily paused task',
    scope: 'Tasks only',
  },
  BLOCKED: {
    label: 'BLOCKED',
    title: 'Blocked',
    description: 'Hard stop waiting on an external blocker',
    scope: 'Tasks only',
  },
  DONE: {
    label: 'DONE',
    title: 'Done',
    description: 'Finished: emerald-gold flag and lively emerald tone',
    scope: 'Tasks & tickets',
  },
  REJECTED: {
    label: 'REJECTED',
    title: 'Rejected',
    description: 'Rejected: rose-crimson cross and struck-through title',
    scope: 'Tickets only',
  },
  CANCELLED: {
    label: 'CANCELLED',
    title: 'Cancelled',
    description: 'Cancelled: slate-amber slash and pale struck-through title',
    scope: 'Tasks & tickets',
  },
};

interface StateIconProps {
  state: ItemState;
  size?: number;
  title?: string;
}

/** Canonical colorful SVG icon for all 8 task and ticket states (Deep Sea palette). */
export function StateIcon({ state, size = 16, title }: StateIconProps) {
  const iconTitle = title ?? STATE_META[state].title;
  const svgProps = {
    className: 'st-ico',
    width: size,
    height: size,
    viewBox: '0 0 20 20',
    'aria-hidden': title === undefined ? true : undefined,
    role: title !== undefined ? 'img' : undefined,
    'aria-label': title !== undefined ? iconTitle : undefined,
  } as const;

  switch (state) {
    case 'DONE':
      return (
        <svg {...svgProps}>
          {title !== undefined && <title>{iconTitle}</title>}
          <rect x="3.2" y="2.2" width="2.2" height="15.6" rx="1.1" fill="#ffd166" />
          <circle cx="4.3" cy="2.5" r="1.4" fill="#ffe699" />
          <path d="M5.4 3.4 C8.8 2.1, 12.2 4.9, 17.2 3.5 L15.6 7.8 L17.2 12.1 C12.2 13.5, 8.8 10.7, 5.4 12.0 Z" fill="#2ee8a5" />
          <path d="M5.4 3.4 C8.6 2.3, 11.4 4.3, 15.6 4.0 L14.8 6.4 C11.0 6.8, 8.4 5.2, 5.4 6.2 Z" fill="#86ffd4" opacity="0.65" />
          <path d="M8.5 7.7 L10.3 9.4 L13.6 6.0" fill="none" stroke="#0c2b22" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'IN_PROGRESS':
      return (
        <svg {...svgProps}>
          {title !== undefined && <title>{iconTitle}</title>}
          <circle cx="10" cy="10" r="7.5" fill="#38bdf822" stroke="#38bdf8" strokeWidth="2" />
          <polygon points="8.3,6.6 14.3,10 8.3,13.4" fill="#7dd3fc" />
        </svg>
      );
    case 'NEW':
      return (
        <svg {...svgProps}>
          {title !== undefined && <title>{iconTitle}</title>}
          <path d="M10 2 L12.3 7.7 L18 10 L12.3 12.3 L10 18 L7.7 12.3 L2 10 L7.7 7.7 Z" fill="#7dd3fc" />
          <circle cx="10" cy="10" r="2.2" fill="#e0f2fe" />
        </svg>
      );
    case 'IN_REVIEW':
      return (
        <svg {...svgProps}>
          {title !== undefined && <title>{iconTitle}</title>}
          <circle cx="9" cy="9" r="5.6" fill="#e879f926" stroke="#e879f9" strokeWidth="2" />
          <line x1="13.2" y1="13.2" x2="17.4" y2="17.4" stroke="#f0abfc" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="7.4" cy="7.4" r="1.4" fill="#fae8ff" />
        </svg>
      );
    case 'PAUSED':
      return (
        <svg {...svgProps}>
          {title !== undefined && <title>{iconTitle}</title>}
          <circle cx="10" cy="10" r="7.5" fill="#c084fc24" stroke="#c084fc" strokeWidth="2" />
          <rect x="7" y="6.3" width="2.2" height="7.4" rx="1" fill="#fcd34d" />
          <rect x="10.8" y="6.3" width="2.2" height="7.4" rx="1" fill="#fcd34d" />
        </svg>
      );
    case 'BLOCKED':
      return (
        <svg {...svgProps}>
          {title !== undefined && <title>{iconTitle}</title>}
          <polygon points="6.6,2.2 13.4,2.2 17.8,6.6 17.8,13.4 13.4,17.8 6.6,17.8 2.2,13.4 2.2,6.6" fill="#ef4444" stroke="#fda4af" strokeWidth="1.2" />
          <rect x="9.1" y="5.6" width="1.8" height="5.5" rx="0.9" fill="#fff" />
          <circle cx="10" cy="13.7" r="1.15" fill="#fff" />
        </svg>
      );
    case 'REJECTED':
      return (
        <svg {...svgProps}>
          {title !== undefined && <title>{iconTitle}</title>}
          <circle cx="10" cy="10" r="7.6" fill="#f43f5e2c" stroke="#f43f5e" strokeWidth="2" />
          <line x1="6.8" y1="6.8" x2="13.2" y2="13.2" stroke="#fda4af" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="13.2" y1="6.8" x2="6.8" y2="13.2" stroke="#fda4af" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'CANCELLED':
      return (
        <svg {...svgProps}>
          {title !== undefined && <title>{iconTitle}</title>}
          <circle cx="10" cy="10" r="7.4" fill="#94a3b81c" stroke="#94a3b8" strokeWidth="1.9" />
          <line x1="5.2" y1="14.8" x2="14.8" y2="5.2" stroke="#fbbf24" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
  }
}
