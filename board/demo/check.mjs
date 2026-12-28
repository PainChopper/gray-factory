// Checks the built demo and its sources: what fails here is not published.
// `node demo/check.mjs --data` only tells whether there is any data to build.
// DEMO_DATA and DEMO_OUT name the data and the built folder, as for vite.demo.config.ts.
// DEMO_FORBIDDEN_NAMES may name a file outside the repository with one forbidden word or phrase per line.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { userInfo } from 'node:os';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { ageStep } from '../src/age.ts';
import { TASK_STATES } from '../src/model.ts';
import { applyStage } from './demoTask.ts';

const board = join(import.meta.dirname, '..');
const tasksDir = resolve(process.env.DEMO_DATA ?? join(import.meta.dirname, 'tasks'));
const outDir = resolve(board, process.env.DEMO_OUT ?? 'dist-demo');
const stageFile = join(dirname(tasksDir), 'stage.json');
const folders = existsSync(tasksDir)
  ? readdirSync(tasksDir).filter((name) => existsSync(join(tasksDir, name, 'task.json')))
  : [];

if (folders.length === 0) {
  console.error('No demo data: <data>/<number>/task.json is missing; <data> is DEMO_DATA or board/demo/tasks.');
  console.error('The data holds meta.json and a folder per task with task.json, text.json, T0000.md and T0000_report.md.');
  process.exit(1);
}
if (!process.argv.includes('--data')) check();

function check() {
  const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
  const meta = json(join(tasksDir, 'meta.json'));
  const WRITTEN_FOR = meta.writtenFor;
  const stage = existsSync(stageFile) ? json(stageFile) : undefined;
  const filesOf = (dir) =>
    readdirSync(resolve(board, dir), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name));
  const built = filesOf(outDir);
  const data = filesOf(tasksDir);
  const files = [...new Set([...built, ...filesOf('demo'), ...data, join(board, 'vite.demo.config.ts')])];
  const short = (file) => relative(board, file).replaceAll('\\', '/');
  const read = (file) => readFileSync(file, 'utf8');

  /** The places of the matches in the names and the texts of the files, a few per file. */
  const search = (list, pattern, allowed = () => false) =>
    list.flatMap((file) => {
      const text = `${short(file)}\n${read(file)}`;
      return [...text.matchAll(pattern)]
        .filter((hit) => !allowed(hit[0], file))
        .slice(0, 3)
        .map((hit) => `${short(file)}: ${text.slice(Math.max(0, hit.index - 30), hit.index + 40).replaceAll('\n', ' ')}`);
    });

  test('the demo holds only pages, scripts, styles and texts', () => {
    const published = [...built, ...data].map(short);
    assert.deepEqual(published.filter((file) => !/\.(?:html|js|css|json|md)$|\.nojekyll$/.test(file)), []);
  });

  test('no Cyrillic', (context) => {
    if (meta.language === 'ru') return context.skip('the data is the Russian export, not for publication');
    // The page itself looks for some Russian words in ticket texts, so the build may hold those of src/ and no others.
    const words = /[\u0400-\u04FF]+/g;
    const own = new Set(
      filesOf('src').filter((file) => !/\.(?:test|stories)\./.test(file)).flatMap((file) => read(file).match(words) ?? []),
    );
    assert.deepEqual(search(files, words, (word, file) => built.includes(file) && own.has(word)), []);
  });

  // Paths of other projects stay: the data is real. The lab folder and the Windows account do not.
  test('no path of the lab folder and no account in a path', () => {
    const literal = (part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const lab = resolve(board, '..', '..').split(/[\\/]/).slice(1).map(literal).join('(?:\\\\+|/)');
    assert.deepEqual(search(files, new RegExp(`[A-Za-z]:(?:\\\\+|/)${lab}(?![\\w-])`, 'gi')), []);
    assert.deepEqual(search(files, new RegExp(`(?:Users|home)(?:\\\\+|/|-)${literal(userInfo().username)}(?!\\w)`, 'gi')), []);
  });

  test('session hashes are cut to eight characters', async () => {
    const long = (await load()).flatMap(({ task, tickets }) => [task, ...tickets]).flatMap((item) =>
      Object.entries(item).filter(([key, value]) => key.endsWith('SessionId') && value?.length > 8).map(([key]) => `${item.ticketId ?? `#${item.id}`}: ${key}`));
    assert.deepEqual(long, []);
  });

  test('no forbidden name', (context) => {
    const list = process.env.DEMO_FORBIDDEN_NAMES;
    if (!list) return context.skip('DEMO_FORBIDDEN_NAMES is not set');
    const names = read(list).split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    assert.ok(names.length > 0, 'the list of names is empty');
    const pattern = new RegExp(names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
    assert.deepEqual(search(files, pattern), []);
  });

  test('the page asks the host for nothing', () => {
    // The documents are chunks of their own, named after their files; their words may quote such calls.
    const own = built.filter((file) => file.endsWith('.js') && !/^T\d{4}/.test(basename(file)));
    assert.deepEqual(own.flatMap((file) => read(file).match(/fetch\(\s*[`"']\/api\/[a-z-]*/g) ?? []), []);
  });

  const load = () =>
    folders.map((folder) => ({
      folder,
      ...json(join(tasksDir, folder, 'task.json')),
      text: json(join(tasksDir, folder, 'text.json')),
    }));
  const repeated = (items) => items.filter((item, index) => items.indexOf(item) !== index);

  test('numbers are not repeated and agree with the folders', async () => {
    const all = await load();
    assert.deepEqual(repeated(all.map(({ task }) => task.id)), []);
    assert.deepEqual(repeated(all.flatMap(({ tickets }) => tickets.map((ticket) => ticket.ticketId))), []);
    const misplaced = all.flatMap(({ folder, task, tickets }) =>
      [...(folder === String(task.id) ? [] : [`#${task.id} in ${folder}`]), ...tickets.filter((t) => t.taskId !== task.id).map((t) => t.ticketId)]);
    assert.deepEqual(misplaced, []);
  });

  test('every task and ticket has its words and every file is named', () => {
    const all = load();
    const missing = all.flatMap(({ task, tickets, text }) => [
      ...(text.title ? [] : [`#${task.id}: no title`]),
      ...tickets.filter((ticket) => !text.tickets[ticket.ticketId]?.name).map((ticket) => `${ticket.ticketId}: no name`),
    ]);
    const named = new Set([
      join(tasksDir, 'meta.json'),
      ...all.flatMap(({ folder, tickets }) =>
        ['task.json', 'text.json', ...tickets.flatMap((t) => [`${t.ticketId}.md`, `${t.ticketId}_report.md`])].map((file) => join(tasksDir, folder, file))),
    ]);
    assert.deepEqual([...missing, ...data.filter((file) => !named.has(file)).map((file) => `${short(file)}: of no ticket`)], []);
  });

  test('links lead to what is in the demo and show in the texts', async () => {
    const all = await load();
    const tasks = new Set(all.map(({ task }) => task.id));
    const tickets = new Map(all.flatMap((folder) => folder.tickets.map((ticket) => [ticket.ticketId, ticket])));
    const broken = all.flatMap(({ links, taskLinks }) => [
      ...links.flatMap(({ from, to }) => {
        if (!tickets.has(from) || !tickets.has(to)) return [`${from} -> ${to}: no such ticket`];
        const statement = join(tasksDir, String(tickets.get(to).taskId), `${to}.md`);
        return existsSync(statement) && read(statement).includes(from) ? [] : [`${from} -> ${to}: ${to}.md does not name ${from}`];
      }),
      ...taskLinks
        .filter(({ fromTaskId, toTaskId }) => !tasks.has(fromTaskId) || !tasks.has(toTaskId))
        .map(({ fromTaskId, toTaskId }) => `#${fromTaskId} -> #${toTaskId}: no such task`),
    ]);
    assert.deepEqual(broken, []);
  });

  test('no date of a task or a ticket is later than the data was written for', () => {
    const late = load()
      .flatMap(({ task, tickets }) => [task, ...tickets])
      .filter((item) => [item.createdAt, item.updatedAt].some((moment) => !(Date.parse(moment) <= Date.parse(WRITTEN_FOR))))
      .map((item) => `${item.ticketId ?? `#${item.id}`}: ${item.createdAt} ${item.updatedAt}`);
    assert.deepEqual(late, []);
  });

  test('no document draws a picture', () => {
    // Code shows its text as it is.
    const prose = (file) => read(file).replace(/^[ \t>]*(```|~~~)[\s\S]*?^[ \t>]*\1/gm, '').replace(/(`+)[\s\S]*?\1/g, '');
    const drawn = data.filter((file) => file.endsWith('.md')).flatMap((file) =>
      [...prose(file).matchAll(/!\[[^\]\n]*\]\((?!<?https?:)[^)\n]*\)/g)].map(() => `${short(file)}: a picture`));
    assert.deepEqual(drawn, []);
  });

  test('all columns and all six steps of age are taken', () => {
    const tasks = load().map((folder) => applyStage(folder, stage, WRITTEN_FOR).task);
    assert.deepEqual((stage?.tasks ?? []).filter(({ task }) => !tasks.some(({ id }) => id === task)), []);
    assert.deepEqual(TASK_STATES.filter((state) => !tasks.some((task) => task.state === state)), []);
    const steps = new Set(tasks.map((task) => ageStep(task.state, task.updatedAt, WRITTEN_FOR)));
    assert.deepEqual([0, 1, 2, 3, 4, 5].filter((step) => !steps.has(step)), []);
  });
}
