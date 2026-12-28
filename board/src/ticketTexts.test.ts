import assert from 'node:assert/strict';
import test from 'node:test';
import { createDocumentMemory, findMentions, reportSection, type LinkMention } from './ticketTexts.ts';

const wordsOf = (found: LinkMention) =>
  found.kind === 'quote' ? found.parts.map((part) => `${part.section}: ${part.texts.join(' | ')}`).join('; ') : `${found.kind}: ${found.kind === 'bare' ? found.sections.join() : ''}`;
const quoteOf = (text: string, id = 'T0061') => wordsOf(findMentions(text, [id])[0].mention);

test('every section that explains the number is quoted, in the order of the text; lists and access lists are not', () => {
  const text = [
    '# `T0067` — Выкладка после T0061',
    '## Summary',
    'Повторить прогон из T0061 на новой сборке сервера.',
    '## RequiredReads',
    '- AGENTS.md, отчёты T0060, T0061, HANDOFF.md.',
    '## Inputs',
    '- Гипотеза из T0061: процесс получает номер сессии слишком рано.',
    '## ReadAllowlist',
    '- `BUILD/T0061/`, только команды чтения прошлого прогона',
  ].join('\n');
  assert.equal(quoteOf(text), 'Summary: Повторить прогон из T0061 на новой сборке сервера.; Inputs: Гипотеза из T0061: процесс получает номер сессии слишком рано.');
});

test('several places of one section stand under one name, what repeats or overlaps is not said twice', () => {
  const inputs = (...lines: string[]) => quoteOf(['## Inputs', ...lines].join('\n'));
  assert.equal(
    inputs('- Гипотеза из T0061: процесс получает номер слишком рано.', '- Замер скорости повторить так же, как в T0061.'),
    'Inputs: Гипотеза из T0061: процесс получает номер слишком рано. | Замер скорости повторить так же, как в T0061.',
  );
  assert.equal(inputs('Сборка из T0061 чистая. Проверки из T0061 повторять незачем.'), 'Inputs: Сборка из T0061 чистая. Проверки из T0061 повторять незачем.');
  assert.equal(inputs('- Порядок запуска взят из T0061.', '- Порядок запуска взят из T0061.'), 'Inputs: Порядок запуска взят из T0061.');
  // Longer than what a sentence takes along.
  const filler = `Дальше идёт ${'очень '.repeat(40)}длинное предложение про сборку. `;
  assert.equal(
    inputs(`Порядок запуска взят из T0061. ${filler}Замер скорости повторить как в T0061.`),
    'Inputs: Порядок запуска взят из T0061. | Замер скорости повторить как в T0061.',
  );
});

test('a document of `RequiredReads` is quoted with what follows its dash, its path is short', () => {
  const read = (line: string) => quoteOf(`## RequiredReads\n${line}`);
  assert.equal(
    read('- `MAIL/ANALYST/OUT/T0061_20261212-1540_ANALYST_storage_report.md` — транзакции и WAL в SQLite.'),
    'RequiredReads: T0061_\u2026_report.md — транзакции и WAL в SQLite.',
  );
  assert.equal(read('- T0061 OUT; остальные входы бери из плана выкладки сервера.'), 'bare: RequiredReads');
});

test('a number that stands only in lists and paths has no quote, but the sections are named', () => {
  assert.equal(quoteOf('PlanRef: `PLANS/T0061_plan.md`\n## ReadAllowlist\n- `BUILD/T0061/`, только команды чтения на сервере\n## RequiredReads\n- Отчёты T0060 и T0061.'), 'bare: ,ReadAllowlist,RequiredReads');
  assert.equal(quoteOf('## Inputs\n```\nГипотеза из T0061: процесс получает номер слишком рано.\n```\nT00610 и XT0061 проверены отдельно от остальных.'), 'none: ');
});

test('a short sentence brings its neighbours, a long one is cut around the number', () => {
  assert.equal(quoteOf('## Scope\n- Дождаться `T0061` с результатом `APPROVED`.'), 'Scope: Дождаться T0061 с результатом APPROVED.');
  assert.equal(
    quoteOf('## Inputs\nСборка чистая. Остальное уже проверено в T0061. Ничего не повторять.'),
    'Inputs: Сборка чистая. Остальное уже проверено в T0061. Ничего не повторять.',
  );
  const words = 'слово '.repeat(120);
  const [{ mention: long }] = findMentions(`## Inputs\n${words}по отчёту T0061 ${words}`, ['T0061']);
  assert.ok(long.kind === 'quote');
  const [cut] = long.parts[0].texts;
  assert.ok(cut.length <= 304 && cut.startsWith('\u2026 ') && cut.endsWith(' \u2026'));
  assert.ok(Math.abs(cut.indexOf('T0061') - cut.length / 2) < 60);
});

test('Markdown marks are left out of a quote, a row of a table becomes a line', () => {
  assert.equal(quoteOf('## Inputs\n1. **Важно:** порядок запуска взят из [отчёта](x.md) `T0061`'), 'Inputs: Важно: порядок запуска взят из отчёта T0061');
  assert.equal(quoteOf('## Inputs\n| T0061 | CODER | Страница и сборка проходят |'), 'Inputs: T0061 \u00b7 CODER \u00b7 Страница и сборка проходят');
});

test('the words about several tickets go in the order of the tickets, a phrase about more than one of them is given once', () => {
  const of = (ids: string[], ...lines: string[]) => findMentions(['## Inputs', ...lines].join('\n'), ids).map(({ ticketId, mention }) => `${ticketId} ${wordsOf(mention)}`);
  assert.deepStrictEqual(of(['T0061', 'T0050'], '- Порядок запуска взят из T0050.', '- Замер скорости повторить как в T0061.'), [
    'T0061 Inputs: Замер скорости повторить как в T0061.',
    'T0050 Inputs: Порядок запуска взят из T0050.',
  ]);
  const shared = '- Сборка из T0050 чистая. Проверки из T0061 повторять незачем.';
  assert.deepStrictEqual(of(['T0061', 'T0050'], shared), ['T0061 Inputs: Сборка из T0050 чистая. Проверки из T0061 повторять незачем.']);
  assert.deepStrictEqual(of(['T0061', 'T0050'], shared, '- Порядок запуска взят из T0050.')[1], 'T0050 Inputs: Порядок запуска взят из T0050.');
  // The sentence before is given with the first number: the second one does not bring it again.
  const [before, first, second] = ['Старая сборка', 'Сборка из T0061', 'Замер из T0050'].map((start) => `${start} проверена ${'ещё '.repeat(18)}раз.`);
  assert.deepStrictEqual(of(['T0061', 'T0050'], `${before} ${first} ${second}`), [`T0061 Inputs: ${before} ${first}`, `T0050 Inputs: ${second}`]);
  // The number in a list, but in a phrase that is given anyway.
  assert.deepStrictEqual(of(['T0061', 'T0050', 'T0040'], shared, '- T0050, T0040'), ['T0061 Inputs: Сборка из T0050 чистая. Проверки из T0061 повторять незачем.', 'T0040 bare: Inputs']);
});

test('a phrase cut so that the second number is out of it is given for that number too', () => {
  const words = 'слово '.repeat(120);
  const found = findMentions(`## Inputs\nПо отчёту T0050 ${words}и по отчёту T0061`, ['T0061', 'T0050']);
  assert.deepStrictEqual(found.map(({ ticketId, mention }) => mention.kind === 'quote' && mention.parts[0].texts[0].includes(ticketId)), [true, true]);
});

test('a section of a report goes up to the next heading of its level, a heading in a code block is text', () => {
  const report = '# R\r\n## BLOCKED\r\nnone\r\n## OUT_OF_SCOPE\r\n\r\n- one\r\n### Part\r\n```\r\n## not a heading\r\n```\r\n## IMPLEMENTED\r\n- two\r\n';
  assert.equal(reportSection(report, 'OUT_OF_SCOPE'), '- one\n### Part\n```\n## not a heading\n```');
  assert.equal(reportSection(report, 'FAILED'), null);
  assert.equal(reportSection('## BLOCKED\n\n## FACTS\n', 'BLOCKED'), null);
});

test('the texts of a ticket are asked for once at a time and read again each time, the known ones are there at once', async () => {
  const asked: string[] = [];
  let fails = false;
  const memory = createDocumentMemory(async (id) => {
    asked.push(id);
    if (fails) throw new Error('no answer');
    return { ticketText: `text ${asked.length}` };
  });
  const [first, second] = await Promise.all([memory.read('T0061', 'a'), memory.read('T0061', 'a')]);
  assert.equal(first, second);
  assert.equal(memory.known('T0061', 'a'), first);
  assert.equal(memory.known('T0061', 'b'), undefined);
  // The report has grown, and nothing else of the ticket has changed.
  const again = memory.read('T0061', 'a');
  assert.equal(memory.known('T0061', 'a'), first);
  assert.equal((await again).ticketText, 'text 2');
  assert.equal(memory.known('T0061', 'a'), await again);
  await memory.read('T0061', 'b');
  assert.equal(asked.length, 3);
  fails = true;
  assert.equal(await memory.read('T0062', 'a').catch((failure: Error) => failure.message), 'no answer');
  fails = false;
  assert.deepStrictEqual(await memory.read('T0062', 'a'), { ticketText: 'text 5' });
});

test('the same texts read again are the same object, so a balloon is not drawn anew', async () => {
  const memory = createDocumentMemory(async () => ({ ticketText: 'text' }));
  const first = await memory.read('T0061', 'a');
  assert.equal(await memory.read('T0061', 'a'), first);
});
