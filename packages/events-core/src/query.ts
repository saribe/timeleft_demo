import { DEFAULT_EVENT_STATUSES, eventStatus, type EventStatus } from './event-status.ts';
import { nameMatches, searchWords } from './name-matcher.ts';
import type { ShapedDataset } from './shaped-dataset.ts';

/** The filters a member has applied to the list of Events. */
export type Selection = {
  /** Event Type, Zone, City or Country words; every word must match. */
  readonly search?: string;
  /** The Event Statuses to list; defaults to `DEFAULT_EVENT_STATUSES`. */
  readonly statuses?: readonly EventStatus[];
};

/** The total and the count per Event Status of the Selection, ignoring its status filter. */
export type StatusSummary = { readonly total: number } & Readonly<Record<EventStatus, number>>;

/** Indexes into the Shaped Dataset, never Event objects, so the query can move into a worker (ADR-0017). */
export type QueryResult = {
  readonly indexes: Int32Array;
  readonly summary: StatusSummary;
};

export const EMPTY_STATUS_SUMMARY: StatusSummary = { total: 0, upcoming: 0, live: 0, past: 0, cancelled: 0 };

type QueryRun = QueryResult & { readonly searchCandidates: Int32Array };

/**
 * Runs entirely on the JavaScript thread. `previousCandidates` is used only
 * when the next search text narrows the preceding one.
 */
export function runQuery(
  dataset: ShapedDataset,
  selection: Selection,
  now: number,
  previousCandidates?: ArrayLike<number>,
): QueryRun {
  const words = searchWords(selection.search);
  const candidates = matchingIndexes(dataset, words, previousCandidates);
  const listed = new Set(selection.statuses ?? DEFAULT_EVENT_STATUSES);
  const summary = { ...EMPTY_STATUS_SUMMARY, total: candidates.length };
  const matches: number[] = [];
  for (const index of candidates) {
    const status = eventStatus(dataset, index, now);
    summary[status]++;
    if (listed.has(status)) matches.push(index);
  }
  const { startTime } = dataset;
  const indexes = Int32Array.from(matches);
  indexes.sort((a, b) => (startTime[a] ?? 0) - (startTime[b] ?? 0) || a - b);
  return { indexes, summary, searchCandidates: Int32Array.from(candidates) };
}

function matchingIndexes(
  dataset: ShapedDataset,
  words: readonly string[],
  previousCandidates: ArrayLike<number> | undefined,
): readonly number[] {
  if (!words.length) return previousCandidates ? Array.from(previousCandidates) : Array.from({ length: dataset.count }, (_, index) => index);
  let matches: Set<number> | undefined;
  for (const word of words) {
    const matchedForWord = new Set<number>();
    for (let name = 0; name < dataset.nameIndex.names.length; name++) {
      if (!nameMatches(word, dataset.nameIndex.names[name]!)) continue;
      for (const index of dataset.nameIndex.postings[name]!) matchedForWord.add(index);
    }
    matches = matches === undefined ? matchedForWord : new Set([...matches].filter((index) => matchedForWord.has(index)));
    if (!matches.size) return [];
  }
  return previousCandidates ? Array.from(previousCandidates).filter((index) => matches!.has(index)) : [...matches!];
}
