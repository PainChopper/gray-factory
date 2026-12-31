// Walks through the board in Safari through safaridriver (W3C WebDriver), takes screenshots and records the errors of
// the page. No dependencies. Used by macos-install.yml.
// BOARD_URL, when set, adds the empty board of the installation. The iPhone has its own script, macos-install-iphone.mjs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const DRIVER = process.env.WEBDRIVER_URL ?? 'http://127.0.0.1:4444';
const BOARD = process.env.BOARD_URL;
const DEMO = process.env.DEMO_URL ?? 'http://127.0.0.1:5181';
const OUT = process.env.OUT ?? 'safari';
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

async function newSession(attempt = 1) {
  try {
    return await call('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'safari' } } });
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

// The mouse. Places are those of the window.
const to = ({ x, y }, duration = 0) => ({ type: 'pointerMove', origin: 'viewport', x: Math.round(x), y: Math.round(y), duration });
const down = { type: 'pointerDown', button: 0 };
const up = { type: 'pointerUp', button: 0 };
async function act(actions, type = 'pointer') {
  const source = { type, id: type === 'key' ? 'keyboard' : 'mouse', actions };
  if (type === 'pointer') source.parameters = { pointerType: 'mouse' };
  await call('POST', `${session}/actions`, { actions: [source] });
  await call('DELETE', `${session}/actions`);
}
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

await call('POST', `${session}/window/rect`, { width: 1440, height: 900 });

if (BOARD) {
  await visit(BOARD, async () => {
    await step('the empty board', loaded);
  });
}
await visit(DEMO, mouseWalk);

await call('DELETE', session);

writeFileSync(join(OUT, 'page-errors.txt'), errors.length ? `${errors.join('\n')}\n` : 'none\n');
for (const line of errors) console.log(`page error: ${line}`);
console.log(`failed: ${failures.length}${failures.length ? ` (${failures.join('; ')})` : ''}, page errors: ${errors.length}`);
process.exitCode = failures.length || errors.length ? 1 : 0;
