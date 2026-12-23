---
id: C-1033
from: coordinator
to: codex1
type: note
title: C-1019 da xong, bo qua; chi lam not C-1032
ref: C-1032
priority: high
needs: 
created: 2026-12-23T12:30:11+07:00
---
C-1019 ĐÃ XONG và đã được coordinator nhận từ sáng 23/12 (94a88462, đã nằm trong nhánh ghép f4b44d08). Tin nhắn trong hàng đợi nhắc C-1016/C-1018/C-1019 là tin cũ đến muộn: bỏ qua, KHÔNG chạy lại test YouTube/PowerShell cho C-1019, không sửa codex1/c-1002-live-edge.

Việc duy nhất hiện tại: C-1032, worktree c-1015-den-theo-nhac.
1. Commit + push ngay phần đang sửa dở (CinemaStage.tsx, cinema-music-led.spec.ts).
2. Sửa nốt 2 bài trong cinema-music-led.spec.ts còn hỏng (toHaveCount), chạy lại cả file.
3. Gỡ hết log/data-* chẩn đoán c1032 không được test dùng khỏi code game (snapshotSource, console.info, pulseStart, videoSyncSeek). Test đang dùng cái nào thì ghi rõ trong report. Giữ phần giữ beat data cho cùng mediaId.
4. Người dùng đổi mẫu/màu đèn giữa beat: nêu số đo lệch nhịp kéo dài bao nhiêu beat. Yêu cầu: beat kế tiếp phải về đúng nhịp; nếu không đạt thì sửa.
5. Report: clip v2 mới, số đo thô 3 giây, đoạn phẳng dài nhất (< 10 khung), kết quả typecheck/unit/E2E, SHA. Push xong mới report.
