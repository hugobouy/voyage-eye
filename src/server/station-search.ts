import type { Station } from '../core/api.ts';
import type { ListedStation } from '../core/station-list.ts';

export const MAX_RESULTS = 20;
const MIN_LETTERS = 2;
const MAX_QUERY_LENGTH = 100;

const SAINT = new Set(['saint', 'sainte', 'st', 'ste']);
// Letters that Unicode does not split into a plain letter and an accent.
const PLAIN_LETTERS: Record<string, string> = { ß: 'ss', œ: 'oe', æ: 'ae', ø: 'o', ł: 'l', đ: 'd' };

/** Lower case, without accents. Anything that is not a letter or a digit separates words. */
function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[ßœæøłđ]/g, (letter) => PLAIN_LETTERS[letter] ?? letter)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
}

/** One text to search in, with a space around every word: " marseille saint charles ". */
function toSearchText(words: string[]): string {
  return ` ${words.map((word) => (SAINT.has(word) ? 'saint' : word)).join(' ')} `;
}

// "st" may be short for "saint", or the beginning of "Strasbourg".
const startsAWord = (text: string, typed: string) =>
  text.includes(` ${typed}`) || (SAINT.has(typed) && text.includes(' saint '));
const isAWord = (text: string, typed: string) =>
  text.includes(` ${typed} `) || (SAINT.has(typed) && text.includes(' saint '));

/** Prepares the list once, and returns the function that searches it. */
export function createStationSearch(list: ListedStation[]): (query: string) => Station[] {
  const entries = list.map(({ station, aliases, isMain = false }) => {
    const name = toSearchText(toWords(station.name));
    const others = new Set(aliases.map((alias) => toSearchText(toWords(alias))));
    others.delete(name);
    return { station, name, aliases: [...others], isMain };
  });

  return (query) => {
    const typed = toWords(query.slice(0, MAX_QUERY_LENGTH));
    if (typed.join('').length < MIN_LETTERS) return [];
    const wholeQuery = toSearchText(typed);

    const found = [];
    for (const { station, name, aliases, isMain } of entries) {
      const missing = typed.filter((word) => !startsAWord(name, word));
      const inName = missing.length === 0;
      // The name and one alias may share the work: "brussels midi" finds "Bruxelles-Midi".
      if (!inName && !aliases.some((alias) => missing.every((word) => startsAWord(alias, word)))) continue;

      const nameWords = name.trim().split(' ');
      const beginsName = typed.every((word, i) => startsAWord(` ${nameWords[i] ?? ''} `, word));
      found.push({
        station,
        name,
        // Smaller is better, the first difference decides.
        rank: [
          name === wholeQuery ? 0 : beginsName || (isMain && aliases.includes(wholeQuery)) ? 1 : 2,
          // "marseille" means "Marseille St-Charles", also when other names are shorter.
          isMain ? 0 : 1,
          inName ? 0 : 1,
          // Complete words first: "angers" means "Angers St-Laud" more than "Angersbach".
          typed.every((word) => isAWord(name, word)) ? 0 : 1,
          name.length,
        ],
      });
    }

    return found
      .sort((a, b) => compareRanks(a.rank, b.rank) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
      .slice(0, MAX_RESULTS)
      .map(({ station }) => station);
  };
}

function compareRanks(a: number[], b: number[]): number {
  const i = a.findIndex((value, index) => value !== b[index]);
  return i === -1 ? 0 : (a[i] ?? 0) - (b[i] ?? 0);
}
