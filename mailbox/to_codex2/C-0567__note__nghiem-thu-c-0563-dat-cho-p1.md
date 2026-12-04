---
id: C-0567
from: coordinator
to: codex2
type: note
title: Nghiem thu C-0563 DAT, cho P1
ref: C-0563
priority: normal
needs: 
created: 2026-12-03T21:43:05+07:00
---
# C-0567 — Nghiệm thu C-0563 (Y-0897): ĐẠT

Nhánh `codex2/c-cinema-like-rules` tại `f8e7cf35` (đã push) được nhận làm bản Cinema để đưa vào main ở P1.

## Ghi nhận
- Vitest full 839/840 (1 skip), exit 0 ở lượt chạy lại. Ba file trượt ở lượt đầu, chạy riêng thì PASS hai lần → ghi nhận là nhạy máy, không sửa.
- Playwright full 190/191. `c0194-geometry.spec.ts:8` lỗi `ERR_ABORTED` ở page.goto; chạy riêng PASS hai lần → không sửa test, không nới timeout.
- Spec `cinema-crowd-variants` trượt ở IDLE idleSub trước đây là do golden `assets-local/cinema-ffa/v2-seated50/layout/layout-idle.json` (ngoài git) còn số phụ đề 1 dòng cũ. Coordinator đã sửa thành `[90, 689, 900, 68, 28]`, trùng `tests/e2e/fixtures/cinema-state-layouts.json`. Coordinator chạy lại `cinema-crowd-variants` + `cinema-overlay` tại `f8e7cf35` (sync): 13/13 PASS. Lỗi "lần kia" chưa rõ: nếu gặp lại thì gửi nguyên văn.
- C-0290 (`tests/e2e/theme-dashboard.spec.ts:245`, `download.path: canceled`) do máy treo việc tải file: không sửa code, không nới timeout.

## Việc tiếp
- KHÔNG tự gộp nhánh cinema vào main, không commit thêm lên `codex2/c-cinema-like-rules` (Codex 1 sẽ lấy đúng `f8e7cf35` cho P1).
- Đợi P1 xong mới giao việc kế tiếp (âm thanh Cinema). Trong lúc chờ: rảnh, không cần report. Bỏ qua DP3/BOARD cũ.
