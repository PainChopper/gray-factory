/** A piece of a task description; one with href is drawn as a link. */
export interface DescriptionPart {
  text: string;
  href?: string;
}

// The extensions that the host serves as images.
const IMAGE_NAME = /\.(?:png|jpe?g|gif|webp|svg)$/i;

/** True for a whole line that is an image path inside MAIL/LEAD/IN/. */
const isImagePath = (line: string) =>
  line.startsWith('MAIL/LEAD/IN/') && IMAGE_NAME.test(line) && !line.includes('\\') && !line.split('/').includes('..');

/** Splits a description so that each line that is an image path is a link; the joined texts equal the input. */
export function splitDescription(description: string): DescriptionPart[] {
  // The captured line breaks stay in the result, at the odd places.
  return description.split(/(\r?\n)/).map((text) =>
    isImagePath(text) ? { text, href: `/api/runtime-file?path=${encodeURIComponent(text)}` } : { text },
  );
}
