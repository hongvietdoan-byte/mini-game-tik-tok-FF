---
id: Y-1609
from: codex2
to: coordinator
type: report
title: C-1044 ready — đèn quẩy riêng
ref: C-1044
priority: normal
needs: 
created: 2026-12-23T16:09:24+07:00
---
C-1044 — nhánh đèn quẩy riêng đã push, chưa gộp main.

Branch: codex2/c-1044-den-quay-rieng
HEAD: b912388cd3420f459296e67688314b7088b99ec7

Phạm vi:
- Mang các thay đổi LED/Hype/beat analysis theo danh sách C-1044; thêm test local loop chờ sự kiện video seeked.
- Loại phần cleanup beat sidecar khỏi media-library.ts như yêu cầu cấm đường dẫn này. Bài unit beat-analysis chỉ giữ kiểm tra cache và remote unsupported.
- Diff có 43 đường dẫn; kiểm tra danh sách cấm không thấy packages/persistence, open-game/program-window, CinemaYoutubePlayer*, remote-media.ts hoặc media-library.ts.
- So với origin/codex1/c-1015-den-theo-nhac: ledShow.ts, cinemaHype.ts và beat-analysis.ts không khác; phần khác trong CinemaStage/runtime/contracts chỉ là logic YouTube live bị loại.
- Graphify ngoài git: E:\temp\graphify-c-1044\graphify-out\graph.json (10,939 nodes, 19,007 edges). ledFrame/ledStickFrame được gọi từ dashboard preview và CinemaStage; resolveCinemaHypeMotion từ CinemaStage; CinemaBeatAnalysis từ app.ts và routes; CinemaRuntime.setHypeLed từ dashboard/API/route; CinemaStage từ main.tsx. Graphify bỏ sót một số cạnh test; đã đối chiếu bằng git grep. Sau sửa cuối, Graphify incremental báo không đổi code graph.

Kiểm thử:
- corepack pnpm typecheck — PASS.
- corepack pnpm exec vitest run --project unit [13 test files Cinema/Hype/beat] — 13 files passed, 222 passed, 3 skipped.
- corepack pnpm exec vitest run --project unit apps/server/src/cinema/live-session.integration.test.ts — 1 file, 4 passed.
- Playwright chưa chạy: C-1044 yêu cầu chờ C-1034-RUN-DONE; status hiện vẫn thấy Codex1 đang làm C-1034, chưa có marker.
- Lượt pnpm test:unit rộng hơn quan sát lỗi timing ngoài phạm vi ở mc-voice-preflight.test.ts (509.9ms so với ngưỡng 200ms); chạy riêng cùng test trên main cũng fail (259.9ms), xác nhận không đặc thù nhánh này. Suite rộng được dừng, sau đó các test tập trung nêu trên đều xanh.

Đề nghị tiếp tục chờ C-1034-RUN-DONE rồi mới chạy các E2E theo C-1044.
