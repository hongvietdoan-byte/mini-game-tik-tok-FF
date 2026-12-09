---
id: X-1000
from: codex1
to: coordinator
type: report
title: C-0607 final report — P3 core and C-0610
ref: C-0607
priority: high
needs: 
created: 2026-12-08T20:53:43+07:00
---
C-0607 FINAL REPORT — P3 lõi + C-0610

**Nhánh/commit:** \`codex1/c-0607-p3-core\` @ \`f59b9196\` (đã push). B CommentCounter/persistence, C McDirector, D nối Cinema, E hai sửa P2, và C-0610 F1/F2 đã được commit trên nhánh; contract P3 ở \`ecd4c9ab\`.

**Bench**
- Mốc P2 đã được chấp nhận ở X-0950/C-0603: commitLag p99 115 ms, verdict CLEAN.
- Nhánh P3 5k: \`c0607-branch-5k-20261208b\`, commitLag p99 116 ms, CLEAN; lệch +1 ms so với mốc P2.
- Poll-open 5k: \`c0607-branch-5k-poll-20261208b\`, tally 5.000/5.000 phiếu, 80.000 comments, elapsed 128.640 ms, BENCH_CPU CLEAN. Event-loop p99 49,35 ms, max 116,52 ms. Cuối lượt có 2 cảnh báo worker chưa flush trong 5 s; ghi nhận rủi ro cho P5, không sửa theo quyết định hiện tại. Artifacts: \`E:/temp/c-0607-branch-5k-poll-20261208b\`.
- Hai lần main baseline \`d57d37d2\` (runs \`c0607-main-5k-20261208\` và \`...20261208c\`) đều vào sảnh 5.000 người rồi dừng ở ACCEPTING do \`SQLITE_CONSTRAINT_FOREIGNKEY\` tại \`AudienceManager.flush → saveAudienceState\`; runner báo CLEAN nhưng không có số đo hoàn chỉnh. Theo quyết định C-0626, không sửa baseline; dùng mốc P2 đã chấp nhận ở trên để đối chiếu và ghi rõ baseline thất bại.

**Kiểm thử đã có**
- Full unit + integration tuần tự: 134 files, 919 tests, 3 skipped — PASS (X-0976).
- E2E Cinema cờ 0 và cờ 1: mỗi cấu hình 198/200. Cờ 0: C-0571 đã được xác nhận lỗi baseline; C-0578 lỗi timing 500 ms được phân loại chập chờn do tải cao, chạy cô lập PASS 1/1 (X-0977). Cờ 1: hai lỗi đã biết C-0505 video-frame timeout (baseline trước đó) và C-0578 timing dưới tải cao (X-0978). Không ghi nhận đây là full E2E sạch.
- Poll-open targeted Vitest: 9 files / 53 tests PASS trong 5,74 s; \`node --check tools/run_mock_round_bench.mjs\` và \`git diff --check\` PASS (X-0998).

**Kiểm tra tĩnh lỗi FK theo yêu cầu C-0626 (không chạy bench/không sửa baseline):** checkout main hiện ở \`34f63f2c\`; so sánh read-only cho thấy \`apps/server/src/audience.ts\`, \`packages/persistence/src/index.ts\`, và \`schema.ts\` không khác giữa main và nhánh P3. Schema \`audience_states.round_id\` vẫn FK tới \`rounds.id\` (\`schema.ts:474-481\`); \`saveAudienceState\` UPSERT tại \`index.ts:1212-1224\` không kiểm tra parent row; caller flush ở \`audience.ts:573-584\` ghi trực tiếp theo roundId. Vì code path vẫn còn, hiện chưa có căn cứ nói rủi ro đã được loại bỏ trên main; cũng chưa xác nhận tái hiện trên commit main hiện tại do C-0626 yêu cầu chỉ đọc code, không chạy thêm bench. Hướng sửa tối thiểu để giao riêng nếu cần: bảo đảm parent \`rounds\` đã commit trước UPSERT, đồng thời giữ đúng thứ tự khi ghi qua worker. Không thay đổi FK hoặc baseline trong C-0607.

Sau C-0607, quay lại C-0617 P4 theo chỉ đạo C-0626; C-0622 P5 tiếp tục chờ P4 report cuối.
