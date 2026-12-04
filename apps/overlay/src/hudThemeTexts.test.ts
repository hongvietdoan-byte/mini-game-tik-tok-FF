import { describe, expect, it } from 'vitest';
import { DEFAULT_HUD_CONFIG, THEME_DEFAULT_TEXTS, type ThemeTexts } from '@quiz/contracts';
import { mergeHudTexts } from './hudThemeTexts';

describe('mergeHudTexts', () => {
  it('uses theme copy for HUD fields that still have their defaults', () => {
    const merged = mergeHudTexts(DEFAULT_HUD_CONFIG.texts, {
      kicker: 'WINTERLANDS',
      arenaTitle: 'ĐẤU TRƯỜNG BĂNG GIÁ',
    });

    expect(merged.kicker).toBe('WINTERLANDS');
    expect(merged.arenaTitle).toBe('ĐẤU TRƯỜNG BĂNG GIÁ');
  });

  it('keeps a HUD value the operator changed', () => {
    const hud = { ...DEFAULT_HUD_CONFIG.texts, kicker: 'HUD TÙY CHỈNH' };

    expect(mergeHudTexts(hud, { kicker: 'WINTERLANDS' }).kicker).toBe('HUD TÙY CHỈNH');
  });

  it('keeps the HUD value when the theme omits a field', () => {
    const hud = { ...DEFAULT_HUD_CONFIG.texts, arenaTitle: 'HUD ARENA' };

    expect(mergeHudTexts(hud, { kicker: 'WINTERLANDS' }).arenaTitle).toBe('HUD ARENA');
  });

  it('preserves an explicitly empty victory title', () => {
    const themeTexts: Partial<ThemeTexts> = { victoryTitle: '' };

    expect(mergeHudTexts(DEFAULT_HUD_CONFIG.texts, themeTexts).victoryTitle).toBe('');
  });

  it('leaves the default HUD text unchanged for the default theme', () => {
    expect(mergeHudTexts(DEFAULT_HUD_CONFIG.texts, THEME_DEFAULT_TEXTS)).toEqual(DEFAULT_HUD_CONFIG.texts);
  });
});
