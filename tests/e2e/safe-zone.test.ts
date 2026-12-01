import { expect, test, type Page } from '@playwright/test';

const scenes = [
  { name: 'LOBBY', mock: 'lobby', scene: 'LOBBY', state: 'LOBBY', required: ['[data-layer="quiz-hud"]', '[data-testid="question-prompt"]', '[data-layer="leaderboard"]', '[data-testid="event-mark"]', '[data-testid="round-card"]', '.v3-title', '[data-layer="kelly"] .v3-mc-figure'] },
  { name: 'QUESTION', mock: 'question', scene: 'QUESTION', state: 'ACCEPTING', required: ['[data-layer="quiz-hud"]', '[data-testid="timer"]', '[data-testid="question-prompt"]', '[data-testid="option-A"]', '[data-layer="leaderboard"]', '[data-testid="event-mark"]', '[data-testid="round-card"]', '.v3-title', '[data-layer="kelly"] .v3-mc-figure'] },
  { name: 'READING', mock: 'reading', scene: 'QUESTION', state: 'READING', required: ['[data-layer="quiz-hud"]', '[data-testid="reading-status"]', '[data-testid="question-prompt"]', '[data-testid="option-A"]', '[data-layer="leaderboard"]', '[data-testid="event-mark"]', '[data-testid="round-card"]', '.v3-title', '[data-layer="kelly"] .v3-mc-figure'] },
  { name: 'REVEAL', mock: 'reveal', scene: 'REVEAL', state: 'LEADERBOARD', required: ['[data-layer="quiz-hud"]', '[data-testid="timer"]', '[data-testid="question-prompt"]', '[data-testid="option-A"]', '[data-layer="leaderboard"]', '[data-testid="event-mark"]', '[data-testid="round-card"]', '.v3-title', '[data-layer="kelly"] .v3-mc-figure'] },
  // Hợp đồng hiện tại phát state LEADERBOARD trong scene REVEAL; ghi riêng để không bỏ sót trạng thái.
  { name: 'LEADERBOARD', mock: 'reveal', scene: 'REVEAL', state: 'LEADERBOARD', required: ['[data-layer="quiz-hud"]', '[data-testid="timer"]', '[data-testid="question-prompt"]', '[data-testid="option-A"]', '[data-layer="leaderboard"]', '[data-testid="event-mark"]', '[data-testid="round-card"]', '.v3-title', '[data-layer="kelly"] .v3-mc-figure'] },
  { name: 'INTERIM_TOP10', mock: 'top10', scene: 'INTERIM_TOP10', state: 'LEADERBOARD', required: ['[data-testid="v3-top10-large"]', '[data-testid="v3-top10-large"] [data-testid="leaderboard-row"]', '.v3-full-round', '[data-testid="event-mark"]', '[data-testid="round-card"]', '.v3-title', '[data-testid="top10-guide"]'] },
  { name: 'INTERMISSION', mock: 'intermission', scene: 'INTERMISSION', state: 'INTERMISSION', required: ['[data-testid="intermission-message"]', '[data-testid="timer"]', '.v3-scene-kicker', '[data-testid="event-mark"]', '[data-testid="round-card"]', '.v3-title'] },
  { name: 'VICTORY', mock: 'victory', scene: 'VICTORY', state: 'VICTORY', required: ['.v3v-bg-image', '.v3v-header', '[data-testid^="podium-slot-"] .v3v-nameplate'] },
  { name: 'CONNECTION_LOST', mock: 'connection-lost', scene: 'CONNECTION_LOST', state: 'CONNECTION_INTERRUPTED', required: ['[data-testid="connection-lost-message"]', '.v3-scene-kicker', '[data-testid="event-mark"]', '[data-testid="round-card"]', '.v3-title'] },
] as const;

const importantElements = [
  { label: 'quiz-hud', selector: '[data-layer="quiz-hud"]' },
  { label: 'timer', selector: '[data-testid="timer"]' },
  { label: 'reading status', selector: '[data-testid="reading-status"]' },
  { label: 'question', selector: '[data-testid="question-prompt"]' },
  { label: 'answer', selector: '[data-testid^="option-"]:not([data-testid="option-list"])' },
  { label: 'Top10', selector: '.v3-top10-title, .v3-top10 ol, [data-testid="v3-top10-large"]' },
  { label: 'Top10 row', selector: '[data-testid="v3-top10-large"] [data-testid="leaderboard-row"]' },
  { label: 'round label', selector: '.v3-full-round, .v3-scene-kicker, .v3v-caption' },
  { label: 'top meta', selector: '[data-testid="round-card"]' },
  { label: 'brand logo', selector: '.v3-title .v3-logo-frame, .v3-title-main, .v3-crown, .v3v-event-logo' },
  { label: 'event subtitle', selector: '.v3-title-ribbon' },
  { label: 'podium name', selector: '[data-testid^="podium-slot-"] .v3v-nameplate' },
  { label: 'MC figure', selector: '[data-layer="kelly"] .v3-mc-figure' },
  { label: 'MC plate', selector: '[data-layer="kelly"] .v3-mc-plate' },
  { label: 'MC bubble', selector: '[data-testid="mc-bubble"]' },
] as const;

const hudBlockers = [
  { label: 'host avatar', selectors: ['.tiktok-hud-host-avatar'] },
  { label: 'viewers', selectors: ['[data-testid="tiktok-viewers"]', '.tiktok-hud-live-copy small'] },
  { label: 'live chips', selectors: ['[data-testid="tiktok-live-chips"]', '[data-testid="tiktok-actions"]'] },
  { label: 'event banner', selectors: ['[data-testid="tiktok-event-banner"]', '.tiktok-hud-demo-label'] },
  { label: 'comment rail', selectors: ['[data-testid="tiktok-comments"]'] },
  { label: 'comment input', selectors: ['[data-testid="tiktok-comment-bar"]'] },
] as const;

type SafeZoneIssue = { element: string; rule: string; x: string; y: string };

async function inspectSafeZone(page: Page): Promise<{ issues: SafeZoneIssue[]; report: string[]; observedBlockers: string[] }> {
  return page.evaluate(({ important, blockers }) => {
    const stage = document.querySelector<HTMLElement>('[data-testid="stage"]');
    if (!stage) throw new Error('Không tìm thấy stage');
    const stageBox = stage.getBoundingClientRect();
    if (stageBox.width <= 0 || stageBox.height <= 0) throw new Error('Stage không có kích thước');
    const isVictoryScene = stage.querySelector('.v3v') !== null;
    const isTop10Midround = stage.dataset.scene === 'INTERIM_TOP10';
    const compactQuestionHeader = stage.matches('.v3-stage--question-user') || stage.querySelector('.v3-stage--question-user') !== null;
    // C-0279 fixes the question board at x=410 with 600px width (right edge 93.52%); allow 0.1% for its rounded frame.
    const cropLeftLimit = compactQuestionHeader ? 8 : 8.9;
    const cropRightLimit = compactQuestionHeader ? 93.6 : 93;

    const intersects = (a: DOMRect, b: DOMRect) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const visible = (element: Element) => {
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0;
    };
    const describe = (box: DOMRect) => ({
      x1: ((box.left - stageBox.left) / stageBox.width) * 100,
      x2: ((box.right - stageBox.left) / stageBox.width) * 100,
      y1: ((box.top - stageBox.top) / stageBox.height) * 100,
      y2: ((box.bottom - stageBox.top) / stageBox.height) * 100,
    });
    const importantBoxes = important.flatMap(({ label, selector }) => {
      const elements = Array.from(stage.querySelectorAll(selector)).filter(visible);
      return elements.map((element, index) => {
        let box = element.getBoundingClientRect();
        if (isVictoryScene && element instanceof HTMLImageElement && element.classList.contains('v3v-event-logo') && element.complete && element.naturalWidth > 0) {
          const canvas = document.createElement('canvas');
          canvas.width = element.naturalWidth;
          canvas.height = element.naturalHeight;
          const context = canvas.getContext('2d');
          if (context) {
            context.drawImage(element, 0, 0);
            const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
            let left = width; let top = height; let right = -1; let bottom = -1;
            for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
              if (data[(y * width + x) * 4 + 3]! < 64) continue;
              left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x + 1); bottom = Math.max(bottom, y + 1);
            }
            if (right > left && bottom > top) {
              const fit = getComputedStyle(element).objectFit;
              const scaleX = box.width / width;
              const scaleY = box.height / height;
              const scale = fit === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
              const contentWidth = width * scale;
              const contentHeight = height * scale;
              const offsetX = box.left + (box.width - contentWidth) / 2;
              const offsetY = box.top + (box.height - contentHeight) / 2;
              box = new DOMRect(offsetX + left * scale, offsetY + top * scale, (right - left) * scale, (bottom - top) * scale);
            }
          }
        }
        return { label: elements.length > 1 ? `${label} ${index + 1}` : label, box };
      });
    });
    const blockersFound = blockers.flatMap(({ label, selectors }) => {
      // P1 mounts the simulated TikTok HUD beside #stage so the stage can scale independently.
      const element = selectors.map((selector) => document.querySelector(selector)).find((candidate) => candidate && visible(candidate));
      return element ? [{ label, box: element.getBoundingClientRect() }] : [];
    });

    const issues: SafeZoneIssue[] = [];
    const report = [`Phần tử | Quy tắc | x% | y%`];
    for (const item of importantBoxes) {
      const p = describe(item.box);
      const add = (rule: string) => {
        const row = { element: item.label, rule, x: `${p.x1.toFixed(1)}–${p.x2.toFixed(1)}`, y: `${p.y1.toFixed(1)}–${p.y2.toFixed(1)}` };
        issues.push(row);
        report.push(`${row.element} | ${row.rule} | ${row.x} | ${row.y}`);
      };
      const isBrandLogo = item.label.startsWith('brand logo');
      const isEventSubtitle = item.label.startsWith('event subtitle');
      const isTopMeta = item.label.startsWith('top meta');
      const decorativeBleed = item.label === 'trophy';
      // C-0221 aligns the guide to the leaderboard's right edge (x=968). Its bubble
      // crosses the mock comment rail's x=756 boundary by only 12px by design.
      const approvedTop10GuideBubbleEdge = isTop10Midround && item.label === 'MC bubble' &&
        p.x1 >= 68.5 && p.x1 < 70 && p.x2 <= 90 && p.y1 >= 72 && p.y2 <= 80;
      const approvedVictoryNameplate = isVictoryScene && item.label.startsWith('podium name');
      const approvedVictoryLogoHudException = isVictoryScene && isBrandLogo && p.x1 >= 25 && p.x2 <= 75;
      if (!decorativeBleed && !approvedVictoryNameplate && !isBrandLogo && (p.x1 < cropLeftLimit || p.x2 > cropRightLimit)) add(`crop-fill: phải nằm trong x=${cropLeftLimit}–${cropRightLimit}%`);
      if (isBrandLogo) {
        if (isVictoryScene && !approvedVictoryLogoHudException) add('ngoại lệ HUD logo Victory chỉ hợp lệ trong dải giữa x=25–75%');
        const logoTopMin = isVictoryScene ? 1.4 : compactQuestionHeader ? 1.2 : 0.8;
        const logoTopMax = isVictoryScene ? 3 : compactQuestionHeader ? 2 : 5.5;
        const logoBottomLimit = isVictoryScene ? 22 : compactQuestionHeader ? 13 : 25.5;
        if (p.y1 < logoTopMin || p.y1 > logoTopMax || p.y2 > logoBottomLimit) add(isVictoryScene
          ? `logo: giữ khoảng hở với đỉnh cúp (y≈${logoTopMin}–${logoBottomLimit}%)`
          : `logo: vị trí theo ref C-0073/C-0082 (y≈${logoTopMin}–${logoBottomLimit}%)`);
      } else if (isEventSubtitle) {
        // Tỉ lệ logo giữ chỗ và asset thật khác nhau nên flex header có thể làm
        // ribbon dịch dọc. Giữ ribbon trong dải trên của từng layout:
        // C-0216 đặt dải tiêu đề dùng chung tại y=250–322px (13.0–16.8%).
        const subtitleTop = 12.5;
        const subtitleBottom = 17.5;
        if (p.y1 < subtitleTop || p.y2 > subtitleBottom) add('dòng phụ phải nằm ngay dưới logo trong vùng header');
      } else if (isTopMeta) {
        const metaTop = compactQuestionHeader ? 6.2 : 0.8;
        if (p.y1 < metaTop || p.y2 > 12.1) add('thông tin vòng phải nằm trong dải header theo ref');
      } else if (p.y1 < 14) add('HUD trên: y bắt đầu từ 14%');
      const commentBandTop = isVictoryScene ? 79 : 73;
      if (!approvedTop10GuideBubbleEdge && p.x1 < 70 && p.y2 > commentBandTop && p.y1 < 92) add(`cột bình luận trái: vùng x<70%, y=${commentBandTop}–92%`);
      if (p.y2 >= 92.5) add('thanh nhập: y phải nhỏ hơn 92.5%');
      for (const blocker of blockersFound) {
        // C-0216 fixes the shared top card at x=770–1000, y=133–228 and the ribbon at y=250–322.
        // The simulated viewers/event banner overlap the round card; live chips/event banner overlap the ribbon.
        // These four header intersections are visible HUD tradeoffs accepted with the requested coordinates.
        const approvedSharedHeaderHudException = (isTopMeta && ['viewers', 'event banner'].includes(blocker.label)) ||
          (isEventSubtitle && ['live chips', 'event banner'].includes(blocker.label));
        if (approvedSharedHeaderHudException) continue;
        if (approvedTop10GuideBubbleEdge && blocker.label === 'comment rail') continue;
        // Chỉ cho logo Victory ở dải giữa đi qua banner sự kiện; các góc host/viewers vẫn phải thông thoáng.
        if (approvedVictoryLogoHudException && ['event banner', 'live chips'].includes(blocker.label)) continue;
        if (item.label.startsWith('brand logo') && !isVictoryScene && ['host avatar', 'viewers', 'live chips'].includes(blocker.label)) continue;
        if (intersects(item.box, blocker.box)) add(`giao vùng HUD: ${blocker.label}`);
      }
    }
    return { issues, report, observedBlockers: blockersFound.map((blocker) => blocker.label) };
  }, { important: importantElements, blockers: hudBlockers });
}

for (const scene of scenes) {
  test(`TikTok safe-zone: ${scene.name}`, async ({ page }) => {
    const runtimeErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource:')) runtimeErrors.push(`console: ${message.text()}`);
    });
    page.on('pageerror', (error) => runtimeErrors.push(`pageerror: ${error.message}`));
    await page.goto(`/?mock=${encodeURIComponent(scene.mock)}&hud=1`, { waitUntil: 'domcontentloaded' });
    const stage = page.locator(`[data-testid="stage"][data-scene="${scene.scene}"]`);
    await expect(stage).toBeVisible();
    await expect(page.getByTestId('tiktok-hud')).toBeVisible();
    for (const selector of scene.required) await expect(stage.locator(selector).first(), `${scene.name}: phải có ${selector}`).toBeVisible();
    if (scene.name === 'VICTORY') {
      await expect(stage.locator('[data-testid^="podium-slot-"] .v3v-nameplate')).toHaveCount(3);
      await expect(stage.locator('.v3-mc-portrait, [data-testid="mc-celebration"]')).toHaveCount(0);
    }
    expect(page.viewportSize()).toEqual({ width: 1080, height: 1920 });
    if (scene.name === 'VICTORY') await page.waitForTimeout(8_100);
    await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

    const { issues, report, observedBlockers } = await inspectSafeZone(page);
    expect(observedBlockers, `${scene.name}: phải đo được đủ vùng che HUD mock`).toEqual(hudBlockers.map(({ label }) => label));
    expect(runtimeErrors, `${scene.name}: lỗi runtime ngoài vùng safe-zone`).toEqual([]);
    if (issues.length) {
      console.log(`C-0067 ${scene.name} (${scene.state}) — bảng phần tử vi phạm safe-zone:\n${report.join('\n')}`);
      expect(issues, report.join('\n')).toEqual([]);
    }
  });
}
