import { getClientMeta } from '../clientActivity';

export interface ClientIconProps {
  /** Raw client slug (e.g. 'claude-code', 'antigravity', 'codex', or a future slug). */
  client: string | null | undefined;
  /** Icon width and height in pixels. */
  size: number;
}

const CODEX_PETAL_ANGLES = [0, 60, 120, 180, 240, 300] as const;

/** SVG icon for tracking clients (Claude Code, Antigravity, Codex, the board owner, and unknown slug fallback). */
export function ClientIcon({ client, size }: ClientIconProps) {
  const meta = getClientMeta(client);
  if (meta === null) {
    return null;
  }

  const svgProps = {
    className: 'cli-svg',
    'data-c': meta.key,
    width: size,
    height: size,
    viewBox: '0 0 20 20',
    'aria-hidden': true,
  } as const;

  switch (meta.key) {
    case 'claude-code':
      return (
        <svg {...svgProps}>
          <g stroke="var(--cm)" strokeLinecap="round">
            <line x1="10" y1="2.2" x2="10" y2="17.8" strokeWidth="2.1" />
            <line x1="2.2" y1="10" x2="17.8" y2="10" strokeWidth="2.1" />
            <line x1="4.4" y1="4.4" x2="15.6" y2="15.6" strokeWidth="1.9" />
            <line x1="15.6" y1="4.4" x2="4.4" y2="15.6" strokeWidth="1.9" />
          </g>
          <circle cx="10" cy="10" r="2.7" fill="var(--ch)" />
        </svg>
      );
    case 'antigravity':
      return (
        <svg {...svgProps}>
          <path d="M10 2.6 L16.8 16.4 L13.4 16.4 L10 9.1 L6.6 16.4 L3.2 16.4 Z" fill="var(--cm)" />
          <circle cx="10" cy="14.9" r="2.0" fill="var(--ch)" />
        </svg>
      );
    case 'codex':
      return (
        <svg {...svgProps}>
          <g fill="none" stroke="var(--cm)" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            {CODEX_PETAL_ANGLES.map((deg) => (
              <path
                key={deg}
                d="M8.3 8.1 L8.3 5.0 A2.75 2.75 0 0 1 13.48 6.03 L11.06 7.43"
                transform={`rotate(${deg} 10 10)`}
              />
            ))}
          </g>
        </svg>
      );
    case 'owner':
      return (
        <svg {...svgProps}>
          <circle cx="10" cy="6.4" r="3.6" fill="var(--ch)" />
          <path d="M3.4 17.2 C3.4 13 6.3 11.4 10 11.4 C13.7 11.4 16.6 13 16.6 17.2 Z" fill="var(--cm)" />
        </svg>
      );
    case 'unknown':
      return (
        <svg {...svgProps}>
          <rect
            x="2.6"
            y="3.2"
            width="14.8"
            height="13.6"
            rx="3.4"
            fill="color-mix(in srgb,var(--cm) 12%,transparent)"
            stroke="var(--cm)"
            strokeWidth="1.6"
            strokeDasharray="2.4 1.6"
          />
          <path
            d="M6.3 7.6 L9.1 10 L6.3 12.4"
            fill="none"
            stroke="var(--ch)"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line x1="10.4" y1="12.5" x2="13.7" y2="12.5" stroke="var(--ch)" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
  }
}
