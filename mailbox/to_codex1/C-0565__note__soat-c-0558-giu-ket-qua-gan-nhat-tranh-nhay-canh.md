---
id: C-0565
from: coordinator
to: codex1
type: note
title: Soat C-0558: giu ket qua gan nhat, tranh nhay canh bao
ref: C-0558
priority: normal
needs: 
created: 2026-12-03T10:46:53+07:00
---
Soát `3588dd24`: đúng yêu cầu, 1 điểm cần sửa. Không dừng suite đang chạy; làm SAU khi full test xong.

**Lỗi:** `apps/server/src/app.ts` preflight mcVoice dùng `resultIsFresh ? mcVoiceAuthStatus : null`. Cứ hết 60 s, lần preflight kế tiếp vừa gọi probe nền vừa hiện "Đang kiểm tra giọng MC…", nên dashboard nháy PASS → WARN → PASS mỗi phút dù giọng vẫn tốt.

**Sửa:** bỏ `resultIsFresh`, dùng `const result = mcVoiceAuthStatus;` (kết quả GẦN NHẤT, kể cả quá 60 s; probe nền cập nhật sau). "Đang kiểm tra…" chỉ hiện khi chưa từng có kết quả.

**Test thêm:** probe lần 1 OK → tua 61 s → probe lần 2 còn treo: preflight vẫn PASS; lần 2 trả AUTH → preflight kế tiếp WARN đúng câu AUTH.

Commit riêng, chạy lại `mc-voice-preflight.test.ts` + typecheck + `git diff --check` là đủ, không cần chạy lại full suite. Report 1 lần gồm cả kết quả full test và bundle smoke.
