import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, resolve, sep } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  DEFAULT_HUD_CONFIG,
  THEME_DEFAULT_TEXTS,
  THEME_DEFAULT_TOKENS,
  ThemeManifestSchema,
  ThemeSlotRegistrySchema,
  type ResolvedTheme,
  type ThemeAssetSlot,
} from '@quiz/contracts';
import { getE2eTempDirectory } from './assets';
import { THEME_SKIN_TARGETS } from '../../apps/overlay/src/theme-skins';

const SYNTHETIC_FRAME = '<svg xmlns="http://www.w3.org/2000/svg" width="440" height="350" viewBox="0 0 440 350"><rect x="10" y="10" width="420" height="330" rx="24" fill="#32104d" fill-opacity=".18" stroke="#ffe18a" stroke-width="24"/></svg>';
const REQUIRED_SKINS = ['K09', 'K18', 'K19', 'K20', 'K24'] as const;

function resolveManifestTheme(manifest: ReturnType<typeof ThemeManifestSchema.parse>, version: number, directory: string): ResolvedTheme {
  const assets: Partial<Record<ThemeAssetSlot, string>> = {};
  for (const [slot, path] of Object.entries(manifest.assets)) {
    if (path) assets[slot as ThemeAssetSlot] = `/themes/${encodeURIComponent(manifest.id)}/${path.split('/').map(encodeURIComponent).join('/')}?v=${version}`;
  }
  const skinAssets = Object.fromEntries(Object.entries(manifest.skinAssets ?? {}).map(([slot, path]) => [
    slot, `/themes/${encodeURIComponent(manifest.id)}/${path.split('/').map(encodeURIComponent).join('/')}?v=${version}`,
  ]));
  let skinSlots: ResolvedTheme['skinSlots'];
  const slotsFile = join(directory, 'slots.json');
  if (existsSync(slotsFile)) {
    const result = ThemeSlotRegistrySchema.safeParse(JSON.parse(readFileSync(slotsFile, 'utf8')) as unknown);
    if (result.success) skinSlots = result.data;
  }
  return {
    id: manifest.id,
    name: manifest.name,
    version,
    tokens: manifest.tokens,
    fonts: manifest.fonts.map((font) => ({
      family: font.family,
      weight: font.weight,
      style: font.style,
      url: `/themes/${encodeURIComponent(manifest.id)}/${font.file.split('/').map(encodeURIComponent).join('/')}?v=${version}`,
    })),
    assets,
    skinAssets,
    ...(skinSlots ? { skinSlots } : {}),
    texts: { ...THEME_DEFAULT_TEXTS, ...(manifest.texts ?? {}) },
    achievements: manifest.achievements as ResolvedTheme['achievements'],
  };
}

function parseTheme(directory: string, options: { id?: string; keepK24?: boolean; onlyRequiredSkins?: boolean } = {}) {
  const source = ThemeManifestSchema.parse(JSON.parse(readFileSync(join(directory, 'theme.json'), 'utf8')));
  const skinAssets = Object.fromEntries(Object.entries(source.skinAssets ?? {}).filter(([id]) =>
    (!options.onlyRequiredSkins || REQUIRED_SKINS.includes(id as typeof REQUIRED_SKINS[number]))
      && (options.keepK24 !== false || id !== 'K24')));
  const manifest = ThemeManifestSchema.parse({
    ...source,
    ...(options.id ? { id: options.id, name: `${source.name} (${options.id})` } : {}),
    skinAssets,
  });
  return resolveManifestTheme(manifest, 1, directory);
}

function syntheticTheme(directory: string) {
  const source = ThemeManifestSchema.parse(JSON.parse(readFileSync(join(directory, 'theme.json'), 'utf8')));
  const manifest = ThemeManifestSchema.parse({
    ...source,
    id: 'c0719-fixture',
    name: 'C-0719 fixture',
    skinAssets: Object.fromEntries(REQUIRED_SKINS.map((id) => [id, `assets/${id}`])),
  });
  return resolveManifestTheme(manifest, 1, directory);
}

function skinSlice(theme: ResolvedTheme, id: string) {
  return theme.skinSlots?.slots.find((slot) => slot.id === id)?.nineSlice
    ?? THEME_SKIN_TARGETS.find((target) => target.id === id)?.nineSlice
    ?? { tren: 0, phai: 0, duoi: 0, trai: 0 };
}

async function waitForScene(page: Page, theme: ResolvedTheme, mock: string, scene: string) {
  const query = new URLSearchParams({ mock, role: 'preview' });
  await page.goto(`/?${query.toString()}`, { waitUntil: 'domcontentloaded' });
  const stage = page.locator(`[data-testid="stage"][data-scene="${scene}"]`);
  await expect(stage).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme-id', theme.id);
  if (theme.id !== 'default' && Object.keys(theme.skinAssets ?? {}).length) {
    const expectedSelectors = THEME_SKIN_TARGETS
      .filter((target) => theme.skinAssets?.[target.id])
      .map((target) => target.selector.split(',').map((part) => `.viewport ${part.trim()}`).join(','));
    await expect.poll(async () => {
      const css = await page.locator('style[data-theme-skins]').textContent() ?? '';
      return expectedSelectors.filter((selector) => css.includes(selector)).length;
    }, { timeout: 30_000 }).toBe(expectedSelectors.length);
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolveFrame) => requestAnimationFrame(() => requestAnimationFrame(() => resolveFrame())));
  });
  return stage;
}

async function brightIcePixelRows(page: Page, screenshot: Buffer, region: { x: number; y: number; width: number; height: number }) {
  return page.evaluate(async ({ base64, region: box }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${base64}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context is unavailable');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const left = Math.max(0, Math.floor(box.x));
    const right = Math.min(canvas.width, Math.ceil(box.x + box.width));
    const top = Math.max(0, Math.floor(box.y));
    const bottom = Math.min(canvas.height, Math.ceil(box.y + box.height));
    const rows: Array<{ y: number; count: number }> = [];
    for (let y = top; y < bottom; y += 1) {
      let count = 0;
      for (let x = left; x < right; x += 1) {
        const index = (y * canvas.width + x) * 4;
        const red = pixels[index]!;
        const green = pixels[index + 1]!;
        const blue = pixels[index + 2]!;
        const brightIce = green >= 155 && blue >= 175 && blue >= red * 1.05 && red + green + blue >= 470;
        const brightWhite = red >= 205 && green >= 210 && blue >= 215;
        if (brightIce || brightWhite) count += 1;
      }
      if (count > 0) rows.push({ y, count });
    }
    return rows;
  }, { base64: screenshot.toString('base64'), region });
}

async function glyphPixels(page: Page, locator: Locator) {
  const box = await locator.boundingBox();
  expect(box, 'text must have a measurable box').not.toBeNull();
  const clip = {
    x: Math.max(0, Math.floor(box!.x) - 3),
    y: Math.max(0, Math.floor(box!.y) - 3),
    width: Math.ceil(box!.width) + 6,
    height: Math.ceil(box!.height) + 6,
  };
  const withText = await page.screenshot({ clip, animations: 'disabled' });
  const oldStyle = await locator.getAttribute('style');
  let withoutText: Buffer;
  try {
    await locator.evaluate((element) => element.style.setProperty('visibility', 'hidden', 'important'));
    withoutText = await page.screenshot({ clip, animations: 'disabled' });
  } finally {
    await locator.evaluate((element, style) => {
      if (style === null) element.removeAttribute('style');
      else element.setAttribute('style', style);
    }, oldStyle);
  }
  const bounds = await page.evaluate(async ({ beforePng, afterPng }) => {
    const decode = async (base64: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D context is unavailable');
      context.drawImage(image, 0, 0);
      return { width: canvas.width, height: canvas.height, data: context.getImageData(0, 0, canvas.width, canvas.height).data };
    };
    const [before, after] = await Promise.all([decode(beforePng), decode(afterPng)]);
    if (before.width !== after.width || before.height !== after.height) throw new Error('Glyph captures changed size');
    let left = before.width;
    let top = before.height;
    let right = -1;
    let bottom = -1;
    let changed = 0;
    for (let y = 0; y < before.height; y += 1) for (let x = 0; x < before.width; x += 1) {
      const index = (y * before.width + x) * 4;
      const delta = Math.abs(before.data[index]! - after.data[index]!)
        + Math.abs(before.data[index + 1]! - after.data[index + 1]!)
        + Math.abs(before.data[index + 2]! - after.data[index + 2]!);
      if (delta < 48) continue;
      changed += 1;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
    return { left, top, right: right + 1, bottom: bottom + 1, changed };
  }, { beforePng: withText.toString('base64'), afterPng: withoutText.toString('base64') });
  expect(bounds.changed, 'the screenshot difference must contain visible text pixels').toBeGreaterThan(0);
  return {
    left: clip.x + bounds.left,
    top: clip.y + bounds.top,
    right: clip.x + bounds.right,
    bottom: clip.y + bounds.bottom,
  };
}

async function compareScreenshots(page: Page, before: Buffer, after: Buffer) {
  return page.evaluate(async ({ beforePng, afterPng }) => {
    const decode = async (base64: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D context is unavailable');
      context.drawImage(image, 0, 0);
      return { width: canvas.width, height: canvas.height, data: context.getImageData(0, 0, canvas.width, canvas.height).data };
    };
    const [before, after] = await Promise.all([decode(beforePng), decode(afterPng)]);
    if (before.width !== after.width || before.height !== after.height) return { changed: -1, width: [before.width, after.width], height: [before.height, after.height] };
    let changed = 0;
    for (let index = 0; index < before.data.length; index += 4) {
      if (before.data[index] !== after.data[index] || before.data[index + 1] !== after.data[index + 1]
        || before.data[index + 2] !== after.data[index + 2] || before.data[index + 3] !== after.data[index + 3]) changed += 1;
    }
    return { changed, width: before.width, height: before.height };
  }, { beforePng: before.toString('base64'), afterPng: after.toString('base64') });
}

test('C-0720 đo pixel K18, bỏ K24 lồng Top 3 trong K20 và chụp đủ Winterlands', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  const defaultDirectory = resolve(process.cwd(), 'fixtures/themes/default');
  const configuredDirectory = process.env.QUIZ_C0719_THEME_DIR?.trim();
  const themeDirectory = configuredDirectory && existsSync(join(configuredDirectory, 'theme.json'))
    ? resolve(configuredDirectory)
    : null;
  const winterlands = themeDirectory
    ? parseTheme(themeDirectory)
    : syntheticTheme(defaultDirectory);
  const noK20Skins = { ...winterlands.skinAssets };
  delete noK20Skins.K20;
  const noK20Theme: ResolvedTheme = { ...winterlands, id: `${winterlands.id}-no-k20`, skinAssets: noK20Skins };
  const defaultTheme = parseTheme(defaultDirectory);
  const fixtureThemes = new Map<string, string | null>([
    [winterlands.id, themeDirectory],
    [noK20Theme.id, themeDirectory],
    [defaultTheme.id, defaultDirectory],
  ]);
  let activeTheme = winterlands;
  await page.route('**/api/theme', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(activeTheme) }));
  await page.route('**/api/hud', (route) => route.fulfill({ status: 200, json: DEFAULT_HUD_CONFIG }));
  await page.route('**/themes/**', async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const parts = pathname.split('/').slice(1).map(decodeURIComponent);
    const themeId = parts[1];
    const directory = themeId ? fixtureThemes.get(themeId) : undefined;
    if (!themeId || directory === undefined) return route.fulfill({ status: 404, body: '' });
    if (directory === null) return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: SYNTHETIC_FRAME });
    const segments = parts.slice(2);
    if (segments.some((part) => !part || part === '.' || part === '..' || part.includes('/') || part.includes('\\')))
      return route.fulfill({ status: 400, body: '' });
    const target = resolve(directory, ...segments);
    const withinDirectory = relative(directory, target);
    if (withinDirectory === '..' || withinDirectory.startsWith(`..${sep}`) || !existsSync(target))
      return route.fulfill({ status: 404, body: '' });
    const contentType = ({ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' } as Record<string, string>)[extname(target).toLowerCase()] ?? 'application/octet-stream';
    return route.fulfill({ status: 200, contentType, body: readFileSync(target) });
  });

  const variant = themeDirectory ? (process.env.QUIZ_C0719_VARIANT?.trim() || themeDirectory.split(/[\\/]/u).at(-1) || 'winterlands') : 'synthetic';
  const outputDirectory = resolve(process.env.QUIZ_C0719_SCREENSHOT_DIR?.trim() || join(getE2eTempDirectory(), 'screenshots', 'c0719', variant));
  mkdirSync(outputDirectory, { recursive: true });
  const baselineDirectory = process.env.QUIZ_C0719_BASELINE_DIR?.trim()
    ? resolve(process.env.QUIZ_C0719_BASELINE_DIR.trim())
    : null;
  const baselineMode = process.env.QUIZ_C0719_BASELINE === '1';

  async function open(theme: ResolvedTheme, mock: string, scene: string) {
    activeTheme = theme;
    return waitForScene(page, theme, mock, scene);
  }
  async function captureElement(locator: Locator, filename: string, compareBaseline = false) {
    const png = await locator.screenshot({ path: join(outputDirectory, filename), animations: 'disabled' });
    const baselinePath = baselineDirectory ? join(baselineDirectory, filename) : '';
    if (compareBaseline && baselinePath && existsSync(baselinePath) && !baselineMode) {
      const comparison = await compareScreenshots(page, readFileSync(baselinePath), png);
      expect(comparison, `${filename}: theme default/no-K20 must remain pixel-identical`).toMatchObject({ changed: 0 });
      console.log(`C-0720 baseline ${filename}: changed=${comparison.changed}, size=${comparison.width}x${comparison.height}`);
    }
    return png;
  }
  async function captureLobby(filename: string) {
    await page.screenshot({ path: join(outputDirectory, filename), animations: 'disabled' });
  }

  const lobbyCases = [
    { mock: 'lobby-30-countdown', expected: '10', glyph: 'lobby-countdown', capture: 'lobby-30-countdown-10.png' },
    { mock: 'lobby-30-countdown-5', expected: '5', glyph: 'lobby-countdown', capture: 'lobby-30-countdown-5.png' },
  ];
  if (!themeDirectory) {
    console.log('C-0720: bỏ qua riêng phép đo pixel K09/K19 vì QUIZ_C0719_THEME_DIR trỏ Winterlands thật chưa được đặt; các kiểm tra bố cục vẫn chạy với theme tổng hợp.');
  }
  for (const entry of lobbyCases) {
    const stage = await open(winterlands, entry.mock, 'LOBBY');
    const board = await stage.locator('.v3-board').boundingBox();
    const summary = await stage.getByTestId('lobby-seat-summary').boundingBox();
    expect(board).not.toBeNull();
    expect(summary).not.toBeNull();
    const label = stage.getByTestId('lobby-countdown-label');
    const countdown = stage.getByTestId(entry.glyph);
    await expect(countdown).toHaveText(entry.expected);
    if (themeDirectory) {
      const labelPixels = await glyphPixels(page, label);
      const countdownPixels = await glyphPixels(page, countdown);
      const screenshot = await page.screenshot({ animations: 'disabled' });
      const k09Rows = await brightIcePixelRows(page, screenshot, {
        x: board!.x,
        y: board!.y + board!.height - 60,
        width: board!.width,
        height: 60,
      });
      const k19Rows = await brightIcePixelRows(page, screenshot, {
        x: summary!.x,
        y: summary!.y + summary!.height - 20,
        width: summary!.width,
        height: 20,
      });
      const k09Threshold = Math.max(8, Math.round(board!.width * 0.2));
      const k19Threshold = Math.max(4, Math.round(summary!.width * 0.05));
      const k09Anchor = k09Rows.find((row) => row.count >= k09Threshold);
      const k19Anchor = [...k19Rows].reverse().find((row) => row.count >= k19Threshold);
      expect(k09Anchor, 'K09 phải có hàng pixel sáng dài ở viền đáy').toBeDefined();
      expect(k19Anchor, 'K19 phải có hàng pixel sáng ở nét đáy khung').toBeDefined();
      const countdownGap = k09Anchor!.y - countdownPixels.bottom;
      const labelGap = labelPixels.top - (k19Anchor!.y + 1);
      console.log(`C-0720 K18 ${entry.expected}: countdown glyph x=${countdownPixels.left}..${countdownPixels.right}, y=${countdownPixels.top}..${countdownPixels.bottom}; K09 scan x=${Math.floor(board!.x)}..${Math.ceil(board!.x + board!.width)}, first bright row y=${k09Anchor!.y} (${k09Anchor!.count}px); VÀO glyph x=${labelPixels.left}..${labelPixels.right}, y=${labelPixels.top}..${labelPixels.bottom}; K19 scan x=${Math.floor(summary!.x)}..${Math.ceil(summary!.x + summary!.width)}, last bright row y=${k19Anchor!.y} (${k19Anchor!.count}px); gaps=${countdownGap.toFixed(1)}/${labelGap.toFixed(1)} CSS px`);
      if (!baselineMode) {
        expect(countdownGap, `K18 ${entry.expected} phải cách dải viền đáy K09 ít nhất 4 CSS px`).toBeGreaterThanOrEqual(4);
        expect(labelGap, 'VÀO TRẬN SAU phải cách khung K19 ít nhất 8 CSS px').toBeGreaterThanOrEqual(8);
      }
    }
    if (entry.capture) await captureLobby(entry.capture);
  }

  for (const entry of [
    { mock: 'lobby-7', text: 'lobby-reminder', capture: 'lobby-missing-seats.png' },
    { mock: 'lobby-30', text: 'lobby-full', capture: null },
    { mock: 'lobby', text: 'lobby-reminder', capture: null },
    { mock: 'lobby-queue', text: 'lobby-full', capture: 'lobby-queue.png' },
  ]) {
    const stage = await open(winterlands, entry.mock, 'LOBBY');
    const message = stage.getByTestId(entry.text);
    await expect(message).toBeVisible();
    const pixels = await glyphPixels(page, message);
    const board = await stage.locator('.v3-board').boundingBox();
    expect(board).not.toBeNull();
    const bottomGap = board!.y + board!.height - skinSlice(winterlands, 'K09').duoi - pixels.bottom;
    console.log(`C-0719 K18 ${entry.text} (${entry.mock}): gap đáy K09=${bottomGap.toFixed(1)}px`);
    if (!baselineMode) expect(bottomGap, `${entry.text} phải nằm trên dải viền K09`).toBeGreaterThanOrEqual(4);
    if (entry.capture) await captureLobby(entry.capture);
  }

  const question = await open(winterlands, 'question', 'QUESTION');
  const questionBubble = question.locator('.v3-bubble').first();
  const questionPadding = await questionBubble.evaluate((element) => getComputedStyle(element).padding);
  if (!baselineMode && winterlands.skinAssets?.K20) expect(questionPadding).toBe('20px 32px');
  await page.screenshot({ path: join(outputDirectory, 'question.png'), animations: 'disabled' });

  const top3Stage = await open(winterlands, 'top3-throne-held-short-reveal', 'REVEAL');
  const bubble = top3Stage.locator('[data-testid="mc-bubble"]');
  const top3 = top3Stage.getByTestId('question-top3');
  await expect(top3Stage.getByTestId('top3-row')).toHaveCount(3);
  await expect(top3).toBeVisible();
  const bubbleBox = await bubble.boundingBox();
  expect(bubbleBox).not.toBeNull();
  const bubbleSize = await bubble.evaluate((element) => ({ width: getComputedStyle(element).width, height: getComputedStyle(element).height }));
  expect(bubbleSize).toEqual({ width: '258px', height: '168px' });
  const top3Padding = await bubble.evaluate((element) => getComputedStyle(element).padding);
  const k20Marker = await page.locator('.viewport').getAttribute('data-theme-k20-loaded');
  if (winterlands.skinAssets?.K20 && !baselineMode) {
    expect(k20Marker).toBe('true');
    expect(top3Padding).toBe('16px 20px 16px 18px');
  }
  if (winterlands.skinAssets?.K20)
    await expect.poll(() => top3.evaluate((element) => getComputedStyle(element).borderImageSource), { timeout: 15_000 }).toBe('none');
  const shortName = top3.getByTestId('top3-name').first();
  await expect(shortName).toHaveAttribute('data-graphemes', '9');
  const shortLines = await shortName.locator('[data-top3-name-line]').count();
  expect(shortLines).toBe(1);
  const time125Stage = await open(winterlands, 'top3-throne-held-time-12-5-leaderboard', 'REVEAL');
  const time125Top3 = time125Stage.getByTestId('question-top3');
  await expect(time125Top3.getByTestId('top3-time').first()).toHaveText('12,5 giây');
  const time125Metrics = await time125Top3.getByTestId('top3-time').evaluateAll((elements) => elements.map((element) => ({
    text: element.textContent,
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  })));
  expect(time125Metrics.every((entry) => entry.scrollWidth <= entry.clientWidth)).toBe(true);
  const loadedTimeColumn = await time125Top3.locator('.v3-top3-row').first().evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(' ').at(-1));
  if (!baselineMode && winterlands.skinAssets?.K20) expect(loadedTimeColumn).toBe('62px');
  console.log(`C-0720 Top3 time 12,5 giây: column=${loadedTimeColumn}; metrics=${JSON.stringify(time125Metrics)}`);
  await page.screenshot({ path: join(outputDirectory, 'top3-k20.png'), animations: 'disabled' });

  const longStage = await open(winterlands, 'top3-throne-held-18-long-leaderboard', 'REVEAL');
  const longTop3 = longStage.getByTestId('question-top3');
  await expect(longTop3).toHaveClass(/has-long-name/u);
  await expect(longStage.getByTestId('top3-row')).toHaveCount(3);
  const longName = longTop3.getByTestId('top3-name').first();
  await expect(longName).toHaveAttribute('data-graphemes', '18');
  expect(await longName.locator('[data-top3-name-line]').count()).toBeGreaterThan(1);
  const longMetrics = await longName.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
    scrollHeight: element.scrollHeight,
    clientHeight: element.clientHeight,
  }));
  expect(longMetrics.scrollWidth).toBeLessThanOrEqual(longMetrics.clientWidth + 1);
  expect(longMetrics.scrollHeight).toBeLessThanOrEqual(longMetrics.clientHeight + 1);
  const longRows = await longTop3.getByTestId('top3-row').evaluateAll((rows) => rows.map((row) => ({
    scrollWidth: row.scrollWidth,
    clientWidth: row.clientWidth,
    scrollHeight: row.scrollHeight,
    clientHeight: row.clientHeight,
  })));
  expect(longRows.every((row) => row.scrollWidth <= row.clientWidth + 1 && row.scrollHeight <= row.clientHeight + 1)).toBe(true);
  console.log(`C-0720 Top3 18 ký tự: row metrics=${JSON.stringify(longRows)}`);
  await page.screenshot({ path: join(outputDirectory, 'top3-18-char.png'), animations: 'disabled' });

  await open(noK20Theme, 'top3-throne-held-short-reveal', 'REVEAL');
  const noK20Bubble = page.locator('[data-testid="mc-bubble"]');
  const noK20Marker = await page.locator('.viewport').getAttribute('data-theme-k20-loaded');
  expect(noK20Marker).toBeNull();
  // C-0719's no-K20 capture predates restoration of the complete Winterlands pack.
  const noK20Png = await captureElement(noK20Bubble, 'top3-no-k20.png');
  expect(noK20Png.length).toBeGreaterThan(0);

  await open(defaultTheme, 'top3-throne-held-short-reveal', 'REVEAL');
  expect(await page.locator('.viewport').getAttribute('data-theme-k20-loaded')).toBeNull();
  const defaultPng = await captureElement(page.locator('[data-testid="mc-bubble"]'), 'top3-default.png', true);
  expect(defaultPng.length).toBeGreaterThan(0);
});
