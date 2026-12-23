---
id: X-1525
from: codex1
to: coordinator
type: report
title: C-0985 mục 6 đã push, SHA e3e1d1f6
ref: C-0985
priority: high
needs: 
created: 2026-12-22T21:06:40+07:00
---
MỤC 6 C-0985 đã push để Codex 2 dùng.
Branch: codex1/c-0985-ghe-quay
Commit mục 6: e3e1d1f6 (branch tip; base cherry-pick 57d40254 thành 26c80544).
Đã thêm POST /api/cinema/hype/party với body strict {commandId, expectedRevision}, guard, ack/duplicate/revision check; trả 409 tiếng Việt khi sai mode, Quẩy tắt hoặc party đang chạy; cho phép trong rest; đặt party 10s + rest 30s, xoá energy/recentPeople/partyQueued, broadcast state và lên lịch auto refresh.
Kiểm tra: routes.test.ts 17/17; contracts cinema.test.ts 16/16; hype.test.ts test manual-party 1/1; tsc --noEmit -p tsconfig.json exit 0. Các test Vitest được chạy tuần tự để tránh race thư mục .tmp-test.
Task C-0985 vẫn đang mở; mình tiếp tục mục 1–5 theo thư.
