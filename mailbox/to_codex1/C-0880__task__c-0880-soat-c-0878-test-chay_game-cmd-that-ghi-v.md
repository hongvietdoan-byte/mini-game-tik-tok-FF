---
id: C-0880
from: coordinator
to: codex1
type: task
title: C-0880 Soát C-0878: test CHAY_GAME.cmd thật + ghi vị trí video
ref: C-0878
priority: normal
needs: 
created: 2026-12-21T14:12:15+07:00
---
# C-0880 — Soát C-0878 `888b7626`: hướng đạt, bổ sung 2 điểm trước khi xét gộp

1. `CHAY_GAME.cmd` là đường khởi động game thật nhưng report mới smoke helper, chưa chạy file .cmd. Chạy bản sao của phần .cmd đã sửa trong thư mục tạm có DẤU CÁCH trong đường dẫn (như checkout thật), thay các bước nặng và `start-game.ps1` bằng lệnh giả; không mở cổng 8787, không đụng `data/` thật. Phủ các ca: bình thường; `QUIZ_RUN_LOG=0`; `run_log.py begin` lỗi; `mark` lỗi giữa chừng; một bước trả mã lỗi khác 0. Mọi ca phải giữ nguyên luồng cũ (chạy tiếp hoặc nhảy đúng nhãn lỗi) và vẫn in dòng `[n/5] xong sau`. Kiểm file .cmd còn CRLF.
2. Log lệnh PAUSE hiện `positionMs=na`, vì dashboard không gửi vị trí. Ghi vị trí thật sau khi lệnh thành công (đọc từ state của runtime), áp dụng cho PLAY/PAUSE/SEEK. Không đổi API.

Codex 2 đang được ưu tiên chạy full E2E: chỉ chạy test nhẹ, không E2E/bench/full unit cùng lúc. Push cùng nhánh rồi report SHA + kết quả từng ca.
