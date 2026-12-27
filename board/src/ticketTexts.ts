/** What a ticket says about another one, picked from its text for a balloon. A section is a `##` heading, `null` before the first one. */
export type LinkMention =
  | { kind: 'quote'; section: string | null; text: string }
  /** The number stands only in lists and paths, without a word about it. */
  | { kind: 'bare'; sections: (string | null)[] }
  | { kind: 'none' };

const TICKET_ID = /(?<![A-Za-z0-9])T[0-9]{4}(?![0-9A-Za-z])/g;
const HEADING = /^ {0,3}##\s+(.+?)[\s#]*$/;
/** Lists of what an agent may touch: they say nothing about the ticket. */
const ACCESS = /^(?:(?:read|write)?allowlist|outputs|разрешено (?:читать|писать|менять))$/i;
const ACCESS_LINE = /^(?:read|write)?allowlist\b/i;
const READING = /RequiredReads|Обязательное чтение/i;
/** Parallel work, what is not to be touched and what is left out: the last thing to quote. */
const ASIDE = /не трога|не меня|параллельно|do not touch|исключено|не входит|вне scope|out of scope/i;
/** Where an explanation is usually the best one. */
const SECTION_WEIGHT: [RegExp, number][] = [
  [/^inputs\b|^context$|входы|RequiredReads|Обязательное чтение/i, 4],
  [/summary|сводка/i, 3],
  [/scope|steps|что входит|постановка|задание/i, 2],
];
/** Words that only name a document or tell to read it. */
const LISTING = new Set(
  (
    'отчет отчеты отчета отчетов отчету тикет тикеты тикета тикетов постановка постановки постановку план плана планы полностью целиком полный полные полного ' +
    'этот эта это свой свои правила правил роль роли профиль шаблон шаблоны журнал журналы файл файлы документ или после для как при все всех его под ' +
    'прочитать прочитай прочти обязательные материалы исходные исходную исходный связанные принятые код кода ' +
    'report reports this these ticket tickets the and with for from its all rules rule role template templates log logs plan plans current out full file files read'
  ).split(' '),
);
/** Fewer words left than this explain nothing: in a sentence and in an item of a reading list, where most words name documents. */
const MIN_WORDS = 2;
const MIN_LISTED_WORDS = 3;
const QUOTE_LENGTH = 300;
/** A sentence takes its neighbours along up to this length. */
const JOINED_LENGTH = 240;

/** Takes the lines of a Markdown text one by one; `true` inside a fenced block of code and on its borders. */
function fenceReader(): (line: string) => boolean {
  let open = '';
  return (line) => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1];
    if (!mark || (open !== '' && (mark[0] !== open[0] || mark.length < open.length))) return open !== '';
    open = open === '' ? mark : '';
    return true;
  };
}

/** The words that can explain something: without code, paths, names, numbers and the words of a list. */
function countWords(text: string): number {
  const prose = text.replace(/`[^`]*`/g, ' ').replace(/\S*[\\/_]\S*|\S*\.[a-z]{1,5}\b/g, ' ');
  const words = prose.match(/(?<![\p{L}\p{N}])\p{L}\p{Ll}{2,}(?![\p{L}\p{N}])/gu) ?? [];
  return words.filter((word) => !LISTING.has(word.toLowerCase().replaceAll('ё', 'е'))).length;
}

/** The same for a list of documents: only what is said of the one at `at`, in its own item or after a dash. */
function countItemWords(sentence: string, at: number): number {
  const start = Math.max(0, ...[...sentence.slice(0, at).matchAll(/[,;]|\s(?:и|and)\s/g)].map((m) => m.index + m[0].length));
  const rest = sentence.slice(at);
  const comma = rest.search(/[,;]|\s(?:и|and)\s/);
  const item = countWords(sentence.slice(start, comma < 0 ? undefined : at + comma));
  const dash = rest.search(/\s[\u2014\u2013-]\s|:\s/);
  const after = dash < 0 ? 0 : countWords(rest.slice(dash));
  // Right behind the document even one word is about it.
  return after > 0 && (comma < 0 || dash < comma) ? Math.max(MIN_LISTED_WORDS, after) : Math.max(item, after);
}

/** A line without its Markdown marks. */
function plainLine(line: string): string {
  const text = line.trim();
  if (text.startsWith('|')) return text.split('|').map((cell) => cell.trim()).filter(Boolean).join(' \u00b7 ');
  return text.replace(/^(?:[-*+>]\s+|\d+[.)]\s+|#+\s+|\[[ xX]\]\s+)+/, '').replace(/\*\*|(?<!\w)__(?=\S)|(?<=\S)__(?!\w)/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
}

function splitSentences(text: string): string[] {
  const cuts = [...text.matchAll(/[.!?;][)»"`]*\s+(?=[«"(`*\p{Lu}\d])/gu)].map((m) => m.index + m[0].length);
  return [0, ...cuts].map((start, i) => text.slice(start, cuts[i]).trim());
}

/** The quote without code marks and with short paths of tickets, cut around the number when it is long. */
function trimQuote(text: string, ticketId: string): string {
  const words = text.replace(/[^\s`]*[\\/](T\d{4})_[^\s`]*?((?:_report)?\.md)/g, '$1_\u2026$2').replaceAll('`', '');
  if (words.length <= QUOTE_LENGTH) return words;
  const middle = words.indexOf(ticketId) + ticketId.length / 2;
  let from = Math.max(0, Math.min(words.length - QUOTE_LENGTH, Math.round(middle - QUOTE_LENGTH / 2)));
  let to = Math.min(words.length, from + QUOTE_LENGTH);
  // Whole words only.
  if (from > 0) from = words.indexOf(' ', from) + 1;
  if (to < words.length) to = words.lastIndexOf(' ', to);
  return `${from > 0 ? '\u2026 ' : ''}${words.slice(from, to)}${to < words.length ? ' \u2026' : ''}`;
}

/** Finds the line where the text of a ticket explains why it names `ticketId`. */
export function findMention(text: string, ticketId: string): LinkMention {
  const inFence = fenceReader();
  const sections: (string | null)[] = [];
  let section: string | null = null;
  let best: { section: string | null; text: string; score: number } | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (inFence(line)) continue;
    const heading = HEADING.exec(line);
    if (heading) {
      section = heading[1];
      continue;
    }
    if (!line.includes(ticketId)) continue;
    const sentences = splitSentences(plainLine(line));
    for (const [i, sentence] of sentences.entries()) {
      const mention = [...sentence.matchAll(TICKET_ID)].find((m) => m[0] === ticketId);
      if (!mention) continue;
      if (!sections.includes(section)) sections.push(section);
      const name = section ?? '';
      if (ACCESS.test(name) || ACCESS_LINE.test(sentence)) continue;
      const isReading = READING.test(name) || READING.test(sentence.slice(0, 24));
      const words = isReading ? countItemWords(sentence, mention.index) : countWords(sentence);
      if (words < (isReading ? MIN_LISTED_WORDS : MIN_WORDS)) continue;
      const weight = SECTION_WEIGHT.find(([pattern]) => pattern.test(name))?.[1] ?? 1;
      const score = weight * 3 + Math.min(words, 12) / 2 - (ASIDE.test(sentence) ? 6 : 0);
      if (best !== null && score <= best.score) continue;
      best = { section, text: isReading ? sentence : joinNeighbours(sentences, i), score };
    }
  }
  if (best) return { kind: 'quote', section: best.section, text: trimQuote(best.text, ticketId) };
  return sections.length > 0 ? { kind: 'bare', sections } : { kind: 'none' };
}

/** A sentence with the ones around it while they are short enough: alone it often lacks its subject. */
function joinNeighbours(sentences: readonly string[], index: number): string {
  let [first, last, length] = [index, index, sentences[index].length];
  const fits = (sentence: string | undefined) => sentence !== undefined && !ACCESS_LINE.test(sentence) && length + sentence.length < JOINED_LENGTH;
  for (;;) {
    if (fits(sentences[first - 1])) length += sentences[--first].length + 1;
    else if (fits(sentences[last + 1])) length += sentences[++last].length + 1;
    else return sentences.slice(first, last + 1).join(' ');
  }
}

/** The text of a section of a report without its heading; `null` when there is none or it is empty. */
export function reportSection(text: string, name: string): string | null {
  const inFence = fenceReader();
  const lines: string[] = [];
  let inside = false;
  for (const line of text.split(/\r?\n/)) {
    const heading = inFence(line) ? null : /^ {0,3}(#{1,2})[ \t]+(.*?)[ \t#]*$/.exec(line);
    if (heading) inside = heading[1].length === 2 && heading[2] === name;
    else if (inside) lines.push(line);
  }
  return lines.join('\n').trim() || null;
}

/** Keeps the texts of tickets while the page is open. A ticket is read again once its `version` is another one, or when the last reading failed. */
export interface DocumentMemory<T> {
  read(ticketId: string, version: string): Promise<T>;
  /** The texts already read. */
  known(ticketId: string, version: string): T | undefined;
}

export function createDocumentMemory<T>(load: (ticketId: string) => Promise<T>): DocumentMemory<T> {
  const entries = new Map<string, { version: string; promise: Promise<T>; value?: T }>();
  return {
    read(ticketId, version) {
      const standing = entries.get(ticketId);
      if (standing?.version === version) return standing.promise;
      const entry: { version: string; promise: Promise<T>; value?: T } = { version, promise: load(ticketId) };
      entries.set(ticketId, entry);
      entry.promise.then(
        (value) => (entry.value = value),
        () => entries.get(ticketId) === entry && entries.delete(ticketId),
      );
      return entry.promise;
    },
    known(ticketId, version) {
      const entry = entries.get(ticketId);
      return entry?.version === version ? entry.value : undefined;
    },
  };
}
