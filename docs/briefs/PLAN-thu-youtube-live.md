# Kế hoạch chạy thử: link YouTube đang live trong khung video Cinema

Trạng thái: CHỜ người dùng đồng ý chạy (23/12/2026). Chỉ chạy trên máy này, không phát lên TikTok, không gộp main.

## Vướng mắc đọc được từ code main (chưa chạy)
1. `CinemaYoutubePlayer.tsx` `reportReady`: bỏ thời lượng > 12 giờ. Với luồng live, `getDuration()` là thời gian từ lúc bắt đầu phát, nên kênh 24/7 kẹt ở LOADING.
2. `sync` mỗi 250 ms tua về vị trí máy chủ (bắt đầu từ 0) khi lệch > 750 ms: live bị kéo về đầu chương trình, hoặc tua liên tục gây khựng.
3. `cinema-runtime.ts:700` hẹn giờ kết thúc theo thời lượng lúc nạp: live bị coi là hết video và về màn chờ.
4. Lỗi mã 5 thử lại bằng `loadVideoById(id, vị trí)`: với live phải nạp lại ở mép live.

## Link thử
4 luồng công khai, cho phép nhúng: tin tức 24/7 có đồng hồ trên hình; nhạc 24/7; một chương trình bắt đầu < 12 giờ; một luồng độ trễ thấp. Ghi loại luồng và id, không tải video về.

## Các bước
- **B1. Ngoài game (không sửa code), 4 luồng × 5 phút:** trang trống + trình phát YouTube, Chromium. Đạt nếu nhúng được, có hình trong 10 s. Ghi mã lỗi, số lần khựng, độ trễ (so đồng hồ trên hình với giờ máy), quảng cáo.
- **B2. Bản game hiện tại, bản sao DB, cổng 18899, 2 luồng × 3 phút:** xác nhận 4 vướng mắc trên.
- **B3. Bản thử (nhánh riêng):** chế độ "đang live": không đồng bộ vị trí, không hẹn giờ kết thúc, không tua; trễ hơn 20 s so với mép live thì nhảy tới; lỗi thì nạp lại ở mép live sau 2, 5, 10 s rồi mỗi 15 s; trong lúc đó chiếu video nền.
- **B4. Chạy bền 60 phút** với luồng tốt nhất + 50 người, có quẩy. Ngắt mạng của trang thử (Playwright offline) 5 s, 20 s, 60 s.

## Tiêu chí đạt (B4)
Tự nối lại 3/3 lần, trong ≤ 15 s sau khi có mạng; không lần nào về màn chờ sai; khựng ≤ 2 lần/giờ ngoài lúc ngắt mạng; trễ ≤ 30 s; tiếng và âm lượng chỉnh được; CPU ≤ mức chiếu video YouTube thường + 1 điểm.
Không đạt → YouTube chỉ làm dự phòng, chuyển sang thử máy chủ trung chuyển.

Cổng máy C-0806; B1 và B4 chạy khi codex2 không đo CPU.
