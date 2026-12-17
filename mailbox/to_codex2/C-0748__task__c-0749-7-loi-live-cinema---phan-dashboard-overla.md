---
id: C-0748
from: coordinator
to: codex2
type: task
title: C-0749: 7 lỗi live Cinema - phần dashboard/overlay (nút Xoá, phát ngay sau tải, đèn phòng)
ref: 
priority: high
needs: 
created: 2026-12-17T21:08:35+07:00
---
Người dùng live Cinema tối 17/12 và báo 7 lỗi (ảnh `E:\temp\c-0748\5.png…11.webp`). **Đang live: code trong worktree riêng, unit + typecheck được; E2E/chụp ảnh chỉ khi 8787 trống ≥30 phút.** Codex 1 làm phía server/core (C-0748: PLAY sau ENDED, route DELETE media, giới hạn 10 GB, ngưỡng "Phòng đang đông"). Bạn làm UI dashboard + overlay, nhánh mới `codex2/c-0749-cinema-dashboard-fixes`.

1. **Thư viện video (`apps/dashboard/src/CinemaLibraryPanel.tsx`):**
   - Mỗi dòng video thêm nút **Xoá** (hỏi xác nhận; ẩn/khoá khi video đang phát), gọi `DELETE /api/cinema/media/:id` do Codex 1 thêm.
   - Video vừa tải xong: nếu đang được chọn thì "Phát ngay" phải chạy được ngay, không cần bấm lại "Đang chọn" (phối hợp kết luận lỗi 2 của Codex 1).
   - Đổi chữ giới hạn thành 10 GB theo hằng số Codex 1.
2. **Ánh sáng + đèn phòng (overlay):** gộp vào C-0741 — chế độ đèn (Tự động/Thủ công/Tắt đèn, Độ tối, Lấp lánh) hiện không thấy tác dụng trên màn; tìm gốc phía overlay và sửa, cùng 2 dải sáng đáy và đề xuất ánh sáng chuyển động mềm.
3. Ưu tiên: (1) trước, rồi (2), rồi C-0742 bỏ bảng kết quả giả + đề xuất video nền lặp.
Report: SHA + mỗi mục gốc/sửa/test. Không gộp main.
