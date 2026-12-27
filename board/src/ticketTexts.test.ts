import assert from 'node:assert/strict';
import test from 'node:test';
import { createDocumentMemory, findMention, reportSection } from './ticketTexts.ts';

const quoteOf = (text: string, id = 'T0061') => {
  const found = findMention(text, id);
  return found.kind === 'quote' ? `${found.section}: ${found.text}` : `${found.kind}: ${found.kind === 'bare' ? found.sections.join() : ''}`;
};

test('of several mentions the quote is the one with an explanation, `Inputs` and `RequiredReads` first', () => {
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
  assert.equal(quoteOf(text), 'Inputs: Гипотеза из T0061: процесс получает номер сессии слишком рано.');
  assert.equal(quoteOf(text.replace(/- Гипотеза.*/, '')), 'Summary: Повторить прогон из T0061 на новой сборке сервера.');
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
  const long = findMention(`## Inputs\n${words}по отчёту T0061 ${words}`, 'T0061');
  assert.ok(long.kind === 'quote');
  assert.ok(long.text.length <= 304 && long.text.startsWith('\u2026 ') && long.text.endsWith(' \u2026'));
  assert.ok(Math.abs(long.text.indexOf('T0061') - long.text.length / 2) < 60);
});

test('Markdown marks are left out of a quote, a row of a table becomes a line', () => {
  assert.equal(quoteOf('## Inputs\n1. **Важно:** порядок запуска взят из [отчёта](x.md) `T0061`'), 'Inputs: Важно: порядок запуска взят из отчёта T0061');
  assert.equal(quoteOf('## Inputs\n| T0061 | CODER | Страница и сборка проходят |'), 'Inputs: T0061 \u00b7 CODER \u00b7 Страница и сборка проходят');
});

test('a section of a report goes up to the next heading of its level, a heading in a code block is text', () => {
  const report = '# R\r\n## BLOCKED\r\nnone\r\n## OUT_OF_SCOPE\r\n\r\n- one\r\n### Part\r\n```\r\n## not a heading\r\n```\r\n## IMPLEMENTED\r\n- two\r\n';
  assert.equal(reportSection(report, 'OUT_OF_SCOPE'), '- one\n### Part\n```\n## not a heading\n```');
  assert.equal(reportSection(report, 'FAILED'), null);
  assert.equal(reportSection('## BLOCKED\n\n## FACTS\n', 'BLOCKED'), null);
});

test('the texts of a ticket are read once, again after a change of the ticket or a failure', async () => {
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
  await memory.read('T0061', 'b');
  assert.equal(asked.length, 2);
  fails = true;
  assert.equal(await memory.read('T0062', 'a').catch((failure: Error) => failure.message), 'no answer');
  fails = false;
  assert.deepStrictEqual(await memory.read('T0062', 'a'), { ticketText: 'text 4' });
});
