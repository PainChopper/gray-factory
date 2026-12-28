const EXTERNAL_URL_RE = /^(?:https?:\/\/|data:|blob:|\/\/)/i;
const RUNTIME_FILE_PREFIX = '/api/runtime-file?';

function normalizeRelativeSegments(baseDirSegments: string[], targetPath: string): string {
  const stack = [...baseDirSegments];
  let leadingParents = 0;
  for (const segment of targetPath.split('/')) {
    if (!segment || segment === '.') {
      continue;
    }
    if (segment === '..') {
      if (stack.length > 0) {
        stack.pop();
      } else {
        leadingParents++;
      }
    } else {
      stack.push(segment);
    }
  }
  const prefix = leadingParents > 0 ? Array<string>(leadingParents).fill('..') : [];
  return [...prefix, ...stack].join('/');
}

/** Resolves a Markdown image `src` to a safe `/api/runtime-file?path=...` URL when it is a local path. */
export function resolveRuntimeImageSrc(src: string | undefined, documentPath?: string | null): string | undefined {
  if (!src) return src;
  const trimmed = src.trim();
  if (!trimmed) return src;
  if (EXTERNAL_URL_RE.test(trimmed) || trimmed.startsWith(RUNTIME_FILE_PREFIX)) {
    return trimmed;
  }

  const withoutSuffix = trimmed.split(/[?#]/, 1)[0];
  if (!withoutSuffix) return trimmed;

  let decoded = withoutSuffix;
  try {
    decoded = decodeURIComponent(withoutSuffix);
  } catch {
    // Keep raw value when '%' is not valid percent-encoding.
  }

  const normalizedSlashes = decoded.replace(/\\/g, '/');
  const isDocRelative =
    normalizedSlashes === '.' ||
    normalizedSlashes === '..' ||
    normalizedSlashes.startsWith('./') ||
    normalizedSlashes.startsWith('../');

  let baseSegments: string[] = [];
  if (isDocRelative && documentPath) {
    const docNormalized = documentPath.replace(/\\/g, '/');
    const lastSlash = docNormalized.lastIndexOf('/');
    if (lastSlash > 0) {
      baseSegments = docNormalized.slice(0, lastSlash).split('/').filter(Boolean);
    }
  }

  const runtimeRelativePath = normalizeRelativeSegments(baseSegments, normalizedSlashes);
  if (!runtimeRelativePath) return trimmed;
  return `${RUNTIME_FILE_PREFIX}path=${encodeURIComponent(runtimeRelativePath)}`;
}
