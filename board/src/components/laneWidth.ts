import type { TaskState } from '../model';

export type LaneExpandMode = '50' | '80';

export type ExpandedLane = {
  state: TaskState;
  mode: LaneExpandMode;
} | null;

export interface LaneWidthInput {
  state: TaskState;
  count: number;
}

export interface LaneLayoutEntry {
  state: TaskState;
  /** Relative share on a 100-unit scale (sums to 100 across non-empty lane lists). */
  weight: number;
  /** CSS grid-template-columns track size for this lane. */
  track: string;
  isExpanded: boolean;
  compressed: boolean;
}

export interface LaneGridLayout {
  gridTemplateColumns: string;
  lanes: LaneLayoutEntry[];
  byState: Partial<Record<TaskState, LaneLayoutEntry>>;
}

const NORMAL_TRACK = 'minmax(190px, 1fr)';
const EMPTY_COMPRESSED_MIN_PX = 48;
const NON_EMPTY_MIN_PX = 165;
const EXPANDED_MIN_PX: Record<LaneExpandMode, number> = {
  '50': 360,
  '80': 460,
};
const EXPANDED_SHARE: Record<LaneExpandMode, number> = {
  '50': 50,
  '80': 80,
};

/**
 * Relative weight multiplier for non-empty non-expanded lanes vs empty ones so
 * occupied lanes stay readable while empty lanes collapse to narrow strips.
 */
const NON_EMPTY_WEIGHT_RATIO = 10;

function formatFr(weight: number): string {
  return `${Number(weight.toFixed(2))}fr`;
}

function buildResult(entries: LaneLayoutEntry[], gridTemplateColumns: string): LaneGridLayout {
  const byState: Partial<Record<TaskState, LaneLayoutEntry>> = {};
  for (const entry of entries) {
    byState[entry.state] = entry;
  }
  return { gridTemplateColumns, lanes: entries, byState };
}

/**
 * Toggles column expansion: clicking the active `(state, mode)` restores normal
 * 7-column layout (`null`), otherwise activates expansion on `(state, mode)`.
 */
export function toggleLaneExpand(current: ExpandedLane, state: TaskState, mode: LaneExpandMode): ExpandedLane {
  if (current !== null && current.state === state && current.mode === mode) {
    return null;
  }
  return { state, mode };
}

/**
 * Computes CSS `grid-template-columns` and per-lane compression flags for task lanes.
 * Empty non-expanded lanes shrink toward a ~48px compact strip while non-empty
 * neighbors retain readable width.
 */
export function computeLaneGridTemplate(lanes: readonly LaneWidthInput[], expanded: ExpandedLane): LaneGridLayout {
  if (lanes.length === 0) {
    return buildResult([], '');
  }

  const hasTarget = expanded !== null && lanes.some((lane) => lane.state === expanded.state);
  if (expanded === null || !hasTarget) {
    const equalWeight = 100 / lanes.length;
    const entries: LaneLayoutEntry[] = lanes.map((lane) => ({
      state: lane.state,
      weight: equalWeight,
      track: NORMAL_TRACK,
      isExpanded: false,
      compressed: false,
    }));
    return buildResult(entries, `repeat(${lanes.length}, ${NORMAL_TRACK})`);
  }

  if (lanes.length === 1) {
    const only = lanes[0];
    return buildResult(
      [{ state: only.state, weight: 100, track: NORMAL_TRACK, isExpanded: true, compressed: false }],
      NORMAL_TRACK,
    );
  }

  const expandedWeight = EXPANDED_SHARE[expanded.mode];
  const remainingWeight = 100 - expandedWeight;
  const expandedMinPx = EXPANDED_MIN_PX[expanded.mode];

  let totalOtherUnits = 0;
  for (const lane of lanes) {
    if (lane.state === expanded.state) continue;
    totalOtherUnits += lane.count > 0 ? NON_EMPTY_WEIGHT_RATIO : 1;
  }

  const entries: LaneLayoutEntry[] = lanes.map((lane) => {
    if (lane.state === expanded.state) {
      return {
        state: lane.state,
        weight: expandedWeight,
        track: `minmax(${expandedMinPx}px, ${formatFr(expandedWeight)})`,
        isExpanded: true,
        compressed: false,
      };
    }

    const isNonEmpty = lane.count > 0;
    const unit = isNonEmpty ? NON_EMPTY_WEIGHT_RATIO : 1;
    const weight = (remainingWeight * unit) / totalOtherUnits;
    const minPx = isNonEmpty ? NON_EMPTY_MIN_PX : EMPTY_COMPRESSED_MIN_PX;

    return {
      state: lane.state,
      weight,
      track: `minmax(${minPx}px, ${formatFr(weight)})`,
      isExpanded: false,
      compressed: !isNonEmpty,
    };
  });

  return buildResult(
    entries,
    entries.map((entry) => entry.track).join(' '),
  );
}
