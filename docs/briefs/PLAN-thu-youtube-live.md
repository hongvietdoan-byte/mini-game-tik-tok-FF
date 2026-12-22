# Kế hoạch chạy thử: link YouTube đang live trong khung video Cinema

Trạng thái: người dùng ĐỒNG Ý chạy 23/12/2026; B1, B2 xong. Chỉ chạy trên máy này, không phát lên TikTok, không gộp main.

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

## Kết quả 23/12 (B1, B2)
- **B1, Chromium headless:** 4/4 luồng live dừng với mã 5 sau 44-47 s phát; video thường (Big Buck Bunny) dừng sau 44 s; localhost và youtube-nocookie cũng vậy (49 s). Độ trễ 17-21 s, 0 quảng cáo trong lúc phát.
- **B1, trình duyệt thường (khung trình duyệt của app Claude, navigator.webdriver = false):** 1 luồng live + 1 video thường chạy qua mốc trên, không lỗi.
- **Nghi vấn chính cho lỗi 21/12:** `tools/open-game-windows.ps1` mở cửa sổ program bằng `--remote-debugging-port=0`; Chromium (`content/child/runtime_features.cc`) và MDN ghi cờ này làm `navigator.webdriver = true`. Log 21/12: PLAY 16:41:03, tới 16:42:27 video đã ở trạng thái lỗi. CHƯA chứng minh bằng Edge thật. Cổng gỡ lỗi chỉ dùng để chỉnh cỡ cửa sổ 1080x1920.
- Lần tái hiện 43 s hôm 21/12 cũng dùng trình duyệt tự động nên không chứng minh được lỗi nằm ở YouTube hay ở video.
- **B2, main hiện tại:** 2/2 link live kẹt LOADING, PLAY trả CINEMA_MEDIA_NOT_READY.
- B3 giao Codex 1: C-0994. B4 phải chạy trong trình duyệt thường, không headless.

## Đã chứng minh trên Edge thật (23/12 ~00:35, 2 cửa sổ cùng lúc, 94 s)
| Cửa sổ | navigator.webdriver | Video thường | Luồng live |
|---|---|---|---|
| `--remote-debugging-port=0` (như game) | true | mã 5 sau 55 s phát | mã 5 sau 57 s phát |
| Không có cờ gỡ lỗi | false | chạy hết 94 s | chạy hết 94 s |

## Phương án sửa (chờ người dùng duyệt giao)
1. `tools/open-game-windows.ps1`: bỏ hẳn `--remote-debugging-port` và `--remote-allow-origins` ở cửa sổ program, không điều khiển Edge qua DevTools nữa. Trang program tự gửi innerWidth/innerHeight/devicePixelRatio về máy chủ cục bộ; script đọc số đó và chỉnh cỡ bằng `Resize-ProgramWindow` (Win32) như hiện nay. Không đổi sang số cổng cố định để che cờ.
2. Kiểm: khung vẫn đúng 1080x1920; mở lại khi cửa sổ đang mở không bị nhân đôi; máy chủ chậm; cửa sổ phóng to; test sao lưu còn đạt.
3. Chạy 1 link live + 1 video thường ≥ 10 phút trong cửa sổ mở bằng script mới.
4. Chế độ live: C-0994. Rồi B4 (60 phút, ngắt mạng 3 lần).
