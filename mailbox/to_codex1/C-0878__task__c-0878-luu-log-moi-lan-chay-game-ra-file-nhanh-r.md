---
id: C-0878
from: coordinator
to: codex1
type: task
title: C-0878 Lưu log mỗi lần chạy game ra file (nhánh riêng)
ref: C-0876
priority: high
needs: 
created: 2026-12-21T11:44:28+07:00
---
# C-0878 — Lưu log mỗi lần chạy game ra file để truy lỗi sau live

Report X-1390 đạt. Nó lộ ra lỗ hổng thật: source-run chỉ in ra cửa sổ console, đóng cửa sổ là mất, nên không truy được lỗi, thời gian khởi động hay lệnh phát video.

Nhánh: `codex1/c-0878-run-log` cắt từ `origin/main`, worktree riêng. Không gộp main, không đụng checkout chính. KHÔNG sửa file Codex 2 đang làm (`apps/overlay/src/cinema/*`, `apps/dashboard/src/Cinema*`, `apps/dashboard/src/cinema*`).

## Yêu cầu
1. Mỗi lần server chạy từ `CHAY_GAME*.cmd` ghi một file `data/logs/run-YYYYMMDD-HHmmss.log` (theo `QUIZ_DATA_DIR`), mỗi dòng có giờ địa phương + mức (INFO/WARN/ERROR). Kiểm chắc thư mục này nằm trong gitignore.
2. Nội dung:
   - toàn bộ `console.log/warn/error` của server, kèm stack khi có Error; `uncaughtException`/`unhandledRejection` được ghi rồi GIỮ NGUYÊN hành vi thoát/không thoát như hiện nay;
   - mốc khởi động: thời gian từng bước 1/5–4/5 của `CHAY_GAME.cmd`, lúc tiến trình server bắt đầu, lúc cổng 8787 sẵn sàng;
   - lệnh Cinema: đổi chế độ, SELECT/PLAY/PAUSE/SEEK/NEXT, mở/đóng poll: loại lệnh, vị trí ms, kết quả ok hoặc mã lỗi;
   - TikTok: chuyển trạng thái kết nối/mất/nối lại, không ghi nội dung sự kiện.
3. TUYỆT ĐỐI KHÔNG ghi: admin token, cookie, key, URL có query, tên/ID/bình luận người xem, tên kênh. Dòng console sẵn có nào chứa các thứ đó (ví dụ `audience.ts:259,715,726` có `playerId`) phải được che trong file log.
4. An toàn live trước hết:
   - ghi bất đồng bộ, có hàng đợi giới hạn; đầy thì bỏ dòng và ghi số dòng đã bỏ, không chặn event loop;
   - lỗi ghi file (hết ổ, không có quyền) chỉ cảnh báo 1 lần rồi tắt log, game chạy bình thường;
   - tối đa 20 MB mỗi file, chỉ giữ 20 file `run-*.log` mới nhất; không đụng file khác;
   - `QUIZ_RUN_LOG=0` tắt hẳn. Cửa sổ console vẫn in như cũ.
5. Không thêm dependency, không đổi API/DB/UI.

## Test
- Unit: định dạng, che dữ liệu cấm, xoay file, hàng đợi đầy, thư mục không ghi được, cờ tắt.
- Smoke bundle: `node apps/server/dist/main.js` với DB tạm + cổng khác 8787 → có mốc sẵn sàng, có dòng lệnh Cinema, grep không thấy token. Dọn thư mục tạm sau khi xong.
- typecheck + unit nối tiếp. Codex 2 đang được ưu tiên chạy E2E: KHÔNG chạy E2E/bench cùng lúc; hỏi coordinator trước khi cần E2E.
- Push sớm. Report: SHA, file, kết quả test, một đoạn log mẫu đã che.
