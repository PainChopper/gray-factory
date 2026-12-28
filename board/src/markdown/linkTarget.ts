import { resolveRuntimeImageSrc } from './runtimeImageSrc.ts';

export type LinkTarget = { kind: 'image'; url: string } | { kind: 'file'; path: string } | { kind: 'other' };

/** A Windows path such as `D:/shot.png`: its drive letter is not a URL scheme. */
export const DRIVE_PATH_RE = /^[a-z]:(?:[\\/]|%5C)/i;
const SCHEME_RE = /^[a-z][a-z0-9+.-]*:/i;
/** The image types that `/api/runtime-file` serves. */
const IMAGE_PATH_RE = /\.(?:png|jpe?g|gif|webp|svg)$/i;
const RUNTIME_FILE_PREFIX = '/api/runtime-file?';

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Tells where a Markdown link leads: a runtime image, a file the host cannot open, or anywhere else. */
export function classifyLink(href: string | undefined, documentPath?: string | null): LinkTarget {
  if (!href || href.startsWith('#') || href.startsWith('//')) return { kind: 'other' };
  if (DRIVE_PATH_RE.test(href)) return { kind: 'file', path: decode(href) };
  if (SCHEME_RE.test(href)) return { kind: 'other' };

  const path = href.startsWith(RUNTIME_FILE_PREFIX) ? decode(href) : decode(href.split(/[?#]/, 1)[0]);
  if (IMAGE_PATH_RE.test(path)) {
    return { kind: 'image', url: resolveRuntimeImageSrc(href, documentPath)! };
  }
  return { kind: 'file', path: decode(href) };
}
