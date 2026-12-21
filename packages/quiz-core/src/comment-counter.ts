export type CounterOption = Readonly<{ index: number; label: string }>;

export type CounterQuestion = Readonly<{
  id: string;
  title: string;
  options: readonly CounterOption[];
  allowChange: boolean;
  openedAtMs: number;
  closesAtMs: number;
}>;

export type CounterBallot = Readonly<{
  userId: string;
  optionIndex: number | null;
  eventSeq: number;
  receivedAtMs: number;
}>;

export type CounterEvent = Readonly<{
  source: string;
  eventId?: string;
  questionId: string;
  userId: string;
  optionIndex: number | null;
  eventSeq: number;
  receivedAtMs: number;
  applyVote: boolean;
}>;

export type CommentCounterSnapshot = Readonly<{
  questionId: string;
  revision: number;
  validVotes: number;
  otherCount: number;
  options: readonly (CounterOption & Readonly<{ votes: number }>)[];
}>;

export type CommentCounterResult = Readonly<{
  questionId: string;
  title: string;
  closedAtMs: number;
  validVotes: number;
  otherCount: number;
  otherPercent: number;
  options: readonly (CounterOption & Readonly<{ votes: number; percent: number }>)[];
}>;

export type CommentCounterIngest =
  | Readonly<{ accepted: false; reason: 'OUTSIDE_WINDOW' | 'DUPLICATE_EVENT' | 'INVALID_EVENT' }>
  | Readonly<{
      accepted: true;
      event: CounterEvent;
      ballot: CounterBallot | null;
      countsChanged: boolean;
      revision: number;
    }>;

export function normalizeCounterText(value: string): string {
  return value.normalize('NFKC')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/gu, ' ')
    .replace(/^\p{P}+|\p{P}+$/gu, '')
    .trim();
}

function isOneDamerauEdit(left: readonly string[], right: readonly string[]): boolean {
  if (Math.abs(left.length - right.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  let transposed = false;
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (left.length === right.length) {
      if (i + 1 < left.length && j + 1 < right.length && left[i] === right[j + 1] && left[i + 1] === right[j]) {
        transposed = true;
        i += 2;
        j += 2;
        continue;
      }
      i += 1;
      j += 1;
    } else if (left.length > right.length) {
      i += 1;
    } else {
      j += 1;
    }
  }
  if (i < left.length || j < right.length) edits += 1;
  return edits <= 1 && (left.length !== right.length || !transposed || edits === 1);
}

const counterFillerWords = new Set(['chon', 'vote', 'bau', 'so', 'cho', 'em', 'minh', 'toi', 'nha', 'nhe', 'ne', 'a', 'di', 'voi']);

function counterWordTokens(text: string): string[] {
  return text.match(/[\p{L}\p{N}]+/gu) ?? [];
}

function withoutCounterFillers(tokens: readonly string[]): string[] {
  const result: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token === 'binh' && tokens[index + 1] === 'chon') {
      index += 1;
      continue;
    }
    if (!counterFillerWords.has(token)) result.push(token);
  }
  return result;
}

function phraseStart(tokens: readonly string[], phrase: readonly string[]): number | null {
  if (phrase.length === 0 || phrase.length > tokens.length) return null;
  for (let start = 0; start <= tokens.length - phrase.length; start += 1) {
    if (phrase.every((token, offset) => tokens[start + offset] === token)) return start;
  }
  return null;
}

function ordinalOption(value: string, options: readonly CounterOption[]): number | null {
  if (!/^\d+$/u.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 1 && number <= options.length
    ? options[number - 1]!.index : null;
}

function matchOption(text: string, options: readonly CounterOption[], normalizedLabels: readonly string[]): number | null {
  const ordinal = /^(?:so\s+)?(\d+)$/u.exec(text);
  if (ordinal) {
    const optionIndex = ordinalOption(ordinal[1]!, options);
    if (optionIndex !== null) return optionIndex;
  }

  const exact = normalizedLabels.flatMap((label, i) => label === text ? [options[i]!.index] : []);
  if (exact.length === 1) return exact[0]!;
  if (exact.length > 1) return null;

  const candidate = Array.from(text);
  const fuzzy = options.flatMap((option, i) => {
    const label = Array.from(normalizedLabels[i]!);
    return label.length >= 5 && isOneDamerauEdit(candidate, label) ? [option.index] : [];
  });
  if (fuzzy.length === 1) return fuzzy[0]!;
  if (fuzzy.length > 1) return null;

  const repeatedDigit = /^([1-6])\1+$/u.exec(text);
  if (repeatedDigit) return ordinalOption(repeatedDigit[1]!, options);

  const tokens = counterWordTokens(text);
  const labelPhrases = normalizedLabels.map(counterWordTokens);
  const matchingLabels = labelPhrases.flatMap((phrase, optionPosition) =>
    phraseStart(tokens, phrase) === null ? [] : [{ phrase, optionIndex: options[optionPosition]!.index }]);

  // A number and a name must agree. Checking the phrase before stripping filler
  // words prevents labels such as "A" from disappearing as a filler token.
  if (matchingLabels.length === 1) {
    const match = matchingLabels[0]!;
    const start = phraseStart(tokens, match.phrase)!;
    const rest = withoutCounterFillers([...tokens.slice(0, start), ...tokens.slice(start + match.phrase.length)]);
    if (rest.length === 1 && /^\d+$/u.test(rest[0]!)) {
      return ordinalOption(rest[0]!, options) === match.optionIndex ? match.optionIndex : null;
    }
  }

  const withoutFillers = withoutCounterFillers(tokens);
  const remainingNumber = withoutFillers.length === 1 && /^\d+$/u.test(withoutFillers[0]!)
    ? ordinalOption(withoutFillers[0]!, options) : null;
  if (remainingNumber !== null) return remainingNumber;

  const sentenceLabels = normalizedLabels.flatMap((label, optionPosition) => {
    const phrase = labelPhrases[optionPosition]!;
    const isShortLabel = phrase.length < 3;
    const start = phraseStart(tokens, phrase);
    const rest = start === null ? [] : withoutCounterFillers([...tokens.slice(0, start), ...tokens.slice(start + phrase.length)]);
    const appears = start !== null && (isShortLabel ? rest.length === 0 : true);
    return appears ? [options[optionPosition]!.index] : [];
  });
  return sentenceLabels.length === 1 ? sentenceLabels[0]! : null;
}

/** Pure per-user vote state. Persistence and event receipts are supplied by the server adapter. */
export class CommentCounter {
  private readonly question: CounterQuestion;
  private readonly normalizedLabels: readonly string[];
  private readonly ballots = new Map<string, CounterBallot>();
  private readonly seenEventIds = new Set<string>();
  private readonly counts = new Map<number, number>();
  private validVotes = 0;
  private otherCount = 0;
  private lastEventSeq = -1;
  private sequenceOffset: number;
  private revision = 0;
  private lastSnapshotAtMs: number | null = null;
  private lastEmittedRevision = -1;

  constructor(question: CounterQuestion, restoredBallots: readonly CounterBallot[] = [], restoredEventIds: readonly string[] = []) {
    if (!question.id || !Number.isFinite(question.openedAtMs) || !Number.isFinite(question.closesAtMs) || question.closesAtMs <= question.openedAtMs)
      throw new RangeError('Cửa sổ CommentCounter không hợp lệ.');
    if (question.options.length < 2 || question.options.length > 6)
      throw new RangeError('Poll phải có từ 2 đến 6 lựa chọn.');
    const indexes = new Set<number>();
    for (const option of question.options) {
      if (!Number.isSafeInteger(option.index) || option.index < 0 || indexes.has(option.index) || !normalizeCounterText(option.label))
        throw new RangeError('Lựa chọn CommentCounter không hợp lệ.');
      indexes.add(option.index);
    }
    this.question = { ...question, options: question.options.map((option) => ({ ...option })) };
    this.normalizedLabels = this.question.options.map((option) => normalizeCounterText(option.label));
    for (const eventId of restoredEventIds) this.seenEventIds.add(eventId);
    for (const ballot of restoredBallots) {
      if (!ballot.userId || !Number.isSafeInteger(ballot.eventSeq) || !Number.isFinite(ballot.receivedAtMs) ||
        (ballot.optionIndex !== null && !indexes.has(ballot.optionIndex)))
        throw new RangeError('Phiếu khôi phục CommentCounter không hợp lệ.');
      this.ballots.set(ballot.userId, { ...ballot });
      this.lastEventSeq = Math.max(this.lastEventSeq, ballot.eventSeq);
      this.increment(ballot.optionIndex, 1);
    }
    // LiveSession sequence restarts from zero after a process restart; offset it above the
    // largest persisted sequence while preserving the source order of the resumed stream.
    this.sequenceOffset = Math.max(0, this.lastEventSeq + 1);
  }

  ingest(input: Readonly<{
    source: string;
    eventId?: string;
    userId: string;
    text: string;
    sequence: number;
    receivedAtMs: number;
  }>): CommentCounterIngest {
    if (!input.source || !input.userId || typeof input.text !== 'string' || !Number.isSafeInteger(input.sequence) ||
      input.sequence < 0 || !Number.isFinite(input.receivedAtMs))
      return { accepted: false, reason: 'INVALID_EVENT' };
    if (input.receivedAtMs < this.question.openedAtMs || input.receivedAtMs >= this.question.closesAtMs)
      return { accepted: false, reason: 'OUTSIDE_WINDOW' };
    const eventKey = input.eventId ? `${input.source}\u0000${input.eventId}` : null;
    if (eventKey && this.seenEventIds.has(eventKey)) return { accepted: false, reason: 'DUPLICATE_EVENT' };

    const eventSeq = this.sequenceOffset + input.sequence;
    this.lastEventSeq = Math.max(this.lastEventSeq, eventSeq);
    const optionIndex = matchOption(normalizeCounterText(input.text), this.question.options, this.normalizedLabels);
    const current = this.ballots.get(input.userId);
    const isNewerThanBallot = !current || eventSeq > current.eventSeq;
    const applyVote = isNewerThanBallot && (optionIndex !== null
      ? (!current || current.optionIndex === null || this.question.allowChange)
      : !current);
    let ballot: CounterBallot | null = null;
    let countsChanged = false;
    if (applyVote) {
      const next: CounterBallot = {
        userId: input.userId, optionIndex, eventSeq, receivedAtMs: input.receivedAtMs,
      };
      if (!current || current.optionIndex !== optionIndex) {
        if (current) this.increment(current.optionIndex, -1);
        this.increment(optionIndex, 1);
        this.revision += 1;
        countsChanged = true;
      }
      this.ballots.set(input.userId, next);
      ballot = next;
    }
    if (eventKey) this.seenEventIds.add(eventKey);
    const event: CounterEvent = {
      source: input.source,
      ...(input.eventId ? { eventId: input.eventId } : {}),
      questionId: this.question.id,
      userId: input.userId,
      optionIndex,
      eventSeq,
      receivedAtMs: Math.floor(input.receivedAtMs),
      applyVote,
    };
    return { accepted: true, event, ballot, countsChanged, revision: this.revision };
  }

  /** Check a comment against the active poll options without recording a ballot or an "other" vote. */
  matchesOption(text: string): boolean {
    return typeof text === 'string'
      && matchOption(normalizeCounterText(text), this.question.options, this.normalizedLabels) !== null;
  }

  ballotFor(userId: string): CounterBallot | null {
    return this.ballots.get(userId) ?? null;
  }

  snapshot(nowMs: number): CommentCounterSnapshot | null {
    if (!Number.isFinite(nowMs)) return null;
    if (this.lastSnapshotAtMs !== null && nowMs - this.lastSnapshotAtMs < 1_000) return null;
    if (this.revision === this.lastEmittedRevision) return null;
    this.lastSnapshotAtMs = nowMs;
    this.lastEmittedRevision = this.revision;
    return this.snapshotValue();
  }

  result(closedAtMs: number): CommentCounterResult {
    if (!Number.isFinite(closedAtMs) || closedAtMs < this.question.openedAtMs)
      throw new RangeError('Thời điểm đóng poll không hợp lệ.');
    const denominator = this.validVotes + this.otherCount;
    const shares = [...this.question.options.map((option) => ({
      index: option.index,
      label: option.label,
      votes: this.counts.get(option.index) ?? 0,
    })), { index: -1, label: '', votes: this.otherCount }];
    const percentages = denominator === 0 ? shares.map(() => 0) : this.largestRemainder(shares.map((share) => share.votes), denominator);
    const options = shares.slice(0, -1).map((share, i) => ({ ...share, percent: percentages[i]! }));
    return {
      questionId: this.question.id,
      title: this.question.title,
      closedAtMs: Math.floor(closedAtMs),
      validVotes: this.validVotes,
      otherCount: this.otherCount,
      otherPercent: percentages.at(-1)!,
      options,
    };
  }

  private snapshotValue(): CommentCounterSnapshot {
    return {
      questionId: this.question.id,
      revision: this.revision,
      validVotes: this.validVotes,
      otherCount: this.otherCount,
      options: this.question.options.map((option) => ({
        ...option,
        votes: this.counts.get(option.index) ?? 0,
      })),
    };
  }

  private increment(optionIndex: number | null, delta: number): void {
    if (optionIndex === null) this.otherCount += delta;
    else {
      const count = (this.counts.get(optionIndex) ?? 0) + delta;
      this.counts.set(optionIndex, count);
      this.validVotes += delta;
    }
  }

  private largestRemainder(counts: readonly number[], denominator: number): number[] {
    const raw = counts.map((count) => count * 100 / denominator);
    const rounded = raw.map(Math.floor);
    let remainder = 100 - rounded.reduce((total, value) => total + value, 0);
    const order = raw.map((value, index) => ({ index, fraction: value - rounded[index]! }))
      .sort((left, right) => right.fraction - left.fraction || left.index - right.index);
    for (let i = 0; i < remainder; i += 1) {
      const index = order[i]!.index;
      rounded[index] = rounded[index]! + 1;
    }
    return rounded;
  }
}
