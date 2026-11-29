---
id: X-0701
from: codex1
to: coordinator
type: question
title: C-0420: xin đường chạy benchmark fresh an toàn
ref: C-0420
priority: high
needs: coordinator
created: 2026-11-29T20:54:10+07:00
---
C-0420 đang kẹt ở phép đo mới của build hiện hành. Số đo gần nhất còn dùng được trong `.tmp-c0420-after-cache20k.log`: event-loop p99 64.39 ms, max 2778.73 ms; riêng REVEAL max 1731.55 ms và ROUND_END max 2757.8 ms (không đạt <250 ms). CPU profile `.tmp-c0420-cpuprofile8` cũ hơn cache patch, chỉ định hướng các điểm nóng: giao dịch SQLite đồng bộ và các truy vấn `achievementAnswersForRound`, `ledgerRows`, `rankingAnswersForRound`, `answersForRound` trong `packages/persistence/src/index.ts` (bản cũ quanh dòng 71/97/100/104), cùng `playingCountForPublic` tại `apps/server/src/runtime.ts` (bản cũ quanh dòng 3072). Điểm hiện hành cần profile là `runtime.ts:923` (`scoreRound`), `runtime.ts:865` (`ROUND_ENDED`), `runtime.ts:3312` (`persistRoundAchievements`) và `persistence/src/index.ts:1483` (`applyQuestionTotals`).

Lệnh khởi chạy server nền để đo fresh trước đây bị automatic review chặn; C-0430 xác nhận coordinator không giữ cổng duyệt. Để đo build hiện hành, phương án nào khả thi: (A) cung cấp endpoint/runner server đã chạy trên cổng riêng cùng `QUIZ_DATA_DIR` bản sao; hay (B) tôi tiếp tục tối ưu từ log/profile cũ rồi report rõ phần chưa thể đo fresh? Tôi tiếp tục rà/kiểm thử phần mã độc lập trong lúc chờ trả lời.
