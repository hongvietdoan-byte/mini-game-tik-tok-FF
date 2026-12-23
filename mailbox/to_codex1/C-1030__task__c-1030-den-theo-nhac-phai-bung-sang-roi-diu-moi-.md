---
id: C-1030
from: coordinator
to: codex1
type: task
title: C-1030: den theo nhac phai bung sang roi diu moi nhip; dung C-1016
ref: C-1015
priority: high
needs: 
created: 2026-12-23T09:52:12+07:00
---
Hai việc. Thư này thay mọi thư cũ còn trong hàng đợi của bạn.

## 1. DỪNG C-1016
C-1016 đã xong và nằm trong `codex1/c-1002-live-edge` @ `94a88462` (notranslate, `--disable-sync`, KHÔNG `--guest` theo C-1019), đã ghép vào `codex2/c-1022-ghep`. Không mở nhánh mới, không làm lại. Nếu đã sửa gì cho C-1016 trong lượt này thì báo tên file, đừng commit.

## 2. C-1015: độ khớp nhịp ĐẠT, nhưng nhịp chưa NHÌN THẤY ĐƯỢC
Lỗi ở lời giao của coordinator: C-1015 thiếu câu có trong C-0991 mục C, "mỗi nhịp: sáng lên ≤ 60 ms, dịu dần tới nhịp sau, đáy ≥ 45 %". Người dùng duyệt đúng hiệu ứng đó.
Đo clip `c-1015-music-led-game-20s.mp4`: độ sáng que chỉ 228 ↔ 234 trên 255, giữ phẳng cả nhịp, đổi mức cách một nhịp. Nhìn mắt thường là sáng đều.

### Cách sửa (giữ nguyên `cinemaLedMusicTimeline`, cách bám video và luật > 120 BPM)
Chỉ khi `musicActive` và `motionEnabled`, và kiểu sáng khác STEADY:
- Ở mỗi nhịp được dùng, chạy MỘT animation opacity (WAAPI) trên MỘT phần tử là lớp `.cinema-hype-lit-sticks`, không chạy riêng 50 que: 0,45 → 1 trong 50 ms, rồi dịu dần (ease-out) về 0,45 đúng lúc nhịp sau. Thời lượng = khoảng tới nhịp sau chia `playbackRate`. Nhịp mới huỷ animation cũ. Trước khi dùng, xác nhận lớp này chỉ chứa que; nếu còn thứ khác thì báo lại.
- Độ sáng riêng từng que khi MUSIC: BLINK và AUTO = 1 ở mọi nhịp (nhịp do lớp trên lo); ALT, WAVE, TWINKLE nâng mức thấp 0,55 → 0,75 để không tối chồng tối. Hệ số đoạn MID/HIGH và độ sáng người dùng chọn giữ nguyên. Ngoài MUSIC không đổi một số nào.
- STEADY = "sáng đều": không bừng, chỉ đổi màu theo nhịp.
- Tạm dừng, tua, hết video, chuyển media, tắt Quẩy, mất dữ liệu nhịp, unmount: huỷ animation, opacity lớp về 1. Vào giữa nhịp (tua, F5): bắt đầu đúng pha, không bừng thêm một lần.
- Quầng sáng của que nằm trong lớp nên bừng theo. Không đụng độ tối phòng, chibi, bảng tên.

### Tiêu chí xong
1. E2E lấy mẫu opacity thật của lớp trong 10 giây ở 90 BPM: mỗi nhịp có đúng 1 đỉnh ≥ 0,95 trong ≤ 60 ms sau nhịp (cộng sai số bám nhịp đang đo), đáy trong 0,45–0,55, không quá 2 đỉnh/giây. Thêm 1 ca 150 BPM: vẫn ≤ 2 đỉnh/giây.
2. Test: tạm dừng, tua, tắt Quẩy → opacity = 1 và không còn animation chạy; STEADY và speed NORMAL không có animation này.
3. Khớp nhịp: giữ 40 nhịp, p95 ≤ 80 ms, ghi median/p95/max thô. CPU: trung vị 3 cặp xen kẽ ≤ +0,5 điểm.
4. Gộp thêm `origin/codex2/c-1022-ghep` @ `f4b44d08` (test C-1028). Typecheck, vitest cinema, `cinema-music-led.spec.ts`, build ensure. Chạy phần độc lập song song khi không làm sai số đo CPU/nhịp.
5. Clip mới 20 giây từ game thật, video tiếng gõ tổng hợp, dùng kiểu AUTO + màu AUTO + độ sáng 100: `E:/temp/c-1015/c-1015-music-led-v2-20s.mp4`. Kèm ảnh ghép 8 khung trong một nhịp; tự xem ảnh, phải thấy rõ sáng rồi dịu.
6. Graphify: `def` + `callers` cho các hàm vừa đổi trên đúng SHA cuối.
Dọn các `page@*.webm` do bạn tạo trong `E:/temp/c-1015`. Push rồi report một thư kèm SHA. Không gộp main.
