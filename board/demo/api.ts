// Takes the place of src/api.ts in the demo build: the board lives in the memory of the page.
import { formatMoment } from '../src/age';
import type { BoardSnapshot, TicketDocuments } from '../src/model';
import type { ReviewFailure, ReviewRequest } from '../src/review';
import { applyStage, type DemoMeta, type DemoStage, type DemoTask, type DemoText } from './demoTask';

const DAY_MS = 86_400_000;

// `@demo-data` is the folder of one language, `@demo-stage` the one above it: see vite.demo.config.ts.
const one = <T>(files: Record<string, T>) => Object.values(files)[0];
const meta = one(import.meta.glob<DemoMeta>('@demo-data/meta.json', { import: 'default', eager: true }));
const stage = one(import.meta.glob<DemoStage>('@demo-stage/stage.json', { import: 'default', eager: true }));
/** `…/<task>/<file>` of a matched path as `<task>/<file>`. */
const byTask = <T>(files: Record<string, T>) =>
  new Map(Object.entries(files).map(([path, value]) => [path.split('/').slice(-2).join('/'), value]));
const structures = Object.values(import.meta.glob<DemoTask>('@demo-data/*/task.json', { import: 'default', eager: true }));
const words = byTask(import.meta.glob<DemoText>('@demo-data/*/text.json', { import: 'default', eager: true }));
// Not eager: a document is loaded when its ticket or a balloon is opened.
const texts = byTask(import.meta.glob<string>('@demo-data/*/*.md', { query: '?raw', import: 'default' }));

// All dates move by the same whole number of days: an open task keeps its age whenever the page is opened,
// and the dates in the texts agree with those on the cards.
const opened = Date.now();
const days = Math.floor((opened - Date.parse(meta.writtenFor)) / DAY_MS);
const move = (iso: string) => new Date(Date.parse(iso) + days * DAY_MS).toISOString();
const moveDay = (y: string, m: string, d: string) => move(`${y}-${m}-${d}T00:00:00Z`).slice(0, 10);
/** Moves `2026-12-27` and the `20261227-0758` of file names; other spellings of a date stay as they are. */
const moveText = (text: string) =>
  text
    .replace(/(?<!\d)(20\d\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?!\d)/g, (_, y, m, d) => moveDay(y, m, d))
    .replace(/(?<!\d)(20\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?=-\d{4}(?!\d))/g, (_, y, m, d) => moveDay(y, m, d).replaceAll('-', ''));
/** What the page takes for the present: the moment of the data, moved, and the time since the page was opened. */
const now = () => new Date(Date.parse(move(meta.writtenFor)) + Date.now() - opened).toISOString();
const moved = <T extends { createdAt: string; updatedAt: string }>(item: T): T => ({ ...item, createdAt: move(item.createdAt), updatedAt: move(item.updatedAt) });

const folders = structures
  .sort((a, b) => a.task.id - b.task.id)
  .map((folder) => {
    const text = words.get(`${folder.task.id}/text.json`)!;
    const shown = applyStage(
      { ...folder, task: moved(folder.task), tickets: folder.tickets.map((ticket) => moved(ticket)) },
      stage,
      move(meta.writtenFor),
    );
    return {
      ...shown,
      task: { ...shown.task, title: text.title, description: text.description && moveText(text.description) },
      tickets: shown.tickets.map((ticket) => {
        const { name, outcome } = text.tickets[ticket.ticketId];
        return {
          ...ticket,
          name,
          outcome: shown.open.has(ticket.ticketId) ? null : outcome && moveText(outcome),
          ticketPath: ticket.ticketPath && moveText(ticket.ticketPath),
          reportPath: ticket.reportPath && moveText(ticket.reportPath),
        };
      }),
    };
  });

const tickets = folders.flatMap((folder) => folder.tickets);
let tasks = folders.map(({ task }) => task);

export async function fetchBoard(): Promise<BoardSnapshot> {
  return {
    databasePath: 'demo data, changes stay in this tab',
    generatedAt: now(),
    tasks,
    tickets,
    ticketsByTask: Object.fromEntries(folders.map(({ task, tickets: own }) => [task.id, own.map((ticket) => ticket.ticketId)])),
    links: folders.flatMap((folder) => folder.links),
    taskLinks: folders.flatMap((folder) => folder.taskLinks),
  };
}

export async function fetchDocuments(ticketId: string): Promise<TicketDocuments> {
  const ticket = tickets.find((item) => item.ticketId === ticketId);
  if (!ticket) throw new Error('No such ticket.');
  const { role, name, state, taskId, ticketPath, reportPath } = ticket;
  const read = async (file: string) => {
    const load = texts.get(`${taskId}/${file}.md`);
    return load ? moveText(await load()) : null;
  };
  // A ticket without a report path is still in work: its report is not shown.
  const [statement, report] = await Promise.all([read(ticketId), reportPath ? read(`${ticketId}_report`) : null]);
  return {
    ticketId, role, name, state, ticketPath,
    hasTicket: statement !== null,
    ticketText: statement,
    hasReport: report !== null,
    reportPath,
    reportText: report,
  };
}

/** The decision lives until the page is reloaded; the files of a returned task are not kept. */
export async function postReview(taskId: number, body: ReviewRequest): Promise<ReviewFailure | null> {
  const moment = now();
  tasks = tasks.map((task) => {
    if (task.id !== taskId) return task;
    const change = { ...task, updatedAt: moment, lastMovedByClient: 'owner', lastMovedInSessionId: null };
    if (body.decision === 'accept') return { ...change, state: 'DONE' as const };
    const entry = `Returned by the owner ${formatMoment(moment)}\n${body.note}`;
    return { ...change, state: 'IN_PROGRESS' as const, description: task.description ? `${entry}\n\n${task.description}` : entry };
  });
  return null;
}

// Fails the type check when src/api.ts gets a new function or another signature.
({ fetchBoard, fetchDocuments, postReview }) satisfies typeof import('../src/api');
