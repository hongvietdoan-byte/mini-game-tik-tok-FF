import { describe, expect, it } from 'vitest';
import { calculateCinemaResult, compactCinemaPollOptions, CINEMA_COPY, normalizeCinemaText, normalizeCinemaThemeStrings } from './cinemaText';

describe('Cinema Vietnamese text normalization', () => {
  it('keeps every CinemaStage copy string in NFC', () => {
    const strings = (value: unknown): string[] => {
      if (typeof value === 'string') return [value];
      if (Array.isArray(value)) return value.flatMap(strings);
      if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
      return [];
    };
    const copyStrings = strings(CINEMA_COPY);
    for (const value of copyStrings) expect(value).toBe(normalizeCinemaText(value));
  });

  it('normalizes every cinema.* theme token and asset string before display/use', () => {
    const theme = normalizeCinemaThemeStrings({
      cinemaTokens: { 'cinema.text': 'Cảm ơn' },
      cinemaAssets: { 'cinema.logo': '/themes/ffa-awards/logo.png?name=Lê' },
    });
    for (const value of [...Object.values(theme.cinemaTokens ?? {}), ...Object.values(theme.cinemaAssets ?? {})])
      expect(value).toBe(value.normalize('NFC'));
    expect(theme.cinemaTokens?.['cinema.text']).toBe('Cảm ơn');
  });

  it('calculates result percentages and bars using valid votes plus Khác', () => {
    const result = calculateCinemaResult([
      { name: 'A', votes: 400 },
      { name: 'B', votes: 250 },
    ], 100);

    expect(result.total).toBe(750);
    expect(result.rows.map(({ votes, percent, barPercent }) => ({ votes, percent, barPercent }))).toEqual([
      { votes: 400, percent: 53, barPercent: 100 },
      { votes: 250, percent: 33, barPercent: 62.5 },
    ]);
    expect(result.footer).toBe('750 người bình chọn · Khác 100 (13%)');
  });

  it('ranks the final result by votes and keeps the option order on ties', () => {
    const result = calculateCinemaResult([
      { name: 'A', votes: 3 }, { name: 'B', votes: 10 }, { name: 'C', votes: 3 }, { name: 'D', votes: 5 },
    ], 0);
    expect(result.rows.map((row) => row.name)).toEqual(['B', 'D', 'A', 'C']);
    expect(result.rows.map((row) => row.barPercent)).toEqual([100, 50, 30, 30]);
  });

  it('keeps typing numbers while a compact poll is open and ranks it once closed', () => {
    const options = [{ index: 0, label: 'A', votes: 3, percent: 20 }, { index: 1, label: 'B', votes: 12, percent: 80 }];
    const open = compactCinemaPollOptions({ state: 'OPEN', questionId: 'q', title: 't', subtitle: null, openedAtMs: 0, closesAtMs: 1, display: 'COMPACT',
      options: options.map(({ index, label }) => ({ index, label })),
      tally: { validVotes: 15, otherCount: 0, otherPercent: 0, options: options.map(({ index, votes, percent }) => ({ index, votes, percent })) } } as never);
    expect(open.map((row) => [row.badge, row.label, row.percent, row.lead])).toEqual([[1, 'A', 20, false], [2, 'B', 80, true]]);
    const closed = compactCinemaPollOptions({ state: 'RESULT', questionId: 'q', title: 't', options, validVotes: 15, otherCount: 0, otherPercent: 0, closedAtMs: 1 } as never);
    expect(closed.map((row) => [row.badge, row.label])).toEqual([[1, 'B'], [2, 'A']]);
    expect(compactCinemaPollOptions({ state: 'IDLE' })).toEqual([]);
  });

  it('shows safe zero percentages when there are no valid votes', () => {
    const result = calculateCinemaResult([
      { name: 'A', votes: 0 },
      { name: 'B', votes: Number.NaN },
    ], Number.NaN);

    expect(result.total).toBe(0);
    expect(result.rows.map(({ votes, percent, barPercent }) => ({ votes, percent, barPercent }))).toEqual([
      { votes: 0, percent: 0, barPercent: 0 },
      { votes: 0, percent: 0, barPercent: 0 },
    ]);
    expect(result.footer).toBe('0 người bình chọn · Khác 0 (0%)');
  });
});
