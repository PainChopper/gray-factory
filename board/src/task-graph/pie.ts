// The regions of the views `states` and `roles`: a circle cut into sectors, each as large as its share of the tasks. In the
// graph the middle of the circle is (0, 0), and `z` units are a pixel of the layout.
import type { Role, TaskState } from '../model.ts';
import { ease } from './camera.ts';
import { FIELD_JOIN_HEAT, type Field, type Region } from './field.ts';
import { shift } from './flight.ts';
import { familyOf, sizeTask, warm, type Graph, type TaskNode } from './forces.ts';
import { clamp } from './numbers.ts';
import { drawPie, headingsOf, headingText, widthOf } from './piePaint.ts';
import { mainRole, NO_TICKETS, ROLE_COLORS, roleShares } from './roles.ts';
import { canPart, dealInSector, freeInSector, HEADING, holdIn, largestIn, placeIn, roomIn, sectorAngles, shareIn, type Heading, type Sector } from './sectors.ts';
import { STATE_LOOKS } from './stateShapes.ts';

/** What a sector stands for: `icon`: the state whose icon stands before its name, nothing for a dot of its colour. */
interface Slice { name: string; color: string; icon: TaskState | null }
/** How the tasks are shared out: the sectors clockwise, the first one opposite to the others, and the name of that of each task. */
export interface Cut { slices: readonly Slice[]; nameIn: (graph: Graph) => (t: TaskNode) => string }

const STATES: readonly TaskState[] = ['DONE', 'CANCELLED', 'NEW', 'IN_PROGRESS', 'PAUSED', 'BLOCKED', 'IN_REVIEW'];
export const BY_STATE: Cut = {
  slices: STATES.map((state) => ({ name: state, color: STATE_LOOKS[state].color, icon: state })),
  nameIn: () => (t) => t.state,
};

const NO_ROLE = 'NO TICKETS';
const ofRole = (role: Role): Slice => ({ name: role, color: ROLE_COLORS[role], icon: null });
export const BY_ROLE: Cut = {
  slices: [ofRole('CODER'), ofRole('REVIEWER'), ofRole('TESTER'), { name: NO_ROLE, color: NO_TICKETS.role, icon: null }, ofRole('ANALYST')],
  nameIn(graph) {
    const all = roleShares(graph.tickets);
    return (t) => mainRole(roleShares(t.tickets), all) ?? NO_ROLE;
  },
};

export interface PieRegion extends Region, Slice {
  members: TaskNode[];
  /** The sector as it is now and as it is to be. */
  now: Sector;
  to: Sector;
}

export interface Pie extends Field {
  regions: readonly PieRegion[];
  /** Units of the graph to a pixel of the layout. */
  z: number;
  /** The canvas; `narrow`: a phone, where the circle is as wide as the window. */
  size: { w: number; h: number; narrow: boolean };
  /** Where the headings stood in the last picture. */
  headings: Heading[];
}

const SIDES = ['from', 'to', 'r'] as const;
/** A sector of a larger angle is wide: an eighth of the circle. */
const WIDE = Math.PI / 4;
/** The room above the circle of a phone for one line of headings. */
const ABOVE = 34;

export function createPie({ slices, nameIn }: Cut): Pie {
  const sector = (): Sector => ({ from: 0, to: 0, r: 1 });
  const regions = slices.map((slice): PieRegion => ({ ...slice, members: [], now: sector(), to: sector(), cell: 80, wide: 124 }));
  const byName = new Map(regions.map((r) => [r.name, r]));
  const regionOfTask = new WeakMap<TaskNode, PieRegion>();
  const regionOf = (t: TaskNode) => regionOfTask.get(t) ?? regions[0]; // `arrange` has given one to every task
  let zTo = 1;
  /** The room that the circle of a phone leaves above, beside `ABOVE`: headings of empty sectors stand there one over another. */
  let head = 0;

  function regionsIn(graph: Graph) {
    const nameOf = nameIn(graph);
    return (t: TaskNode) => byName.get(nameOf(t)) ?? regions[0]; // every name has its sector
  }

  /** The radius of the circle in pixels: on a phone the width of the window, else its height with room for the headings at both sides. */
  function radius() {
    const { w, h, narrow } = pie.size;
    return Math.max(20, narrow ? Math.min(w / 2 - 6, (h - ABOVE - Math.max(5 * HEADING, head + 2 * HEADING)) / 2) : Math.min(h / 2 - 12, w / 2 - 150));
  }

  /** How much farther down the circle of a phone is to stand, so that no heading goes over the upper edge of the window. */
  function headroom(angles: readonly { from: number; to: number }[]) {
    head = 0;
    if (!pie.size.narrow) return 0;
    const r = radius(), disc = { x: pie.size.w / 2, y: ABOVE + r, r };
    const list = headingsOf(angles.map((a) => ({ ...a, r })), regions.map((region) => widthOf(headingText(region))), disc, 1, pie.size);
    return Math.max(0, HEADING / 2 - Math.min(...list.map((h) => h.y)));
  }

  /** Works out where the sectors go and how large the circles in them are. The sectors move there by themselves, and the circles ride with them. */
  function layOut(graph: Graph) {
    const withTickets = graph.options.mode === 'tickets';
    for (const t of graph.tasks) sizeTask(t, withTickets);
    // The first sector is the large one: it lies at the left, on a phone at the top, and the names of the others have room beside it.
    const angles = sectorAngles(regions.map((r) => r.members.length), pie.size.narrow ? -Math.PI / 2 : -Math.PI);
    head = headroom(angles);
    const px = radius();
    /** The room that each task of the sector can have, and the one the largest of them wants. */
    const roomOf = (i: number) => { const rooms = regions[i].members.map((t) => t.room); return { has: roomIn({ ...angles[i], r: px * zTo }, rooms), wants: Math.max(...rooms) }; };
    // For the wide sectors, and one of the seven always is, the whole circle grows; in a thin one only its own tasks get smaller.
    const wide = [...regions.keys()].filter((i) => angles[i].to - angles[i].from > WIDE);
    zTo = 1;
    for (const i of wide) for (let room = roomOf(i); room.has < room.wants; room = roomOf(i)) zTo *= 1.03;
    for (const [i, r] of regions.entries()) {
      r.to = { ...angles[i], r: px * zTo };
      r.cell = Math.sqrt((r.to.to - r.to.from) / 2 * r.to.r ** 2 / Math.max(1, r.members.length));
      r.wide = pie.size.narrow ? 100 : 124;
      if (!r.members.length) continue;
      const most = roomOf(i).has;
      for (const t of r.members) if (t.room > most) sizeTask(t, withTickets, most / t.room);
    }
    if (pie.alpha >= .02) return;
    pie.z = zTo; // nothing is seen yet: no need to move
    for (const r of regions) r.now = { ...r.to };
  }

  function giveGoals(r: PieRegion) {
    const lost = r.members.filter((t) => !t.goal);
    /** A task where it stands, or will stand when it has got there. */
    const circle = (t: TaskNode) => ({ ...(t.goal ? placeIn(r.to, t.trip || !t.placed || t.held ? t.goal : shareIn(r.now, t)) : t), r: t.room });
    if (lost.length < r.members.length) {
      for (const t of lost) t.goal = freeInSector(r.to, r.members.filter((o) => o.goal).map(circle), t.room);
      const stand = r.members.map(circle);
      if (canPart(r.to, stand)) return;
      const dealt = dealInSector(r.to, stand);
      // In a sector too tight even for dealt places, a new deal would only send all its circles flying at every change.
      if (!canPart(r.to, dealt.map((share, i) => ({ ...placeIn(r.to, share), r: stand[i].r })))) return;
      for (const t of r.members) {
        if (!t.placed || t.held) continue;
        t.trip ||= 1;
        t.byHand = false;
      }
      dealt.forEach((share, i) => { r.members[i].goal = share; });
    } else dealInSector(r.to, r.members.map(circle)).forEach((share, i) => { r.members[i].goal = share; });
  }

  const pie: Pie = {
    regions, alpha: 0, z: 1, size: { w: 1, h: 1, narrow: false }, headings: [],
    regionOf, regionsIn,
    placeOf: (t, share) => placeIn(regionOf(t).now, share),
    inside(n, at, margin, spare) {
      const { now } = regionOf(familyOf(n));
      return holdIn(now, at, margin + clamp(largestIn(now) / 3 - margin, 0, spare));
    },
    slow(n, from, to) {
      const d = Math.hypot(to.x, to.y) || 1, ux = to.x / d, uy = to.y / d;
      let along = n.vx * ux + n.vy * uy, across = n.vy * ux - n.vx * uy;
      // The rim and the middle stop it along the radius, the sides across it.
      if (Math.abs(Math.hypot(from.x, from.y) - d) > 1e-6) along = 0;
      if (Math.abs(from.x * uy - from.y * ux) > 1e-6) across = 0;
      n.vx = along * ux - across * uy; n.vy = along * uy + across * ux;
    },
    nudgeName: (_, box) => box,
    // Names may cross the rim and the sides of a sector, but neither a heading nor the edge of the window.
    takesName: (_, [x, y, w, h]) => x >= 0 && x + w <= pie.size.w && y >= 0 && y + h <= pie.size.h
      && !pie.headings.some((o) => x < o.x + o.w + 3 && o.x - 3 < x + w && y < o.y + HEADING / 2 && o.y - HEADING / 2 < y + h),
    arrange(graph) {
      const regionIn = regionsIn(graph);
      for (const r of regions) r.members = [];
      for (const t of graph.tasks) {
        const r = regionIn(t);
        r.members.push(t);
        regionOfTask.set(t, r);
        t.pin = null;
      }
      layOut(graph);
      for (const r of regions) if (r.members.length) giveGoals(r);
    },
    resize: ({ w, h }, narrow) => { pie.size = { w, h, narrow }; },
    frame: ({ w, h }) => ({ k: 1 / zTo, x: w / 2, y: pie.size.narrow ? ABOVE + head + radius() : h / 2 }),
    move(graph, part) {
      let moving = ease(pie, 'z', zTo, part, .001);
      const shown = graph.field === pie;
      for (const r of regions) {
        const was = { ...r.now };
        for (const side of SIDES) moving = ease(r.now, side, r.to[side], part, side === 'r' ? .05 : 1e-4) || moving;
        if (!shown || SIDES.every((side) => r.now[side] === was[side])) continue;
        for (const t of r.members) {
          if (t.trip || t.held || !t.on) continue;
          const to = holdIn(r.now, placeIn(r.now, shareIn(was, t)), t.room + 1);
          shift(t, to.x - t.x, to.y - t.y, true);
        }
      }
      // A sector that gets thinner brings its circles together: they are to give way to each other until it stands.
      if (moving && shown && graph.liveNodes.length) warm(graph, FIELD_JOIN_HEAT);
      return moving;
    },
    shareAt: (t) => shareIn(regionOf(t).now, t),
    putDown(graph, t, from) {
      const { now } = regionOf(t), { u, v } = shareIn(now, t);
      // One dropped outside flies back. `from` is outside too when the task was caught on its way: the walls hold it then.
      const isOut = u < 0 || u > 1 || v > 1;
      t.goal = shareIn(now, isOut ? pie.inside(t, placeIn(now, from), t.room + 1, 5) : holdIn(now, t, t.room + 1));
      t.trip = 1;
      t.byHand = !isOut;
      graph.tripHeat = FIELD_JOIN_HEAT; // it alone flies: nobody else has a reason to move
    },
    draw: (painter, cam) => drawPie(painter, pie, cam),
  };
  return pie;
}
