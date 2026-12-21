import { describe, expect, it } from 'vitest';
import { CommentCounter, normalizeCounterText, type CounterBallot, type CounterQuestion } from './comment-counter';

const question = (allowChange = true): CounterQuestion => ({
  id: 'poll-1', title: 'Chọn đáp án', allowChange, openedAtMs: 100, closesAtMs: 200,
  options: [
    { index: 0, label: 'Bác Gấu' },
    { index: 1, label: 'Mèo Mun' },
  ],
});
const choiceQuestion = (allowChange = true): CounterQuestion => ({
  id: 'poll-choices', title: 'Bình chọn', allowChange, openedAtMs: 100, closesAtMs: 200,
  options: [
    { index: 0, label: 'Kelly' },
    { index: 1, label: 'Bác Gấu' },
    { index: 2, label: 'Yêu Yến Ly' },
    { index: 3, label: 'Pan06' },
    { index: 4, label: 'Song A' },
    { index: 5, label: 'Mèo Mun' },
  ],
});

function matchVote(text: string) {
  const counter = new CommentCounter(choiceQuestion());
  const result = counter.ingest({ source: 'LIVE', userId: 'u', text, sequence: 1, receivedAtMs: 101 });
  return result.accepted ? result.event.optionIndex : undefined;
}

describe('CommentCounter', () => {
  it('normalizes Vietnamese text and matches ordinals, exact labels, and unique one-edit typos', () => {
    expect(normalizeCounterText('  ＃２.  ')).toBe('2');
    expect(normalizeCounterText('SỐ   1!')).toBe('so 1');
    expect(normalizeCounterText('BÁC-GẤU')).toBe('bac-gau');
    const counter = new CommentCounter(question());
    const results = [
      counter.ingest({ source: 'LIVE', userId: 'u1', text: '#2', sequence: 1, receivedAtMs: 101 }),
      counter.ingest({ source: 'LIVE', userId: 'u2', text: 'meo mun', sequence: 2, receivedAtMs: 102 }),
      counter.ingest({ source: 'LIVE', userId: 'u3', text: 'Bac Gau', sequence: 3, receivedAtMs: 103 }),
    ];
    expect(results.map((result) => result.accepted && result.event.optionIndex)).toEqual([1, 1, 0]);
    const typo = new CommentCounter({ ...question(), options: [
      { index: 0, label: 'Bác Gấu' }, { index: 1, label: 'Mèo Mun' },
    ] });
    expect(typo.ingest({ source: 'LIVE', userId: 'u', text: 'bac gauu', sequence: 1, receivedAtMs: 101 }))
      .toMatchObject({ accepted: true, event: { optionIndex: 0 } });
  });

  it.each([
    ['1', 0], ['so 2', 1], ['1.', 0], ['1️⃣', 0], ['#1', 0],
    ['chọn 1', 0], ['vote 2', 1], ['bình chọn 2', 1], ['1 nha', 0],
    ['1 Kelly', 0], ['2 Bác Gấu', 1], ['kelly nha', 0], ['Song A', 4], ['Song A nha', 4], ['yêu yến ly', 2],
    ['khán giả yêu yến ly nhé', 2], ['111', 0], ['666', 5], ['Bác Gấuu', 1],
    ['Pan06', 3],
  ] as const)('accepts the supported comment %s', (text, optionIndex) => {
    expect(matchVote(text)).toBe(optionIndex);
  });

  it.each([
    '10 diem', '2 nguoi dep qua', '1 2 3', '1 hay 2', 'kelly bác gấu',
    '2 Kelly', '1 Bác Gấu', '7', 'khán giả nhắc Pan06',
  ])('leaves ambiguous or non-vote comment %s as Other', (text) => {
    expect(matchVote(text)).toBeNull();
  });

  it('maps ambiguous fuzzy matches to Other and preserves the end-exclusive window', () => {
    const counter = new CommentCounter({ ...question(), options: [
      { index: 0, label: 'Bác Gấu' }, { index: 1, label: 'Bác Gâu' },
    ] });
    expect(counter.ingest({ source: 'LIVE', userId: 'early', text: 'Bác Gấu', sequence: 0, receivedAtMs: 99 }))
      .toEqual({ accepted: false, reason: 'OUTSIDE_WINDOW' });
    expect(counter.ingest({ source: 'LIVE', userId: 'ambiguous', text: 'Bác Gáu', sequence: 1, receivedAtMs: 100 }))
      .toMatchObject({ accepted: true, event: { optionIndex: null } });
    expect(counter.ingest({ source: 'LIVE', userId: 'late', text: 'Bác Gấu', sequence: 2, receivedAtMs: 200 }))
      .toEqual({ accepted: false, reason: 'OUTSIDE_WINDOW' });
  });

  it('holds the first valid vote when changes are disabled and lets a valid vote replace Other', () => {
    const counter = new CommentCounter(question(false));
    counter.ingest({ source: 'LIVE', userId: 'u1', text: 'chat vui', sequence: 1, receivedAtMs: 101 });
    counter.ingest({ source: 'LIVE', userId: 'u1', text: '1', sequence: 2, receivedAtMs: 102 });
    counter.ingest({ source: 'LIVE', userId: 'u2', text: '1', sequence: 3, receivedAtMs: 103 });
    counter.ingest({ source: 'LIVE', userId: 'u2', text: '2', sequence: 4, receivedAtMs: 104 });
    expect(counter.snapshot(104)).toMatchObject({ validVotes: 2, otherCount: 0, options: [{ votes: 2 }, { votes: 0 }] });
  });

  it('deduplicates event IDs, ignores stale sequence updates, and allows later valid changes when enabled', () => {
    const counter = new CommentCounter(question(true));
    const event = { source: 'LIVE', eventId: 'e1', userId: 'u', text: '1', receivedAtMs: 101 };
    expect(counter.ingest({ ...event, sequence: 2 })).toMatchObject({ accepted: true });
    expect(counter.ingest({ ...event, sequence: 3 })).toEqual({ accepted: false, reason: 'DUPLICATE_EVENT' });
    expect(counter.ingest({ ...event, eventId: 'e2', text: '2', sequence: 1 }))
      .toMatchObject({ accepted: true, event: { applyVote: false }, countsChanged: false });
    expect(counter.ingest({ ...event, eventId: 'e3', text: '2', sequence: 4 })).toMatchObject({ accepted: true, countsChanged: true });
    expect(counter.snapshot(101)).toMatchObject({ validVotes: 1, options: [{ votes: 0 }, { votes: 1 }] });
  });

  it('deduplicates by source and restores receipts while leaving empty or null IDs unkeyed', () => {
    const counter = new CommentCounter(question(), [], ['MOCK\u0000persisted']);
    const ingest = (source: string, eventId: string | null | undefined, userId: string, sequence: number) =>
      counter.ingest({
        source,
        ...(eventId === undefined ? {} : { eventId: eventId as unknown as string }),
        userId,
        text: '1',
        sequence,
        receivedAtMs: 101 + sequence,
      });

    expect(ingest('MOCK', 'same-id', 'one', 0)).toMatchObject({ accepted: true });
    expect(ingest('MOCK', 'same-id', 'one-duplicate', 1))
      .toEqual({ accepted: false, reason: 'DUPLICATE_EVENT' });
    expect(ingest('TIKTOK', 'same-id', 'other-source', 2)).toMatchObject({ accepted: true });
    expect(ingest('MOCK', 'persisted', 'replayed-after-restart', 3))
      .toEqual({ accepted: false, reason: 'DUPLICATE_EVENT' });
    expect(ingest('TIKTOK', 'persisted', 'persisted-other-source', 4)).toMatchObject({ accepted: true });
    expect(ingest('MOCK', undefined, 'missing-id', 5)).toMatchObject({ accepted: true });
    expect(ingest('MOCK', '', 'empty-id', 6)).toMatchObject({ accepted: true });
    expect(ingest('MOCK', null, 'null-id', 7)).toMatchObject({ accepted: true });
    expect(counter.result(199).validVotes).toBe(6);
  });

  it('limits snapshots to one per second, coalesces revisions, and rounds public percentages to 100', () => {
    const counter = new CommentCounter(question());
    expect(counter.snapshot(1_000)?.revision).toBe(0);
    counter.ingest({ source: 'LIVE', userId: 'u1', text: '1', sequence: 1, receivedAtMs: 101 });
    counter.ingest({ source: 'LIVE', userId: 'u2', text: '2', sequence: 2, receivedAtMs: 102 });
    expect(counter.snapshot(1_999)).toBeNull();
    const snapshot = counter.snapshot(2_000);
    expect(snapshot).toMatchObject({ revision: 2, validVotes: 2, options: [{ votes: 1 }, { votes: 1 }] });
    expect(counter.snapshot(3_000)).toBeNull();
    const result = counter.result(200);
    expect(result.options.map(({ percent }) => percent).reduce((sum, percent) => sum + percent, result.otherPercent)).toBe(100);
    const empty = new CommentCounter(question()).result(200);
    expect(empty).toMatchObject({ validVotes: 0, otherCount: 0, otherPercent: 0, options: [{ percent: 0 }, { percent: 0 }] });
  });

  it('restores ballots and resumes the source sequence above their persisted sequence', () => {
    const restored: CounterBallot[] = [{ userId: 'u', optionIndex: 0, eventSeq: 800, receivedAtMs: 150 }];
    const counter = new CommentCounter(question(true), restored);
    const result = counter.ingest({ source: 'LIVE', userId: 'u', text: 'vote 2', sequence: 0, receivedAtMs: 151 });
    expect(result).toMatchObject({ accepted: true, event: { eventSeq: 801 }, countsChanged: true });
    expect(counter.snapshot(151)).toMatchObject({ validVotes: 1, options: [{ votes: 0 }, { votes: 1 }] });
  });

  it('matches a deterministic 100k-event oracle for all supported comment shapes and both change policies', () => {
    const options = [
      { index: 0, label: 'Kelly' }, { index: 1, label: 'Bác Gấu' }, { index: 2, label: 'Yêu Yến Ly' },
      { index: 3, label: 'Pan06' }, { index: 4, label: 'Song A' }, { index: 5, label: 'Mèo Mun' },
    ];
    const commentCases: readonly Readonly<{ text: string; optionIndex: number | null }>[] = [
      { text: '1', optionIndex: 0 }, { text: 'so 2', optionIndex: 1 }, { text: '1.', optionIndex: 0 },
      { text: '#1', optionIndex: 0 }, { text: 'chọn 1', optionIndex: 0 }, { text: 'vote 2', optionIndex: 1 },
      { text: '1 nha', optionIndex: 0 }, { text: '1 kelly', optionIndex: 0 }, { text: '1 bác gấu', optionIndex: null },
      { text: '2 bác gấu', optionIndex: 1 }, { text: 'kelly nha', optionIndex: 0 },
      { text: 'song a', optionIndex: 4 }, { text: 'song a nha', optionIndex: 4 }, { text: 'yêu yến ly', optionIndex: 2 },
      { text: '666', optionIndex: 5 }, { text: '111', optionIndex: 0 }, { text: 'bác gấuu', optionIndex: 1 },
      { text: 'Pan06', optionIndex: 3 }, { text: 'khán giả nhắc Pan06', optionIndex: null },
      { text: '10 diem', optionIndex: null }, { text: '2 nguoi dep qua', optionIndex: null },
      { text: '1 2 3', optionIndex: null }, { text: '1 hay 2', optionIndex: null },
      { text: 'kelly bác gấu', optionIndex: null }, { text: 'xylophone', optionIndex: null },
    ];
    let seed = 0x51f15e;
    const random = () => {
      seed = (seed * 1_664_525 + 1_013_904_223) >>> 0;
      return seed / 0x1_0000_0000;
    };
    const previousIds: string[] = [];
    for (const allowChange of [false, true]) {
      const counter = new CommentCounter({ ...question(allowChange), options });
      const oracle = new Map<string, number | null>();
      const seen = new Set<string>();
      previousIds.length = 0;
      for (let sequence = 0; sequence < 100_000; sequence += 1) {
        const userId = `u${Math.floor(random() * 20_000)}`;
        const selected = commentCases[Math.floor(random() * commentCases.length)]!;
        const text = selected.text;
        const eventId = random() < 0.05 && previousIds.length
          ? previousIds[Math.floor(random() * previousIds.length)]!
          : `e${allowChange ? '1' : '0'}-${sequence}`;
        if (!eventId.endsWith(String(sequence))) previousIds.push(eventId);
        const receivedAtMs = random() < 0.08 ? 99 : 100 + Math.floor(random() * 100);
        const duplicate = seen.has(eventId);
        const result = counter.ingest({ source: 'LIVE', eventId, userId, text, sequence, receivedAtMs });
        if (receivedAtMs < 100 || duplicate) continue;
        seen.add(eventId);
        const optionIndex = selected.optionIndex;
        const existing = oracle.get(userId);
        if (optionIndex !== null ? (existing === undefined || existing === null || allowChange) : existing === undefined)
          oracle.set(userId, optionIndex);
        if (!result.accepted) throw new Error(`Oracle/test disagreement at sequence ${sequence}: ${result.reason}`);
      }
      const expected = { validVotes: 0, otherCount: 0, options: options.map((option) => ({ ...option, votes: 0 })) };
      for (const optionIndex of oracle.values()) {
        if (optionIndex === null) expected.otherCount += 1;
        else {
          expected.validVotes += 1;
          expected.options[optionIndex]!.votes += 1;
        }
      }
      expect(counter.snapshot(200_000)).toMatchObject(expected);
    }
  }, 30_000);
});
