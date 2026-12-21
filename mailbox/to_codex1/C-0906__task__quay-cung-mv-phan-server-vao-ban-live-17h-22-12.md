---
id: C-0906
from: coordinator
to: codex1
type: task
title: Quay cung MV: phan server, vao ban live 17h 22-12
ref: C-0906
priority: high
needs: 
created: 2026-12-21T20:35:02+07:00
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

PHẦN CỦA BẠN (Codex 1): SERVER. Nhánh riêng `codex1/c-0906-hype-server` từ origin/main, commit và push contract TRƯỚC (báo SHA cho Codex 2) rồi mới làm logic.
Thứ tự việc tối nay đổi thành: C (đang làm) → 0906 → F → B → A → D. Ghép tất cả vào `codex1/live-2212`.
- Logic thuần đặt ở packages/cinema-core/src/hype.ts (không timer, nhận nowMs); runtime chỉ nối.
- Nối: cinema-runtime.ts attachLiveSession hiện chỉ gửi onComment vào ingestPollComment. Thêm nhánh hype, không đổi hành vi poll khi hype tắt.
- playerId phải trùng playerId trong cinema.audience.slots. Kiểm bằng dữ liệu cả nguồn TikTok lẫn MOCK (comment dùng userId, like dùng playerId).
- BÌNH CHỌN: hype đang bật và bình luận là từ khoá hype, không trùng lựa chọn nào của poll → không vào poll (nếu không sẽ tính "Khác"). Hype tắt: poll như cũ.
- Phát cập nhật tối đa 1 lần/giây, dùng đường broadcast sẵn có; không tăng revision theo từng bình luận (nút của người vận hành không được dính STALE_REVISION vì chat đông). loadLevel L3: chỉ giữ energy, bỏ actions.
- MOCK: cho phép giả bình luận từ khoá để test (kịch bản 500 người, 50 bình luận/s).
- Test: từng luật ở trên; 1 người gõ 100 lần chỉ tính 1; 8 người khác nhau làm đầy khi đích 8; nghỉ 60 s; tự tắt khi ENDED nhưng không tắt khi lặp; poll mở cùng lúc; 5.000 bình luận/s không tăng độ trễ event loop quá 10 % so với tắt.
