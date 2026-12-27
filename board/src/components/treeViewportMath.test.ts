import assert from 'node:assert/strict';
import test from 'node:test';
import { computeFitView, computeInitialView, computeZoomScale, isMiniScale, MIN_SCALE, MAX_SCALE, revealRect, VIEW_PAD } from './treeViewportMath.ts';

test('computeInitialView preserves minimum 0.7 scale on deep graphs', () => {
  const view = computeInitialView({
    viewportWidth: 1200,
    viewportHeight: 560,
    canvasLeft: 0,
    canvasTop: 0,
    canvasWidth: 600,
    canvasHeight: 3888,
  });

  assert.strictEqual(view.scale, 0.7);
  assert.strictEqual(view.y, 0);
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
  for (const view of [computeFitView(metrics), computeInitialView(metrics)]) {
    const middle = view.x + (metrics.canvasLeft + metrics.canvasWidth / 2) * view.scale;
    assert.ok(Math.abs(middle - metrics.viewportWidth / 2) <= 1);
  }
  const fit = computeFitView(metrics);
  assert.ok(Math.abs(fit.y + metrics.canvasTop * fit.scale - VIEW_PAD) <= 1);
  assert.ok(Math.abs(computeInitialView(metrics).y + metrics.canvasTop * computeInitialView(metrics).scale) <= 1);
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
