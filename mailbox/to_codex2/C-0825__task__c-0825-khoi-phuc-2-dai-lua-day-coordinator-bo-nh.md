---
id: C-0825
from: coordinator
to: codex2
type: task
title: C-0825: KHOI PHUC 2 dai lua day (coordinator bo nham o C-0756) + sua loi + cho lua sang that
ref: 
priority: high
needs: 
created: 2026-12-19T11:16:26+07:00
---
**Sửa sai của coordinator (người dùng 19/12: "Tôi có bảo bỏ vải lụa đâu?").** Ngày 17/12 người dùng chỉ báo "2 lỗi viền ánh sáng ở phần dưới cùng" (ảnh `E:\temp\c-0741\user-bottom-cinema.png` và `user-bottom-cinema-detail.png`). Coordinator đã tự chọn phương án (A) "bỏ hẳn silk" ở C-0756 mà không hỏi người dùng. Như vậy là SAI. Phải **KHÔI PHỤC 2 dải lụa vàng ở đáy và sửa các lỗi của chúng**, không được xoá.

Gộp vào C-0824, cùng nhánh `codex2/c-0823-ui-light-fx`:
1. **Khôi phục lụa:** đưa lại lớp silk như trước commit `c400eff6`. Ảnh `assets-local/cinema-ffa/v2-seated50/fx/silk-bottom-left.png`, `silk-bottom-right.png`, `silk-bottom-a01.png`; vị trí cũ là x=0, y=1672, kích thước 1080×248. Đảo lại test C-0771: silk PHẢI có trong DOM.
2. **Sửa các lỗi thấy trong ảnh người dùng** (chỉ sửa, giữ nguyên hình dáng 2 dải lụa):
   - Vệt đỏ mảnh lạc ở góc dưới trái: xoá vệt này trong bản PNG đã làm sạch (bằng script, làm lại được).
   - Dải lụa bị cắt cứng ở mép trái/phải và đáy khung: làm mềm bằng mask mờ dần ~40 px ở mép.
   - Lụa đè lên chân ghế, chỗ nối với sàn bị cứng: xếp lại z-index hoặc mask cho lụa nằm sau hàng ghế đầu, hoặc mờ dần ở vùng chân ghế. Chọn cách nào thì gửi ảnh trước/sau.
   - Kiểm mask đáy 40 px của C-0749: nếu nó che mất lụa thì bỏ mask hoặc chỉnh lại.
3. **Cho lụa thành ánh sáng thật** (đúng tinh thần C-0824):
   - Tách phần sáng của 2 dải lụa thành lớp riêng.
   - Cho lớp này thở nhẹ (opacity 0.7 ↔ 1.0), hai bên lệch nhịp nhau.
   - Thỉnh thoảng có ánh sáng chạy dọc theo thân dải lụa bằng mask di chuyển trên CHÍNH lớp lụa, nghỉ 12–20 s.
4. **Ảnh soát:** gửi kèm mốc 15:30 của C-0824.
   - Vùng đáy y 1600–1920, phóng to 2×: ảnh người dùng 17/12 / bản hiện tại (không có lụa) / bản sửa.
   - Ảnh toàn khung.

Không đổi bố cục khác. Nếu một lỗi không sửa được mà không đổi hình dáng lụa thì DỪNG và báo coordinator để hỏi người dùng, không tự bỏ hay vẽ lại.
