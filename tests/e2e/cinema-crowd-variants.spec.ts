import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { THEME_DEFAULT_TEXTS } from '@quiz/contracts';
import { CINEMA_CROWD_VARIANTS, CINEMA_COMMENT_REGION, CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';
import { getE2eTempDirectory } from './assets';

const evidenceDirectory = 'E:\\Temp\\C-0459-cinema';
const mediaPath = resolve(getE2eTempDirectory(), 'cinema-crowd-variant-e2e.mp4');
const evidenceThemeDirectory = process.env.CINEMA_EVIDENCE_THEME_DIR;
const evidenceVideoPath = process.env.CINEMA_EVIDENCE_VIDEO;
const evidenceConceptPath = process.env.CINEMA_EVIDENCE_CONCEPT;
const outputDirectory = process.env.CINEMA_EVIDENCE_DIR ?? evidenceDirectory;
const variantConfig = CINEMA_CROWD_VARIANTS;
let activeVariant: keyof typeof variantConfig = 'A';
let activeMode: 'PLAYING' | 'RESULT' = 'PLAYING';
let media: Buffer;
let mediaContentType = 'video/mp4';
let generatedMedia = false;
let evidenceTheme: Record<string, unknown> | null = null;
let evidenceSpriteIds: string[] = [];
const frontRowSpriteIds = [
  'chibi-002-a124', 'chibi-010-dasha', 'chibi-016-iris', 'chibi-018-jota',
  'chibi-021-kapella', 'chibi-025-kla', 'chibi-027-laura', 'chibi-036-moco',
  'chibi-042-olivia', 'chibi-046-paloma', 'chibi-049-ryden', 'chibi-057-tatsuya',
];
const namePool = ['ThanhNguyenVeryLongName20', 'NguyenThiMinhAnhChuKyDay', 'PhamGiaBaoChampionNeon', 'Hà My', 'Phạm Gia Bảo'];

function stateFor() {
  const now = Date.now();
  const count = variantConfig[activeVariant].people;
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision: 1, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision: 1,
      media: {
        state: activeMode === 'PLAYING' ? 'PLAYING' : 'ENDED', mediaId: activeMode === 'PLAYING' ? 'cinema-crowd-test' : null,
        kind: activeMode === 'PLAYING' ? 'LOCAL' : null, positionMs: 0, durationMs: 20_000,
        paused: activeMode !== 'PLAYING', startsAtServerMs: activeMode === 'PLAYING' ? now - 300 : null, error: null,
      },
      poll: { state: 'IDLE' },
      audience: { variant: activeVariant, slots: (() => {
        let backSpriteIndex = 0;
        const backSpriteIds = evidenceSpriteIds.filter((id) => !frontRowSpriteIds.includes(id));
        return Array.from({ length: count }, (_, index) => {
          const seatIndex = CINEMA_SLOT_PRIORITY[activeVariant][index]!;
          const isFrontRow = seatIndex < variantConfig[activeVariant].rows[0];
          const spriteId = evidenceSpriteIds.length
            ? isFrontRow
              ? frontRowSpriteIds[index % frontRowSpriteIds.length]!
              : backSpriteIds[backSpriteIndex++ % backSpriteIds.length]!
            : `placeholder-${String(index + 1).padStart(2, '0')}`;
          return {
            slotId: `crowd-${activeVariant}-${index + 1}`, playerId: `opaque-${index + 1}`,
            spriteId,
            name: namePool[index % namePool.length]!, likeCount: Math.max(0, 20_000 - index * 117), rank: index + 1,
          };
        });
      })() },
      mc: { visible: false, text: null }, lighting: activeMode,
    },
  };
}

async function intercept(page: Page) {
  await page.route('**/api/cinema/state*', (route) => route.fulfill({ json: stateFor() }));
  let theme: Record<string, unknown> = {
    id: 'default', name: 'Giao diện mặc định', version: 1, tokens: {}, fonts: [], assets: {}, texts: THEME_DEFAULT_TEXTS,
    cinemaTokens: {}, cinemaAssets: {}, cinemaSprites: [],
  };
  if (evidenceThemeDirectory && evidenceTheme) {
    const cinemaAssets = evidenceTheme.cinemaAssets as Record<string, string>;
    theme = {
      ...evidenceTheme,
      version: 1,
      texts: THEME_DEFAULT_TEXTS,
      assets: {},
      cinemaAssets: Object.fromEntries(Object.entries(cinemaAssets).map(([slot, path]) => [slot, `/themes/ffa-awards/${path}?v=1`])),
    };
  }
  await page.route('**/api/theme**', (route) => route.fulfill({ json: theme }));
  if (evidenceThemeDirectory) {
    const themeRoot = resolve(evidenceThemeDirectory);
    await page.route('**/themes/ffa-awards/assets/**', async (route) => {
      const pathname = new URL(route.request().url()).pathname;
      const relativeAsset = decodeURIComponent(pathname.split('/themes/ffa-awards/')[1] ?? '');
      const assetPath = resolve(themeRoot, relativeAsset);
      const rel = relative(themeRoot, assetPath);
      if (rel === '..' || rel.startsWith(`..${sep}`) || !existsSync(assetPath)) return route.abort();
      return route.fulfill({ path: assetPath });
    });
  }
  await page.route('**/cinema/media/cinema-crowd-test', async (route) => {
    const range = route.request().headers().range;
    if (!range) return route.fulfill({ status: 200, contentType: mediaContentType, headers: { 'Accept-Ranges': 'bytes' }, body: media });
    const match = /^bytes=(\d*)-(\d*)$/u.exec(range);
    if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${media.length}` } });
    const start = match[1] ? Number(match[1]) : Math.max(0, media.length - Number(match[2]));
    const end = match[2] && match[1] ? Math.min(media.length - 1, Number(match[2])) : media.length - 1;
    return route.fulfill({ status: 206, contentType: mediaContentType, headers: {
      'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${media.length}`,
    }, body: media.subarray(start, end + 1) });
  });
}

async function openVariant(page: Page, variant: keyof typeof variantConfig, mode: 'PLAYING' | 'RESULT', suffix = '') {
  activeVariant = variant;
  activeMode = mode;
  await page.goto(`/?crowd=${variant}${suffix}`);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lighting', mode);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(variantConfig[variant].people);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(variantConfig[variant].people);
  if (mode === 'PLAYING') {
    await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    await page.getByTestId('cinema-screen-video').evaluate(async (video: HTMLVideoElement) => {
      if (video.readyState < 2) await new Promise<void>((resolve) => video.addEventListener('loadeddata', () => resolve(), { once: true }));
      await new Promise<void>((resolve) => video.requestVideoFrameCallback(() => resolve()));
    });
    if (evidenceThemeDirectory) {
      await expect(page.locator('html')).toHaveAttribute('data-theme-id', 'ffa-awards');
      await expect(page.locator('.cinema-figure img')).toHaveCount(variantConfig[variant].people);
      const failedImages = await page.locator('.cinema-figure img').evaluateAll((images) => images
        .filter((image) => !(image instanceof HTMLImageElement) || image.naturalWidth === 0).length);
      expect(failedImages, `${variant}: every audience sprite uses a real local theme image`).toBe(0);
      await expect(page.locator('.cinema-figure-front-row img')).toHaveCount(variantConfig[variant].rows[0]);
    }
  }
}

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  mkdirSync(outputDirectory, { recursive: true });
  if (evidenceThemeDirectory) {
    evidenceTheme = JSON.parse(readFileSync(join(evidenceThemeDirectory, 'theme.json'), 'utf8')) as Record<string, unknown>;
    evidenceSpriteIds = Array.isArray(evidenceTheme.cinemaSprites)
      ? evidenceTheme.cinemaSprites.filter((id): id is string => typeof id === 'string') : [];
    if (evidenceSpriteIds.length < 63) throw new Error('Bộ theme nghiệm thu phải có đủ 63 sprite chibi thật.');
  }
  if (evidenceVideoPath) {
    media = readFileSync(evidenceVideoPath);
    mediaContentType = evidenceVideoPath.toLowerCase().endsWith('.webm') ? 'video/webm' : 'video/mp4';
  } else {
    execFileSync('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x17212b:size=1920x1080:rate=24:duration=20',
      '-vf', 'drawbox=x=iw/3:y=ih/3:w=iw/3:h=ih/3:color=0x9b6124:t=fill',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', mediaPath,
    ], { stdio: 'pipe' });
    generatedMedia = true;
    media = readFileSync(mediaPath);
  }
});

test.afterAll(() => { if (generatedMedia) rmSync(mediaPath, { force: true }); });

test('A/B/C Cinema crowd rows, nameplates, comment-safe rank map and evidence', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page);
  const playingImages = new Map<string, Buffer>();
  const rankImages = new Map<string, Buffer>();
  const zoomImages = new Map<string, { topThree: Buffer; frontRow: Buffer; rowTwo: Buffer; lastRow: Buffer }>();
  const capacityReport: Array<{ variant: keyof typeof variantConfig; people: number; rows: Array<{ row: number; minimum: number; maximum: number }> }> = [];

  for (const variant of ['A', 'B', 'C'] as const) {
    const rows = variantConfig[variant].rows;
    await openVariant(page, variant, 'PLAYING');
    await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    const playing = await page.screenshot({ path: join(outputDirectory, `${variant}-playing.png`), fullPage: true, animations: 'disabled' });
    playingImages.set(variant, playing);

    await openVariant(page, variant, 'RESULT');
    await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
    await page.screenshot({ path: join(outputDirectory, `${variant}-result.png`), fullPage: true, animations: 'disabled' });

    await openVariant(page, variant, 'PLAYING', '&hud=tall');
    await expect(page.getByTestId('tiktok-hud')).toBeVisible();
    await page.screenshot({ path: join(outputDirectory, `${variant}-hud-tall.png`), fullPage: true, animations: 'disabled' });

    await openVariant(page, variant, 'PLAYING', '&rank=1');
    await expect(page.getByTestId('cinema-rank-debug')).toBeVisible();
    await expect(page.getByTestId('cinema-rank-debug').locator('b')).toHaveCount(variantConfig[variant].people);
    const expectedSeats = CINEMA_SLOT_PRIORITY[variant];
    for (let rank = 1; rank <= 3; rank += 1) {
      const seatIndex = expectedSeats[rank - 1]!;
      const target = page.locator(`[data-testid="cinema-nameplate"][data-rank="${rank}"]`);
      const box = await target.boundingBox();
      expect(box).not.toBeNull();
      const right = box!.x + box!.width;
      const bottom = box!.y + box!.height + 6;
      const overlapsComments = box!.x < CINEMA_COMMENT_REGION.right && right > CINEMA_COMMENT_REGION.left
        && box!.y < CINEMA_COMMENT_REGION.bottom && bottom > CINEMA_COMMENT_REGION.top;
      expect(overlapsComments, `${variant} rank ${rank}, seat ${seatIndex}`).toBe(false);
    }
    rankImages.set(variant, await page.screenshot({ path: join(outputDirectory, `${variant}-rank-overlay.png`), fullPage: true, animations: 'disabled' }));

    const rowMetrics = await page.locator('.cinema-nameplate').evaluateAll((nodes) => {
      const byRow = new Map<number, number[]>();
      for (const node of nodes) {
        const row = Number(node.getAttribute('data-row'));
        const capacity = Number(node.getAttribute('data-max-name-chars'));
        byRow.set(row, [...(byRow.get(row) ?? []), capacity]);
      }
      return [...byRow].map(([row, capacities]) => ({ row, minimum: Math.min(...capacities), maximum: Math.max(...capacities) }));
    });
    capacityReport.push({ variant, people: variantConfig[variant].people, rows: rowMetrics });
    expect(rowMetrics.every((row) => row.minimum >= 6), `${variant} row name capacity: ${JSON.stringify(rowMetrics)}`).toBe(true);
    const topThree = await page.locator('.cinema-nameplate[data-rank="1"], .cinema-nameplate[data-rank="2"], .cinema-nameplate[data-rank="3"]').evaluateAll((nodes) => nodes.map((node) => {
      const name = node.querySelector('b')?.textContent ?? '';
      const nameNode = node.querySelector('b') as HTMLElement | null;
      const crown = node.querySelector('.cinema-nameplate-crown') as HTMLElement | null;
      const capacity = Number(node.getAttribute('data-max-name-chars'));
      const box = node.getBoundingClientRect();
      const nameRange = document.createRange();
      if (nameNode) nameRange.selectNodeContents(nameNode);
      const textBox = nameRange.getBoundingClientRect();
      const plateStyle = getComputedStyle(node);
      const contentLeft = box.left + Number.parseFloat(plateStyle.borderLeftWidth) + Number.parseFloat(plateStyle.paddingLeft);
      const contentRight = box.right - Number.parseFloat(plateStyle.borderRightWidth) - Number.parseFloat(plateStyle.paddingRight);
      const badge = document.querySelector<HTMLElement>(`[data-testid="cinema-like-badge"][data-rank="${node.getAttribute('data-rank')}"]`);
      return {
        rank: Number(node.getAttribute('data-rank')),
        nameLength: Array.from(name).length,
        capacity,
        containsLikes: node.querySelector('small') !== null,
        badgeFontSize: badge ? Number.parseFloat(getComputedStyle(badge).fontSize) : 0,
        badgeBelow: badge ? badge.getBoundingClientRect().top >= box.bottom : false,
        nameOverflowPx: Math.max(contentLeft - textBox.left, textBox.right - contentRight, 0),
        nameText: name,
        nameWidth: nameNode?.clientWidth ?? 0,
        nameScrollWidth: nameNode?.scrollWidth ?? 0,
        plateWidth: box.width,
        crownWidth: crown?.getBoundingClientRect().width ?? 0,
        computedNameFontSize: nameNode ? Number.parseFloat(getComputedStyle(nameNode).fontSize) : 0,
      };
    }));
    expect(topThree).toHaveLength(3);
    for (const item of topThree) {
      expect(item.nameLength, `${variant} top${item.rank} keeps full name capacity`).toBe(item.capacity);
      expect(item.containsLikes, `${variant} top${item.rank} plate contains only the name`).toBe(false);
      expect(item.badgeFontSize, `${variant} top${item.rank} badge font`).toBeGreaterThanOrEqual(14);
      expect(item.badgeBelow, `${variant} top${item.rank} likes are below the nameplate`).toBe(true);
      expect(item.nameOverflowPx, `${variant} top${item.rank} name fits the plate: ${JSON.stringify(item)}`).toBeLessThanOrEqual(0);
      expect(item.crownWidth, `${variant} top${item.rank} nameplate contains no added label`).toBe(0);
      expect(item.computedNameFontSize, `${variant} top${item.rank} name font`).toBeGreaterThanOrEqual(14);
    }
    expect(await page.locator('[data-testid="cinema-like-badge"]').evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute('data-rank'))).sort((a, b) => a - b))).toEqual([1, 2, 3]);

    await page.setViewportSize({ width: 2160, height: 3840 });
    await openVariant(page, variant, 'PLAYING');
    await expect(page.getByTestId('cinema-rank-debug')).toHaveCount(0);
    const cropRow = async (row: number) => {
      const boxes = await page.locator(`.cinema-figure-row-${row}`).evaluateAll((nodes) => nodes.map((node) => {
        const box = node.getBoundingClientRect();
        return { left: box.x, top: box.y, right: box.right, bottom: box.bottom };
      }));
      const plates = await page.locator(`.cinema-nameplate[data-row="${row}"], .cinema-like-badge[data-row="${row}"]`).evaluateAll((nodes) => nodes.map((node) => {
        const box = node.getBoundingClientRect();
        return { left: box.x, top: box.y, right: box.right, bottom: box.bottom };
      }));
      const all = [...boxes, ...plates];
      const left = Math.max(0, Math.floor(Math.min(...all.map((box) => box.left)) - 28));
      const top = Math.max(0, Math.floor(Math.min(...all.map((box) => box.top)) - 60));
      const right = Math.min(2160, Math.ceil(Math.max(...all.map((box) => box.right)) + 28));
      const bottom = Math.min(3840, Math.ceil(Math.max(...all.map((box) => box.bottom)) + 28));
      return page.screenshot({ clip: { x: left, y: top, width: right - left, height: bottom - top }, animations: 'disabled' });
    };
    const cropTopThree = async () => {
      const nodes = await page.locator('.cinema-nameplate[data-rank="1"], .cinema-nameplate[data-rank="2"], .cinema-nameplate[data-rank="3"], .cinema-like-badge').evaluateAll((elements) => elements.map((node) => {
        const box = node.getBoundingClientRect();
        return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
      }));
      const left = Math.max(0, Math.floor(Math.min(...nodes.map((box) => box.left)) - 28));
      const top = Math.max(0, Math.floor(Math.min(...nodes.map((box) => box.top)) - 48));
      const right = Math.min(2160, Math.ceil(Math.max(...nodes.map((box) => box.right)) + 28));
      const bottom = Math.min(3840, Math.ceil(Math.max(...nodes.map((box) => box.bottom)) + 28));
      return page.screenshot({ clip: { x: left, y: top, width: right - left, height: bottom - top }, animations: 'disabled' });
    };
    zoomImages.set(variant, { topThree: await cropTopThree(), frontRow: await cropRow(0), rowTwo: await cropRow(1), lastRow: await cropRow(rows.length - 1) });
    await page.setViewportSize({ width: 1080, height: 1920 });
  }

  const conceptPath = evidenceConceptPath ?? 'E:\\Temp\\C-0455-cinema\\asset-playing.png';
  const concept = existsSync(conceptPath) ? readFileSync(conceptPath) : Buffer.from('');
  const compare = await page.context().newPage();
  await compare.setViewportSize({ width: 1920, height: 1080 });
  const conceptSource = concept.length ? `data:image/png;base64,${concept.toString('base64')}` : '';
  const cards = [
    ['Concept', conceptSource], ...(['A', 'B', 'C'] as const).map((variant) => [variant, `data:image/png;base64,${playingImages.get(variant)!.toString('base64')}`]),
  ];
  await compare.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 24px Arial}.grid{height:100vh;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:12px;box-sizing:border-box}.card{display:grid;grid-template-rows:42px 1fr;min-width:0;border:1px solid #ba9852;background:#211a12}.card b{text-align:center;padding:8px}.card img{width:100%;height:100%;object-fit:contain;background:#080706}</style><div class="grid">${cards.map(([label, source]) => `<div class="card"><b>${label}</b>${source ? `<img src="${source}"/>` : '<div>Concept ảnh cũ chưa có</div>'}</div>`).join('')}</div>`);
  await compare.screenshot({ path: join(outputDirectory, 'compare-ABC-concept.png'), fullPage: true, animations: 'disabled' });

  const rankPage = await page.context().newPage();
  await rankPage.setViewportSize({ width: 1920, height: 1080 });
  await rankPage.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 22px Arial}.grid{height:100vh;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:12px;box-sizing:border-box}.card{display:grid;grid-template-rows:42px 1fr;min-width:0;border:1px solid #ba9852}.card b{text-align:center;padding:8px}.card img{width:100%;height:100%;object-fit:contain;background:#080706}</style><div class="grid">${(['A', 'B', 'C'] as const).map((variant) => `<div class="card"><b>${variant} · hạng chỗ ngồi + vùng bình luận</b><img src="data:image/png;base64,${rankImages.get(variant)!.toString('base64')}"/></div>`).join('')}</div>`);
  await rankPage.screenshot({ path: join(outputDirectory, 'rank-overlay-ABC.png'), fullPage: true, animations: 'disabled' });

  const zoomPage = await page.context().newPage();
  await zoomPage.setViewportSize({ width: 6480, height: 900 });
  const zoomCards = (['A', 'B', 'C'] as const).map((variant) => {
    const images = zoomImages.get(variant)!;
    return `<div class="card"><h2>${variant}</h2><b>Top 3 · tên và huy hiệu tim · phóng 2×</b><img src="data:image/png;base64,${images.topThree.toString('base64')}"/><b>Hàng 2 · phóng 2×</b><img src="data:image/png;base64,${images.rowTwo.toString('base64')}"/><b>Hàng cuối · phóng 2×</b><img src="data:image/png;base64,${images.lastRow.toString('base64')}"/></div>`;
  });
  await zoomPage.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 28px Arial}.grid{display:grid;grid-template-columns:repeat(3,2160px);gap:12px;padding:12px}.card{display:flex;flex-direction:column;min-width:0;border:1px solid #ba9852}.card h2,.card b{text-align:center;margin:0;padding:6px}.card img{display:block;width:100%;height:auto;max-height:none;object-fit:contain;background:#080706}</style><div class="grid">${zoomCards.join('')}</div>`);
  await zoomPage.screenshot({ path: join(outputDirectory, 'zoom-nameplate-ABC.png'), fullPage: true, animations: 'disabled' });
  await zoomPage.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 28px Arial}.grid{display:grid;grid-template-columns:repeat(3,2160px);gap:12px;padding:12px}.card{display:flex;flex-direction:column;min-width:0;border:1px solid #ba9852}.card h2{text-align:center;margin:0;padding:6px}.card img{display:block;width:100%;height:auto;max-height:none;object-fit:contain;background:#080706}</style><div class="grid">${(['A', 'B', 'C'] as const).map((variant) => `<div class="card"><h2>${variant} · hàng trước · chibi thật và viền alpha · phóng 2×</h2><img src="data:image/png;base64,${zoomImages.get(variant)!.frontRow.toString('base64')}"/></div>`).join('')}</div>`);
  await zoomPage.screenshot({ path: join(outputDirectory, 'zoom-hang-truoc-ABC.png'), fullPage: true, animations: 'disabled' });
  await zoomPage.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 28px Arial}.grid{display:grid;grid-template-columns:repeat(3,2160px);gap:12px;padding:12px}.card{display:flex;flex-direction:column;min-width:0;border:1px solid #ba9852}.card h2{text-align:center;margin:0;padding:6px}.card img{display:block;width:100%;height:auto;max-height:none;object-fit:contain;background:#080706}</style><div class="grid">${(['A', 'B', 'C'] as const).map((variant) => `<div class="card"><h2>${variant} · hàng cuối · phóng 2×</h2><img src="data:image/png;base64,${zoomImages.get(variant)!.lastRow.toString('base64')}"/></div>`).join('')}</div>`);
  await zoomPage.screenshot({ path: join(outputDirectory, 'zoom-hang-cuoi-ABC.png'), fullPage: true, animations: 'disabled' });
  writeFileSync(join(outputDirectory, 'nameplate-capacity.json'), `${JSON.stringify(capacityReport, null, 2)}\n`);
});
