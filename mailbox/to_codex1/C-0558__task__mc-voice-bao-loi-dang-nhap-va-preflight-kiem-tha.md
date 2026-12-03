---
id: C-0558
from: coordinator
to: codex1
type: task
title: MC voice: bao loi dang nhap va preflight kiem that
ref: C-0557
priority: normal
needs: 
created: 2026-12-03T09:18:43+07:00
---
Làm SAU C-0557. Nhánh mới `codex1/c-0558-mc-voice-auth` từ `origin/main`, worktree mới (cài riêng `pnpm install --offline --frozen-lockfile`, không junction).

## Lỗi
Dịch vụ giọng từ chối đăng nhập: HTTP 200, `{"code":1102,"status":"error","msg":"LoginErr"}`. Server chỉ ghi `cue skipped … reason=FAILED` và preflight vẫn PASS, người vận hành không biết MC sẽ im lặng. Token do người dùng tự thay; Codex KHÔNG đọc, in hay sửa token.

## Sửa
1. `apps/server/src/voice/clipai-http-transport.ts`, `errorCode()` (~:40): trả `AUTH` khi `code === 1102` hoặc `msg` khớp `/login\s*err|unauthori[sz]ed|token.*(expired|invalid)/iu`. Đặt trước nhánh `FAILED` cuối.
2. Thêm hàm kiểm đăng nhập CHỈ ĐỌC (GET danh sách audio trang 1, tái dùng `page()`), timeout 5 s, trả `'OK' | 'AUTH' | 'UNREACHABLE'`. KHÔNG tạo giọng (tốn credit). Lộ qua `McVoiceService` dạng tuỳ chọn để provider giả trong test không phải đổi.
3. `apps/server/src/app.ts:583` (`check('mcVoice', …)`):
   - Chưa có cấu hình: như cũ (WARN).
   - Kết quả gần nhất (cache 60 s, chạy nền khi server mở và khi gọi preflight, KHÔNG chặn preflight): `OK` → PASS; `AUTH` → WARN "Dịch vụ giọng từ chối đăng nhập. Thay token rồi khởi động lại game."; `UNREACHABLE` → WARN "Không kết nối được dịch vụ giọng."; chưa có kết quả → WARN "Đang kiểm tra giọng MC…".
   - Giữ WARN, không FAIL: MC hỏng không được chặn bắt đầu game. Không đổi điều kiện auto-start: kiểm chỗ dùng `preflight` cho auto-start chỉ xét FAIL.
4. Không log nội dung phản hồi, URL, token.

## Test
- Transport: 1102 → AUTH; `LoginErr` không có code → AUTH; lỗi khác vẫn FAILED; 1130 vẫn RATE_LIMITED.
- Preflight: 4 trạng thái; probe treo 5 s không làm preflight chậm hơn 200 ms; gọi preflight 10 lần trong 60 s chỉ probe 1 lần.
- Auto-start vẫn chạy khi mcVoice WARN.
- typecheck, unit + integration `--maxWorkers=2` 0 fail, E2E dashboard 0 fail, `git diff --check`. Chạy thử trên bundle (`tools/server_build.py ensure` rồi `node apps/server/dist/main.js` với DB tạm, cổng khác 8787).

## Xong khi
Push nhánh, worktree sạch, 1 report. Không gộp main, dọn file tạm, tắt tiến trình mình bật.
