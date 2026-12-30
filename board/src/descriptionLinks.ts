import { formatMoment } from './age.ts';
import type { TaskReturn } from './model.ts';

/** A piece of the text under the header of a task; one with href is drawn as a link. */
export interface DescriptionPart {
  text: string;
  href?: string;
}

// The extensions that the host serves as images.
const IMAGE_NAME = /\.(?:png|jpe?g|gif|webp|svg)$/i;

/** True for a whole line that is an image path inside MAIL/LEAD/IN/. */
const isImagePath = (line: string) =>
  line.startsWith('MAIL/LEAD/IN/') && IMAGE_NAME.test(line) && !line.includes('\\') && !line.split('/').includes('..');

/** The text under the header of a task: the returns by the owner in their order, then the description. */
export function taskText(returns: readonly TaskReturn[], description: string | null): string {
  const entries = returns.map(({ at, note }) => `Returned by the owner ${formatMoment(at)}\n${note}`);
  return [...entries, description?.trimEnd() ?? ''].filter((part) => part !== '').join('\n\n');
}

/** Splits a text so that each line that is an image path is a link; the joined texts equal the input. */
export function splitDescription(description: string): DescriptionPart[] {
  // The captured line breaks stay in the result, at the odd places.
  return description.split(/(\r?\n)/).map((text) =>
    isImagePath(text) ? { text, href: `/api/runtime-file?path=${encodeURIComponent(text)}` } : { text },
  );
}
