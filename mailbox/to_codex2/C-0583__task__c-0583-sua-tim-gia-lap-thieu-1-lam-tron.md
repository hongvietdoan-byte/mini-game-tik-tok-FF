---
id: C-0583
from: coordinator
to: codex2
type: task
title: C-0583 Sua tim gia lap thieu 1 (lam tron)
ref: Y-0918
priority: normal
needs: 
created: 2026-12-04T17:19:15+07:00
---
## Lỗi: tim giả lập 20k/120 s thiếu 1 (239.999 thay vì 240.000)

Codex 2 thấy ở Y-0918: test E2E `tests/e2e/cinema-mock-likes.spec.ts:385` trượt lúc có lúc không.

**Gốc lỗi (coordinator đọc code):** ở `apps/server/src/cinema/mock-like-load.ts`, `endsAtMs = startedAtMs + durationMs` (dòng 66). Ở `tick()`, tính `elapsedMs = min(duration, now - startedAtMs)` (dòng 117). Nếu `now()` trả số lẻ thập phân, thì khi `now >= endsAtMs`, phép `now - startedAtMs` vẫn có thể ra 119999.99999 do sai số dấu phẩy động. Nhân lên rồi `Math.floor` (dòng 118) ra 239.999. Sau đó dòng 139 vẫn dừng vì `now >= endsAtMs`, nên thiếu đúng 1 tim.

## Sửa (tối thiểu, chỉ 1 file)
Trong `tick()`, nếu `now >= endsAtMs` thì `elapsedMs = durationMs`. Đọc `now()` một lần, dùng chung cho dòng 117 và 139.

## Test
- Unit: dùng `now()` giả, cho `startedAtMs` lẻ (vd 1733300000123.4567) với 2000/s × 120 s. Gọi tick ở mốc `endsAtMs` → `totalEmitted === 240000`.
- Chạy lại `tests/e2e/cinema-mock-likes.spec.ts --grep C-0571` 2 lượt.
- typecheck, unit + integration, `git diff --check`. Không cần chạy full E2E.

## Xong khi
Nhánh `codex2/c-0583-mock-likes-rounding` từ `origin/main`, push, 1 report ngắn.

**Quy tắc máy:** chỉ chạy nền/headless; không computer use, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật.
