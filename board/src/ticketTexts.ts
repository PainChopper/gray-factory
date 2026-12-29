import type { BoardTicket, TicketLink } from './model';

/** What a ticket says about another one, picked from its text for a balloon. A section is a `##` heading, `null` before the first one. */
export type LinkMention =
  /** Every place with an explanation: the sections in the order of the text, each with its fragments. */
  | { kind: 'quote'; parts: { section: string | null; texts: string[] }[] }
  /** The number stands only in lists and paths, without a word about it. */
  | { kind: 'bare'; sections: (string | null)[] }
  | { kind: 'none' };

const TICKET_ID = /(?<![A-Za-z0-9])T[0-9]{4}(?![0-9A-Za-z])/g;
const HEADING = /^ {0,3}##\s+(.+?)[\s#]*$/;
/** Lists of what an agent may touch: they say nothing about the ticket. */
const ACCESS = /^(?:(?:read|write)?allowlist|outputs|разрешено (?:читать|писать|менять))$/i;
const ACCESS_LINE = /^(?:read|write)?allowlist\b/i;
const READING = /RequiredReads|Обязательное чтение/i;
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

/** A line of a ticket outside of code, with the fragments already given of each of its sentences. */
interface TextLine {
  section: string | null;
  sentences: string[];
  given: string[][];
}

/** The lines that name any of the tickets. */
function linesNaming(text: string, ticketIds: readonly string[]): TextLine[] {
  const inFence = fenceReader();
  const lines: TextLine[] = [];
  let section: string | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (inFence(line)) continue;
    const heading = HEADING.exec(line);
    if (heading) {
      section = heading[1];
      continue;
    }
    if (!ticketIds.some((ticketId) => line.includes(ticketId))) continue;
    const sentences = splitSentences(plainLine(line));
    lines.push({ section, sentences, given: sentences.map(() => []) });
  }
  return lines;
}

/**
 * Finds the places where the text of a ticket explains why it names `ticketIds`, for one after another. What a fragment
 * for an earlier ticket has said is not repeated: a ticket that is named in those and nowhere else explained is left out.
 */
export function findMentions(text: string, ticketIds: readonly string[]): { ticketId: string; mention: LinkMention }[] {
  const lines = linesNaming(text, ticketIds);
  const quoted = new Set<string>();
  return ticketIds.flatMap((ticketId) => {
    const mention = findMention(lines, ticketId, quoted);
    return mention.kind !== 'quote' && [...quoted].some((fragment) => fragment.includes(ticketId)) ? [] : [{ ticketId, mention }];
  });
}

function findMention(lines: readonly TextLine[], ticketId: string, quoted: Set<string>): LinkMention {
  const sections: (string | null)[] = [];
  const parts: { section: string | null; texts: string[] }[] = [];
  for (const { section, sentences, given } of lines) {
    for (const [i, sentence] of sentences.entries()) {
      const mention = [...sentence.matchAll(TICKET_ID)].find((m) => m[0] === ticketId);
      if (!mention) continue;
      if (!sections.includes(section)) sections.push(section);
      const name = section ?? '';
      if (given[i].some((fragment) => fragment.includes(ticketId)) || ACCESS.test(name) || ACCESS_LINE.test(sentence)) continue;
      const isReading = READING.test(name) || READING.test(sentence.slice(0, 24));
      const words = isReading ? countItemWords(sentence, mention.index) : countWords(sentence);
      if (words < (isReading ? MIN_LISTED_WORDS : MIN_WORDS)) continue;
      const [first, last] = isReading ? [i, i] : joinNeighbours(sentences, i, (at) => given[at].length > 0);
      const fragment = trimQuote(sentences.slice(first, last + 1).join(' '), ticketId);
      for (let at = first; at <= last; at++) given[at].push(fragment);
      if (quoted.has(fragment)) continue;
      quoted.add(fragment);
      const part = parts.find((p) => p.section === section);
      if (part) part.texts.push(fragment);
      else parts.push({ section, texts: [fragment] });
    }
  }
  if (parts.length > 0) return { kind: 'quote', parts };
  return sections.length > 0 ? { kind: 'bare', sections } : { kind: 'none' };
}

/** The first and the last of the sentences around one while they are free and short enough: alone it often lacks its subject. */
function joinNeighbours(sentences: readonly string[], index: number, isTaken: (at: number) => boolean): [number, number] {
  let [first, last, length] = [index, index, sentences[index].length];
  const fits = (at: number) => at >= 0 && at < sentences.length && !isTaken(at) && !ACCESS_LINE.test(sentences[at]) && length + sentences[at].length < JOINED_LENGTH;
  for (;;) {
    if (fits(first - 1)) length += sentences[--first].length + 1;
    else if (fits(last + 1)) length += sentences[++last].length + 1;
    else return [first, last];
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

/**
 * Keeps the texts of tickets while the page is open. Every `read` asks for them again, since a report grows without a
 * change of its `version`, the state of the ticket on the board; only a reading under way is not asked for twice.
 */
export interface DocumentMemory<T> {
  read(ticketId: string, version: string): Promise<T>;
  /** The texts already read; the same object for as long as they stay the same. */
  known(ticketId: string, version: string): T | undefined;
}

export function createDocumentMemory<T>(load: (ticketId: string) => Promise<T>): DocumentMemory<T> {
  const entries = new Map<string, { version: string; reading?: Promise<T>; value?: T }>();
  return {
    read(ticketId, version) {
      const standing = entries.get(ticketId);
      const entry: { version: string; reading?: Promise<T>; value?: T } = standing?.version === version ? standing : { version };
      entries.set(ticketId, entry);
      return (entry.reading ??= load(ticketId).then(
        (value) => {
          entry.reading = undefined;
          if (JSON.stringify(value) !== JSON.stringify(entry.value)) entry.value = value;
          return entry.value!;
        },
        (failure: unknown) => {
          entry.reading = undefined;
          throw failure;
        },
      ));
    },
    known(ticketId, version) {
      const entry = entries.get(ticketId);
      return entry?.version === version ? entry.value : undefined;
    },
  };
}

/** The texts a window or a balloon keeps, with the ticket they belong to; `error` is why the last reading has failed. */
export interface ShownTexts<T> {
  ticketId: string;
  documents?: T;
  error?: string;
}

/** What to show of `ticketId`: nothing kept of another ticket counts, the known texts stand in for it. */
export function shownTexts<T>(memory: DocumentMemory<T>, kept: ShownTexts<T> | null, ticketId: string, version: string): ShownTexts<T> {
  return kept?.ticketId === ticketId ? kept : { ticketId, documents: memory.known(ticketId, version) };
}

/** Reads the texts of a ticket and gives them to `keep`. The answer that comes after the returned function is called is dropped. */
export function askTexts<T>(
  memory: DocumentMemory<T>,
  ticketId: string,
  version: string,
  keep: (change: (kept: ShownTexts<T> | null) => ShownTexts<T>) => void,
): () => void {
  let isWanted = true;
  memory.read(ticketId, version).then(
    (documents) => {
      if (isWanted) keep(() => ({ ticketId, documents }));
    },
    (failure: unknown) => {
      const error = failure instanceof Error ? failure.message : String(failure);
      if (isWanted) keep((kept) => ({ ...shownTexts(memory, kept, ticketId, version), error }));
    },
  );
  return () => {
    isWanted = false;
  };
}

/** Another one when the board shows a change after which the texts of the ticket may differ. */
export function textVersion(ticketId: string, ticket: BoardTicket | undefined, links: readonly TicketLink[]): string {
  return JSON.stringify([
    ticket?.updatedAt,
    ticket?.ticketPath,
    ticket?.hasBlocked,
    ticket?.hasOutOfScope,
    links.filter((link) => link.to === ticketId).map((link) => [link.from, link.sections]),
  ]);
}
