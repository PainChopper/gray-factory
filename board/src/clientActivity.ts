import type { BoardTask, BoardTicket } from './model.ts';

export type KnownClientKey = 'claude-code' | 'antigravity' | 'codex' | 'owner';
export type ClientIconKey = KnownClientKey | 'unknown';
export type ClientActionKind = 'created' | 'claimed' | 'moved';

export interface ClientMeta {
  /** Normalized non-empty client slug (e.g. 'claude-code' or 'cursor'). */
  slug: string;
  /** Icon key in the board dictionary ('claude-code' | 'antigravity' | 'codex' | 'owner' | 'unknown'). */
  key: ClientIconKey;
  /** Human-readable client name. */
  name: string;
  /** Two-letter lowercase prefix used alongside short session hashes. */
  prefix: string;
  /** Two-letter uppercase monogram for compact displays. */
  short: string;
}

export interface ClientActivityStep {
  kind: ClientActionKind;
  label: 'Created' | 'Claimed' | 'Moved';
  client: string;
  clientMeta: ClientMeta;
  session: string | null;
}

export interface ClientActivity {
  leadClient: string | null;
  handoffClient: string | null;
  hasSessionSwitch: boolean;
  steps: ClientActivityStep[];
  legacySession: string | null;
}

const KNOWN_CLIENTS: Record<KnownClientKey, ClientMeta> = {
  'claude-code': {
    slug: 'claude-code',
    key: 'claude-code',
    name: 'Claude Code',
    prefix: 'cc',
    short: 'CC',
  },
  antigravity: {
    slug: 'antigravity',
    key: 'antigravity',
    name: 'Antigravity',
    prefix: 'ag',
    short: 'AG',
  },
  codex: {
    slug: 'codex',
    key: 'codex',
    name: 'Codex',
    prefix: 'cx',
    short: 'CX',
  },
  // Not a client program: the owner who accepts or returns a task on the board.
  owner: {
    slug: 'owner',
    key: 'owner',
    name: 'Owner',
    prefix: 'ow',
    short: 'OW',
  },
};

const ACTION_LABELS: Record<ClientActionKind, ClientActivityStep['label']> = {
  created: 'Created',
  claimed: 'Claimed',
  moved: 'Moved',
};

interface RawActivityPoint {
  kind: ClientActionKind;
  client: string | null | undefined;
  session: string | null | undefined;
}

/** Extracts the 8-character prefix of a session hash, or null when blank. */
export function shortSession(hash: string | null | undefined): string | null {
  if (!hash) return null;
  const trimmed = hash.trim();
  return trimmed.length > 0 ? trimmed.slice(0, 8) : null;
}

/** Normalizes a client slug by trimming whitespace; returns null for empty values. */
export function normalizeClientSlug(slug: string | null | undefined): string | null {
  if (!slug) return null;
  const trimmed = slug.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Resolves icon key and display metadata for a client slug, falling back to 'unknown' for future clients. */
export function getClientMeta(slug: string | null | undefined): ClientMeta | null {
  const normalized = normalizeClientSlug(slug);
  if (normalized === null) return null;

  const lowered = normalized.toLowerCase();
  if (Object.hasOwn(KNOWN_CLIENTS, lowered)) {
    return KNOWN_CLIENTS[lowered as KnownClientKey];
  }

  const clean = lowered.replace(/[^a-z0-9-]/g, '');
  const parts = clean.split('-').filter(Boolean);
  const rawCode =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`
      : parts.length === 1
        ? parts[0].slice(0, 2)
        : 'cl';

  return {
    slug: normalized,
    key: 'unknown',
    name: normalized,
    prefix: rawCode.toLowerCase(),
    short: rawCode.toUpperCase(),
  };
}

function buildClientActivity(points: readonly RawActivityPoint[], legacyFallbackHash: string | null | undefined): ClientActivity {
  const normalizedPoints = points.map((point) => ({
    kind: point.kind,
    client: normalizeClientSlug(point.client),
    session: shortSession(point.session),
  }));

  const distinctClients = new Set<string>();
  const distinctSessions = new Set<string>();
  const steps: ClientActivityStep[] = [];

  let firstClient: string | null = null;
  let leadClient: string | null = null;

  for (const point of normalizedPoints) {
    if (point.session !== null) {
      distinctSessions.add(point.session);
    }
    if (point.client === null) {
      continue;
    }

    const meta = getClientMeta(point.client);
    if (meta === null) {
      continue;
    }

    const canonicalSlug = meta.key === 'unknown' ? meta.slug : meta.key;
    distinctClients.add(canonicalSlug);
    if (firstClient === null) {
      firstClient = canonicalSlug;
    }
    leadClient = canonicalSlug;

    const prev = steps[steps.length - 1];
    if (prev && prev.client === canonicalSlug && prev.session === point.session) {
      continue;
    }

    steps.push({
      kind: point.kind,
      label: ACTION_LABELS[point.kind],
      client: canonicalSlug,
      clientMeta: meta,
      session: point.session,
    });
  }

  const handoffClient = firstClient !== null && leadClient !== null && firstClient !== leadClient ? firstClient : null;
  const hasSessionSwitch = distinctClients.size === 1 && distinctSessions.size > 1;
  const legacySession = steps.length === 0 ? shortSession(legacyFallbackHash) : null;

  return {
    leadClient,
    handoffClient,
    hasSessionSwitch,
    steps,
    legacySession,
  };
}

/** Resolves client indicator metadata and deduplicated activity steps for a task. */
export function resolveTaskClientActivity(
  task: Pick<
    BoardTask,
    'createdByClient' | 'createdInSessionId' | 'claimedByClient' | 'claimedInSessionId' | 'lastMovedByClient' | 'lastMovedInSessionId'
  >,
): ClientActivity {
  return buildClientActivity(
    [
      { kind: 'created', client: task.createdByClient, session: task.createdInSessionId },
      { kind: 'claimed', client: task.claimedByClient, session: task.claimedInSessionId },
      { kind: 'moved', client: task.lastMovedByClient, session: task.lastMovedInSessionId },
    ],
    task.claimedInSessionId,
  );
}

/** Resolves client indicator metadata and deduplicated activity steps for a ticket. */
export function resolveTicketClientActivity(
  ticket: Pick<BoardTicket, 'createdByClient' | 'createdInSessionId' | 'lastMovedByClient' | 'lastMovedInSessionId'>,
): ClientActivity {
  return buildClientActivity(
    [
      { kind: 'created', client: ticket.createdByClient, session: ticket.createdInSessionId },
      { kind: 'moved', client: ticket.lastMovedByClient, session: ticket.lastMovedInSessionId },
    ],
    ticket.lastMovedInSessionId ?? ticket.createdInSessionId,
  );
}

/** True when there is at least one client step or a legacy claimed session hash to display. */
export function hasClientActivity(activity: ClientActivity): boolean {
  return activity.steps.length > 0 || activity.legacySession !== null;
}

/** Accessible summary of client and session steps for aria-label attributes. */
export function formatClientActivityAriaLabel(activity: ClientActivity): string {
  if (activity.steps.length === 0) {
    return activity.legacySession ? `Claimed by session ${activity.legacySession}` : '';
  }
  return activity.steps
    .map((step) => `${step.label} by ${step.clientMeta.name}${step.session ? ` (${step.session})` : ''}`)
    .join(', ');
}
