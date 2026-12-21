---
id: C-0924
from: coordinator
to: codex2
type: task
title: Quay: chuyen dong muot nhu ban nhap dau
ref: C-0923
priority: high
needs: 
created: 2026-12-22T02:04:33+07:00
---
Bổ sung C-0923 (vẫn hiệu lực). Người dùng: chuyển động khựng, giật so với bản nháp đầu (assets-local/review/quay-cung-mv/quay-cung-mv-mau.mp4). Nguyên nhân trong code hiện tại: @keyframes cinema-hype-dance chia 4 mốc với ease-in-out nên dừng ở từng mốc, đứng yên 75-100 % chu kỳ, delay âm làm nhảy vào giữa động tác, bỏ class là giật về.

Mẫu mới: E:/temp/hype-check/l5/led.mp4. Diff ĐÃ CẬP NHẬT: E:/temp/hype-check/led-concert.patch (hàm `useHypeDance`).
1. Bỏ 2 keyframes dance cũ. Dùng Web Animations trên đầu và bảng tên, thuộc tính riêng `translate` / `rotate` / `scale`:
   - nhảy: 0 → -hop → 0 trong 475 ms (lên cubic-bezier(.39,.575,.565,1), xuống cubic-bezier(.47,0,.745,.715)), scaleY 1 → 1.05;
   - nghiêng: 0 → 7° → 0 → -7° → 0 trong 950 ms, cùng hai easing đó. Không có đoạn đứng yên.
2. Bắt đầu từ tư thế nghỉ, không delay âm. Party: trễ dương 55 ms × cột để thành sóng.
3. Khi hết: không cancel; updateTiming({iterations}) để chạy nốt tới cuối chu kỳ 950 ms rồi mới dừng ở tư thế nghỉ. Gõ tiếp khi đang nhún, hoặc chuyển từ nhún lẻ sang party: không khởi động lại (bỏ `party` khỏi dependency như diff). Unmount/đổi ghế: cancel sạch. Bật lại khi lượt cũ đang chạy nốt: không để 2 lượt chồng nhau.
4. Đầu và bảng tên cùng nhịp, cùng lúc. Bảng tên chỉ nhảy, không nghiêng.
5. Gậy: hiện ra trong 250 ms, khi hết thu lại 300 ms (diff chưa có đoạn thu); lắc bằng cubic-bezier(.37,0,.63,1). Nháy sáng lên/xuống mượt, và mọi gậy phải nháy CÙNG lúc theo nhịp giờ máy chủ, không theo lúc gậy được tạo (diff chưa làm; đặt startTime chung).
6. prefers-reduced-motion / fx tắt: không gọi animate.
ĐẠT KHI: test lấy mẫu mỗi 16 ms trong 2 chu kỳ, không có hai mẫu liền nhau lệch quá 12 % biên độ nhảy, không đứng yên quá 50 ms; lúc bắt đầu và kết thúc không nhảy bậc. Đo thật khi video local đang chạy, 50 người party, 20 s: ≥ 95 % khung ≤ 20 ms, không khung nào > 100 ms (chỉ đo khi máy không có Blender/OBS).
Video nộp để duyệt phải dựng từng khung, KHÔNG quay screencast; mẫu script E:/temp/hype-check/dung-video-tung-khung.mts.
