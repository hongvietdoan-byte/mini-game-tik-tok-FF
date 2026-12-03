# BRIEF — Âm thanh màn chờ Cinema (Codex 2, giao SAU khi P1 đã vào main)

Trạng thái: nháp của coordinator 03/12/2026, CHƯA giao. Người dùng chốt nhạc **Disco funk** (Freesound 572781, josefpres, CC0, 120 BPM, WAV 2:08) và muốn **thêm 2 bài để phát chéo**: Aurora Ride (841299, Venus17, CC0, 0:31) và 30-Second Upbeat Loop (725884, circlevalleysounds, CC0, 0:30). **Đã tải và xử lý xong 03/12:** `assets-local/audio/cinema-waiting-1.ogg` (128,0 s), `-2.ogg` (124,9 s), `-3.ogg` (121,9 s), đều khoảng −18 LUFS; gốc ở `assets-local/audio-src/cinema/`, nguồn ghi trong `assets-local/audio/NGUON-AM-THANH.txt`.

## 1. Mục tiêu
Cinema có nhạc chờ trẻ trung; video chiếu thì không có tiếng nào khác đè; nhạc và cue của Quiz không kêu trong Cinema.

## 2. Gốc lỗi đã thấy (chưa nghe thử, đọc code)
`apps/overlay/src/main.tsx:310` dựng `AudioFxLayer` mỗi khi có `snapshot` Quiz, kể cả khi `cinemaRuntime.state?.appMode === 'CINEMA'`. Nhạc Quiz, cue, lớp FX/confetti có thể chạy đè video Cinema. Giọng MC Quiz cũng nằm trong lớp này.

## 3. Làm
1. `main.tsx:310`: chỉ dựng `AudioFxLayer` khi KHÔNG ở Cinema. Unmount đã gọi `engine.destroy()` (cleanup trong `AudioFxLayer.tsx`); chuyển về Quiz thì dựng lại. Không sửa `AudioFxLayer` và `audio-engine.ts` cho việc này.
2. Component mới `apps/overlay/src/cinema/CinemaAudioLayer.tsx`, chỉ chạy ở role `program`:
   - Màn chờ (view IDLE): phát xoay vòng danh sách bài, vào dần 1,5 s tới âm lượng 0,25. Ba file đều dài khoảng 2 phút (bài ngắn đã ghép lặp sẵn): phát 1 lần rồi chuyển chéo 2 s sang bài kế, hết bài 3 quay lại bài 1; không lặp cùng bài 2 lượt liền khi còn bài khác. Danh sách 1 bài thì lặp bài đó; bài lỗi thì bỏ qua.
   - Về IDLE sau khi chiếu: bắt đầu từ bài KẾ, không phát lại bài vừa nghe.
   - Vào PLAYING/POLLC: nhạc tắt dần 1,0 s rồi dừng. Trong lúc chiếu: không nhạc, không hiệu ứng.
   - Về IDLE: phát tiếp, vào dần 1,5 s.
   - Dùng cùng cách lấy URL asset như BGM hiện có (`audio-engine.ts`, `transitionBgm`). Thiếu file → im lặng, 1 cảnh báo, không lỗi màn hình.
   - Trình duyệt chặn autoplay: thử lại khi đổi trạng thái, giống `unlock()`; không hiện nút mới.
   - Chỉ một nguồn phát; chuyển Quiz ↔ Cinema 10 lần không còn nguồn cũ.
3. Dashboard Cinema: "Nhạc chờ" bật/tắt và âm lượng 0–100 (mặc định bật, 25). Thêm vào `CinemaFxSettingsSchema` (`packages/contracts/src/index.ts:1176`) với giá trị mặc định để dữ liệu cũ đọc được.
4. Không xử lý lại file nhạc, không commit âm thanh vào git. Không nạp trước cả 3 bài đã giải mã: chỉ giữ bài đang phát và bài kế.

CHƯA làm: cue bình chọn/kết quả (server mới có `poll.state = 'IDLE'`) và hạ âm khi MC nói (chờ `McLayer`, P3). Nhạc hiệu kết quả lấy từ `kenney-music-jingles` (CC0) khi poll có thật.

## 4. Ca biên
Mở overlay khi đang PLAYING: không được loé nhạc. Tạm dừng video (PAUSED): không nhạc. Mất kết nối server: giữ trạng thái hiện tại. Hai overlay (program + preview): chỉ program kêu. Tắt nhạc giữa lúc vào dần: tắt ngay trong 0,3 s.

## 5. Test
- Unit máy trạng thái nhạc: xoay 3 bài đúng thứ tự, 1 bài hỏng, chỉ còn 1 bài, về IDLE sang bài kế; IDLE→PLAYING→PAUSED→IDLE, bật/tắt, đổi âm lượng, thiếu file.
- E2E: ở CINEMA không có `overlay-audio-runtime`; về QUIZ có lại đúng 1. Quiz E2E cũ 0 fail.
- typecheck, full unit + integration, full E2E 2 lượt, `git diff --check`, bundle `server_build.py ensure` + `web_build.py ensure`.

## 6. Xong khi
Đủ test, worktree sạch, nhánh push, 1 report; coordinator và người dùng nghe thử màn chờ → chiếu → màn chờ trước khi gộp. Nhánh từ `origin/main` sau P1.
