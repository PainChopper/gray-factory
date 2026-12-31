// Walks through the demo of the board in Safari of an iPhone simulator with real touches and tells what each of them has
// changed on the page. No dependencies. Used by macos-install.yml.
//
// Three sides take part. The finger is an Xcode test (macos-install-finger) that touches the screen as told: safaridriver
// sends touches that never come to the page. Two taps in a row are made by the mouse of the Mac over the window of
// Simulator, see Mouse.swift there. The page is opened in the ordinary Safari through a local mirror that puts
// `probe` before its scripts; the probe answers questions about the page and records what comes to it. This script says
// where to touch, and judges by the page alone: `ok` needs a touch that came to the page and a change that was not there
// before it.
import { execFile } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createSocketServer } from 'node:net';
import { availableParallelism, loadavg } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const DEMO = process.env.DEMO_URL ?? 'http://127.0.0.1:5181';
const OUT = process.env.OUT ?? 'safari-iphone';
const SIMULATOR = process.env.SIMULATOR;
/** The program built from Mouse.swift. */
const MOUSE = process.env.MOUSE;
const PAGE_PORT = 5183;
/** The same number is in Finger.swift. */
const FINGER_PORT = 5184;
/** How far from its aim, in pixels of the page, a touch may land. */
const NEAR = 3;

const run = (file, ...args) => promisify(execFile)(file, args.map(String), { timeout: 120_000 });
const simctl = (...args) => run('xcrun', 'simctl', ...args);
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
/** Tells a slow machine from a slow page. */
const loadOfMac = () => `the load of the Mac is ${loadavg()[0].toFixed(1)} on ${availableParallelism()} cores`;

async function until(what, probe, time = 30_000) {
  const end = Date.now() + time;
  for (;;) {
    const found = await probe();
    if (found) return found;
    if (Date.now() > end) throw new Error(`not seen in ${time / 1000} s: ${what}`);
    await sleep(200);
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// In the page. These functions are sent there as text, so each of them uses only what is inside it.

/** Runs before the scripts of the page: records its errors, its touches and its changes, and answers the script. */
function probe(load) {
  const errors = [];
  addEventListener('error', (e) => errors.push(e.message || 'failed to load ' + (e.target.src || e.target.href)), true);
  addEventListener('unhandledrejection', (e) => errors.push('unhandled rejection: ' + e.reason));
  const report = console.error;
  console.error = (...args) => {
    errors.push(args.map(String).join(' '));
    report(...args);
  };

  const text = (selector) => document.querySelector(selector)?.textContent.trim() ?? null;
  const round = (n) => Math.round(n * 100) / 100;
  const shownBalloon = () => [...document.querySelectorAll('.balloon')].find((found) => getComputedStyle(found).visibility !== 'hidden');
  const openTask = () => text('[data-part="selected-card"] .num');
  const openTicket = () => text(':is([role="dialog"], dialog[open]) .num');
  const state = () => {
    const field = document.querySelector('.tree-viewport');
    const stage = field?.querySelector('.tree-stage');
    const view = stage && new DOMMatrix(getComputedStyle(stage).transform);
    const box = field?.getBoundingClientRect();
    const shown = shownBalloon()?.getBoundingClientRect();
    return {
      task: openTask(),
      tree: view ? { x: round(view.e), y: round(view.f), zoom: round(view.a) } : null,
      wholeTree:
        !!stage &&
        [...stage.querySelectorAll('[data-part="tree-card"]')].every((card) => {
          const r = card.getBoundingClientRect();
          return r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom;
        }),
      balloon: shown ? { left: round(shown.left), top: round(shown.top), right: round(shown.right), bottom: round(shown.bottom) } : null,
      ticket: openTicket(),
      ticketText: document.querySelector(':is([role="dialog"], dialog[open]) .doc-path') !== null,
      pageZoom: round(visualViewport.scale),
      pageScroll: Math.round(scrollY),
      selectedText: getSelection().toString().slice(0, 40),
    };
  };

  const record = { from: 0, list: [] };
  const add = (entry) => record.list.push({ ms: Math.round(performance.now() - record.from), ...entry });
  /** When the board was drawn, and when the page was too busy to run its timers. */
  const pace = { drawn: null, stalls: [] };
  const name = (target) => {
    if (!target?.tagName) return 'the document';
    const part = target.closest('[data-part]')?.dataset.part;
    return target.tagName.toLowerCase() + '.' + (target.getAttribute('class') ?? '').split(' ')[0] + (part ? ` in ${part}` : '');
  };
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel', 'pointerdown', 'pointerup', 'pointercancel', 'gesturestart', 'mouseover', 'click', 'dblclick', 'contextmenu']) {
    // On the window and before the board, which may drop an event there.
    addEventListener(
      type,
      (event) => {
        for (const at of event.changedTouches ?? [event]) {
          add({ type, trusted: event.isTrusted, late: Math.round(performance.now() - event.timeStamp), x: round(at.clientX), y: round(at.clientY), target: name(event.target), inTree: !!event.target.closest?.('.tree-viewport'), fingers: event.touches?.length, detail: /click/.test(type) ? event.detail : undefined });
        }
      },
      { capture: true, passive: true },
    );
  }
  // When a change came: a balloon has to open while the finger is still down.
  let last = {};
  let tick = performance.now();
  setInterval(() => {
    const late = performance.now() - tick - 50;
    if (late > 100) pace.stalls.push({ at: tick, late });
    tick = performance.now();
    if (!pace.drawn && document.querySelector('[data-part="lanes"]')) pace.drawn = tick;
    const now = { task: openTask(), balloon: shownBalloon() !== undefined, ticket: openTicket() };
    for (const key of Object.keys(now)) if (key in last && now[key] !== last[key]) add({ type: 'change', what: `${key}: ${last[key]} -> ${now[key]}` });
    last = now;
  }, 50);

  window.__probe = {
    errors,
    state,
    start: () => {
      record.from = performance.now();
      record.list = [];
      return state();
    },
    record: () => record.list,
    pace: () => ({ ...pace, from: record.from, ready: document.readyState }),
  };

  (async () => {
    let answer = {};
    for (;;) {
      try {
        // An answer that is lost on the way, or whose request hangs, is sent again.
        answer.sent = (answer.sent ?? 0) + 1;
        const response = await fetch(`/__probe?load=${load}`, { method: 'POST', body: JSON.stringify(answer), signal: AbortSignal.timeout(20_000) });
        const question = response.status === 200 ? await response.json() : null;
        answer = {};
        if (!question) continue;
        const { id, source, args } = question;
        const from = performance.now();
        try {
          answer = { id, value: (await (0, eval)(`(${source})`)(...args)) ?? null };
        } catch (error) {
          answer = { id, error: String(error) };
        }
        answer.took = Math.round(performance.now() - from);
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  })();
}

/** The task whose tree has arrows and fits the screen of a phone, the largest such tree. Its card is brought into sight. */
function findTask() {
  const [card] = [...document.querySelectorAll('[role="button"][aria-pressed]')]
    .map((found) => ({ found, tickets: Number(found.querySelector('.tcount b')?.textContent ?? 0) }))
    .filter(({ tickets }) => tickets > 1 && tickets <= 12)
    .sort((a, b) => b.tickets - a.tickets)
    .map(({ found }) => found);
  if (!card) return null;
  card.scrollIntoView({ block: 'center', inline: 'center' });
  return card.querySelector('.num').textContent.trim();
}

/** The middle of the card of a task, if nothing lies over it. */
function placeOfTask(id) {
  const card = [...document.querySelectorAll('[role="button"][aria-pressed]')].find((found) => found.querySelector('.num')?.textContent.trim() === id);
  const r = card?.getBoundingClientRect();
  const at = r && { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  return at && card.contains(document.elementFromPoint(at.x, at.y)) ? at : null;
}

/**
 * Scrolls the page until the number of a card lies in the strip that a ticket window leaves above or below itself, and
 * gives its middle. The window is not there yet: an empty one, unseen, tells its frame.
 */
function placeBesideWindow() {
  const cover = document.createElement('div');
  cover.className = 'backdrop';
  cover.style.cssText = 'position:fixed;inset:0;visibility:hidden';
  cover.innerHTML = '<div class="dialog"></div>';
  document.body.append(cover);
  const { left, top, right, bottom } = cover.firstChild.getBoundingClientRect();
  cover.remove();
  for (const y of [top / 2, (bottom + innerHeight) / 2]) {
    for (const number of document.querySelectorAll('.tree-stage [data-part="tree-card"][data-role] :is(.n-id, .mini-num)')) {
      const middle = () => {
        const r = number.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      };
      scrollBy({ top: middle().y - y, behavior: 'instant' });
      const at = middle();
      const beside = at.y < top - 5 || at.y > bottom + 5;
      if (beside && number.contains(document.elementFromPoint(at.x, at.y))) return { ...at, ticket: number.textContent.trim(), frame: { left, top, right, bottom }, page: { width: innerWidth, height: innerHeight } };
    }
  }
  return null;
}

/** The middle of the button with this text or label, if nothing lies over it. */
function placeOfButton(scope, label) {
  const button = [...document.querySelectorAll(`${scope} button`)].find((found) => (found.getAttribute('aria-label') ?? found.textContent.trim()) === label);
  const r = button?.getBoundingClientRect();
  const at = r && { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  return at && button.contains(document.elementFromPoint(at.x, at.y)) ? at : null;
}

/** A place in the tree: on an arrow, on the number of a ticket card, or the empty spot farthest from every arrow. */
function placeInTree(kind) {
  const field = document.querySelector('.tree-viewport');
  const stage = field?.querySelector('.tree-stage');
  if (!stage) return null;
  const box = field.getBoundingClientRect();
  const view = new DOMMatrix(getComputedStyle(stage).transform);
  const left = Math.max(box.left, 0) + 8;
  const right = Math.min(box.right, innerWidth) - 8;
  const top = Math.max(box.top, 0) + 8;
  const bottom = Math.min(box.bottom, innerHeight) - 8;
  const inside = ({ x, y }) => x > left && x < right && y > top && y < bottom;

  if (kind === 'card') {
    for (const number of stage.querySelectorAll('[data-part="tree-card"][data-role] :is(.n-id, .mini-num)')) {
      const r = number.getBoundingClientRect();
      const at = { x: r.x + r.width / 2, y: r.y + r.height / 2, ticket: number.textContent.trim() };
      if (inside(at) && number.contains(document.elementFromPoint(at.x, at.y))) return at;
    }
    return null;
  }

  const free = ({ x, y }) => {
    const hit = document.elementFromPoint(x, y);
    return field.contains(hit) && !hit.closest('[data-part="tree-card"], [data-part="tree-zoom-bar"], button, a, input, label');
  };
  const points = [...stage.querySelectorAll('path.edge-path:not(.folder)')].flatMap((path) => {
    const length = path.getTotalLength();
    return Array.from({ length: 41 }, (_, i) => {
      const at = path.getPointAtLength((length * i) / 40);
      return { x: box.left + field.clientLeft + view.e + at.x * view.a, y: box.top + field.clientTop + view.f + at.y * view.a, fromMiddle: Math.abs(i - 20) };
    });
  });
  if (kind === 'arrow') return points.filter((p) => inside(p) && free(p)).sort((a, b) => a.fromMiddle - b.fromMiddle)[0] ?? null;

  let empty = null;
  // Nearer than this a finger may still find the arrow.
  let best = 30;
  for (let x = left + 20; x < right; x += 20) {
    for (let y = top + 20; y < bottom; y += 20) {
      const far = Math.min(...points.map((p) => Math.hypot(p.x - x, p.y - y)));
      if (far > best && free({ x, y })) {
        best = far;
        empty = { x, y };
      }
    }
  }
  return empty;
}

// ---------------------------------------------------------------------------------------------------------------------
// The page, asked through the mirror.

/** The page opened last: its request that waits for a question, and the question it has not answered yet. */
let page = null;
/** The page the walk is on. Another one means that the page was loaded anew or that Safari has opened one more tab. */
let current = 0;
let loads = 0;

function flush() {
  if (!page?.waiting || !page.question) return;
  const response = page.waiting;
  page.waiting = null;
  const { id, source, args } = page.question;
  response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id, source, args }));
}

async function answerProbe(request, response, load) {
  let body = '';
  for await (const chunk of request) body += chunk;
  if (!page || load > page.load) {
    page?.question?.done({ error: 'the page was loaded anew before it answered' });
    page = { load, waiting: null, question: null, last: 0 };
  }
  if (load < page.load) return; // A page that was left: it is never answered.
  page.silent = false;
  const answer = JSON.parse(body);
  if (page.question && answer.id === page.question.id) {
    page.question.done(answer);
    page.question = null;
  }
  page.waiting = response;
  // The page gives a request up in 20 seconds.
  setTimeout(() => {
    if (page?.waiting !== response) return;
    page.waiting = null;
    response.writeHead(204).end();
  }, 10_000).unref();
  // A question still without an answer has not come to the page: it is put again.
  flush();
}

const mirror = createServer(async (request, response) => {
  const url = new URL(request.url, DEMO);
  if (url.pathname === '/__probe') return answerProbe(request, response, Number(url.searchParams.get('load')));
  try {
    const answer = await fetch(url);
    const type = answer.headers.get('content-type') ?? 'application/octet-stream';
    let content = Buffer.from(await answer.arrayBuffer());
    if (type.startsWith('text/html')) content = content.toString().replace('<head>', () => `<head><script>(${probe})(${++loads})</script>`);
    response.writeHead(answer.status, { 'content-type': type, 'cache-control': 'no-store' }).end(content);
  } catch (error) {
    response.writeHead(502).end(String(error));
  }
});

/** Runs a function in the page, once, however long the way there and back. */
async function ask(source, ...args) {
  if (!page) throw new Error('no page is open');
  if (page.load !== current) throw new Error('the page was loaded anew by itself, or another tab of Safari came to the front');
  if (page.silent) throw new Error('the page does not answer');
  const asked = page;
  const from = Date.now();
  const answer = new Promise((done) => (asked.question = { id: ++asked.last, source: String(source), args, done }));
  flush();
  const late = new AbortController();
  const { value, error, took, sent } = await Promise.race([
    answer,
    sleep(60_000, { error: `the page has not answered in 60 s, ${loadOfMac()}` }, { signal: late.signal }).catch(() => ({})),
  ]);
  late.abort();
  if (took === undefined) {
    asked.question = null;
    asked.silent = true;
  } else if (Date.now() - from > 5000) {
    console.log(`  the page took ${seconds(Date.now() - from)} to answer, ${seconds(took)} of them for the work itself; the answer was sent ${sent} times; ${loadOfMac()}`);
  }
  if (error) throw new Error(error);
  return value;
}

const state = () => ask(() => window.__probe.state());
const see = (what, source, ...args) => until(what, () => ask(source, ...args));

const errors = [];
/** The errors of a page go with it: they are read before it is left. Gives whether the page is alive and in sight. */
async function collectErrors() {
  if (page.load !== current) errors.push(`page ${current} was left not by the walk: its errors are not known`);
  current = page.load;
  try {
    const seen = await ask(() => ({ errors: window.__probe.errors, hidden: document.hidden }));
    errors.push(...seen.errors);
    if (seen.hidden) console.log('  the page is hidden: something else is in front');
    return !seen.hidden;
  } catch (error) {
    errors.push(`the errors of page ${current} are not known: ${error.message}`);
    return false;
  }
}

/** Opens the board, or the tree of a task by its hash, on a fresh page: in the page itself if it answers, otherwise by the simulator, in a new tab. */
async function open(hash = '') {
  const before = page?.load ?? 0;
  const address = `/?fresh=${before}${hash}`;
  const opened = (time) => until('the page in Safari', () => page && page.load > before, time).catch((error) => console.log(`  ${error.message}`));
  if (page && (await collectErrors())) {
    // The page may be gone before its answer comes.
    await ask((url) => void setTimeout(() => location.assign(url), 300), address).catch(() => {});
    await opened(60_000);
  }
  const anew = !page || page.load === before;
  // A simulator that has just booted may take more than a minute to open an address, or not open it at all.
  for (let attempt = 1; (!page || page.load === before) && attempt <= 3; attempt++) {
    console.log(`  the simulator opens the page, attempt ${attempt}`);
    await simctl('openurl', SIMULATOR, `http://127.0.0.1:${PAGE_PORT}${address}`).catch((error) => console.log(`  openurl: ${error.message}`));
    await opened(90_000);
  }
  if (!page || page.load === before) throw Object.assign(new Error('Safari does not open the page, the check is at fault'), { fatal: 'Safari did not open the page' });
  // An address that was asked for twice may open one more tab late.
  if (anew) await sleep(3000);
  current = page.load;
  await see('the lanes of the tasks', () => document.querySelector('[data-part="lanes"]') !== null);
  // The bars of Safari in a new tab may be of another height.
  if (anew && corner) await findCorner();
}

/** What goes before a touch proves nothing by itself: if it fails, it is made once more. `again` begins with a fresh page. */
async function prepare(act, again = act) {
  try {
    return await act();
  } catch (error) {
    if (error.fatal) throw error;
    console.log(`  ${error.message}; once more on a fresh page`);
    return again();
  }
}

async function showTree() {
  await see('the tree of the task', () => document.querySelector('.tree-stage path.edge-path') !== null);
  await sleep(1000);
  await ask(() => void document.querySelector('.tree-viewport').scrollIntoView({ block: 'center' }));
  await sleep(1000);
}

// ---------------------------------------------------------------------------------------------------------------------
// The finger.

const socketServer = createSocketServer();
const connected = new Promise((resolve) => socketServer.once('connection', resolve));
let finger = null;
/** The size of the screen, told by the finger. */
let screen = null;

/** Without the finger, or with its answers no longer matching the orders, the walk cannot go on. */
const lost = (message) => Object.assign(new Error(`${message}, the check is at fault`), { fatal: 'the finger was gone' });

async function nextAnswer(time, what) {
  const late = new AbortController();
  const answer = await Promise.race([finger.lines.next(), sleep(time, null, { signal: late.signal }).catch(() => null)]);
  late.abort();
  if (!answer) throw lost(`${what}: no answer of the finger in ${time / 1000} s`);
  if (answer.done) throw lost(`${what}: the finger is gone, see the log of its test`);
  return JSON.parse(answer.value);
}

async function command(order) {
  finger.socket.write(`${JSON.stringify(order)}\n`);
  // XCTest waits for a quiet screen before each touch, up to a minute.
  return nextAnswer(150_000, order.kind);
}

/** Where the page begins on the screen; known after the first touch that came to the page. */
let corner = null;
const onScreen = ({ x, y }) => ({ x: Math.round(x + corner.x), y: Math.round(y + corner.y) });

// Two hands make the touches: `place` turns a point of the page into one of theirs, `landed` learns from where the touch came.
const xctest = {
  screen: 'the screen',
  place: onScreen,
  send: command,
  // Safari may have moved the page on the screen; the next touch goes by the place of this one.
  landed: (place, first) => {
    corner = { x: place.x - first.x, y: place.y - first.y };
  },
};

/** The mouse over the window of Simulator. The window opens here, so that it does not slow down what goes before. */
async function openMouse() {
  const { stdout } = await run('xcode-select', '-p');
  await run('open', `${stdout.trim()}/Applications/Simulator.app`, '--args', '-CurrentDeviceUDID', SIMULATOR);
  let told = '';
  const found = await until(
    'a window of Simulator',
    async () => {
      told = (await run(MOUSE, 'window')).stdout.trim();
      return JSON.parse(told).windows.find(({ Width, Height }) => Width > 150 && Height > 300);
    },
    90_000,
  ).finally(() => console.log(`  Simulator: ${told}`));
  await sleep(5000);

  // Where the phone is in the window and how large is told by two taps under the veil.
  const middle = { x: Math.round(found.X + found.Width / 2), y: Math.round(found.Y + found.Height / 2) };
  const other = { x: Math.round(middle.x - found.Width / 5), y: Math.round(middle.y - found.Height / 5) };
  const seen = [];
  for (const at of [middle, other]) {
    const first = await tapUnderVeil(() => run(MOUSE, 'tap', at.x, at.y, 1), `mouse: tap at ${at.x},${at.y} of the Mac`);
    if (!first) throw new Error('3 taps of the mouse in the window of Simulator, none came to the page, the check is at fault');
    seen.push(first);
  }
  const scale = { x: (middle.x - other.x) / (seen[0].x - seen[1].x), y: (middle.y - other.y) / (seen[0].y - seen[1].y) };
  if (!(scale.x > 0.1 && Math.abs(scale.x - scale.y) < 0.1)) throw new Error(`the taps of the mouse do not tell where the phone is: ${JSON.stringify({ middle, other, seen })}`);
  return {
    screen: "the Mac's screen",
    place: ({ x, y }) => ({ x: Math.round(middle.x + (x - seen[0].x) * scale.x), y: Math.round(middle.y + (y - seen[0].y) * scale.y) }),
    send: async ({ x, y, taps }) => {
      await run(MOUSE, 'tap', x, y, taps);
      return { complaints: [] };
    },
    landed: () => {},
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// The walk.

const STEPS = {
  touch: 'a touch reaches the page',
  task: 'one tap on a task card opens the task',
  hold: 'a finger held on an arrow opens the balloon',
  stays: 'the balloon stays after the finger is lifted',
  placed: 'the balloon is on the screen and not under the finger',
  away: 'a tap elsewhere closes the balloon',
  drag: 'one finger moves the tree',
  fit: 'a tap on Fit shows the whole tree',
  pinch: 'two fingers zoom the tree',
  ticket: 'a double tap on a card opens its ticket',
  close: 'a tap on Close closes the ticket window',
  beside: 'a double tap where the backdrop of the window will be leaves the window open',
  closeAtOnce: 'a tap on Close right after such a double tap closes the window',
};
const results = new Map();
let shots = 0;

async function picture(name) {
  const file = join(OUT, `${String(++shots).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/gi, '-')}`);
  await simctl('io', SIMULATOR, 'screenshot', `${file}.png`).catch((error) => console.log(`  no screenshot: ${error.message}`));
  return file;
}

/** One step of the walk. A failed one is named, pictured and does not stop the walk, unless there is nothing to walk with. */
async function step(key, act) {
  console.log(`\n${STEPS[key]} (${Math.round(performance.now() / 1000)} s from the start)`);
  let failure = null;
  try {
    await act();
  } catch (error) {
    failure = error;
  }
  results.set(key, failure ? `FAIL: ${failure.message}` : 'ok');
  console.log(`${failure ? 'FAIL' : 'ok'}: ${STEPS[key]}${failure ? `: ${failure.message}` : ''}`);
  if (failure?.fatal) throw failure;
  const file = await picture(`${key}${failure ? '-failed' : ''}`);
  if (failure?.silent) {
    // Something of Safari or of the system may lie over the page.
    const { seen } = await command({ kind: 'describe' }).catch((error) => ({ seen: error.message }));
    writeFileSync(`${file}-screen.txt`, `${seen}\n`);
    console.log(`  what XCTest sees on the screen: ${file}-screen.txt`);
  }
  return !failure;
}

function skip(why, ...keys) {
  for (const key of keys) results.set(key, `not checked: ${why}`);
}

function tell(record) {
  const told = [];
  let moves = 0;
  for (const { ms, type, x, y, target, fingers, what, trusted, late, detail } of record) {
    if (type === 'touchmove') {
      moves++;
      continue;
    }
    if (moves) told.push(`touchmove x${moves}`);
    moves = 0;
    told.push(type === 'change' ? `${ms} ms [${what}]` : `${ms} ms ${type}${detail === undefined ? '' : ` (detail ${detail})`}${trusted ? '' : ' (made by a script)'} ${x},${y} on ${target}${fingers > 1 ? `, ${fingers} fingers` : ''}${late > 100 ? `, came to the page ${late} ms late` : ''}`);
  }
  if (moves) told.push(`touchmove x${moves}`);
  return told;
}

function showRecord(record) {
  console.log('  page got:');
  for (const line of tell(record)) console.log(`    ${line}`);
  if (record.length === 0) console.log('    nothing');
}

const real = (record, wanted) => record.filter(({ type, trusted }) => type === wanted && trusted);
const starts = (record) => real(record, 'touchstart');

/** Why the page is not as it had to be: the touch, Safari or the board. */
function blame(record, at, taps = 1) {
  const [first] = starts(record);
  if (at && Math.hypot(first.x - at.x, first.y - at.y) > NEAR) return `the touch landed at ${first.x},${first.y} instead of ${Math.round(at.x)},${Math.round(at.y)}, the check is at fault`;
  if (!at && starts(record).some(({ inTree }) => !inTree)) return 'a finger landed beside the tree, the check is at fault';
  if (record.some(({ type }) => type === 'touchcancel' || type === 'pointercancel')) return 'Safari took the touch away (cancel)';
  if (taps === 1) return 'the page got the touch and did not answer it so';
  // Safari may keep the second touch of a double tap to itself and send only the clicks.
  const [touches, clicks, doubles] = ['touchstart', 'click', 'dblclick'].map((type) => real(record, type).length);
  const came = touches >= taps || clicks >= taps || doubles > 0;
  return `for ${taps} taps the page got ${touches} touchstart, ${clicks} click, ${doubles} dblclick: ${came ? 'both taps came and it did not answer them so' : 'a tap was lost, the check is at fault'}`;
}

/** Why a touch may have stayed without a click: did it come too early, or to a busy page? */
async function tellPace(first) {
  const { drawn, stalls, from, ready } = await ask(() => window.__probe.pace());
  const at = from + first.ms;
  const longest = (some) => (some.length ? `${some.length} times, the longest ${seconds(Math.max(...some.map(({ late }) => late)))}` : 'never');
  console.log(`  no click after the touch: it came ${seconds(at)} after the page began to load and ${seconds(at - drawn)} after the board was drawn; the page is ${ready}`);
  console.log(`  the page was busy for more than 0.1 s: in the 5 s before the touch ${longest(stalls.filter((stall) => stall.at < at && stall.at + stall.late > at - 5000))}, after it ${longest(stalls.filter((stall) => stall.at + stall.late > at))}, since the load ${longest(stalls)}; ${loadOfMac()}`);
}

/**
 * Makes one touch and judges it by the page. `wanted` looks at the page after the touch and before it, and says what is
 * wrong, or nothing. It has to say something before the touch: what is already there proves nothing.
 */
async function touch(order, at, wanted, hand = xctest) {
  const before = await ask(() => window.__probe.start());
  if (!wanted(before, before)) throw new Error('the page was already so before the touch, it would prove nothing');
  const place = at ? hand.place(at) : {};
  console.log(`  finger: ${order.kind}${at ? ` at ${Math.round(at.x)},${Math.round(at.y)} of the page, ${place.x},${place.y} of ${hand.screen}` : ''}${Object.entries(order).map(([key, value]) => (key === 'kind' ? '' : `, ${key} ${value}`)).join('')}`);
  const from = Date.now();
  const { complaints } = await hand.send({ ...order, ...place });
  console.log(`  it took ${((Date.now() - from) / 1000).toFixed(1)} s with the waits`);
  for (const complaint of complaints) console.log(`  XCTest: ${complaint}`);

  let after = await state();
  const end = Date.now() + 5000;
  while (wanted(after, before) && Date.now() < end) {
    await sleep(200);
    after = await state();
  }
  // It has to stay so.
  await sleep(500);
  after = await state();
  const record = await ask(() => window.__probe.record());
  showRecord(record);
  const changed = Object.keys(after).filter((key) => JSON.stringify(after[key]) !== JSON.stringify(before[key]));
  console.log(`  changed: ${changed.map((key) => `${key} ${JSON.stringify(before[key])} -> ${JSON.stringify(after[key])}`).join('; ') || 'nothing'}`);

  const [first] = starts(record);
  if (!first) {
    const came = real(record, 'click').length ? 'a click came to the page without a touch' : 'no touch came to the page';
    throw Object.assign(new Error(`${came}${complaints.length ? `; XCTest: ${complaints.join('; ')}` : ', the check is at fault'}`), { silent: true });
  }
  const wrong = wanted(after, before);
  const why = wrong && blame(record, at, order.taps);
  if (wrong && order.kind === 'tap' && real(record, 'click').length === 0) await tellPace(first).catch((error) => console.log(`  how busy the page was is not known: ${error.message}`));
  if (at) hand.landed(place, first);
  if (wrong) throw new Error(`${wrong}; ${why}`);
  return { record, first, before, after };
}

/** A tap under a veil, so that the board gets nothing. Gives the touch that came to the page, if one did in three attempts. */
async function tapUnderVeil(tap, name) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await ask(() => {
      const veil = document.createElement('div');
      veil.id = '__veil';
      veil.style.cssText = 'position:fixed;inset:0;z-index:2147483647;touch-action:none';
      veil.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });
      document.documentElement.append(veil);
      window.__probe.start();
    });
    await tap();
    await sleep(1000);
    const record = await ask(() => {
      document.getElementById('__veil').remove();
      return window.__probe.record();
    });
    console.log(`  ${name}; page got: ${tell(record).join(' | ') || 'nothing'}`);
    const [first] = starts(record);
    if (first) return first;
    await sleep(3000);
  }
  return null;
}

/** The first touch: it proves the way and tells where the page is on the screen. */
async function findCorner() {
  const at = { x: screen.width / 2, y: screen.height / 2 };
  const tap = async () => {
    for (const complaint of (await command({ kind: 'tap', ...at })).complaints) console.log(`  XCTest: ${complaint}`);
  };
  const first = await tapUnderVeil(tap, `finger: tap at ${at.x},${at.y} of the screen`);
  if (!first) throw Object.assign(new Error('3 taps in the middle of the screen, none came to the page'), { silent: true });
  xctest.landed(at, first);
  console.log(`  the page begins at ${corner.x},${corner.y} of the screen`);
}

async function walk() {
  if (!(await step('touch', () => prepare(findCorner, () => open().then(findCorner))))) {
    return skip('no touch comes to the page', ...Object.keys(STEPS).slice(1));
  }

  let task = null;
  const opens = ({ task: open }) => open !== task && `the open task is ${open ?? 'none'}, not ${task}`;
  const tapTask = async () => touch({ kind: 'tap' }, await see(`the card of ${task}`, placeOfTask, task), opens);
  const opened = await step('task', async () => {
    const look = () => see('a task card', findTask);
    task = await prepare(look, () => open().then(look));
    await sleep(1000);
    await tapTask();
  });
  if (!task) return skip('no task card was found', ...Object.keys(STEPS).slice(2));
  if (!opened) {
    // Told to the reader only: is it the first tap alone that is lost?
    const second = await tapTask().then(
      () => 'opens the task',
      (error) => error.message,
    );
    console.log(`  note: the second tap: ${second}`);
  }

  // A step goes on where the one before it ended, and after a failed one on a fresh page.
  const freshTree = () => open(task).then(showTree);
  let ready =
    opened &&
    (await showTree().then(
      () => true,
      (error) => console.log(`  ${error.message}`),
    ));
  const treeStep = async (key, act) => {
    ready = await step(key, async () => {
      if (!ready) await prepare(freshTree);
      await act();
    });
    return ready;
  };

  let held;
  const opensBalloon = await treeStep('hold', async () => {
    held = await touch({ kind: 'hold', seconds: 1.5 }, await see('an arrow in sight', placeInTree, 'arrow'), (now) => !now.balloon && 'no balloon');
    const shown = held.record.findIndex(({ type, what }) => type === 'change' && what === 'balloon: false -> true');
    const lifted = held.record.findIndex(({ type }) => type === 'touchend');
    if (shown === -1 || (lifted !== -1 && shown > lifted)) throw new Error('the balloon came only after the finger was lifted');
  });
  const stays =
    opensBalloon &&
    (await treeStep('stays', async () => {
      await sleep(2000);
      if (!(await state()).balloon) throw new Error('the balloon is gone in 2 s');
    }));
  if (!opensBalloon) skip('there was no balloon', 'stays', 'placed', 'away');
  else if (!stays) skip('the balloon did not stay', 'placed', 'away');
  else {
    await step('placed', async () => {
      const { balloon: place } = await state();
      if (!place) throw new Error('there is no balloon any more');
      const { width, height } = await ask(() => ({ width: innerWidth, height: innerHeight }));
      const { x, y } = held.first;
      console.log(`  balloon ${JSON.stringify(place)}, page ${width}x${height}, finger at ${x},${y}`);
      if (place.left < 0 || place.top < 0 || place.right > width || place.bottom > height) throw new Error('the balloon goes over the edge of the screen');
      if (x >= place.left && x <= place.right && y >= place.top && y <= place.bottom) throw new Error('the balloon lies under the finger');
    });
    await treeStep('away', async () => {
      await touch({ kind: 'tap' }, await see('an empty spot of the tree', placeInTree, 'empty'), (now) => now.balloon && 'the balloon is still there');
    });
  }

  await treeStep('drag', async () => {
    const from = await see('an empty spot of the tree', placeInTree, 'empty');
    // Towards the middle of the screen: at its edges a finger belongs to Safari.
    const by = { x: from.x > screen.width / 2 ? -80 : 80, y: from.y > screen.height / 2 ? -60 : 60 };
    const to = onScreen({ x: from.x + by.x, y: from.y + by.y });
    await touch({ kind: 'drag', toX: to.x, toY: to.y }, from, ({ tree }, { tree: old }) => {
      const moved = { x: tree.x - old.x, y: tree.y - old.y };
      if (tree.zoom !== old.zoom) return 'the zoom of the tree changed';
      // The tree sets off when the finger has left the reach of a tap, so it goes a little less than the finger.
      const follows = (axis) => moved[axis] * Math.sign(by[axis]) > Math.abs(by[axis]) / 2;
      return !(follows('x') && follows('y')) && `the finger went by ${by.x},${by.y}, the tree by ${Math.round(moved.x)},${Math.round(moved.y)}`;
    });
  });

  await treeStep('fit', async () => {
    const at = await see('the Fit button', placeOfButton, '[data-part="tree-zoom-bar"]', 'Fit');
    await touch({ kind: 'tap' }, at, (now, old) => {
      if (JSON.stringify(now.tree) === JSON.stringify(old.tree)) return `the tree stayed as it was, zoom ${now.tree.zoom}`;
      return !now.wholeTree && 'a part of the tree is out of sight';
    });
  });

  await treeStep('pinch', async () => {
    await touch({ kind: 'pinch', scale: 1.6, velocity: 1 }, null, (now, old) => {
      if (now.pageZoom !== old.pageZoom) return `the page was zoomed instead of the tree: ${old.pageZoom} -> ${now.pageZoom}`;
      return now.tree.zoom < old.tree.zoom * 1.15 && `the zoom of the tree was ${old.tree.zoom}, now ${now.tree.zoom}`;
    });
  });

  const opensTicket = (ticket) => (now, old) => {
    if (!now.ticket) return 'no ticket window';
    // A small card shows the last digits only.
    if (!now.ticket.endsWith(ticket.replace(/\D/g, ''))) return `the window of ${now.ticket} instead of ${ticket}`;
    if (now.pageZoom !== old.pageZoom) return `the page was zoomed too: ${old.pageZoom} -> ${now.pageZoom}`;
    return !now.ticketText && 'the ticket window has no text';
  };
  const openTicket = async (kind, hand) => {
    const at = await see('the number of a card in sight', placeInTree, 'card');
    await touch({ kind, taps: 2 }, at, opensTicket(at.ticket), hand);
  };
  // Each time on a fresh page, so that the card has its first size and place whatever the touches above have done.
  console.log('\nfor comparison, doubleTap() of XCTest, which leaves no time between the taps');
  await prepare(freshTree)
    .then(() => openTicket('doubleTap', xctest))
    .then(
      () => console.log('note: doubleTap() opens the ticket'),
      (error) => {
        if (error.fatal) throw error;
        console.log(`note: doubleTap() does not open the ticket: ${error.message}`);
      },
    );
  let mouse = null;
  const ticket = await step('ticket', async () => {
    await prepare(freshTree);
    mouse = await openMouse().catch(async (error) => {
      const file = join(OUT, 'mac-screen.png');
      await run('screencapture', '-x', file).then(() => console.log(`  the screen of the Mac: ${file}`), () => {});
      throw error;
    });
    await openTicket('two taps', mouse);
  });
  const placeOfClose = () => see('the Close button', placeOfButton, ':is([role="dialog"], dialog[open])', 'Close');
  if (!ticket) skip('the ticket window did not open as it has to', 'close');
  else {
    await step('close', async () => {
      await touch({ kind: 'tap' }, await placeOfClose(), (now) => now.ticket && 'the ticket window is still open');
    });
  }

  // Safari may send the click of a double tap after the window has opened. Beside the window that click would close it.
  if (!mouse) return skip('the mouse of the Mac does not touch the phone', 'beside', 'closeAtOnce');
  const inWindow = ({ target }) => / in cover$/.test(target ?? '');
  const findBeside = async () => {
    await prepare(freshTree);
    const at = await see('a card that can be brought beside the frame of the window', placeBesideWindow);
    await sleep(1000);
    console.log(`  the window will take ${JSON.stringify(at.frame)} of the page ${JSON.stringify(at.page)}; the card ${at.ticket} is at ${Math.round(at.x)},${Math.round(at.y)}`);
    return at;
  };
  let close = null;
  const beside = await step('beside', async () => {
    const at = await findBeside();
    const { first } = await touch({ kind: 'two taps', taps: 2 }, at, opensTicket(at.ticket), mouse).catch(async (error) => {
      const record = await ask(() => window.__probe.record()).catch(() => []);
      const came = record.find((event) => event.type === 'click' && inWindow(event));
      throw came ? new Error(`${error.message}; the window had opened, and the click of the same tap came to ${came.target}`) : error;
    });
    const onBackdrop = await ask((x, y) => document.elementFromPoint(x, y)?.matches('.backdrop') ?? false, first.x, first.y);
    console.log(`  the place of the finger is ${onBackdrop ? '' : 'not '}on the backdrop of the window`);
    if (!onBackdrop) throw new Error('the finger was not over the backdrop, the check is at fault');
    close = await placeOfClose();
    await sleep(1000);
    const now = await state();
    const wrong = opensTicket(at.ticket)(now, now);
    if (wrong) throw new Error(`a second later: ${wrong}`);
  });
  if (!beside) return skip('the step before it failed', 'closeAtOnce');
  await step('closeAtOnce', async () => {
    const at = await findBeside();
    await ask(() => window.__probe.start());
    // Nothing is asked between the two, so that the finger comes to Close as soon as it can.
    await mouse.send({ ...mouse.place(at), taps: 2 });
    await mouse.send({ ...mouse.place(close), taps: 1 });
    const recordNow = () => ask(() => window.__probe.record());
    const isOnClose = ({ x, y }) => Math.hypot(x - close.x, y - close.y) <= NEAR;
    await until('a touch on Close', async () => starts(await recordNow()).some(isOnClose), 10_000).catch((error) => console.log(`  ${error.message}`));
    await sleep(1000);
    const record = await recordNow();
    showRecord(record);
    const press = starts(record).find(isOnClose);
    if (!press) throw new Error(real(record, 'click').some(isOnClose) ? 'a click came to Close without a touch' : 'no touch came to Close, the check is at fault');
    const lifted = record.findLast(({ type, ms }) => type === 'touchend' && ms < press.ms);
    if (!lifted) throw new Error('no touch came to the card, the check is at fault');
    console.log(`  the finger came to Close ${press.ms - lifted.ms} ms after it had left the card`);
    if (!inWindow(press)) throw new Error(`the window was not there when the finger came to Close, but ${press.target}`);
    if ((await state()).ticket) throw new Error('the ticket window is still open');
  });
}

mkdirSync(OUT, { recursive: true });
await new Promise((done) => mirror.listen(PAGE_PORT, '127.0.0.1', done));
await new Promise((done) => socketServer.listen(FINGER_PORT, '127.0.0.1', done));

let broken = null;
let awake;
try {
  const socket = await Promise.race([connected, sleep(300_000, null, { ref: false })]);
  if (!socket) throw new Error('the finger has not come in 5 minutes, see the log of its test');
  // An end of the connection is told by the lines.
  socket.on('error', () => {});
  finger = { socket, lines: createInterface({ input: socket })[Symbol.asyncIterator]() };
  // The finger gives up after 75 seconds of silence; an empty line is no order.
  awake = setInterval(() => socket.write('\n'), 15_000);
  screen = await nextAnswer(180_000, 'Safari in front');
  console.log(`the finger is ready: ${JSON.stringify(screen)}`);
  await prepare(open);
  console.log(`the page: ${JSON.stringify(await ask(() => ({ width: innerWidth, height: innerHeight, browser: navigator.userAgent })))}`);
  await walk();
  await collectErrors();
} catch (error) {
  broken = error;
  console.log(`\nFAIL: the walk stopped: ${error.message}`);
  await picture('stopped');
}

console.log('\nResult');
for (const [key, name] of Object.entries(STEPS)) console.log(`  ${name}: ${results.get(key) ?? `not checked: ${broken?.fatal ? `${broken.fatal}, the check is at fault` : 'the walk did not come to it'}`}`);
writeFileSync(join(OUT, 'page-errors.txt'), errors.length ? `${errors.join('\n')}\n` : 'none\n');
for (const line of errors) console.log(`page error: ${line}`);
const failed = [...results.values()].filter((result) => result.startsWith('FAIL')).length;
console.log(`failed: ${failed}, not checked: ${Object.keys(STEPS).length - failed - [...results.values()].filter((result) => result === 'ok').length}, page errors: ${errors.length}`);

// The finger ends its test when the connection is closed.
clearInterval(awake);
finger?.socket.destroy();
socketServer.close();
mirror.closeAllConnections();
mirror.close();
process.exitCode = broken || failed || errors.length ? 1 : 0;
