---
id: C-0957
from: coordinator
to: codex2
type: task
title: Thanh Quay bao NGHI LAY SUC dem nguoc; nhuong may Blender
ref: C-0953
priority: high
needs: 
created: 2026-12-22T08:47:34+07:00
---
Người dùng duyệt, ưu tiên cao: thanh Quẩy phải báo rõ lúc NGHỈ. Hạn code + unit: 10:00; E2E khi Blender tắt (xem cuối thư). Nếu C-0953 đang dở chỉ vì chờ chạy trình duyệt thì làm việc này trước.
Nhánh mới codex2/c-0957-hype-rest từ origin/codex1/live-2212. Codex 1 đang sửa cinema-runtime.ts, CinemaPage.tsx (C-0955/C-0956): KHÔNG đụng hai file đó.

Hiện trạng (đã đọc code): partyCooldownUntilMs chỉ nằm trong memory, không gửi ra ngoài. Lúc nghỉ 60 s thanh vẫn ghi ĐỘ CHÁY, có thể đầy 100 % mà rạp không quẩy. Lỗi kèm theo: CinemaHypeBar chỉ đếm lùi party khi energy === 0; có người gõ trong lúc party thì thanh nhảy sang energy.

1. Contract CinemaHypeStateSchema: thêm `restUntilMs: z.number().int().nonnegative().nullable().default(null)`. Dữ liệu cũ thiếu trường vẫn parse được. Cập nhật các default/fixture cần cho typecheck.
2. packages/cinema-core/src/hype.ts: maybeStartParty đặt state.restUntilMs = memory.partyCooldownUntilMs (hết party + 60 s). prune/tick đưa về null khi now >= restUntilMs. setCinemaHypeEnabled đưa về null cả khi bật và tắt. Luật party, 10 s/60 s/ngưỡng giữ nguyên.
3. Overlay CinemaHypeBar, ba trạng thái tính theo giờ server (Date.now()+clockOffsetMs), KHÔNG dùng hypeNowMs cũ:
   - PARTY (now < partyUntilMs): "CẢ RẠP QUẨY!", thanh LUÔN đếm lùi 100→0 kể cả khi energy > 0.
   - NGHỈ (partyUntilMs ≤ now < restUntilMs): nhãn "NGHỈ LẤY SỨC · 45s", số = ceil(giây còn lại), 60→1. Thanh hồi dần 0→100 theo thời gian nghỉ, màu dịu #8d7a55 → #c9b27a, viền giữ nguyên. Không nhấp nháy.
   - BÌNH THƯỜNG: "ĐỘ CHÁY" + energy như cũ.
   Dòng "Gõ QUẨY hoặc ĐÈN" giữ ở cả ba. aria-label theo trạng thái ("Nghỉ lấy sức, còn 45 giây").
   Bố cục cố định left 40, top 951, 1000×36, chữ 24 px. Số giây dùng tabular-nums, nhãn NGHỈ có bề rộng cố định đủ "60s" để thanh không giật khi 10→9. Thanh còn ≥ 280 px, hở mỗi bên ≥ 16 px, không cắt chữ.
   Timer: PARTY 100 ms như cũ; NGHỈ 1 lần/giây đúng biên giây; BÌNH THƯỜNG không timer. Chỉ render lại thanh, không render lại 50 người.
   Tải lại trang giữa lúc nghỉ vẫn hiện đúng số còn lại. Hype tắt → thanh mất như cũ.
4. Lúc nghỉ, người có ghế gõ quẩy/đèn vẫn có động tác riêng (không đổi).
5. Test unit: restUntilMs đúng lúc bắt đầu party, về null khi hết, reset khi tắt/bật; energy đạt 100 lúc nghỉ → hết nghỉ mới party. Test bar (fake clock): PARTY có energy>0 vẫn đếm lùi; PARTY→NGHỈ 60→…→1→BÌNH THƯỜNG; mount giữa lúc nghỉ. E2E 1 ca + bbox + ảnh phóng 2× của 3 trạng thái ở E:/temp/c-0957/.

BLENDER ĐANG CHẠY (từ 08:37), người dùng yêu cầu nhường máy: KHÔNG playwright, build, bench, full unit khi có blender.exe. Được: sửa code, typecheck, vitest đúng file liên quan (1 worker). Tự kiểm lại mỗi vài phút, Blender tắt thì chạy E2E ngay; mở lại giữa lượt thì dừng sau spec đang chạy.
Báo SHA ngay khi code + unit xong, chưa cần đợi E2E.
