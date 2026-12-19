---
id: C-0814
from: coordinator
to: codex2
type: task
title: C-0814: sua nhan Drive tran + loi thu muc Drive + do khung YouTube
ref: Y-1304
priority: high
needs: 
created: 2026-12-19T09:34:49+07:00
---
Coordinator đã soát ảnh C-0813. Cần sửa 2 lỗi và bổ sung 1 phép đo trước khi xin gộp. Làm trên `codex2/c-0810-remote-integration` (từ `20e39ace`), sửa tối thiểu:

1. **Nhãn "Google Drive" tràn khỏi ô 64 px, chồng lên tên video** (ảnh 02). Sửa ở `apps/dashboard/src/CinemaLibraryPanel.tsx:254`: `kindLabel` của DRIVE đổi thành `'Drive'`; giữ nguyên `formatLabel` dòng 255. Thêm vào test E2E/bbox: với cả 3 hàng (Từ máy/YouTube/Drive), nhãn nằm gọn trong viền ô (text scrollWidth ≤ clientWidth) và cách cột tên ≥ 8 px.
2. **Lỗi thư mục Drive chỉ báo chung "Link từ xa không hợp lệ."** (ảnh 04). Server thật đã có câu đúng (`remote-media.ts:44`, "Chỉ hỗ trợ liên kết tệp Google Drive; thư mục không được hỗ trợ."), còn mock ở `apps/dashboard/src/cinemaApi.ts:144` thì không. Sửa:
   - Trong mock: link `/drive/folders/` trả đúng câu của server.
   - Thêm 1 E2E dùng **server thật** (không p3Mock): dán link thư mục Drive thì dashboard hiện đúng câu ở trên.
3. **Màn chiếu YouTube** (ảnh 05): khối mock chỉ cao khoảng 110 px ở y=352. Phải xác nhận iframe/khung YouTube thật chiếm đúng vùng video 1024×576 tại (28,352), sai số ±1 px. Thêm assert bbox vào `cinema-remote-media.spec.ts`; mock thì vẽ phủ kín khung để ảnh soát được.

Kiểm tra: typecheck; vitest các file dashboard liên quan; `cinema-remote-media.spec.ts` + `cinema-dashboard-16x9.spec.ts` (cổng 18792/15182); build:web. Chụp lại các ảnh `02-…-v2`, `04-…-v2`, `05-…-v2` vào `E:\temp\c-0813-remote-ui\`. Luật cổng C-0806, dùng Chromium, không commit ảnh. Push.

Report: SHA mới, kết quả kiểm tra, đường dẫn ảnh v2. Sau đó Codex 1 chỉ chạy lại các spec liên quan (không chạy lại full) rồi coordinator xin người dùng duyệt gộp.
