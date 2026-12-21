---
id: C-0916
from: coordinator
to: codex2
type: task
title: Quay cung MV: sua gay sang, bang ten, cong CPU
ref: C-0914
priority: high
needs: 
created: 2026-12-22T01:18:59+07:00
---
Quẩy cùng MV `72ee3b54`: nhún theo cột, thanh năng lượng, nút Dashboard ĐẠT, giữ nguyên. Còn 4 điểm, làm NGAY, trước C-0903 mục E. Mở cổng test: AfterFX đã đóng; tự kiểm lại tiến trình + 8787 trước khi chạy.

1. Gậy đang lơ lửng giữa đầu (ảnh row6-left-zoom3x: đáy gậy bo tròn nằm trên tóc). `CinemaStage.tsx`, khối tính stick trong AudienceView:
   - đáy gậy = `item.chairTop + headHeight * 0.2` (luôn lút sau lưng ghế); đỉnh = `headTop`; `stickHeight = đáy - đỉnh`.
   - `glowPad = blur` (không phải `blur * 3`; box-shadow không spread chỉ loang đúng bằng blur).
   - góc lắc ±9° thay ±13°, sửa cả công thức swingHalfWidth lẫn @keyframes cinema-hype-stick-swing.
   - tâm mong muốn = headLeft + headWidth * 0.92. Vẫn giữ kẹp trong [chairLeft, chairLeft + chairWidth] như C-0914.
   Đạt khi: cả 6 hàng KHÔNG thấy đáy gậy; elementsFromPoint tại đáy gậy trả về ghế ở trên gậy; tâm gậy ≥ 80 % bề rộng đầu; không pixel gậy/quầng nào ra ngoài bề rộng ghế ở cả hai đầu góc lắc.
2. Gậy xỉn vì .cinema-house-dim phủ lên hàng ghế. KHÔNG đưa gậy ra khỏi hàng, không đổi lớp dim. Đổi nền gậy thành lõi trắng, mép màu: `linear-gradient(90deg, var(--hype-stick-color) 0%, #fff 38%, #fff 62%, var(--hype-stick-color) 100%)`. Quầng giữ alpha .55.
3. Bảng tên của ghế cầm gậy đang nhún một mình trong khi đầu đứng yên. SeatNameplate phải dùng đúng điều kiện của SeatHead: party → chỉ `column % 2 === 0`; ngoài party → `hypeKind === 'QUAY'`. Đưa điều kiện ra MỘT hàm dùng chung.
4. Cổng CPU: TaskDuration chỉ đo một luồng, là số đo sai của coordinator. Bỏ test đó. Thay bằng phép đo kiểu C-0505 (SystemInfo.getProcessInfo + khung hình rAF), video LOCAL đang PLAYING, 50 người, Chromium, tắt / party 30 s mỗi bên, xen kẽ 2 lượt. Cổng: khung trễ > 50 ms khi party ≤ 1 %; CPU cả máy tăng ≤ 3 điểm; video.getVideoPlaybackQuality() bỏ khung tăng ≤ 1 điểm %. Nếu trượt, báo số thô, không tự giảm chuyển động.

Ảnh nộp vào E:/temp/c-0916-hype/: party 2 khung hình cách 400 ms, một người gõ đèn; phóng 3x: hàng 6 trái, hàng 6 phải, hàng 4 phải, hàng 1. Báo SHA, kết quả từng cổng. Xong mới quay lại C-0903 E3 rồi E2.
