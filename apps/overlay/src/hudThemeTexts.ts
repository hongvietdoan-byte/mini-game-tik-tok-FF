import { DEFAULT_HUD_CONFIG, type HudTexts, type ThemeTexts } from '@quiz/contracts';

/** Keep dashboard edits, while allowing theme copy to replace untouched defaults. */
export function mergeHudTexts(hud: HudTexts, themeTexts?: Partial<ThemeTexts>): HudTexts {
  const merged = { ...hud };
  for (const key of Object.keys(DEFAULT_HUD_CONFIG.texts) as (keyof HudTexts)[]) {
    if (hud[key] !== DEFAULT_HUD_CONFIG.texts[key]) continue;
    const themeText = themeTexts?.[key];
    if (themeText !== undefined) merged[key] = themeText;
  }
  return merged;
}
