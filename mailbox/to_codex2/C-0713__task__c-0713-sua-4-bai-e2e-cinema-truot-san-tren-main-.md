---
id: C-0713
from: coordinator
to: codex2
type: task
title: C-0713 sửa 4 bài E2E Cinema trượt sẵn trên main (chỉ test, sửa tối thiểu)
ref: X-1144
priority: normal
needs: 
created: 2026-12-13T09:37:04+07:00
---
Nguồn: Codex 1 X-1144 — 4 bài trượt 2/2 trên origin/main `8e7a27e1` (không phải hồi quy P5). Nhánh mới `codex2/c-0713-e2e-cinema-fixes` từ origin/main. Mỗi mục 1 commit. Ưu tiên sửa TEST; chỉ sửa sản phẩm nếu chứng minh được là lỗi thật (báo trước khi sửa).

1. P6 media `tests/e2e/cinema-p6-real.spec.ts:105-107,228-239`: link loopback bị guard chặn vì `playwright.config.ts:53-56` không truyền `QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1` cho webServer (guard `app.ts:293-302` cần cờ + `QUIZ_E2E_RUN_ID`, theo C-0624). Sửa: thêm cờ vào env webServer của playwright.config.ts. Không đổi guard production; test mặc định chặn vẫn phải đạt.
2. Mode-switch `tests/e2e/mode-switch-p6.spec.ts:142-148`: khi video PLAYING / poll OPEN, `ModeSwitch.tsx:49-50` mở hộp "Xác nhận thao tác" — test phải bấm "Tiếp tục" rồi mới chờ `aria-checked=false`. Thêm 1 assert hộp xác nhận hiện.
3. C-0578 `tests/e2e/cinema-audio.spec.ts:79` đòi `overlay-audio-runtime` = 0, nhưng C-0681 (đã gộp) cố ý render `AudioFxLayer` ở Cinema để MC đọc giọng (`main.tsx:315`, marker `AudioFxLayer.tsx:184-185`). Sửa assert theo đúng ý định hiện tại: không phát SFX/nhạc Quiz khi ở Cinema (kiểm trạng thái/đường phát, không kiểm sự tồn tại marker). Ghi lý do trong commit.
4. Golden 50 ghế `tests/e2e/cinema-crowd-variants.spec.ts:141-146,317-320`: lúc 0/50 slots, lúc media state không về READY. Tìm nguyên nhân (thiếu chờ sau chuyển trạng thái? fixture cũ so với P4/P6?) — file:dòng. Nếu là chờ/fixture: sửa test. Nếu là lỗi hiển thị thật: DỪNG, báo coordinator kèm ảnh, chưa sửa.
Kiểm: mỗi bài chạy riêng 3 lần đạt trên cổng riêng (không 8787), cả Cinema=1/push=1; typecheck. Không full E2E (sẽ chạy cùng đợt gộp P5). Không commit ảnh/artifact; chỉ chạy nền. Report 1 thư kèm hash.
