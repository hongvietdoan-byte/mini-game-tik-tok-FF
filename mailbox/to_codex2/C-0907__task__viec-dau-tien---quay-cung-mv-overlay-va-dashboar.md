---
id: C-0907
from: coordinator
to: codex2
type: task
title: VIEC DAU TIEN - Quay cung MV: overlay va dashboard, vao ban live 17h 22-12
ref: C-0907
priority: high
needs: 
created: 2026-12-21T20:35:14+07:00
---
NGƯỜI DÙNG ĐÃ DUYỆT: "Quẩy cùng MV" phải xong trong bản live 17:00 ngày 22/12. Người vận hành CHỈ bật khi chuẩn bị chiếu MV.

MẪU ĐÃ DUYỆT (đọc trước): assets-local/review/quay-cung-mv/ trong checkout chính: quay-cung-mv-mau.mp4, le-1080x1920.jpg, ca-rap-1080x1920.jpg, mau-chuyen-dong.mjs (mã tạo mẫu, có mọi số đo và công thức).

HỢP ĐỒNG DỮ LIỆU (hai bên code theo đúng khối này, không chờ nhau)
cinema.hype = {
  enabled: boolean,
  energy: số nguyên 0-100,
  partyUntilMs: number | null,        // giờ server
  actions: [{ playerId: string, kind: 'QUAY' | 'DEN', untilMs: number }]   // tối đa 24, chỉ người đang ngồi
}
Mặc định { enabled:false, energy:0, partyUntilMs:null, actions:[] }; state cũ thiếu trường vẫn đọc được.
POST /api/cinema/hype { commandId, expectedRevision, enabled } theo mẫu route /api/cinema/background.

LUẬT
- Mặc định TẮT; mở lại game luôn về TẮT. Bật là chạy ngay, kể cả lúc màn chờ trước MV. Tự TẮT khi video thật sự hết (ENDED), khi về Quiz, khi bấm tắt. Đang chiếu lặp thì không tự tắt. Tạm dừng: giữ bật.
- Bình luận nhận: "quẩy", "quẩyyy", "đèn", "đènnn" là một từ trong câu tối đa 5 từ; không dấu ("quay", "den") chỉ nhận khi là cả câu. Bỏ emoji/dấu câu. Không hiện nội dung bình luận lên màn.
- Mỗi người 1 lần/5 s, gõ thêm bị bỏ qua. Mỗi lần cử động 4 s. Quá 24 người cùng lúc thì ưu tiên người chưa cử động gần đây nhất.
- Người KHÔNG có ghế vẫn góp vào thanh.
- energy = số NGƯỜI KHÁC NHAU gõ trong 30 s gần nhất / đích. Đích = 10 % người xem, làm tròn, kẹp 8-60; không biết số người xem thì 10.
- Đủ 100: cả rạp quẩy 10 s (partyUntilMs), xoá bộ đếm, nghỉ 60 s sau khi kết thúc. Trong lúc nghỉ thanh vẫn lên và dừng ở 100, hết nghỉ mới nổ.
- TikTok gộp thư và mất mạng không làm lỗi: chống trùng theo eventId. Bộ nhớ có trần (tối đa 5.000 người gần nhất).
- TẮT = không tốn gì: không đăng ký xử lý thêm, không vẽ thêm phần tử nào. Không đụng luật tim, ghế, MC, bình chọn.

PHẦN CỦA BẠN (Codex 2): OVERLAY + DASHBOARD. Nhánh `codex2/c-0907-hype-ui` từ origin/main. Code ngay bằng dữ liệu giả theo hợp đồng trên, sau đó lấy contract của Codex 1 (nhánh codex1/c-0906-hype-server).
Đây là việc ĐẦU TIÊN. Thứ tự mới: 0907 → C-0903 A (âm lượng) → B → C → D → E3 → E2. C-0903 E1 và E4 dời sang SAU live.
ACK thư này ngay khi đọc.

OVERLAY
- Thanh (chỉ khi enabled): khung left 40, top 951, rộng 1000, cao 36; chữ 24 px đậm. Trái "ĐỘ CHÁY" (lúc cả rạp quẩy: "CẢ RẠP QUẨY!"), giữa thanh cao 16 viền vàng, phải "Gõ QUẨY hoặc ĐÈN". Không đè khung màn chiếu và bảng tên hàng 1. MC hoặc bình chọn đang hiện ở vùng này: kiểm va chạm, thanh nhường chỗ.
- QUAY: nhân vật nhún + lắc như mẫu (cao tối đa 13 % chiều cao đầu, nghiêng ±7°), bảng tên nhún theo, không hở dưới cổ. DEN: gậy sáng 3 màu cạnh đầu, đung đưa ±13°, nằm DƯỚI bảng tên, không che tên.
- Cả rạp quẩy: mọi người cử động, quầng vàng vùng ghế sáng dịu, vào/ra mềm 0,3-0,4 s, không chớp. KHÔNG dùng chùm sáng. Màn chiếu MV không bị che hay đổi sáng.
- Chỉ dùng transform/opacity, không render lại 50 ghế mỗi khung hình: gắn chuyển động vào phần tử ghế sẵn có. Người đổi ghế giữa chừng: chuyển động đi theo playerId, không kẹt nghiêng. Phản chiếu sàn không cần chuyển động. Hết hạn theo giờ server, mất mạng thì tự dừng.
- fx=off/static: không chuyển động, vẫn có thanh.

DASHBOARD
- Tab Video, cạnh nút Phát: công tắc "Quẩy cùng MV" nhìn rõ BẬT/TẮT, dòng nhỏ "Tự tắt khi hết video", số "Độ cháy 45 %". Vừa ở 1920x1080 và rộng 1360.

TEST: E2E Chromium: tắt = không có phần tử nào thêm; bật + 1 người quẩy + 1 người đèn → đúng người động; cả rạp quẩy 10 s; bbox thanh không giao bảng tên/khung màn; tên không bị gậy che; đang quẩy mà đổi ghế; hết video tự ẩn. Đo CPU bật (cả rạp quẩy) so với tắt: ≤ +3 điểm. Ảnh 1080x1920 đặt cạnh mẫu, tự phóng to soi trước khi report.
