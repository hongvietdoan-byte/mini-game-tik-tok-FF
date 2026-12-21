---
id: C-0895
from: coordinator
to: codex1
type: task
title: GAP 18:50 live: giong MC khong phat trong Cinema
ref: C-0895
priority: high
needs: 
created: 2026-12-21T17:15:04+07:00
---
HẾT TẠM DỪNG cho riêng việc này. GẤP: live thật 18:50, code phải push trước 17:45, bản cuối 18:20.
Nền: origin/main (code 7fe7e91d). Nhánh mới `codex1/c-0895-cinema-mc-voice`, worktree riêng. KHÔNG đụng checkout chính.
Người dùng còn live test tới khoảng 17:30: khi cổng 8787 mở hoặc `TikTok LIVE Studio.exe` chạy thì CHỈ viết code, không build/test/E2E. Tự kiểm lại mỗi 2 phút, tắt hết thì test ngay.

LỖI: chế độ Cinema, MC hiện chữ nhưng không có tiếng. Đã đo thật, có 2 nguyên nhân:
A. Thiếu token. Hai token cũ nay dùng chung một mã, máy chỉ còn biến `DEEPIX_TOKEN`.
 - apps/server/src/voice/types.ts:98: lấy CLIPAI_TOKEN, trống thì lấy DEEPIX_TOKEN.
 - apps/server/src/main.ts:43: addSecret CẢ HAI biến. main.ts:77: điều kiện cảnh báo tính cả hai.
 - .env.example thêm dòng DEEPIX_TOKEN= (trống).
 - Nơi đang xoá CLIPAI_TOKEN cho bench/test (tests/load/quiz-20k.bench.ts:298, tools/report-question-length.ts:353) và mọi env của Playwright/test khởi động server: xoá cả DEEPIX_TOKEN, để test KHÔNG gọi dịch vụ thật.
B. apps/server/src/app.ts:786 `if (cinema.mode === 'CINEMA' && o.audience === 'public') continue;` bỏ luôn STATE_SNAPSHOT mang `mcVoiceCue`, nên overlay không nhận lệnh phát (đo: speak=true, audio tạo xong, 0 cue trên WS, 0 request asset). Sửa tối thiểu: chỉ cho qua STATE_SNAPSHOT có payload.mcVoiceCue khác null; các gói khác vẫn bỏ như cũ.
C. Kiểm nốt đoạn overlay sau khi có cue (AudioFxLayer voiceOnly, main.tsx). Nếu còn chỗ rơi thì sửa tối thiểu.

CA BIÊN: có CLIPAI_TOKEN thì ưu tiên nó; không có cả hai thì chữ vẫn hiện như cũ; cue không phát lại khi overlay kết nối lại; chế độ Quiz không đổi; không log giá trị token.
KHÔNG làm: dashboard, âm lượng video, refactor.

NGHIỆM THU:
1. Unit: thứ tự ưu tiên 2 biến; WS Cinema cho cue qua đúng 1 lần, gói công khai thường vẫn bị chặn.
2. E2E Cinema với voice giả: gửi câu MC, overlay program GET /api/mc-voice/assets/* 200 và AudioBufferSourceNode.start đúng 1 lần, lúc IDLE và lúc video PLAYING; video vẫn chạy, âm lượng hạ rồi trở lại.
3. typecheck + unit liên quan voice/mc/cinema đạt. Full E2E do coordinator chạy.
Push code TRƯỚC (heartbeat kèm SHA), test sau. Playwright dùng Chromium, không msedge. Dọn tiến trình và file tạm.
