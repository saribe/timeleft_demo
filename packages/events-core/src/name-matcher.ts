/**
 * Plain, worklet-safe matching for the small set of distinct searchable names.
 * It deliberately avoids Unicode and search-library dependencies (ADR-0019).
 */
const ACCENTED = 'àáâãäåāăąçćčďèéêëēĕėęěğìíîïīįłñńňòóôõöøōŕřśšşťùúûüūůýÿžźżßæœ';
const FOLDED = 'aaaaaaaaacccdeeeeeeeeegiiiiilnnnooooooorrssstuuuuuuuyyzzzssaeoe';

export function foldName(value: string): string {
  'worklet';
  let folded = '';
  for (const character of value.toLowerCase()) {
    const index = ACCENTED.indexOf(character);
    folded += index === -1 ? character : FOLDED[index]!;
  }
  return folded;
}

export function searchWords(search: string | undefined): readonly string[] {
  'worklet';
  return foldName(search ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function damerauLevenshtein(left: string, right: string): number {
  'worklet';
  const matrix = Array.from({ length: left.length + 1 }, (_, row) =>
    Array.from({ length: right.length + 1 }, (_, column) => (row === 0 ? column : column === 0 ? row : 0)),
  );
  for (let row = 1; row <= left.length; row++) {
    for (let column = 1; column <= right.length; column++) {
      const substitution = matrix[row - 1]![column - 1]! + Number(left[row - 1] !== right[column - 1]);
      const insertion = matrix[row]![column - 1]! + 1;
      const deletion = matrix[row - 1]![column]! + 1;
      const transposition =
        row > 1 && column > 1 && left[row - 1] === right[column - 2] && left[row - 2] === right[column - 1]
          ? matrix[row - 2]![column - 2]! + 1
          : Number.POSITIVE_INFINITY;
      matrix[row]![column] = Math.min(substitution, insertion, deletion, transposition);
    }
  }
  return matrix[left.length]![right.length]!;
}

function tokenMatches(word: string, token: string): boolean {
  'worklet';
  if (token.startsWith(word)) return true;
  const allowed = word.length >= 8 ? 2 : word.length >= 4 ? 1 : 0;
  if (!allowed) return false;
  const minimumLength = Math.max(1, word.length - allowed);
  const maximumLength = Math.min(token.length, word.length + allowed);
  for (let length = minimumLength; length <= maximumLength; length++) {
    if (damerauLevenshtein(word, token.slice(0, length)) <= allowed) return true;
  }
  return false;
}

/** A query word matches any word prefix in a distinct Event Type or Location name. */
export function nameMatches(word: string, foldedName: string): boolean {
  'worklet';
  return foldedName.split(/[\s-]+/).some((token) => tokenMatches(word, token));
}
