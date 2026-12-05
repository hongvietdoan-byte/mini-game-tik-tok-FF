import { describe, expect, it } from 'vitest';
import { paginateCinemaMcText, wrapCinemaMcText } from './cinemaMcText';

const measure = (text: string) => Array.from(text).length * 10;

describe('Cinema MC text paging', () => {
  it('keeps one or two lines on a single page and splits five lines into three pages', () => {
    expect(paginateCinemaMcText('Một dòng', measure).map((page) => page.text)).toEqual(['Một dòng']);
    expect(paginateCinemaMcText('Dòng đầu\nDòng sau', measure).map((page) => page.text)).toEqual(['Dòng đầu\nDòng sau']);
    expect(paginateCinemaMcText('Dòng một\nDòng hai\nDòng ba\nDòng bốn\nDòng năm', measure).map((page) => page.text))
      .toEqual(['Dòng một\nDòng hai', 'Dòng ba\nDòng bốn', 'Dòng năm']);
  });

  it('wraps long words by grapheme and never creates a line wider than the speech area', () => {
    const lines = wrapCinemaMcText('Xin chào khán giả Winterlands', measure, 90);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.every((line) => measure(line) <= 90)).toBe(true);
  });

  it('uses character-proportional page timing with a 2.5 second minimum', () => {
    const [short] = paginateCinemaMcText('MC', measure);
    const [long] = paginateCinemaMcText('A'.repeat(60), measure);
    expect(short?.durationMs).toBe(2_500);
    expect(long?.durationMs).toBeGreaterThan(short?.durationMs ?? 0);
  });
});
