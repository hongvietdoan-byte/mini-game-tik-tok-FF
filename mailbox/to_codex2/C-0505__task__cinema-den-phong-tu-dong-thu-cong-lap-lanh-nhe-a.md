---
id: C-0505
from: coordinator
to: codex2
type: task
title: Cinema: đèn phòng Tự động/Thủ công + lấp lánh nhẹ + ánh video (CHỈ làm sau khi C-0500 đạt)
ref: C-0500
priority: normal
needs: 
created: 2026-12-01T20:59:35+07:00
---
**Cinema — đèn phòng (Tự động/Thủ công) + lấp lánh nhẹ + ánh video hắt xuống ghế. Làm đúng từng bước dưới đây, không tự diễn giải.**

Người dùng duyệt 01/12. Nguyên tắc người dùng chốt: hiệu ứng **mềm, tự nhiên, thưa**. Không cần nổi bật, không được chạy liên tục gây khó chịu. Phân vân thì chọn nhẹ hơn.

## 0. Điều kiện bắt đầu và nhánh
- Chỉ bắt đầu khi C-0500 đã đạt nghiệm thu và coordinator báo "bắt đầu C-0505".
- Tạo nhánh mới `codex2/c-cinema-fx` từ commit cuối của C-0500. Không gộp vào main. Không commit ảnh hay video.
- Không chạy Playwright, E2E hay bench khi Codex 1 đang bench: xem `py tools/mb.py status`. Trong lúc chờ thì chỉ code và chạy unit test.
- Tên file và hàm dưới đây lấy theo nhánh `c-cinema-seated50` (commit `dc77961f`). Nếu C-0500 đã đổi tên thì làm vào chỗ tương đương, không tạo bản thứ hai.

## 1. Contracts — `packages/contracts/src/index.ts` (khối Cinema, gần `CinemaSnapshotSchema`)
```ts
export const CinemaLightTransitionSchema = z.enum(['FAST', 'NORMAL', 'SLOW']);
export const CinemaFxSettingsSchema = z.object({
  lightsMode: z.enum(['AUTO', 'MANUAL']),
  manualLightsOn: z.boolean(),          // chỉ dùng khi MANUAL; true = đèn sáng
  dimPercent: z.number().int().min(0).max(60),
  transition: CinemaLightTransitionSchema,
  sparkleEnabled: z.boolean(),
  videoSpillEnabled: z.boolean(),
}).strict();
export type CinemaFxSettings = z.infer<typeof CinemaFxSettingsSchema>;
export const DEFAULT_CINEMA_FX: CinemaFxSettings = {
  lightsMode: 'AUTO', manualLightsOn: true, dimPercent: 35, transition: 'NORMAL',
  sparkleEnabled: false, videoSpillEnabled: false,   // lần gộp đầu: lấp lánh và ánh hắt TẮT
};
export const CinemaFxCommandSchema = CinemaFxSettingsSchema.partial().extend({
  commandId: z.string().trim().min(1).max(128),
  expectedRevision: z.number().int().nonnegative(),
}).strict();
```
- Thêm `fx: CinemaFxSettingsSchema` vào `CinemaSnapshotSchema`.

## 2. Logic thuần — `packages/cinema-core/src/fx.ts` (export qua `index.ts`)
```ts
export const LIGHT_TRANSITION_MS = { FAST: { down: 1000, up: 800 }, NORMAL: { down: 2500, up: 1500 }, SLOW: { down: 4000, up: 2500 } } as const;

/** viewState: IDLE | PLAYING | POLL | RESULT (trạng thái overlay đang hiển thị). */
export function resolveHouseLights(fx: CinemaFxSettings, viewState: CinemaState) {
  const lightsOn = fx.lightsMode === 'MANUAL' ? fx.manualLightsOn : viewState !== 'PLAYING';
  const t = LIGHT_TRANSITION_MS[fx.transition];
  return { lightsOn, dimOpacity: lightsOn ? 0 : fx.dimPercent / 100, transitionMs: lightsOn ? t.up : t.down };
}

export const GLINT_ANCHORS = [   // đo từ điểm sáng của A01 + logo, khung 1080×1920
  { id: 'silk-l', x: 154, y: 144, size: 18 },  { id: 'silk-r', x: 956, y: 114, size: 18 },
  { id: 'frame-tl', x: 71, y: 331, size: 16 }, { id: 'frame-tc', x: 532, y: 331, size: 16 }, { id: 'frame-tr', x: 990, y: 332, size: 16 },
  { id: 'frame-bl', x: 18, y: 897, size: 16 }, { id: 'frame-br', x: 1061, y: 898, size: 16 },
  { id: 'logo-a', x: 705, y: 118, size: 20 },  { id: 'logo-b', x: 388, y: 205, size: 14 },
  { id: 'step5-l', x: 30, y: 1564, size: 14 }, { id: 'step6-r', x: 1050, y: 1738, size: 16 },
] as const;
export const GLINT_DELAY_MS = [8000, 15000] as const;
export const SWEEP_DELAY_MS = [45000, 60000] as const;

/** rng() trả [0,1). Không chọn lại 3 điểm vừa dùng. */
export function nextGlint(rng: () => number, recentIds: readonly string[]) { /* trả { anchor, delayMs } */ }
export function nextSweep(rng: () => number, last: 'frame' | 'logo' | null) { /* xen kẽ frame/logo; delayMs trong SWEEP_DELAY_MS */ }
```

## 3. Server — `apps/server/src/cinema/cinema-runtime.ts` và `routes.ts`
- **Runtime:**
  - thêm `private fx: CinemaFxSettings`;
  - trong constructor đọc `store.getJsonSetting('cinema_fx')`, parse bằng `CinemaFxSettingsSchema`; lỗi hoặc chưa có thì dùng `DEFAULT_CINEMA_FX`. Không cần migration: bảng `settings` đã có;
  - thêm `setFx(command)` theo đúng khuôn của `setCrowdVariant`: chống trùng `commandId`, `STALE_REVISION`, gộp phần gửi lên vào `fx` hiện tại, `store.setJsonSetting('cinema_fx', fx, now())`, `currentRevision += 1`, ghi log một dòng `cinema fx changed` kèm phần thay đổi;
  - `snapshot()` trả thêm `fx: this.fx`.
- **Route:** `app.patch('/api/cinema/fx', …)` theo đúng khuôn `/api/cinema/crowd`: `guard(…, true)` → 422 khi sai → `runtime.setFx` → `broadcast()` khi ok.
- **Không** đổi cách tính `lighting` hiện có. Đèn phòng là một lớp riêng.

## 4. Dashboard — `apps/dashboard/src/cinemaApi.ts` + `CinemaPage.tsx`
- `cinemaApi.setFx(token, patch, revision)` → `PATCH /api/cinema/fx`.
- Thêm thẻ **"Đèn phòng & hiệu ứng"** (`data-testid="cinema-fx-panel"`) vào `cinema-control-card`, ngay dưới khối điều khiển phát:
  1. **Dòng trạng thái:**
     - nhãn `TỰ ĐỘNG` hoặc `THỦ CÔNG`;
     - chữ "Đèn: đang sáng / đang tắt", kèm lý do khi Tự động, ví dụ "(tự động: đang chiếu)".
  2. **Hai nút cùng hàng:**
     - `Tự động` / `Thủ công` (nút gạt, kiểu `aria-pressed`);
     - `Tắt đèn` / `Bật đèn` (một nút đổi chữ theo trạng thái).
  3. **Nút `Tắt đèn`/`Bật đèn` khi đang Tự động:** gửi MỘT lệnh `{ lightsMode: 'MANUAL', manualLightsOn: <ngược với trạng thái đang thấy> }`.
  4. **Nút `Trả về Tự động`:** chỉ hiện khi đang Thủ công; gửi `{ lightsMode: 'AUTO' }`.
  5. **Thanh `Độ tối`:**
     - 0–60, bước 5, hiện số %;
     - CHỈ gửi lệnh khi thả chuột hoặc nhả phím (`onPointerUp`, `onKeyUp`, `onBlur`), không gửi theo từng pixel kéo.
  6. **Chọn `Tốc độ chuyển`:** Nhanh 1 s / Vừa 2,5 s / Chậm 4 s.
  7. **Hai công tắc:**
     - `Lấp lánh nhẹ`;
     - `Ánh video hắt xuống ghế`.

     Kèm ghi chú nhỏ: "Mặc định tắt. Bật sau khi đã xem thử trên TikTok."
- Gửi lệnh mà gặp STALE: tự tải lại state và gửi lại đúng một lần.

## 5. Overlay — `apps/overlay/src/cinema/`

### 5a. Thứ tự lớp mới (dưới → trên)
1. Nền A01 → video → logo → dải dưới màn + quầng (C-0500 + C-0504).
2. Các hàng 1→6: **bậc, vạch, chibi, ghế. Bảng tên KHÔNG còn nằm trong nhóm hàng.**
3. Sàn → lụa A12.
4. **[MỚI] `.cinema-house-dim`**
5. **[MỚI] `.cinema-video-spill`**
6. **[MỚI] `.cinema-fx-layer`** (lấp lánh + vệt quét)
7. **[CHUYỂN LÊN] `.cinema-nameplates`:** cả 50 bảng tên, một lớp, toạ độ giữ nguyên. Coordinator đã kiểm: 0 bảng tên nào chạm chibi hay ghế của hàng gần hơn, nên chuyển lớp không đổi hình.
8. Phủ màu trạng thái (SPEC 10a) → popup/MC.

### 5b. Lớp tối — CSS chính xác
```css
.cinema-house-dim { position: absolute; inset: 0; pointer-events: none; background: #020308;
  opacity: var(--house-dim, 0); transition: opacity var(--house-ms, 2500ms) ease-in-out;
  clip-path: path(evenodd, 'M0 0H1080V1920H0Z M28 352V928H1052V352Z');   /* chừa lòng màn */
  -webkit-mask-image: radial-gradient(ellipse 560px 420px at 540px 928px, rgba(0,0,0,.45) 0%, #000 100%);
          mask-image: radial-gradient(ellipse 560px 420px at 540px 928px, rgba(0,0,0,.45) 0%, #000 100%); }
```
- `CinemaStage` gọi `resolveHouseLights(state.cinema.fx, viewState)`, rồi đặt trên `.cinema-stage`:
  - `--house-dim` = `dimOpacity`;
  - `--house-ms` = `transitionMs + 'ms'`;
  - `data-lights="on|off"`.
- Đổi đèn KHÔNG làm render lại ghế, chibi hay bảng tên: chỉ đổi biến CSS. Giữ `memo` của `Audience`.

### 5c. Ánh video hắt xuống ghế (chỉ khi `videoSpillEnabled` và đèn tắt)
```css
@property --spill { syntax: '<color>'; inherits: false; initial-value: rgb(40 120 255); }
.cinema-video-spill { position: absolute; left: 80px; top: 918px; width: 920px; height: 182px; pointer-events: none;
  mix-blend-mode: screen; opacity: 0; transition: opacity var(--house-ms) ease-in-out, --spill 2000ms linear;
  background: radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--spill) 30%, transparent) 0%, transparent 70%); }
.cinema-stage[data-lights="off"][data-spill="on"] .cinema-video-spill { opacity: 1; }
```
- **Lấy mẫu màu** trong `CinemaScreen`, chỉ khi đang phát và `videoSpillEnabled`:
  - mỗi 500 ms gọi `drawImage(video, 0, 0.7·h, w, 0.3·h → canvas 16×4)`; canvas tạo một lần, `{ willReadFrequently: true }`;
  - lấy trung bình RGB, rồi `spillRef.current.style.setProperty('--spill', 'rgb(r g b)')`. Ghi thẳng vào phần tử, KHÔNG dùng setState;
  - `readyState < 2` thì bỏ lượt đó;
  - gặp `SecurityError` thì tắt ánh hắt, `console.warn` một lần.

### 5d. Lấp lánh và vệt quét (chỉ khi `sparkleEnabled` VÀ đèn sáng VÀ không `prefers-reduced-motion` VÀ không có `?effects=0`)
- **XOÁ** `.cinema-award-dust` và `CINEMA_DUST_POINTS`.
- **Hook `useGlints`:**
  - dùng một chuỗi `setTimeout`, mỗi lần gọi `nextGlint`;
  - **mỗi lúc chỉ có tối đa 1 tia**, gỡ tia khi xong `animationend`;
  - điều kiện thành sai thì huỷ hẹn giờ và gỡ tia đang có.
- **Tia sáng:** SVG 4 cánh, tâm đặt tại (x, y) của anchor, cỡ = `size`.
```tsx
<i className="cinema-glint" style={{ left: x, top: y, '--g': `${size}px` }}>
  <svg viewBox="-10 -10 20 20"><path d="M0-10 1.2-1.2 10 0 1.2 1.2 0 10-1.2 1.2-10 0-1.2-1.2Z" fill="#fff6dc"/></svg></i>
```
```css
.cinema-glint { position: absolute; width: var(--g); height: var(--g); margin: calc(var(--g) / -2) 0 0 calc(var(--g) / -2);
  pointer-events: none; opacity: 0; will-change: transform, opacity;
  background: radial-gradient(circle, rgba(255,214,140,.55) 0, rgba(255,190,90,.18) 35%, transparent 60%);
  animation: cinema-glint 1800ms ease-in-out forwards; }
.cinema-glint svg { width: 100%; height: 100%; display: block; }
@keyframes cinema-glint { 0% { opacity: 0; transform: scale(.4) rotate(0deg); }
  45% { opacity: .6; transform: scale(1) rotate(20deg); } 100% { opacity: 0; transform: scale(.5) rotate(35deg); } }
```
- **Vệt quét:** dùng `nextSweep`, cách nhau 45–60 s, xen kẽ hai chỗ.
  - **Khung:** hộp `left 28, top 323, 1022×16`, `overflow: hidden`. Bên trong là thanh 140 px, `linear-gradient(90deg, transparent, rgba(255,236,190,.25), transparent)`, chạy `translateX(-140px → 1022px)` trong 2500 ms ease-in-out.
  - **Logo:** hộp trùng bbox logo, `mask-image: url(<logo>)` với `mask-size: 100% 100%`. Bên trong là thanh như trên, thêm `skewX(-20deg)`, độ phủ ≤ .25.
- **Chỉ được animate `transform` và `opacity`.** Cấm animate `filter`, `box-shadow`, `blur`, `background-position`.
- **Chế độ test:** `?fxSeed=<số>` để rng cố định; `?fxFast=1` chia mọi thời gian chờ cho 10. Chỉ dùng trong E2E.

## 6. Test
**Unit (vitest):**
- `resolveHouseLights`: đủ bảng AUTO × {IDLE, PLAYING, POLL, RESULT} và MANUAL bật/tắt × 4 trạng thái; `dimOpacity` = dim/100; 3 tốc độ.
- `nextGlint`:
  - 1.000 lần gọi: delay luôn trong [8000, 15000];
  - không bao giờ trùng 3 điểm gần nhất;
  - cùng seed thì cùng chuỗi.
- `nextSweep`: xen kẽ; delay trong [45000, 60000].
- **Contracts:** từ chối `dimPercent` 61, −1, 35.5 và khoá lạ.
- **Server:**
  - `setFx` chạy đúng các ca trùng lệnh, STALE, gộp phần thay đổi;
  - tạo runtime mới đọc lại đúng `cinema_fx`;
  - JSON hỏng thì về mặc định;
  - route: 401 khi không có token, 422 khi sai, 200 + broadcast khi đúng.

**E2E Playwright, Edge, khung 1080×1920** (chỉ chạy khi Codex 1 không bench):
1. **AUTO:**
   - vào PLAYING, chờ 2,6 s → `opacity` của `.cinema-house-dim` = 0,35 ± 0,02;
   - sang POLL, chờ 1,6 s → 0.
2. **MANUAL tắt đèn:** đi PLAYING → POLL → RESULT → PLAYING, chờ 3 s ở mỗi trạng thái → luôn 0,35.
3. **Thanh độ tối:** đặt 60 → từ lúc nhận ack đến lúc `opacity` bắt đầu đổi ≤ 1.000 ms (overlay đọc state 500 ms một lần), xong đạt 0,60.
4. Tải lại overlay → giữ nguyên chế độ và độ tối.
5. **Bảng tên:**
   - ở cả đèn sáng và đèn tắt, `elementFromPoint` tại tâm cả 50 bảng tên đều trả về bảng tên;
   - màu chữ chụp ở tâm bảng lệch ≤ 3 giữa hai trạng thái.
6. Toàn bộ test bbox của C-0500 đạt cả khi đèn tắt.
7. **Lấp lánh** (`?fxSeed=1&fxFast=1`, đèn sáng, 30 s, lấy mẫu mỗi 100 ms):
   - ≤ 1 tia mỗi lúc;
   - mọi tia nằm đúng anchor;
   - 0 tia chạm bbox bảng tên hay lòng màn.
8. **0 tia và 0 vệt quét** khi: đèn tắt; giả lập `prefers-reduced-motion`; `?effects=0`; `sparkleEnabled=false`.
9. **Tải máy:** 60 s PLAYING, bật hết hiệu ứng so với tắt hết:
   - CPU tiến trình Edge chênh trung bình < 3 điểm %;
   - khung hình trễ > 50 ms ≤ 1 %.

   Ghi số đo cụ thể.

Sau đó chạy full `corepack pnpm typecheck` + vitest + E2E Quiz 2 lượt: Quiz phải không đổi gì.

## 7. Nộp về `E:\Temp\C-cinema-fx\nop\` (không commit)
- 4 ảnh 1080×1920:
  - PLAYING đèn sáng;
  - PLAYING đèn tắt 35 %;
  - PLAYING đèn tắt 60 %;
  - POLL ở chế độ Thủ công, đèn tắt.
- Mỗi chế độ quay một video 60 s:
  - Tự động, đang chiếu, có ánh hắt;
  - đang chờ, có lấp lánh và vệt quét.

  Tự xem lại trước khi report: nếu có gì lặp đều đến mức gây chú ý thì báo, KHÔNG tự đổi số.
- Ảnh chụp thẻ "Đèn phòng & hiệu ứng" trên dashboard.

## Cấm
- Đổi số trong brief.
- Thêm hiệu ứng ngoài danh sách.
- Đặt hiệu ứng trong lòng màn hoặc trên bảng tên.
- Animate filter hoặc blur.
- Mặc định bật lấp lánh hoặc ánh hắt.
- Gộp vào main; commit ảnh hoặc video.

Không làm được đúng như trên thì dừng, report kèm ảnh, không tự chế cách khác.

## Report
Một bảng gồm:
- kết quả từng test ở mục 6, có số đo (opacity, ms, CPU %);
- danh sách ảnh và video đã nộp;
- kết quả full test và E2E Quiz;
- commit cuối.

ACK ngay khi đọc. Dọn theo C-0493: đóng cửa sổ và server mình bật, xoá thư mục tạm.
