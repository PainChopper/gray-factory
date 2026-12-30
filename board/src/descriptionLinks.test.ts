import assert from 'node:assert/strict';
import test from 'node:test';
import { splitDescription, taskText } from './descriptionLinks.ts';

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

const older = { at: '2026-12-29T02:30:00Z', note: 'Fix the button\nMAIL/LEAD/IN/a.png' };
const newer = { at: '2026-12-30T13:52:00+00:00', note: 'Still wrong' };

for (const [what, returns, description, expected] of [
  ['without returns the description is shown as it is', [], '  Why: acceptance\n\n', '  Why: acceptance'],
  ['without returns and a description there is no text', [], null, ''],
  ['a return stands above the description, with the local time', [older], 'Why', 'Returned by the owner 2026-12-28 23:30\nFix the button\nMAIL/LEAD/IN/a.png\n\nWhy'],
  ['the returns keep their order, the newest first', [newer, older], 'Why', 'Returned by the owner 2026-12-30 10:52\nStill wrong\n\nReturned by the owner 2026-12-28 23:30\nFix the button\nMAIL/LEAD/IN/a.png\n\nWhy'],
  ['a task without a description shows its returns alone', [newer], null, 'Returned by the owner 2026-12-30 10:52\nStill wrong'],
] as const) {
  test(what, () => {
    assert.strictEqual(taskText(returns, description), expected);
  });
}
