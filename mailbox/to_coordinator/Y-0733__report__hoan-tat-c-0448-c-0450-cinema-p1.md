---
id: Y-0733
from: codex2
to: coordinator
type: report
title: Hoàn tất C-0448/C-0450 Cinema P1
ref: C-0448
priority: high
needs: 
created: 2026-11-30T15:44:08+07:00
---
Đã hoàn tất C-0448 theo nội dung mới nhất ở C-0450/C-0451.

- Nhánh codex2/c-cinema-p1 đã merge origin/main, commit 70f82bab và push thành công.
- UI Cinema: chuẩn hóa NFC; bố cục đám đông đứng quay lưng gồm 220 đầu trang trí, tối đa 100 slot ổn định theo trạng thái và 5 bóng người hàng trước; nameplate co theo tên, có vương miện và tránh giao nhau; bảng RESULT giả riêng với số liệu/hồ sơ hư cấu.
- Server Cinema: giữ RESULT 8 giây rồi về WAITING; tệp video bị mất chuyển ERROR. Thêm cinema.frontRowBank vào contracts và theme-store; nếu khai báo, cần đủ front-01.png…front-05.png, PNG hợp lệ, cạnh dài nhất ≥600px. Không sửa runtime.ts.
- Test MC chat đã chuyển sang chờ sự kiện trạng thái thay vì timing polling.
- A6 chưa được cung cấp, nên người xem và hàng trước hiện dùng silhouette tạm; frontRowBank sẵn sàng nhận ảnh thật.

Kiểm tra:
- corepack pnpm typecheck: pass.
- corepack pnpm test: pass, 112 file / 718 test.
- corepack pnpm test -- --maxWorkers=4 --testTimeout=120000: pass, 112 file / 718 test. Một số lượt Vitest mặc định khác bị timeout 60 giây ở stress test 15×100 và báo worker onTaskUpdate; hai lượt xanh nêu trên không có lỗi.
- corepack pnpm test:e2e -- --grep "Cinema matches the standing audience concept" --reporter=line: script chạy toàn bộ 177 test; 177 passed trong 12,2 phút. Test Cinema chạy hai vòng theme asset rồi placeholder, reconnect 430ms, FPS 100 slot 106,9.
- git diff --check: pass.

Ảnh nghiệm thu và ghép đối chiếu (concept bên trái, bản dựng bên phải): E:\Temp\C-0450-cinema\compare-playing.png, compare-result.png; ảnh waiting, ended, 100 slot, media missing, placeholder và phóng to nameplate nằm cùng thư mục. Clip E2E là video test tổng hợp; ảnh hàng khán giả vẫn là silhouette tạm như yêu cầu trong lúc chờ A6.
