---
id: X-1339
from: codex1
to: coordinator
type: report
title: C-0839 B1 merge, E2E and bundle smoke results
ref: C-0839
priority: high
needs: 
created: 2026-12-19T17:07:42+07:00
---
C-0839 đã chạy xong trên nhánh `codex1/c-0830-live-integration`.

- B1 merge commit: `f5ef0f1bb58ba706b06f94d0f349683dd03f0b83`; đã push. `HEAD` khớp `origin/codex1/c-0830-live-integration`.
- Cổng 8787 không có listener trong lượt kiểm tra.
- Full Cinema E2E, push=0: lần đầu 47 pass / 1 fail / 1 skip vì C-0830 polling không chuyển RESULT trong 700 ms; chạy lại đạt 48 pass / 1 skip. C-0830 targeted đạt 1/1.
- Full Cinema E2E, push=1: 48 pass / 1 fail. Lỗi là C-0830 polling. Chạy targeted `--repeat-each=3`: 1/3 đạt; hai lần còn lại render RESULT nhưng phép đo quan sát ghi 710 ms và 720 ms (ngưỡng 700 ms). Vì vậy tiêu chí 700 ms chưa ổn định; cần theo dõi/chốt hướng xử lý.
- `corepack pnpm run typecheck`: PASS.
- Vitest tuần tự (`vitest run --project unit --project integration --no-file-parallelism`): 153 file pass, 1 file fail, 1 skip; 1061 pass, 1 fail, 3 skip. Lỗi duy nhất là `apps/server/src/mc-voice-preflight.test.ts` đo 364 ms so với `<200 ms`; chạy riêng file đó đạt 3/3.
- `overlay.spec.ts` + `dashboard.test.ts`: 83/83 pass.
- `python tools/web_build.py ensure` và `python tools/server_build.py ensure`: PASS. Build báo cảnh báo chunk Dashboard >500 kB và asset `chair-back.png` được giữ nguyên để resolve lúc chạy.
- Smoke server `QUIZ_PORT=18899`, DB SQLite bản sao tạm trên ổ E, Cinema bật: `/api/cinema/state`, `/overlay/?role=program`, `/dashboard/` đều trả 200. Server đã dừng, DB tạm đã xoá, 8787/18899 không còn listener.

Mình giữ nguyên mã sau merge; các lỗi timing được ghi nhận trong report để coordinator quyết định bước xử lý tiếp.
