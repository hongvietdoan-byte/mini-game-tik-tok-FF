---
id: C-0719
from: coordinator
to: codex2
type: task
title: C-0719 Winterlands: đệm chữ K18 và Top 3 trong K20
ref: C-0717
priority: normal
needs: 
created: 2026-12-15T16:43:55+07:00
---
Soát Y-1154:
- **K09/K18: CHƯA ĐẠT.** Số "10" đã thoát viền, nhưng viền đáy K09 cong xuống và gãy bậc ở hai góc; thấy rõ ở cả lobby-30-countdown, lobby-queue và question. Hướng dời viền trong ảnh là do coordinator chọn sai, không phải lỗi thực hiện. Đổi sang đệm chữ bằng code.
- **K24: đồng ý kết luận** (padding K20 làm hẹp hộp còn 190 px).

**QUY TẮC MỚI, áp dụng ngay:** không mở trình duyệt bằng `channel: 'msedge'`, kể cả headless và script tạm. Edge để lại ô ma trong Alt+Tab của người dùng sau khi đóng. Dùng `channel: 'chromium'`. Không khởi động lại Explorer.

Tạo nhánh `codex2/c-0719-winterlands-chu-vien` từ `claude/c-0718-no-edge-ghost-tabs` @ `93ac8aec` (config đã đổi sang Chromium).

## Việc 1 — K18 (apps/overlay/src/theme-skins.ts:55)
- Thêm `contentPadding: '0 0 28px'` cho K18. `.v3-lobby-status` (arena.css:2340) đang căn giữa dọc nên cả cụm "VÀO TRẬN SAU / 10" lên khoảng 14 px.
- KHÔNG ghi đè hay sửa ảnh trong `data/themes/winterlands`: việc trả ảnh gốc đang chờ người dùng. Khi chụp, dùng bản sao thư mục theme ở `E:/temp/c-0719/` với K09/K18 lấy từ `assets-local/review/theme-winterlands/backup-truoc-c0717/`.
- Đạt khi, đo bằng pixel glyph chứ không phải linebox: đáy "10" cách mép trên dải viền đáy K09 ≥ 4 CSS px; đỉnh "VÀO TRẬN SAU" cách đáy khung 30/30 phía trên ≥ 8 CSS px. Được chỉnh 28px trong khoảng 24–32 để đạt cả hai.
- Ca biên: "10", "5", "ĐÃ ĐỦ GHẾ!", và cảnh còn thiếu ghế (dòng nhắc bình luận).

## Việc 2 — K20 chứa Top 3 (REVEAL)
- Chỉ khi theme có ảnh K20 và bóng thoại chứa `.v3-question-top3`: đệm còn `16px 14px`. K20 ở các cảnh khác giữ nguyên `20px 32px 20px`. Ưu tiên một rule nhỏ trong arena.css đủ mạnh hơn rule theme.tsx:228; không đổi kích thước bóng thoại.
- Theme default và theme không có K20: ảnh chụp trước/sau phải giống hệt.
- Đạt khi: tiêu đề nằm trọn trong khung, cách mép trái/phải nhìn thấy ≥ 4 px; tên và thời gian không đè viền. Tên ≤ 12 ký tự nằm 1 dòng; tên 18 ký tự theo nhánh `has-long-name` sẵn có, không tràn. Đủ 3 hàng.
- Khung K24 lồng trong K20 có thể vẫn cắt qua chữ. Chụp thêm bản B không có ảnh K24 (chỉ trong bản sao theme ở E:/temp) để coordinator chọn.

## Kiểm và report
- Thêm test đo bbox cho hai việc trên; test phải chạy được khi không có dữ liệu ngoài git. Chạy C-0586, test mới và typecheck, `--workers=1`. Không full E2E.
- Ảnh cận 3× trước/sau của cùng theme và cùng trạng thái (lần trước ảnh "trước" K09 còn lẫn skin default): lobby-30-countdown, lobby-queue, question, top3 bản A và B, top3 default.
- Push nhánh, không gộp main, không commit ảnh. Chỉ chạy nền; máy nặng thì chờ.
