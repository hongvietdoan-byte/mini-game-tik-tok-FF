export type CinemaMcPage = {
  text: string;
  charCount: number;
  durationMs: number;
};

export const CINEMA_MC_PAGE_LINES = 2;
export const CINEMA_MC_MIN_PAGE_DURATION_MS = 2_500;
const CINEMA_MC_MS_PER_CHARACTER = 70;

function splitGraphemes(value: string) {
  if (typeof Intl.Segmenter === 'function') {
    return [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(value)].map((item) => item.segment);
  }
  return Array.from(value);
}

function splitWideWord(word: string, measureText: (text: string) => number, maxWidth: number) {
  const parts: string[] = [];
  let current = '';
  for (const grapheme of splitGraphemes(word)) {
    const candidate = `${current}${grapheme}`;
    if (current && measureText(candidate) > maxWidth) {
      parts.push(current);
      current = grapheme;
    } else current = candidate;
  }
  if (current) parts.push(current);
  return parts;
}

export function wrapCinemaMcText(text: string, measureText: (text: string) => number, maxWidth = 800) {
  const normalized = text.normalize('NFC').replace(/\r\n?/gu, '\n').trim();
  if (!normalized || maxWidth <= 0) return [];

  const lines: string[] = [];
  for (const paragraph of normalized.split('\n')) {
    const words = paragraph.trim().split(/\s+/u).filter(Boolean);
    if (words.length === 0) continue;
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureText(candidate) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      const pieces = measureText(word) <= maxWidth ? [word] : splitWideWord(word, measureText, maxWidth);
      if (pieces.length > 1) lines.push(...pieces.slice(0, -1));
      current = pieces.at(-1) ?? word;
    }
    if (current) lines.push(current);
  }
  return lines;
}

export function paginateCinemaMcText(text: string, measureText: (text: string) => number, maxWidth = 800): CinemaMcPage[] {
  const lines = wrapCinemaMcText(text, measureText, maxWidth);
  const pages: CinemaMcPage[] = [];
  for (let index = 0; index < lines.length; index += CINEMA_MC_PAGE_LINES) {
    const pageText = lines.slice(index, index + CINEMA_MC_PAGE_LINES).join('\n');
    const charCount = Array.from(pageText).length;
    pages.push({
      text: pageText,
      charCount,
      durationMs: Math.max(CINEMA_MC_MIN_PAGE_DURATION_MS, charCount * CINEMA_MC_MS_PER_CHARACTER),
    });
  }
  return pages;
}
