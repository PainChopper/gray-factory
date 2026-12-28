import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyLink } from './linkTarget.ts';

const DOC = 'MAIL/CODER/OUT/T0189_report.md';
const image = (path: string) => ({ kind: 'image', url: `/api/runtime-file?path=${encodeURIComponent(path)}` });
const file = (path: string) => ({ kind: 'file', path });
const other = { kind: 'other' };

test('sorts a link into an image, another file, or the rest', () => {
  const cases: [string | undefined, object][] = [
    ['../../../RUNLOGS/a.png', image('RUNLOGS/a.png')],
    ['DOCS/b.JPG?raw=1#top', image('DOCS/b.JPG')],
    ['./c.jpeg', image('MAIL/CODER/OUT/c.jpeg')],
    ['d.gif', image('d.gif')],
    ['d.webp', image('d.webp')],
    ['d.svg', image('d.svg')],
    ['/api/runtime-file?path=DOCS%2Fa.png', { kind: 'image', url: '/api/runtime-file?path=DOCS%2Fa.png' }],
    ['../../../RUNLOGS/a_log.txt', file('../../../RUNLOGS/a_log.txt')],
    ['Board.cs#L10', file('Board.cs#L10')],
    ['%D0%B4.md', file('д.md')],
    ['100%bad.md', file('100%bad.md')],
    ['BUILD/T0189/', file('BUILD/T0189/')],
    ['D:/work/a.png', file('D:/work/a.png')],
    ['https://example.com/a.png', other],
    ['HTTP://example.com/', other],
    ['//cdn.example.com/a.png', other],
    ['mailto:a@example.com', other],
    ['ticket://T0001?tab=report', other],
    ['#section', other],
    ['', other],
    [undefined, other],
  ];
  for (const [href, expected] of cases) {
    assert.deepStrictEqual(classifyLink(href, DOC), expected, String(href));
  }
});
