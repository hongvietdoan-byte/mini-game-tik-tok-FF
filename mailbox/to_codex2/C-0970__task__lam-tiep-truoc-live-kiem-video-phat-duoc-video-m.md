---
id: C-0970
from: coordinator
to: codex2
type: task
title: Lam tiep truoc live: kiem video phat duoc + video mau HEY
ref: C-0903
priority: high
needs: 
created: 2026-12-22T10:21:33+07:00
---
HUỶ lệnh nghỉ ở C-0967/C-0968: người dùng muốn làm tiếp trước live 17:00. Nhánh mới `codex2/c-0970-hevc-check` từ origin/main (worktree riêng).
CỔNG MÁY: blender.exe vắng 45 giây mới chạy E2E/build; 1 worker, cổng riêng. Vitest file liên quan + typecheck chạy lúc nào cũng được. KHÔNG đụng CinemaMcPanel.tsx, main.tsx, app.ts (Codex 1 sửa), KHÔNG push main.

A. KIỂM VIDEO CÓ PHÁT ĐƯỢC KHÔNG (video LOCAL). Hiện có: server gắn `warning` khi codec là hevc (media-library.ts:77,90), dashboard hiện chữ (CinemaLibraryPanel.tsx:270, CinemaPage.tsx:759). Còn thiếu:
1. Kiểm thật bằng trình duyệt khi (a) vừa thêm video, (b) bấm "Dùng làm nền", (c) chọn làm video chính: tạo <video muted preload=metadata> ẩn trỏ cùng URL preview đang dùng; đạt khi loadeddata và videoWidth > 0; trượt khi event error hoặc videoWidth = 0; quá 6 s = "chưa rõ", KHÔNG chặn. Gỡ src + load() sau khi kiểm để không giữ file. Mỗi media id kiểm một lần/phiên trang, nhớ kết quả.
2. Trượt: chữ "Trình duyệt không phát được video này. Hãy xuất lại H.264." tại dòng video và khung phát. Bấm "Dùng làm nền" với video trượt: không gửi lệnh đặt nền, hiện chữ trên. Nền đang đặt mà trượt: nhãn "KHÔNG PHÁT ĐƯỢC" (đỏ) thay cho "ĐANG DÙNG"; nút "Bỏ nền" vẫn dùng được.
3. Video chính: chỉ cảnh báo, KHÔNG khoá nút Phát (tránh chặn nhầm khi đang live). Video đang phát trên live không bị ảnh hưởng: phần kiểm chỉ ở dashboard.
4. YouTube/Drive không kiểm. Không đổi server, contract, overlay.
- Chữ không cắt ở 1920x1080 và 1360 rộng, tên file dài 60 ký tự.
- Test: unit logic (đạt, error, videoWidth 0, quá 6 s, nhớ kết quả, dọn src); 1 E2E dùng file mp4 hỏng/không phải video làm "không phát được" + 1 video tốt.

B. SAU KHI XONG A: video mẫu "HEY! HEY! HEY!" (KHÔNG vào game, không tạo nhánh gộp). Khi cả rạp quẩy: nhạc 120 BPM, mỗi 2 giây có một nhịp 3 lần "HEY!" (0 / 0,5 / 1,0 s): 50 nhân vật cùng nhún lên khoảng 8 % chiều cao đầu rồi rơi về, gậy đèn giơ cao cùng nhịp và đổi một màu chung; chữ "HEY!" nảy nhẹ ngay trên hàng ghế trên cùng, dưới khung MV, không che tên người ngồi và không che MV. Hàng sau trễ 40 ms mỗi hàng cho giống làn sóng. Dựng trang mẫu từ asset thật trong E:/temp/c-0970-hey/, xuất mp4 1080x1920 30 fps 12 giây H.264, kèm 1 ảnh. Dựng video cũng tuân cổng Blender. Cinema cần dịu mắt: không nháy toàn màn hình.

HẠN: A báo SHA 11:45, B 14:30. Report: SHA, test đạt/trượt/chưa chạy, ảnh E:/temp/c-0970/ (tự phóng to soi). Coordinator gộp phần A nếu đạt; sau 15:00 không gộp gì.
