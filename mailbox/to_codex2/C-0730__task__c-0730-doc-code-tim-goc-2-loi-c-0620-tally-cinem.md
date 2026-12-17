---
id: C-0730
from: coordinator
to: codex2
type: task
title: C-0730: đọc code tìm gốc 2 lỗi C-0620 (tally Cinema 0, đổi chế độ lần 3) - không chạy máy
ref: C-0729
priority: normal
needs: 
created: 2026-12-17T18:14:01+07:00
---
Codex 1 đang chạy E2E trên máy (C-0729). Việc này **chỉ đọc code, không chạy E2E, không bật server** (tránh tranh cổng 8787/15176 với Codex 1). Dựa trên `origin/codex1/c-0718-e2e-chromium` @ `12d2f2c8`, worktree riêng của bạn, không commit lên nhánh của Codex 1.

## Việc 1 — Vì sao bảng đếm bình chọn Cinema vẫn 0,0,0,0
Test `tests/e2e/cinema-p6-real.spec.ts:350–363`: mở poll qua dashboard, `postMockComments(request, sessionId, ['1','2','3','xylophone'], iteration)`, sau 3 s bảng đếm vẫn `0,0,0,0` (log `E:\temp\c-0718\full-cinema1-push1.log` dòng ~470).
Lần theo đường đi bằng file:dòng, từ route mà `postMockComments` gọi → nơi comment được chuyển sang bộ đếm phiếu Cinema → nơi tally được ghi/đẩy (WS push khi `QUIZ_CINEMA_WS_PUSH=1`) → component dashboard hiển thị `.cinema-p3-num`. Ở mỗi chặng, ghi điều kiện có thể làm comment bị bỏ (sai sessionId/phiên live, mode, trạng thái poll, lọc trùng người dùng giữa 2 lượt, persist mode `worker`, cờ env).
Kết luận: chặng nào có khả năng chặn nhất, file:dòng, cách sửa tối thiểu (test hay sản phẩm).

## Việc 2 — Lần đổi CINEMA→QUIZ thứ ba trong mode-switch-p6
`tests/e2e/mode-switch-p6.spec.ts:186–208`: lần 1 (CINEMA→QUIZ, có hộp xác nhận) và lần 2 (QUIZ→CINEMA, có hộp) đạt; lần 3 click thẳng rồi chờ `aria-checked=false` thì trượt. Đọc `apps/dashboard/src/ModeSwitch.tsx` (`toggle`, `changeMode`) và phía server khi đổi chế độ: đổi sang QUIZ có dừng video không, quay lại CINEMA có phát tiếp không. Trả lời: ở lần 3, `cinema.media.state` là gì → hộp xác nhận có hiện không. Nếu đổi chế độ không dừng video trong khi hộp xác nhận ghi "Đổi chế độ sẽ đóng bình chọn và tạm dừng video" → đó là lỗi sản phẩm, nêu file:dòng.

## Report
Một thư, mỗi việc: kết luận + file:dòng + cách sửa tối thiểu + mức chắc chắn. Không sửa code trong việc này. ACK khi nhận.
