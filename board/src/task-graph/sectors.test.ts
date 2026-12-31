import assert from 'node:assert/strict';
import test from 'node:test';
import { canPart, dealInSector, freeInSector, HEADING, headingsBelow, headingsBeside, holdIn, placeIn, roomIn, sectorAngles, shareIn, type Heading, type Sector } from './sectors.ts';

const COUNTS = [66, 4, 6, 7, 1, 0, 5];
const sectors = (r: number, first = -Math.PI): Sector[] => sectorAngles(COUNTS, first).map((a) => ({ ...a, r }));
const degrees = (angle: number) => angle * 180 / Math.PI;

/** How far a circle at `at` goes out of its sector, over the rim or a side. */
function outOf({ from, to, r }: Sector, at: { x: number; y: number }, own: number) {
  // Past the middle of the circle a side is no nearer than the middle itself.
  const beside = (angle: number) => (at.x * Math.cos(angle) + at.y * Math.sin(angle) > 0 ? Math.abs(at.y * Math.cos(angle) - at.x * Math.sin(angle)) : Math.hypot(at.x, at.y));
  return Math.max(Math.hypot(at.x, at.y) + own - r, own - beside(from), own - beside(to));
}

test('every sector has the angle of its share, an empty one none, and the first lies around its direction', () => {
  const all = sectors(1), total = COUNTS.reduce((a, b) => a + b);
  for (const [i, { from, to }] of all.entries()) {
    assert.ok(Math.abs(degrees(to - from) - COUNTS[i] / total * 360) < 1e-9);
    if (i) assert.equal(from, all[i - 1].to);
  }
  assert.ok(Math.abs((all[0].from + all[0].to) / 2 + Math.PI) < 1e-9);
});

test('a place and its share are the same point, also where the angle passes over the left side', () => {
  for (const sector of [sectors(300)[0], sectors(300)[3]]) for (const share of [{ u: .02, v: .3 }, { u: .97, v: .9 }]) {
    const back = shareIn(sector, placeIn(sector, share));
    assert.ok(Math.abs(back.u - share.u) < 1e-9 && Math.abs(back.v - share.v) < 1e-9);
  }
});

test('a circle is held inside of its sector, and one that is inside is not moved', () => {
  for (const sector of [sectors(387)[0], sectors(387)[3]]) {
    for (const at of [{ x: 900, y: 40 }, { x: -20, y: 700 }, { x: 0, y: 0 }, { x: -350, y: -350 }]) assert.ok(outOf(sector, holdIn(sector, at, 15), 15) < 1e-6);
    const middle = placeIn(sector, { u: .5, v: .7 });
    assert.equal(holdIn(sector, middle, 15), middle);
  }
});

test('the circles get even places without a jam, and where there is no room for them they are to be smaller', () => {
  const [done, , , , paused] = sectors(387), rooms = Array.from({ length: 66 }, (_, i) => (i ? 14 : 26));
  assert.equal(roomIn(done, rooms), 26);
  const most = roomIn(paused, [20]);
  assert.ok(most > 8 && most < 14, `the room in PAUSED is ${most}`);
  // Half as wide, the sector has no room for circles of this size.
  const half = { ...done, r: 190 }, less = roomIn(half, rooms);
  assert.ok(less < 14, `the room in half of DONE is ${less}`);
  for (const [sector, list] of [[done, rooms], [paused, [most]], [half, rooms.map((r) => Math.min(r, less))]] as const) {
    const circles = list.map((r, i) => ({ x: i, y: -i, r }));
    const spots = dealInSector(sector, circles).map((share, i) => ({ ...placeIn(sector, share), r: list[i] }));
    for (const [i, p] of spots.entries()) {
      assert.ok(outOf(sector, p, p.r) < 1e-6);
      for (const q of spots.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= p.r + q.r - .5);
    }
  }
});

test('circles that have no room to give way where they stand are told from those that have', () => {
  const [done, cancelled] = sectors(387), at = (sector: Sector, n: number) => Array.from({ length: n }, () => ({ ...placeIn(sector, { u: .5, v: .6 }), r: 14 }));
  assert.equal(canPart(done, at(done, 6)), true);
  assert.equal(canPart(cancelled, at(cancelled, 30)), false);
});

test('one more circle gets the emptiest place of a sector', () => {
  const [done] = sectors(387), taken = [.1, .3, .5, .9].map((u) => ({ ...placeIn(done, { u, v: .7 }), r: 14 }));
  const { u } = freeInSector(done, taken, 14);
  assert.ok(u > .55 && u < .85, `it stands at ${u}`);
});

test('the headings of thin neighbours lie neither on each other nor on the circle, and stay in the window', () => {
  const at = (first: number) => sectors(1, first).map(({ from, to }, i) => ({ angle: (from + to) / 2, w: 70 + i * 8 }));
  const wide = { x: 602, y: 399, r: 387 }, phone = { x: 195, y: 230, r: 189 };
  const cases: [Heading[], typeof wide, number, number][] = [
    [headingsBeside(at(-Math.PI), wide, 16), wide, 1204, 798], [headingsBelow(at(-Math.PI / 2), phone, 22, 390), phone, 390, 610],
  ];
  for (const [list, disc, w, h] of cases) for (const [i, a] of list.entries()) {
    assert.ok(a.x >= 0 && a.x + a.w <= w && a.y >= HEADING / 2 && a.y <= h - HEADING / 2, `heading ${i} is cut off`);
    assert.ok(Math.hypot(Math.max(a.x - disc.x, disc.x - a.x - a.w, 0), Math.max(0, Math.abs(a.y - disc.y) - 6)) >= disc.r, `heading ${i} lies on the circle`);
    const under = list.slice(i + 1).find((b) => a.x < b.x + b.w && b.x < a.x + a.w && Math.abs(a.y - b.y) < HEADING - .5);
    assert.ok(!under, `heading ${i} lies on another`);
  }
});
