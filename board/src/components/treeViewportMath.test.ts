import assert from 'node:assert/strict';
import test from 'node:test';
import { computeCardView, computeFitView, computeInitialView, computeZoomScale, isInSight, isMiniScale, pickTopRow, MIN_SCALE, MAX_SCALE, revealRect, scrollToCenter, VIEW_PAD } from './treeViewportMath.ts';

test('computeInitialView preserves minimum 0.7 scale on deep graphs', () => {
  const view = computeInitialView({
    viewportWidth: 1200,
    viewportHeight: 560,
    canvasLeft: 0,
    canvasTop: 0,
    canvasWidth: 600,
    canvasHeight: 3888,
  }, []);

  assert.strictEqual(view.scale, 0.7);
  assert.strictEqual(view.y, 0);
});

// At 0.7 the plain view of this canvas is x = -155: the root at 390 is whole in it, the one at 16 is not.
const narrow = { viewportWidth: 390, viewportHeight: 560, canvasLeft: 0, canvasTop: 0, canvasWidth: 1000, canvasHeight: 500 };
const root = (id: string, x: number, y = 16) => ({ id, x, y, width: 220, height: 96 });
const own = [root('a', 390), root('b', 16), root('child', 390, 200)];

test('a root the owner has lifted does not take the first view from a whole root', () => {
  const drawn = [own[0]!, { ...own[1]!, y: 15 }, own[2]!];
  assert.strictEqual(computeInitialView(narrow, pickTopRow(own, drawn, new Set(['b']))).x, -155);
  // With every root moved by the owner there is nothing to move to.
  assert.strictEqual(computeInitialView(narrow, pickTopRow(own, [root('a', 700, 15), drawn[1]!, own[2]!], new Set(['a', 'b']))).x, -155);
});

test('a folder of another task above the roots does not take the first view from a whole root', () => {
  const drawn = [...own, root('folder', 16, -124)];
  assert.strictEqual(computeInitialView(narrow, pickTopRow(own, drawn, new Set())).x, -155);
  // With no whole root the view still moves to a root, not to the folder.
  const cut = [root('b', 16), root('c', 700)];
  assert.strictEqual(computeInitialView(narrow, pickTopRow(cut, [...cut, root('folder', 16, -124)], new Set())).x, -372);
});

test('the top row is that of the own layout, each card at its drawn place', () => {
  // A card of the row drawn elsewhere than the layout put it, though not by the owner, counts where it stands.
  const drawn = [root('a', 700, 30), root('b', 16), root('child', 390, 200)];
  assert.deepStrictEqual(pickTopRow(own, drawn, new Set()), drawn.slice(0, 2));
});

test('the first view moves sideways only when no card of the top row is whole in it', () => {
  // At 0.7 the canvas is 700 wide in a viewport of 390: the plain view is x = -155.
  const metrics = { viewportWidth: 390, viewportHeight: 560, canvasLeft: 0, canvasTop: 0, canvasWidth: 1000, canvasHeight: 500 };
  const card = (x: number) => ({ x, width: 220 });
  // Of the two cut cards the nearer one goes to the middle.
  assert.deepStrictEqual(computeInitialView(metrics, [card(16), card(700)]), { x: -372, y: 0, scale: 0.7 });
  // A top card that is whole keeps the plain view, at either edge; one cut by a pixel does not.
  for (const x of [222, 558]) assert.strictEqual(computeInitialView(metrics, [card(16), card(x)]).x, -155);
  assert.notStrictEqual(computeInitialView(metrics, [card(220)]).x, -155);
  assert.notStrictEqual(computeInitialView(metrics, [card(560)]).x, -155);
});

test('computeFitView scales below 0.25 so a 20-level chain fits completely in viewport', () => {
  const metrics = {
    viewportWidth: 1200,
    viewportHeight: 560,
    canvasLeft: 0,
    canvasTop: 0,
    canvasWidth: 600,
    canvasHeight: 3888,
  };
  const view = computeFitView(metrics);

  assert.ok(view.scale < MIN_SCALE, `Expected Fit scale (${view.scale}) < ${MIN_SCALE}`);
  assert.ok(view.scale > 0);
  assert.ok(metrics.canvasHeight * view.scale + VIEW_PAD * 2 <= metrics.viewportHeight + 1e-6);
});

test('a canvas that reaches left of and above zero is fitted whole', () => {
  const metrics = { viewportWidth: 1200, viewportHeight: 560, canvasLeft: -900, canvasTop: -400, canvasWidth: 1800, canvasHeight: 1000 };
  for (const view of [computeFitView(metrics), computeInitialView(metrics, [])]) {
    const middle = view.x + (metrics.canvasLeft + metrics.canvasWidth / 2) * view.scale;
    assert.ok(Math.abs(middle - metrics.viewportWidth / 2) <= 1);
  }
  const fit = computeFitView(metrics);
  assert.ok(Math.abs(fit.y + metrics.canvasTop * fit.scale - VIEW_PAD) <= 1);
  assert.ok(Math.abs(computeInitialView(metrics, []).y + metrics.canvasTop * computeInitialView(metrics, []).scale) <= 1);
});

test('computeFitView guards against zero or invalid dimensions', () => {
  const zeroView = computeFitView({
    viewportWidth: 0,
    viewportHeight: 0,
    canvasLeft: 0,
    canvasTop: 0,
    canvasWidth: 600,
    canvasHeight: 3888,
  });
  assert.ok(Number.isFinite(zeroView.scale) && zeroView.scale > 0);

  const nanView = computeFitView({
    viewportWidth: Number.NaN,
    viewportHeight: 560,
    canvasLeft: 0,
    canvasTop: 0,
    canvasWidth: 600,
    canvasHeight: 3888,
  });
  assert.ok(Number.isFinite(nanView.scale) && nanView.scale > 0);
});

test('computeZoomScale does not zoom in when pressing minus after a deep Fit (< 25%)', () => {
  const deepFitScale = 0.1317;
  assert.strictEqual(computeZoomScale(deepFitScale, 1 / 1.2), deepFitScale);
  assert.ok(computeZoomScale(deepFitScale, 1.2) > deepFitScale);
  assert.strictEqual(computeZoomScale(0.28, 1 / 1.2), MIN_SCALE);
  assert.strictEqual(computeZoomScale(1.7, 1.2), MAX_SCALE);
});

test('mini cards below a shown zoom of 65%, ordinary cards from 65% up', () => {
  assert.deepStrictEqual([0.11, 0.644, 0.646, 0.65, 0.7, 1].map(isMiniScale), [true, true, false, false, false, false]);
});

test('a card outside the view moves the view just enough to show it, a visible one does not', () => {
  const view = { x: 100, y: 50, scale: 0.5 };
  const viewport = { width: 1000, height: 600 };
  const card = { x: 0, y: 0, width: 220, height: 96 };
  assert.equal(revealRect(view, viewport, card), view);
  assert.deepStrictEqual(revealRect(view, viewport, { ...card, x: -400, y: 1200 }), { x: 200, y: 600 - 648, scale: 0.5 });
  assert.deepStrictEqual(revealRect(view, viewport, { ...card, x: 2000, y: -300 }), { x: 1000 - 1110, y: 150, scale: 0.5 });
});

test('the card of a link stands in the middle of the window at full size', () => {
  const card = { x: -400, y: 1200, width: 220, height: 100 };
  const seen = (viewport: { left: number; top: number; width: number; height: number }, windowSize: { width: number; height: number }) => {
    const view = computeCardView(viewport, windowSize, card);
    assert.strictEqual(view.scale, 1);
    return { left: viewport.left + view.x + card.x, top: viewport.top + view.y + card.y };
  };
  const cases = [
    { name: 'the middle of the window is inside the tree', viewport: { left: 50, top: 200, width: 1800, height: 800 }, window: { width: 1900, height: 1000 }, at: { left: 840, top: 450 } },
    { name: 'the tree begins below the middle', viewport: { left: 50, top: 600, width: 1800, height: 800 }, window: { width: 1900, height: 1000 }, at: { left: 840, top: 600 + VIEW_PAD } },
    { name: 'the tree ends above the middle', viewport: { left: 50, top: -100, width: 1800, height: 500 }, window: { width: 1900, height: 1000 }, at: { left: 840, top: 300 - VIEW_PAD } },
    { name: 'the tree is too narrow for the margins', viewport: { left: 10, top: 0, width: 230, height: 800 }, window: { width: 250, height: 1000 }, at: { left: 10 + VIEW_PAD, top: 450 } },
  ];
  for (const { name, viewport, window, at } of cases) assert.deepStrictEqual(seen(viewport, window), at, name);
});

test('the page scrolls to a card only when a tall header keeps the tree out of the middle of the window', () => {
  assert.strictEqual(scrollToCenter(200, 1000, 100), 0);
  assert.strictEqual(scrollToCenter(700, 1000, 100), 700 + VIEW_PAD - 450);
});

test('a card is in sight while any part of it is inside the viewport', () => {
  const view = { x: 50, y: -20, scale: 0.5 };
  const viewport = { width: 800, height: 400 };
  const card = { x: 0, y: 100, width: 200, height: 100 };
  // At this view the card may stand from -300 to 1500 across and from -60 to 840 down, the ends are out of sight.
  const cases: [Partial<typeof card>, boolean][] = [
    [{}, true],
    [{ x: -300 }, false],
    [{ x: -298 }, true],
    [{ x: 1500 }, false],
    [{ x: 1498 }, true],
    [{ y: -60 }, false],
    [{ y: -58 }, true],
    [{ y: 840 }, false],
    [{ y: 838 }, true],
  ];
  for (const [place, seen] of cases) assert.strictEqual(isInSight(view, viewport, { ...card, ...place }), seen, JSON.stringify(place));
});
