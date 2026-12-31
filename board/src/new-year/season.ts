/**
 * The season of the New Year look: from 1 December to 6 January inclusive, by the clock of the reader.
 * It is named by the year of its January; `null` outside the season.
 */
export function seasonOf(now: Date): number | null {
  const month = now.getMonth();
  if (month === 11) return now.getFullYear() + 1;
  return month === 0 && now.getDate() <= 6 ? now.getFullYear() : null;
}
