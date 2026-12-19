---
id: C-0820
from: coordinator
to: codex1
type: task
title: C-0820: tach video nen khoi video phat - server + contract
ref: 
priority: high
needs: 
created: 2026-12-19T10:58:03+07:00
---
**Việc mới (người dùng chốt 19/12): tách VIDEO NỀN khỏi VIDEO PHÁT.** Hiện cả hai dùng chung một thư viện (`cinema_media`), chỉ phân biệt bằng nút "Đặt làm nền". Hậu quả: "Video kế tiếp" (`cinema-runtime.ts:318-327`, lấy theo `library.list()`) có thể chọn trúng video nền.

Bạn làm phần **server + contract** trên nhánh `codex1/c-0820-background-split` (từ origin/main, sau khi C-0817 xong):
1. **Contract** (`packages/contracts`): `CinemaMediaRecord` thêm `usage: 'PLAYBACK' | 'BACKGROUND'`. Upload (từ máy) và link-tải-về nhận thêm tham số `usage`, mặc định `PLAYBACK`. Remote (YouTube/Drive) luôn là `PLAYBACK`.
2. **Migration** mới: thêm cột `usage TEXT NOT NULL DEFAULT 'PLAYBACK'`. Record đang được lưu ở `cinema_background` thì chuyển thành `BACKGROUND`. Test migration trên DB có sẵn dữ liệu.
3. **Runtime:**
   - SELECT/NEXT/PLAY chỉ nhận `PLAYBACK`. Media `BACKGROUND` thì trả lỗi rõ ràng "Video này thuộc mục video nền".
   - NEXT bỏ qua `BACKGROUND`. Đồng thời sửa lỗi phụ: gặp video LOCAL chưa rõ thời lượng thì nhảy sang video kế tiếp, không đứng yên.
   - `setBackground` chỉ nhận `BACKGROUND` + LOCAL.
   - Xoá video nền đang dùng thì tự bỏ nền (giữ hành vi cũ).
   - Giới hạn 10 GB tính chung cho cả hai loại.
4. **API list**: trả đủ cả hai loại kèm `usage`; dashboard sẽ tự tách.
5. Test: unit cho runtime/library/migration; E2E API cho SELECT nhận `BACKGROUND` → lỗi, và NEXT bỏ qua video nền.

Không làm UI (Codex 2 làm sau). Luật cổng C-0806. Push xong report SHA kèm contract cuối, để Codex 2 dựa vào làm UI.
