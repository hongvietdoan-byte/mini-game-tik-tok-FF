import { describe, expect, it } from 'vitest';
import { CINEMA_COPY, normalizeCinemaText, normalizeCinemaThemeStrings } from './cinemaText';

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
});
