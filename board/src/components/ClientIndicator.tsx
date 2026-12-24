import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatClientActivityAriaLabel, getClientMeta, type ClientActivity } from '../clientActivity';
import { ClientIcon } from './ClientIcon';

export interface ClientIndicatorProps {
  activity: ClientActivity;
  /** Icon size in pixels (14 for task cards, 13 for tickets and role items). */
  size?: number;
  /** Header title shown in the hover/focus tooltip (e.g. 'Task #6' or 'Ticket T0104'). */
  title: string;
  /** Secondary header label in the tooltip (e.g. task state or ticket role). */
  subtitle?: string;
  /** Resting color mode ('mono' = quiet monochrome that reveals brand colors on hover/focus; 'color' = always colorful). */
  mode?: 'mono' | 'color';
  className?: string;
}

/** Variant D client indicator: quiet single icon (+ handoff or session-switch pip) with a fixed-portal tooltip. */
export function ClientIndicator({ activity, size = 14, title, subtitle, mode = 'mono', className }: ClientIndicatorProps) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<{ x: number; y: number } | null>(null);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const leadMeta = getClientMeta(activity.leadClient);
  const handoffMeta = getClientMeta(activity.handoffClient);
  const hasPip = handoffMeta !== null || activity.hasSessionSwitch;
  const isSessionPip = handoffMeta === null && activity.hasSessionSwitch;
  const pipKey = handoffMeta?.key ?? leadMeta?.key ?? 'unknown';

  const updatePosition = useCallback(() => {
    const tip = tooltipRef.current;
    const anchor = anchorRef.current;
    if (!tip || !anchor) return;

    const rect = tip.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const width = rect.width || 240;
    const height = rect.height || 90;

    const left = Math.max(margin, Math.min(vw - width - margin, anchor.x + 14));
    const top =
      anchor.y + height + 18 > vh
        ? Math.max(margin, anchor.y - height - 12)
        : Math.max(margin, anchor.y + 16);

    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
    tip.style.visibility = 'visible';
  }, []);

  useLayoutEffect(() => {
    if (open) {
      updatePosition();
    }
  }, [open, updatePosition, activity]);

  useEffect(() => {
    if (activity.leadClient === null) {
      setOpen(false);
      return;
    }
    if (!open) return;

    const close = () => setOpen(false);
    // Capture phase on window: the first `Esc` closes only the tooltip, before the panel or the ticket window sees it.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', close, true);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('blur', close);
    };
  }, [open, activity.leadClient]);

  if (leadMeta === null) {
    return null;
  }

  const ariaLabel = formatClientActivityAriaLabel(activity);
  const slotClass = className ? `cli-slot ${className}` : 'cli-slot';
  const hitClass = mode === 'mono' ? 'cli-hit cli-monochrome' : 'cli-hit';

  return (
    <span className={slotClass}>
      <span
        ref={triggerRef}
        className={hitClass}
        tabIndex={0}
        aria-label={ariaLabel}
        onMouseEnter={(event) => {
          anchorRef.current = { x: event.clientX, y: event.clientY };
          setOpen(true);
        }}
        onMouseMove={(event) => {
          anchorRef.current = { x: event.clientX, y: event.clientY };
          updatePosition();
        }}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => {
          const rect = triggerRef.current?.getBoundingClientRect();
          if (rect) {
            anchorRef.current = { x: rect.left + rect.width / 2, y: rect.bottom };
          }
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(false)}
      >
        <span className="cli-d-wrap">
          <ClientIcon client={leadMeta.slug} size={size} />
          {hasPip && (
            <span
              className={isSessionPip ? 'cli-pip is-sess' : 'cli-pip'}
              data-c={pipKey}
              aria-hidden="true"
            />
          )}
        </span>
      </span>
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            className="cli-tooltip"
            role="tooltip"
            style={{ left: -9999, top: -9999, visibility: 'hidden' }}
          >
            <div className="cli-tt-hdr">
              <span>{title}</span>
              {subtitle && <span className="cli-tt-sub">{subtitle}</span>}
            </div>
            {activity.steps.map((step, index) => (
              <div key={`${step.kind}-${step.client}-${index}`} className="cli-tt-row">
                <span className="cli-tt-act">{step.label}:</span>
                <ClientIcon client={step.client} size={13} />
                <span className="cli-tt-cli">{step.clientMeta.name}</span>
                {step.session && (
                  <span className="cli-tt-hash">
                    {step.clientMeta.prefix}:{step.session}
                  </span>
                )}
              </div>
            ))}
            {activity.hasSessionSwitch && (
              <div className="cli-tt-note">Different sessions of {leadMeta.name}</div>
            )}
          </div>,
          document.body,
        )}
    </span>
  );
}
