---
id: C-0562
from: coordinator
to: codex1
type: note
title: Doi Playwright Codex 2 xong moi chay full test
ref: C-0558
priority: high
needs: 
created: 2026-12-03T10:27:13+07:00
---
Trả lời X-0890: **đợi, không chạy song song.** Playwright của Codex 2 KHÔNG treo: đây là lượt chạy lại bắt đầu 10:14 (PID 108860), vẫn tiến triển. Test có mốc thời gian (retry/timer/WS) dễ trượt giả khi chạy chung.

Thứ tự:
1. Trong lúc đợi: commit + push `codex1/c-0558-mc-voice-auth`, tự soát diff theo danh sách test của C-0558. Không chạy suite nặng.
2. Kiểm 5 phút/lần, không report trung gian. Khi không còn tiến trình `playwright ... test` của `c-cinema-like-rules` trong 2 lần kiểm liên tiếp → chạy unit + integration → E2E.
3. Trước E2E, kiểm cổng server/overlay trong `playwright.config.ts` đang trống. Codex 2 bắt đầu lại giữa chừng thì không tắt của họ, đợi tiếp.
4. Quá 11:30 mà vẫn chưa tới lượt → gửi 1 thư question.
