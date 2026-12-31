// Walks through the board in Safari through safaridriver (W3C WebDriver), takes screenshots and records the errors of
// the page. No dependencies. Used by macos-install.yml.
// SIMULATOR=<udid> walks the demo with a finger in the iPhone simulator; without it the walk is with the mouse on the Mac,
// and BOARD_URL, when set, adds the empty board of the installation.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const DRIVER = process.env.WEBDRIVER_URL ?? 'http://127.0.0.1:4444';
const BOARD = process.env.BOARD_URL;
const DEMO = process.env.DEMO_URL ?? 'http://127.0.0.1:5181';
const OUT = process.env.OUT ?? 'safari';
const SIMULATOR = process.env.SIMULATOR;
const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf';
const ESCAPE = '\uE00C';

// WebDriver of Safari gives no console, and a script run after the load misses the errors of the load. So Safari opens
// the page through a local mirror that puts this recorder before the scripts of the page.
const RECORDER = `<script>
window.__errors = [];
addEventListener('error', (e) => __errors.push(e.message || 'failed to load ' + (e.target.src || e.target.href)), true);
addEventListener('unhandledrejection', (e) => __errors.push('unhandled rejection: ' + e.reason));
const report = console.error;
console.error = (...args) => { __errors.push(args.map(String).join(' ')); report(...args); };
</script>`;

function mirror(target) {
  const server = createServer(async (request, response) => {
    try {
      const answer = await fetch(target + request.url);
      const type = answer.headers.get('content-type') ?? 'application/octet-stream';
      let body = Buffer.from(await answer.arrayBuffer());
      if (type.startsWith('text/html')) body = body.toString().replace('<head>', `<head>${RECORDER}`);
      response.writeHead(answer.status, { 'content-type': type }).end(body);
    } catch (error) {
      response.writeHead(502).end(String(error));
    }
  });
  return new Promise((done) => server.listen(0, '127.0.0.1', () => done(server)));
}

async function call(method, path, body) {
  const response = await fetch(DRIVER + path, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body && JSON.stringify(body),
    // The first session of a simulator starts Safari on a phone that has just booted.
    signal: AbortSignal.timeout(180_000),
  });
  const { value } = await response.json();
  if (!response.ok) throw new Error(`${method} ${path}: ${value?.error} ${value?.message}`);
  return value;
}

async function until(what, probe) {
  const end = Date.now() + 30_000;
  for (;;) {
    const found = await probe().catch((error) => {
      if (Date.now() > end) throw error;
    });
    if (found) return found;
    if (Date.now() > end) throw new Error(`not seen in 30 s: ${what}`);
    await sleep(250);
  }
}

mkdirSync(OUT, { recursive: true });
await until('safaridriver is ready', () => call('GET', '/status'));

const wanted = { browserName: 'safari' };
if (SIMULATOR) Object.assign(wanted, { platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': SIMULATOR });

/** A session with a simulator sometimes fails at the first attempt. */
async function newSession(attempt = 1) {
  try {
    return await call('POST', '/session', { capabilities: { alwaysMatch: wanted } });
  } catch (error) {
    console.log(`new session, attempt ${attempt}: ${error.message}`);
    if (attempt === 3) throw error;
    await sleep(10_000);
    return newSession(attempt + 1);
  }
}

const { sessionId, capabilities } = await newSession();
console.log(`${capabilities.browserName} ${capabilities.browserVersion} on ${capabilities.platformName ?? 'the Mac'}`);

const session = `/session/${sessionId}`;
const run = (script, ...args) => call('POST', `${session}/execute/sync`, { script, args });
const see = (what, script, ...args) => until(what, () => run(script, ...args));
const count = (selector) => run('return document.querySelectorAll(arguments[0]).length', selector);

// The pointer: a mouse on the Mac, a finger on the phone. Places are those of the window.
const to = ({ x, y }, duration = 0) => ({ type: 'pointerMove', origin: 'viewport', x: Math.round(x), y: Math.round(y), duration });
const down = { type: 'pointerDown', button: 0 };
const up = { type: 'pointerUp', button: 0 };
const pause = (duration) => ({ type: 'pause', duration });
async function act(actions, type = 'pointer') {
  const source = { type, id: type === 'key' ? 'keyboard' : SIMULATOR ? 'finger' : 'mouse', actions };
  if (type === 'pointer') source.parameters = { pointerType: SIMULATOR ? 'touch' : 'mouse' };
  await call('POST', `${session}/actions`, { actions: [source] });
  await call('DELETE', `${session}/actions`);
}
const tap = (at) => act([to(at), down, up]);
const twice = (at) => act([to(at), down, up, down, up]);

/**
 * Places of the tree: on an arrow, on the number of a card, and in an empty spot far from every arrow. Only what is in
 * sight counts, so nothing has to be scrolled inside the tree. `null` until all three are there.
 */
const places = () =>
  see(
    'an arrow, a card and an empty spot of the tree in sight',
    `const field = document.querySelector('.tree-viewport');
     const stage = field?.querySelector('.tree-stage');
     if (!stage) return null;
     const box = field.getBoundingClientRect();
     const view = new DOMMatrix(getComputedStyle(stage).transform);
     const left = Math.max(box.left, 0) + 8, right = Math.min(box.right, innerWidth) - 8;
     const top = Math.max(box.top, 0) + 8, bottom = Math.min(box.bottom, innerHeight) - 8;
     const inside = ({ x, y }) => x > left && x < right && y > top && y < bottom;
     const busy = '[data-part="tree-card"], [data-part="tree-zoom-bar"], button, a, input, label';
     const free = (p) => { const hit = document.elementFromPoint(p.x, p.y); return field.contains(hit) && !hit.closest(busy); };
     const points = [...stage.querySelectorAll('path.edge-path:not(.folder)')].flatMap((path) => {
       const length = path.getTotalLength();
       return Array.from({ length: 41 }, (_, i) => {
         const at = path.getPointAtLength((length * i) / 40);
         return { x: box.left + field.clientLeft + view.e + at.x * view.a, y: box.top + field.clientTop + view.f + at.y * view.a, i };
       });
     });
     const arrow = points.filter((p) => inside(p) && free(p)).sort((a, b) => Math.abs(a.i - 20) - Math.abs(b.i - 20))[0];
     let empty = null, best = 0;
     for (let x = left + 20; x < right; x += 20) for (let y = top + 20; y < bottom; y += 20) {
       const far = Math.min(...points.map((p) => Math.hypot(p.x - x, p.y - y)));
       if (far > best && free({ x, y })) { best = far; empty = { x, y }; }
     }
     const card = [...stage.querySelectorAll('[data-part="tree-card"][data-role] :is(.n-id, .mini-num)')]
       .map((number) => { const r = number.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, number }; })
       .find((p) => inside(p) && p.number.contains(document.elementFromPoint(p.x, p.y)));
     return arrow && card && empty ? { arrow, card: { x: card.x, y: card.y }, empty } : null`,
  );

const failures = [];
const errors = [];
let shots = 0;

async function picture(name, suffix = '') {
  const file = `${String(++shots).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/gi, '-')}${suffix}`;
  try {
    writeFileSync(join(OUT, `${file}.png`), await call('GET', `${session}/screenshot`), 'base64');
  } catch (error) {
    console.log(`no screenshot of ${name}: ${error.message}`);
  }
}

/** One gesture and what it has to bring. A failed one is named, pictured and does not stop the walk. */
async function step(name, gesture) {
  let passed = true;
  try {
    await gesture();
    console.log(`ok: ${name}`);
  } catch (error) {
    passed = false;
    failures.push(name);
    console.log(`FAIL: ${name}: ${error.message}`);
  }
  await picture(name, passed ? '' : '-failed');
  return passed;
}

/** The errors of the page go with the page: they are read before it is left. */
async function collectErrors(target) {
  const seen = await run('return window.__errors ?? ["the recorder did not run"]').catch((error) => [error.message]);
  errors.push(...seen.map((text) => `${target}: ${text}`));
}

async function visit(target, walk) {
  const server = await mirror(target);
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await call('POST', `${session}/url`, { url: `${origin}/` });
    await walk(origin);
    if ((await count('.error')) > 0) throw new Error('the page shows an error message');
  } catch (error) {
    failures.push(target);
    console.log(`FAIL: ${target}: ${error.message}`);
  } finally {
    await collectErrors(target);
    server.closeAllConnections();
    server.close();
  }
}

const loaded = () => see('the lanes of the tasks', `return document.querySelector('[data-part="lanes"]') !== null`);
const windowOpen = () => see('the ticket window with its text', `return document.querySelector('[role="dialog"] .doc-path') !== null`);
const windowClosed = () => see('the ticket window closed', `return document.querySelector('[role="dialog"]') === null`);
const balloonOpen = () => see('the balloon of the arrow', `return document.querySelector('.balloon:not([style*="hidden"])') !== null`);
const balloonClosed = () => see('the balloon closed', `return document.querySelector('.balloon') === null`);

// The cards of the tasks whose trees have arrows and fit the screen of a phone, the largest tree first.
const TASK_CARDS = `[...document.querySelectorAll('[role="button"][aria-pressed]')]
  .map((card) => ({ card, tickets: Number(card.querySelector('.tcount b')?.textContent ?? 0) }))
  .filter(({ tickets }) => tickets > 1 && tickets <= 12)
  .sort((a, b) => b.tickets - a.tickets)
  .map(({ card }) => card)`;

async function showTree() {
  await see('the tree of the task', `return document.querySelector('.tree-stage path.edge-path') !== null`);
  await sleep(1000);
  await run(`document.querySelector('.tree-viewport').scrollIntoView({ block: 'center' })`);
  await sleep(1000);
}

async function openTree() {
  await loaded();
  const task = await see('a task card', `return ${TASK_CARDS}[0] ?? null`);
  await call('POST', `${session}/element/${task[ELEMENT]}/click`, {});
  await showTree();
}

/** The place of the middle of a button. */
const button = (selector) =>
  see(
    `the button ${selector}`,
    `const r = document.querySelector(arguments[0])?.getBoundingClientRect();
     return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null`,
    selector,
  );

// A task is opened on the phone as a person does it, by a finger on its card, and the log tells what the card got.

/** Brings the card into sight, starts to record what the page gets and tells where the middle of the card is. */
async function arm(id) {
  const find = `const card = ${TASK_CARDS}.find((found) => found.querySelector('.num').textContent === '#' + arguments[0]);`;
  await run(`${find} card.scrollIntoView({ block: 'center', inline: 'center' })`, id);
  await sleep(1000);
  return run(
    `${find}
     const name = (element) => element ? element.tagName.toLowerCase() + '.' + (element.getAttribute('class') ?? '').split(' ')[0] : 'nothing';
     // One set of listeners for a page; a second tap on it only takes the card anew.
     if (!window.__events) {
       for (const type of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'pointercancel', 'mouseover', 'click']) {
         document.addEventListener(type, (event) => {
           const at = event.changedTouches?.[0] ?? event;
           const { card, box } = window.__aimed;
           window.__events.push({ type, inside: card.contains(event.target), target: name(event.target), x: Math.round(at.clientX - box.x), y: Math.round(at.clientY - box.y) });
         }, { capture: true, passive: true });
       }
     }
     const box = card.getBoundingClientRect();
     const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
     const under = document.elementFromPoint(point.x, point.y);
     window.__aimed = { card, box };
     window.__events = [];
     return { ...point, width: Math.round(box.width), height: Math.round(box.height), under: name(under) + (card.contains(under) ? ' of the card' : ' NOT of the card'), scale: visualViewport.scale }`,
    id,
  );
}

async function tapCard(id, name, quickTwice) {
  const at = await arm(id);
  await act(quickTwice ? [to(at), down, up, pause(100), down, up] : [to(at), down, up]);
  const end = Date.now() + 5000;
  let opened = false;
  while (!opened && Date.now() < end) {
    await sleep(250);
    opened = (await run(`return document.querySelector('[data-part="selected-card"] .num')?.textContent ?? null`)) === `#${id}`;
  }
  await sleep(1000);
  const { events, scale } = await run('return { events: window.__events, scale: visualViewport.scale }');
  console.log(`${name} on #${id}: point ${Math.round(at.width / 2)},${Math.round(at.height / 2)} in a card ${at.width}x${at.height}, under it ${at.under}`);
  const told = events.map((e) => `${e.type}@${e.x},${e.y}${e.inside ? '' : `(outside: ${e.target})`}`);
  console.log(`  events: ${told.join(' ') || 'none'}`);
  return { opened, events, before: at.scale, after: scale };
}

function whyNot(events) {
  if (events.length === 0) return 'no event reached the page, the touch of the script is at fault';
  if (!events.some((event) => event.inside)) return 'the touch landed outside the card, the script is at fault';
  if (events.some((event) => event.type === 'pointercancel')) return 'Safari took the touch away (pointercancel)';
  if (!events.some((event) => event.inside && event.type === 'click')) return 'the card got the touch and no click, the point of the script is not at fault';
  return 'the card got the click and did not open, the board is at fault';
}

let loads = 0;
/** A fresh page: nothing is selected, unless the address names a task, and nothing is zoomed. */
async function reload(origin, hash = '') {
  await collectErrors(DEMO);
  await call('POST', `${session}/url`, { url: `${origin}/?load=${++loads}${hash}` });
  await loaded();
}

async function openTreeWithFinger(origin) {
  await loaded();
  const [first, second] = await see(
    'two task cards',
    `const found = ${TASK_CARDS};
     return found.length > 1 ? found.slice(0, 2).map((card) => card.querySelector('.num').textContent.slice(1)) : null`,
  );

  await step('one tap on a task card opens the task', async () => {
    const one = await tapCard(first, 'tap 1', false);
    if (one.opened) return console.log(`taps needed to open #${first}: 1`);
    const two = await tapCard(first, 'tap 2', false);
    if (two.opened) throw new Error(`taps needed to open #${first}: 2; after the first, ${whyNot(one.events)}`);
    throw new Error(`#${first} is not opened by 2 taps; ${whyNot(two.events)}`);
  });

  // What two quick taps do is only told: it does not fail the walk.
  await reload(origin);
  try {
    const quick = await tapCard(second, 'quick double tap (100 ms)', true);
    console.log(`note: quick double tap on #${second}: task opened: ${quick.opened ? 'yes' : 'no'}; page scale ${quick.before} before, ${quick.after} after`);
  } catch (error) {
    console.log(`not checked: quick double tap: ${error.message}`);
  }
  await picture('quick double tap on a task card');

  // The other gestures do not depend on the taps above.
  console.log(`the tree of #${first} is opened by its address for the other gestures`);
  await reload(origin, `#${first}`);
  await showTree();
}

async function mouseWalk() {
  if (!(await step('the tree of a task', openTree))) return;
  await step('the pointer resting on an arrow opens the balloon', async () => {
    const { arrow } = await places();
    await act([to({ x: arrow.x + 2, y: arrow.y + 2 }), to(arrow, 100)]);
    await balloonOpen();
  });
  await step('the pointer led away closes the balloon', async () => {
    const { empty } = await places();
    await act([to(empty, 100)]);
    await balloonClosed();
  });
  await step('a double click on a card opens the ticket', async () => {
    const { card } = await places();
    await twice(card);
    await windowOpen();
  });
  await step('Esc closes the ticket window', async () => {
    await act([{ type: 'keyDown', value: ESCAPE }, { type: 'keyUp', value: ESCAPE }], 'key');
    await windowClosed();
  });
}

const view = () => run(`return document.querySelector('.tree-stage').style.transform`);

async function fingerWalk(origin) {
  if (!(await step('the tree of a task', () => openTreeWithFinger(origin)))) return;
  // On a narrow screen the tree may start out of sight.
  await step('a tap on Fit brings the tree into sight', async () => {
    const fit = await see(
      'the Fit button',
      `const found = [...document.querySelectorAll('[data-part="tree-zoom-bar"] button')].find((b) => b.textContent.trim() === 'Fit');
       const r = found?.getBoundingClientRect();
       return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null`,
    );
    await tap(fit);
    await sleep(1000);
  });

  let finger;
  const held = await step('a finger held on an arrow opens the balloon', async () => {
    const { arrow } = await places();
    finger = arrow;
    await act([to(arrow), down, pause(1200), up]);
    await balloonOpen();
  });
  if (held) {
    await step('the balloon stays after the finger is lifted', async () => {
      await sleep(2000);
      await balloonOpen();
    });
    await step('the balloon is on the screen and not under the finger', async () => {
      const { left, top, right, bottom, width, height } = await run(
        `const r = document.querySelector('.balloon').getBoundingClientRect();
         return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: innerWidth, height: innerHeight }`,
      );
      if (left < 0 || top < 0 || right > width || bottom > height) throw new Error('the balloon goes over the edge of the screen');
      if (finger.x >= left && finger.x <= right && finger.y >= top && finger.y <= bottom) throw new Error('the balloon lies under the finger');
    });
    await step('a tap elsewhere closes the balloon', async () => {
      const { empty } = await places();
      await tap(empty);
      await balloonClosed();
    });
  } else console.log('not checked: the balloon after the lift and the tap elsewhere, there was no balloon');

  await step('one finger moves the tree', async () => {
    const { empty } = await places();
    const before = await view();
    // Several moves: the tree sets off from the first one that leaves the reach of a tap.
    const path = Array.from({ length: 6 }, (_, i) => to({ x: empty.x - 12 * (i + 1), y: empty.y - 8 * (i + 1) }, 50));
    await act([to(empty), down, ...path, up]);
    await until('the tree moved', async () => (await view()) !== before);
  });

  console.log('not checked: zoom with two fingers, safaridriver sends one finger only');

  await step('a double tap on a card opens the ticket', async () => {
    const { card } = await places();
    await twice(card);
    await windowOpen();
  });
  await step('a tap on Close closes the ticket window', async () => {
    await tap(await button('[role="dialog"] [aria-label="Close"]'));
    await windowClosed();
  });
}

// A phone has its own window.
if (!SIMULATOR) await call('POST', `${session}/window/rect`, { width: 1440, height: 900 });

if (BOARD) {
  await visit(BOARD, async () => {
    await step('the empty board', loaded);
  });
}
await visit(DEMO, SIMULATOR ? fingerWalk : mouseWalk);

await call('DELETE', session);

writeFileSync(join(OUT, 'page-errors.txt'), errors.length ? `${errors.join('\n')}\n` : 'none\n');
for (const line of errors) console.log(`page error: ${line}`);
console.log(`failed: ${failures.length}${failures.length ? ` (${failures.join('; ')})` : ''}, page errors: ${errors.length}`);
process.exitCode = failures.length || errors.length ? 1 : 0;
