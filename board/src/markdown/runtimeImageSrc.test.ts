import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveRuntimeImageSrc } from './runtimeImageSrc.ts';

test('preserves external, data, blob, protocol-relative, and already-resolved URLs', () => {
  assert.strictEqual(resolveRuntimeImageSrc(undefined), undefined);
  assert.strictEqual(resolveRuntimeImageSrc('   '), '   ');
  assert.strictEqual(resolveRuntimeImageSrc('https://example.com/a.png'), 'https://example.com/a.png');
  assert.strictEqual(resolveRuntimeImageSrc('http://localhost/a.png'), 'http://localhost/a.png');
  assert.strictEqual(resolveRuntimeImageSrc('data:image/png;base64,AA=='), 'data:image/png;base64,AA==');
  assert.strictEqual(resolveRuntimeImageSrc('blob:https://board/123'), 'blob:https://board/123');
  assert.strictEqual(resolveRuntimeImageSrc('//cdn.example.com/a.png'), '//cdn.example.com/a.png');
  assert.strictEqual(resolveRuntimeImageSrc('/api/runtime-file?path=DOCS%2Fa.png'), '/api/runtime-file?path=DOCS%2Fa.png');
});

test('resolves runtime-root relative paths and normalizes separators and suffixes', () => {
  assert.strictEqual(resolveRuntimeImageSrc('DOCS/arch.png'), '/api/runtime-file?path=DOCS%2Farch.png');
  assert.strictEqual(resolveRuntimeImageSrc('DOCS\\shots\\board.png?raw=1#top'), '/api/runtime-file?path=DOCS%2Fshots%2Fboard.png');
  assert.strictEqual(resolveRuntimeImageSrc('DOCS/100%bad.png'), '/api/runtime-file?path=DOCS%2F100%25bad.png');
});

test('resolves document-relative ./ and ../ paths against documentPath while preserving root escapes', () => {
  const docPath = 'MAIL/CODER/OUT/T0085_20261215-0128_CODER_board-task-tree-ui_report.md';
  assert.strictEqual(
    resolveRuntimeImageSrc('./shot.png', docPath),
    '/api/runtime-file?path=MAIL%2FCODER%2FOUT%2Fshot.png',
  );
  assert.strictEqual(
    resolveRuntimeImageSrc('../shots/tree.png', docPath),
    '/api/runtime-file?path=MAIL%2FCODER%2Fshots%2Ftree.png',
  );
  assert.strictEqual(
    resolveRuntimeImageSrc('../../../../outside.png', docPath),
    '/api/runtime-file?path=..%2Foutside.png',
  );
});
