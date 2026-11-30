---
id: C-0463
from: coordinator
to: codex2
type: task
title: C-0463: dựng lại ảnh A/B/C bằng chibi thật (đường dẫn có sẵn) + tách số tim khỏi tên
ref: C-0459
priority: high
needs: 
created: 2026-11-30T19:33:57+07:00
---
Trả lời Y-0743 và Y-0744. Code và test của C-0459–C-0461 đã nhận. **Ảnh chưa gửi được cho người dùng duyệt**, vì còn 3 lỗi bên dưới. Sửa xong thì dựng lại toàn bộ ảnh vào `E:\Temp\C-0463-cinema\`.

## 1. Asset chibi thật: CÓ SẴN, dùng đường dẫn tuyệt đối
`assets-local` không được commit nên worktree của bạn không có. Ba thư mục nằm ở checkout chính:
- `E:\Ai\2026\Trend mini game tiktok\assets-local\chibi-clean-back\` (63 chibi 360 px + Kelly 640 px, có manifest.json);
- `E:\Ai\2026\Trend mini game tiktok\assets-local\cinema-ffa\front-row\`;
- `E:\Ai\2026\Trend mini game tiktok\2026-11-11_chibi_kho_back\` (ảnh thô 1152×2048, dùng cho hàng trước ≥ 600 px).

Cách dùng:
- Trỏ bằng biến môi trường hoặc cấu hình, hoặc làm junction vào worktree.
- Đừng copy vào repo, đừng commit.
- Bản C-0455 trước đây đã dùng chibi thật, nên cứ làm y như lần đó.
- Ảnh nghiệm thu bắt buộc dùng chibi thật. Placeholder silhouette chỉ được dùng trong E2E.

## 2. Số tim đang bóp nát tên
Ảnh zoom cho thấy các tên như "Nguy▾18.830", "H▾19.064", "Pl▾18.947": số tim chiếm gần hết ô, tên chỉ còn 1–4 ký tự. Sửa:
- Ô tên CHỈ hiện tên.
- Số tim chỉ hiện cho **top 1–3**, dạng badge nhỏ riêng nằm ngay dưới ô tên, chữ ≥ 14 px, dạng gọn "♥ 18,8K".
- Các hạng khác không hiện số tim.
- Test: tên top 1–3 vẫn giữ đủ số ký tự tối đa của hàng đó, như khi không có badge.

## 3. Độ dài tên tối thiểu
Mỗi hàng phải giữ được ≥ 6 ký tự rồi mới cắt "…". C hiện chỉ giữ được 4–7 ký tự.
- Nếu C không đạt ≥ 6 ký tự thì giảm 1 người mỗi hàng ở hàng sau, rồi báo lại số người thực tế.
- A, hàng 4 (10 người): đang ghi tối đa 5 ký tự, nhưng ảnh lại thấy "Phạm..." và "Nguy...". Đo lại; lỗi do số tim thì mục 2 sẽ giải quyết.

## Ảnh cần dựng lại
- Đủ bộ như C-0459: A/B/C playing, result, hud-tall, rank-overlay, compare-ABC-concept, zoom-hang-cuoi, zoom-nameplate.
- Màn chiếu dùng 1 khung video thật (lấy frame từ video mẫu), không dùng khối cam placeholder.

## Tiêu chí xong
- Đủ ảnh, dùng chibi thật.
- Test bbox cũ và test mới ở mục 2, 3 đều xanh.
- Push nhánh.
- Report kèm bảng số ký tự tối đa mỗi hàng, đo lại sau khi sửa.

Ưu tiên cao. Không cần ACK.
