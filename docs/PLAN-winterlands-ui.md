# Plan sửa giao diện Winterlands (Quiz) — TẠM HOÃN

**Trạng thái 23/12 22:40:** người dùng đã duyệt HƯỚNG SỬA, yêu cầu lưu lại, chưa làm; ưu tiên Cinema trước. Chỉ mở lại khi người dùng nói. Không chọn theme Winterlands trong game trước khi xong toàn bộ plan này.

## Nguồn mẫu
- Ảnh trước/sau 3 cảnh, cách dựng: `assets-local/review/winterlands-2312/` (ngoài git; `sosanh-*.png`, `sau-*.png`, `dung-mau.py`, `chay-mau.sh`).
- Số đo để code theo: `docs/briefs/winterlands-ui-mau.css`. Đây là CSS thử nghiệm chèn đè, KHÔNG chép thẳng: đưa vào `apps/overlay/src/theme-skins.ts` / `theme.tsx` theo từng ô và chỉ có tác dụng khi theme có ảnh tương ứng.

## Nguyên nhân gốc
1. Ảnh hàng Top 10 (K05–K08) cao 33 px nhưng lòng chỉ 16 px, chữ 22 px đè viền.
2. Ảnh K10, K12, K21 dính nền xám quanh khung.
3. Viền, bóng, mũi tên của theme mặc định (`box-shadow`, `::before`, `::after`) còn chồng lên ảnh khung.
4. Khung câu hỏi và đáp án rộng hơn lòng ảnh khung bảng (K09), nên đè viền.
5. Tên khán giả đặt trên đầu (cao hơn chỗ ngồi 118 px); ghế sofa I10 cao nên tên hàng sau đè đúng ghế hàng trước, đọc nhầm người.
6. Lớp ghế vẽ sau lớp người, nên người bị ghế che.

## Việc phải làm
| # | Việc | Xong khi |
|---|---|---|
| 1 | Ghế: lưng ghế sau người, đệm trước người; ghế 1,3 × 1,6; người hạ 12 px | Ảnh giống mẫu, 30 ghế và ghế trống |
| 2 | Tên về ghế của chính người đó | Test: tên theo `data-slot-id` nằm trong khung ghế cùng slot, đủ 30/30 |
| 3 | Top 10: dải nền, tiêu đề giữa, điểm 17 px | Không chữ nào ra ngoài hàng |
| 4 | Bảng câu hỏi, đáp án, nhãn, đồng hồ | Khung con nằm trong lòng K09; chữ không bị cắt chân |
| 5 | MC, bong bóng, Top 3, Ngai vàng, nhãn sự kiện, sảnh | Chữ cách viền ≥ 8 px |
| 6 | Bỏ viền/bóng/mũi tên theme cũ; làm mờ mép trên sàn | Không còn nét tím/đen lạ |
| 7 | Dựng mẫu các màn CHƯA soát: chiến thắng, BXH toàn màn, nghỉ giữa trận, câu hỏi dài, đáp án dài, ghế thiếu, tên 18 ký tự | Người dùng duyệt ảnh |
| 8 | Theme mặc định không đổi điểm ảnh nào | So ảnh trước/sau bằng nhau |

Thứ tự: 7 (mẫu) → người dùng duyệt → 1–6 → 8 → ảnh thật đủ màn → xin gộp → xin bật theme.

## Liên quan
- Plan theme chung hai chế độ: nhánh `claude/ra-soat-theme-chung-953d64`, `docs/PLAN-THI-CONG-theme.md` (10 đợt, chưa duyệt, cũng hoãn). Đợt 0 phải thay bằng plan này; thiết kế Winterlands đã có, không vẽ lại từ đầu.
- Google Sheet nạp câu hỏi Quiz (C-1053): tạm dừng, giữ nhánh.
