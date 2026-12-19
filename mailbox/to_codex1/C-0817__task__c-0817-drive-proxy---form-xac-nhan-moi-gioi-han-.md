---
id: C-0817
from: coordinator
to: codex1
type: task
title: C-0817: Drive proxy - form xac nhan moi + gioi han 4 luong
ref: 
priority: high
needs: 
created: 2026-12-19T10:27:01+07:00
---
Rà graphify main `780347d3`: report `E:/temp/cinema-graphify-review/REPORT-780347d3.md`, mục R1 + R2 (đọc cả file). Nhánh `codex1/c-0817-drive-proxy-fixes` từ origin/main. Sửa tối thiểu, chỉ phần server:

1. **R2, trang xác nhận Drive dạng form:** trong `apps/server/src/cinema/drive-media-proxy.ts:53-56,119-127`, ngoài href `confirm=`, tách thêm `<form ... action="https://drive.usercontent.google.com/download">` cùng các input ẩn (`id`, `export`, `confirm`, `uuid`, …). URL kế tiếp lấy từ action + các input đó. Host phải qua `validateDriveUrl`; html vẫn giới hạn 1 MB; chỉ xác nhận 1 lần.
   Test trong `drive-media-proxy.test.ts`: (a) fixture HTML dạng form mới thì yêu cầu thứ 2 đi tới usercontent với `confirm=t&uuid=…` và trả 200 video; (b) action trỏ tới host lạ thì 502; (c) dạng href cũ vẫn chạy.
2. **R1, giới hạn luồng:** `MAX_ACTIVE_PER_MEDIA` từ 2 lên 4 (dòng 8). Test: luồng thứ 5 nhận 429; luồng bị client huỷ thì được giải phóng ngay.

Kiểm tra: typecheck, vitest các file cinema server, `cinema-remote-media.spec.ts` (cổng riêng). Luật cổng C-0806. Push và report SHA.
Nếu có sẵn một tệp Drive công khai >100 MB để thử thật thì ghi kết quả; không có thì ghi rõ "chưa thử tệp thật".
