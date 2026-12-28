import assert from 'node:assert/strict';
import test from 'node:test';
import { splitDescription } from './descriptionLinks.ts';

const links = (text: string) => splitDescription(text).filter((part) => part.href !== undefined);
const whole = (text: string) => splitDescription(text).map((part) => part.text).join('');

test('a line that is an image path under MAIL/LEAD/IN/ becomes a link to that file', () => {
  for (const path of [
    'MAIL/LEAD/IN/task5_20261223-0413_screenshot-1.png',
    'MAIL/LEAD/IN/task5_20261223-0413_shot (2).jpg',
    'MAIL/LEAD/IN/task5_20261223-0413_#1 100% %41.jpeg',
    'MAIL/LEAD/IN/task5_20261223-0413_Снимок экрана.webp',
    'MAIL/LEAD/IN/task5_20261223-0413_SHOT.PNG',
    'MAIL/LEAD/IN/a.gif',
    'MAIL/LEAD/IN/a.svg',
  ]) {
    assert.deepStrictEqual(links(`note\n${path}`), [
      { text: path, href: `/api/runtime-file?path=${encodeURIComponent(path)}` },
    ]);
  }
});

test('everything else stays text', () => {
  for (const line of [
    'MAIL/LEAD/IN/report.pdf',
    'see MAIL/LEAD/IN/a.png',
    'MAIL/LEAD/IN/a.png is wrong',
    ' MAIL/LEAD/IN/a.png',
    'MAIL/LEAD/OUT/a.png',
    'DOCS/a.png',
    'MAIL/LEAD/IN/../OUT/a.png',
    'MAIL/LEAD/IN/.png.txt',
  ]) {
    assert.deepStrictEqual(links(line), [], line);
  }
});

test('the text and its line breaks are kept as they are', () => {
  for (const text of [
    'one line',
    'Returned by the owner\n\nnote\nMAIL/LEAD/IN/a.png\nMAIL/LEAD/IN/b.png\n\nbefore',
    'MAIL/LEAD/IN/a.png\r\nMAIL/LEAD/IN/b.pdf\r\n',
  ]) {
    assert.strictEqual(whole(text), text);
  }
  assert.strictEqual(links('MAIL/LEAD/IN/a.png\r\nnext')[0]?.text, 'MAIL/LEAD/IN/a.png');
});
