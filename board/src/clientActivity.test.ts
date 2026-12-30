import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatClientActivityAriaLabel,
  getClientMeta,
  hasClientActivity,
  resolveTaskClientActivity,
  resolveTicketClientActivity,
  shortSession,
} from './clientActivity.ts';
import type { BoardTask, BoardTicket } from './model.ts';

function makeTask(overrides: Partial<BoardTask> = {}): BoardTask {
  return {
    id: 1,
    externalId: null,
    title: 'Sample task',
    description: null,
    claimedInSessionId: null,
    state: 'NEW',
    createdAt: '2026-12-15T10:00:00Z',
    updatedAt: '2026-12-15T10:00:00Z',
    createdByClient: null,
    createdInSessionId: null,
    claimedByClient: null,
    lastMovedByClient: null,
    lastMovedInSessionId: null,
    returns: [],
    ...overrides,
  };
}

function makeTicket(overrides: Partial<BoardTicket> = {}): BoardTicket {
  return {
    ticketId: 'T0107',
    taskId: 6,
    role: 'CODER',
    name: 'board-client-badges-ui',
    state: 'IN_PROGRESS',
    outcome: null,
    ticketPath: null,
    createdAt: '2026-12-15T10:00:00Z',
    updatedAt: '2026-12-15T10:00:00Z',
    createdByClient: null,
    createdInSessionId: null,
    lastMovedByClient: null,
    lastMovedInSessionId: null,
    hasBlocked: false,
    hasOutOfScope: false,
    ...overrides,
  };
}

test('shortSession returns 8-char prefix or null for empty values', () => {
  assert.strictEqual(shortSession(null), null);
  assert.strictEqual(shortSession(undefined), null);
  assert.strictEqual(shortSession(''), null);
  assert.strictEqual(shortSession('   '), null);
  assert.strictEqual(shortSession('d597a046abcdef123456'), 'd597a046');
  assert.strictEqual(shortSession('  7f3b91a2bbcc  '), '7f3b91a2');
  assert.strictEqual(shortSession('abc'), 'abc');
});

test('getClientMeta resolves known clients and normalizes unknown slugs', () => {
  assert.strictEqual(getClientMeta(null), null);
  assert.strictEqual(getClientMeta(undefined), null);
  assert.strictEqual(getClientMeta('   '), null);

  assert.deepStrictEqual(getClientMeta('claude-code'), {
    slug: 'claude-code',
    key: 'claude-code',
    name: 'Claude Code',
    prefix: 'cc',
    short: 'CC',
  });
  assert.deepStrictEqual(getClientMeta('antigravity'), {
    slug: 'antigravity',
    key: 'antigravity',
    name: 'Antigravity',
    prefix: 'ag',
    short: 'AG',
  });
  assert.deepStrictEqual(getClientMeta('codex'), {
    slug: 'codex',
    key: 'codex',
    name: 'Codex',
    prefix: 'cx',
    short: 'CX',
  });

  assert.deepStrictEqual(getClientMeta('cursor'), {
    slug: 'cursor',
    key: 'unknown',
    name: 'cursor',
    prefix: 'cu',
    short: 'CU',
  });
  assert.deepStrictEqual(getClientMeta('gemini-cli'), {
    slug: 'gemini-cli',
    key: 'unknown',
    name: 'gemini-cli',
    prefix: 'gc',
    short: 'GC',
  });
});

test('all null client fields yield empty task and ticket indicators', () => {
  const taskActivity = resolveTaskClientActivity(makeTask());
  assert.strictEqual(taskActivity.leadClient, null);
  assert.strictEqual(taskActivity.handoffClient, null);
  assert.strictEqual(taskActivity.hasSessionSwitch, false);
  assert.deepStrictEqual(taskActivity.steps, []);
  assert.strictEqual(taskActivity.legacySession, null);
  assert.strictEqual(hasClientActivity(taskActivity), false);

  const ticketActivity = resolveTicketClientActivity(makeTicket());
  assert.strictEqual(ticketActivity.leadClient, null);
  assert.strictEqual(ticketActivity.handoffClient, null);
  assert.strictEqual(ticketActivity.hasSessionSwitch, false);
  assert.deepStrictEqual(ticketActivity.steps, []);
  assert.strictEqual(ticketActivity.legacySession, null);
  assert.strictEqual(hasClientActivity(ticketActivity), false);
});

test('single client and single session yields no handoff, no session switch, and deduplicated step', () => {
  const sess = 'c4a4fd7a0000111122223333';
  const taskActivity = resolveTaskClientActivity(
    makeTask({
      createdByClient: 'claude-code',
      createdInSessionId: sess,
      claimedByClient: 'claude-code',
      claimedInSessionId: sess,
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: sess,
    }),
  );

  assert.strictEqual(taskActivity.leadClient, 'claude-code');
  assert.strictEqual(taskActivity.handoffClient, null);
  assert.strictEqual(taskActivity.hasSessionSwitch, false);
  assert.strictEqual(taskActivity.legacySession, null);
  assert.strictEqual(taskActivity.steps.length, 1);
  assert.strictEqual(taskActivity.steps[0].kind, 'created');
  assert.strictEqual(taskActivity.steps[0].label, 'Created');
  assert.strictEqual(taskActivity.steps[0].client, 'claude-code');
  assert.strictEqual(taskActivity.steps[0].session, 'c4a4fd7a');
  assert.strictEqual(hasClientActivity(taskActivity), true);
});

test('single client across two different 8-char sessions sets hasSessionSwitch without handoffClient', () => {
  const sess1 = '88a1c30f11112222';
  const sess2 = '488532a133334444';
  const taskActivity = resolveTaskClientActivity(
    makeTask({
      createdByClient: 'claude-code',
      createdInSessionId: sess1,
      claimedByClient: 'claude-code',
      claimedInSessionId: sess1,
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: sess2,
    }),
  );

  assert.strictEqual(taskActivity.leadClient, 'claude-code');
  assert.strictEqual(taskActivity.handoffClient, null);
  assert.strictEqual(taskActivity.hasSessionSwitch, true);
  assert.deepStrictEqual(
    taskActivity.steps.map((s) => ({ kind: s.kind, client: s.client, session: s.session })),
    [
      { kind: 'created', client: 'claude-code', session: '88a1c30f' },
      { kind: 'moved', client: 'claude-code', session: '488532a1' },
    ],
  );

  const ticketActivity = resolveTicketClientActivity(
    makeTicket({
      createdByClient: 'claude-code',
      createdInSessionId: sess1,
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: sess2,
    }),
  );
  assert.strictEqual(ticketActivity.leadClient, 'claude-code');
  assert.strictEqual(ticketActivity.handoffClient, null);
  assert.strictEqual(ticketActivity.hasSessionSwitch, true);
  assert.deepStrictEqual(
    ticketActivity.steps.map((s) => ({ kind: s.kind, client: s.client, session: s.session })),
    [
      { kind: 'created', client: 'claude-code', session: '88a1c30f' },
      { kind: 'moved', client: 'claude-code', session: '488532a1' },
    ],
  );
});

test('session of a point without a client does not count as a session switch', () => {
  const activity = resolveTaskClientActivity(
    makeTask({
      claimedInSessionId: 'd597a04600001111',
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: '488532a144445555',
    }),
  );

  assert.strictEqual(activity.leadClient, 'claude-code');
  assert.strictEqual(activity.hasSessionSwitch, false);
});

test('client handoff antigravity -> claude-code sets leadClient and handoffClient', () => {
  const ticketActivity = resolveTicketClientActivity(
    makeTicket({
      createdByClient: 'antigravity',
      createdInSessionId: '7f3b91a2aaaabbbb',
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: '488532a1ccccdddd',
    }),
  );

  assert.strictEqual(ticketActivity.leadClient, 'claude-code');
  assert.strictEqual(ticketActivity.handoffClient, 'antigravity');
  assert.strictEqual(ticketActivity.hasSessionSwitch, false);
  assert.deepStrictEqual(
    ticketActivity.steps.map((s) => ({ kind: s.kind, label: s.label, client: s.client, session: s.session })),
    [
      { kind: 'created', label: 'Created', client: 'antigravity', session: '7f3b91a2' },
      { kind: 'moved', label: 'Moved', client: 'claude-code', session: '488532a1' },
    ],
  );

  const taskActivity = resolveTaskClientActivity(
    makeTask({
      createdByClient: 'antigravity',
      createdInSessionId: 'd597a04600001111',
      claimedByClient: 'claude-code',
      claimedInSessionId: 'c4a4fd7a22223333',
      lastMovedByClient: 'claude-code',
      lastMovedInSessionId: '488532a144445555',
    }),
  );
  assert.strictEqual(taskActivity.leadClient, 'claude-code');
  assert.strictEqual(taskActivity.handoffClient, 'antigravity');
  assert.strictEqual(taskActivity.hasSessionSwitch, false);
  assert.deepStrictEqual(
    taskActivity.steps.map((s) => ({ kind: s.kind, client: s.client, session: s.session })),
    [
      { kind: 'created', client: 'antigravity', session: 'd597a046' },
      { kind: 'claimed', client: 'claude-code', session: 'c4a4fd7a' },
      { kind: 'moved', client: 'claude-code', session: '488532a1' },
    ],
  );
});

test('three-way task chain antigravity -> claude-code -> codex keeps all 3 steps', () => {
  const activity = resolveTaskClientActivity(
    makeTask({
      createdByClient: 'antigravity',
      createdInSessionId: '11111111aaaa',
      claimedByClient: 'claude-code',
      claimedInSessionId: '22222222bbbb',
      lastMovedByClient: 'codex',
      lastMovedInSessionId: '33333333cccc',
    }),
  );

  assert.strictEqual(activity.leadClient, 'codex');
  assert.strictEqual(activity.handoffClient, 'antigravity');
  assert.strictEqual(activity.hasSessionSwitch, false);
  assert.deepStrictEqual(
    activity.steps.map((s) => ({ kind: s.kind, client: s.client, session: s.session })),
    [
      { kind: 'created', client: 'antigravity', session: '11111111' },
      { kind: 'claimed', client: 'claude-code', session: '22222222' },
      { kind: 'moved', client: 'codex', session: '33333333' },
    ],
  );
  assert.match(formatClientActivityAriaLabel(activity), /Antigravity.*Claude Code.*Codex/);
});

test('unknown future slugs work in task and ticket activity resolution', () => {
  const activity = resolveTaskClientActivity(
    makeTask({
      createdByClient: 'cursor',
      createdInSessionId: '3c90e112abcd',
      claimedByClient: 'gemini-cli',
      claimedInSessionId: '9f8e7d6c1234',
      lastMovedByClient: 'gemini-cli',
      lastMovedInSessionId: '9f8e7d6c1234',
    }),
  );

  assert.strictEqual(activity.leadClient, 'gemini-cli');
  assert.strictEqual(activity.handoffClient, 'cursor');
  assert.strictEqual(activity.steps.length, 2);
  assert.strictEqual(activity.steps[0].clientMeta?.key, 'unknown');
  assert.strictEqual(activity.steps[0].clientMeta?.name, 'cursor');
  assert.strictEqual(activity.steps[0].clientMeta?.prefix, 'cu');
  assert.strictEqual(activity.steps[1].clientMeta?.key, 'unknown');
  assert.strictEqual(activity.steps[1].clientMeta?.name, 'gemini-cli');
  assert.strictEqual(activity.steps[1].clientMeta?.prefix, 'gc');
});

test('legacy task with only claimedInSessionId yields null leadClient and 8-char legacySession fallback', () => {
  const activity = resolveTaskClientActivity(
    makeTask({
      claimedInSessionId: 'b71e02d94c3a8f10e6d2',
    }),
  );

  assert.strictEqual(activity.leadClient, null);
  assert.strictEqual(activity.handoffClient, null);
  assert.strictEqual(activity.hasSessionSwitch, false);
  assert.deepStrictEqual(activity.steps, []);
  assert.strictEqual(activity.legacySession, 'b71e02d9');
  assert.strictEqual(hasClientActivity(activity), true);
});

test('the owner of the board has its own name and icon', () => {
  const meta = getClientMeta('owner');
  assert.deepStrictEqual([meta?.key, meta?.name], ['owner', 'Owner']);
});
