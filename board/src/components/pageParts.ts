/** The parts of the page that code looks for in the document. Class names are for the styles only, so renaming one breaks no search, except in the temporary `doubleClickHint.ts`, which looks for class names. */
export type PagePart =
  | 'lanes'
  | 'lane-body'
  | 'selected-card'
  | 'task-header'
  /** Lies over the whole page: the task in full screen, the ticket window. */
  | 'cover'
  /** A ticket or a folder of the tree. */
  | 'tree-card'
  | 'tree-zoom-bar';

/** Marks the element of a part: `<div {...partMark('lanes')}>`. */
export const partMark = (part: PagePart) => ({ 'data-part': part });

/** Finds what `partMark` has marked, in `querySelector`, `closest` and `matches`. */
export const partSelector = (part: PagePart) => `[data-part="${part}"]`;
