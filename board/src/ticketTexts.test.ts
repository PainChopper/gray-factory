import assert from 'node:assert/strict';
import test from 'node:test';
import type { BoardTicket, TicketLink } from './model.ts';
import { askTexts, createDocumentMemory, findMentions, reportSection, shownTexts, textVersion, type LinkMention, type ShownTexts } from './ticketTexts.ts';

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

/** An open window over answers that come when the test says so. */
function openWindow() {
  const answers: { ticketId: string; come: (text: string) => void; fail: (why: string) => void }[] = [];
  const memory = createDocumentMemory<string>(
    (ticketId) => new Promise((come, refuse) => answers.push({ ticketId, come, fail: (why) => refuse(new Error(why)) })),
  );
  let asked = { ticketId: '', version: '' };
  let kept: ShownTexts<string> | null = null;
  let drop = () => {};
  return {
    answers,
    show(ticketId: string, version = 'a') {
      drop();
      asked = { ticketId, version };
      drop = askTexts(memory, ticketId, version, (change) => (kept = change(kept)));
    },
    /** What is on the screen once the answers so far have been taken. */
    async shown() {
      await new Promise((resolve) => setTimeout(resolve));
      return shownTexts(memory, kept, asked.ticketId, asked.version);
    },
  };
}

test('the answers for two tickets come in the reverse order: the window shows the one that is open', async () => {
  const { answers, show, shown } = openWindow();
  show('T0061');
  show('T0062');
  answers[1].come('text of T0062');
  assert.deepStrictEqual(await shown(), { ticketId: 'T0062', documents: 'text of T0062' });
  answers[0].come('text of T0061');
  assert.deepStrictEqual(await shown(), { ticketId: 'T0062', documents: 'text of T0062' });
});

test('the text of the former ticket is not shown while the next one is read, a late failure of it is not told', async () => {
  const { answers, show, shown } = openWindow();
  show('T0061');
  answers[0].come('text of T0061');
  await shown();
  show('T0062');
  assert.deepStrictEqual(await shown(), { ticketId: 'T0062', documents: undefined });
  show('T0063');
  answers[1].fail('no answer');
  assert.deepStrictEqual(await shown(), { ticketId: 'T0063', documents: undefined });
});

test('a ticket that changes while its window is open is read again: the old text stays until the new one, a failure is told beside it', async () => {
  const { answers, show, shown } = openWindow();
  show('T0061', 'in work');
  answers[0].come('no report');
  await shown();
  show('T0061', 'done');
  assert.equal(answers.length, 2);
  assert.equal((await shown()).documents, 'no report');
  show('T0061', 'rejected');
  answers[2].come('the last report');
  answers[1].come('the report before it');
  assert.deepStrictEqual(await shown(), { ticketId: 'T0061', documents: 'the last report' });
  show('T0061', 'cancelled');
  answers[3].fail('no answer');
  assert.deepStrictEqual(await shown(), { ticketId: 'T0061', documents: 'the last report', error: 'no answer' });
});

test('the version of the texts follows the ticket and the links to it, not the rest of the board', () => {
  const ticket: BoardTicket = {
    ticketId: 'T0061', taskId: 1, role: 'CODER', name: 'name', state: 'IN_PROGRESS', outcome: null, ticketPath: null,
    createdAt: '2026-12-29T10:00:00Z', updatedAt: '2026-12-29T10:00:00Z', createdByClient: null, createdInSessionId: null,
    lastMovedByClient: null, lastMovedInSessionId: null, hasBlocked: false, hasOutOfScope: false,
  };
  const link = (from: string, to: string): TicketLink => ({ from, to, strength: 'strong', direction: 'back', sections: [], mutual: false });
  const version = textVersion('T0061', ticket, [link('T0060', 'T0061')]);
  assert.equal(textVersion('T0061', { ...ticket }, [link('T0060', 'T0061'), link('T0061', 'T0062')]), version);
  assert.ok(textVersion('T0061', { ...ticket, state: 'DONE', updatedAt: '2026-12-29T11:00:00Z' }, [link('T0060', 'T0061')]) !== version);
  assert.ok(textVersion('T0061', ticket, []) !== version);
});
