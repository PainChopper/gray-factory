import type { ChipTone } from '../taskLinks';

const SHACKLE_OPEN = 'M5 7V4.5a3 3 0 0 1 5.6-1.4';
const BODY = <rect x="3" y="7" width="10" height="7" rx="1.5" />;

/** The shape tells the look apart without colour: a closed lock, an open one (with a tick, with a cross, bare), chain links. */
const SHAPES: Record<ChipTone, React.ReactNode> = {
  open: (
    <>
      {BODY}
      <path d="M5 7V5a3 3 0 0 1 6 0v2" />
    </>
  ),
  done: (
    <>
      {BODY}
      <path d={SHACKLE_OPEN} />
      <path d="M5.5 10.5l1.8 1.8 3.2-3.2" />
    </>
  ),
  cancelled: (
    <>
      {BODY}
      <path d={SHACKLE_OPEN} />
      <path d="M6 9l4 4M10 9l-4 4" />
    </>
  ),
  moot: (
    <>
      {BODY}
      <path d={SHACKLE_OPEN} />
    </>
  ),
  related: (
    <>
      <path d="M6.5 9.5l3-3" />
      <path d="M7 4.5l1.5-1.5a2.8 2.8 0 0 1 4 4L11 8.5" />
      <path d="M9 11.5L7.5 13a2.8 2.8 0 0 1-4-4L5 7.5" />
    </>
  ),
};

export function TaskLinkIcon({ tone }: { tone: ChipTone }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-icon={tone}
    >
      {SHAPES[tone]}
    </svg>
  );
}
