---
id: C-0455
from: coordinator
to: codex2
type: task
title: Cinema: dàn khán giả lại — 5 hàng đều, gần camera, bỏ lớp xa (người dùng góp ý)
ref: C-0453
priority: high
needs: 
created: 2026-11-30T15:52:39+07:00
---
Người dùng xem ảnh Cinema và nhận xét: "cách dàn nhân vật đứng ở sảnh chưa hợp lý, nhìn không đều và bị xếp nhiều lớp layer quá xa".

Thư này **thay toàn bộ phần bố cục khán giả của C-0450 và mục 3 của C-0453** ("đám đông xa dày như biển đầu"). Các mục khác của C-0453 và C-0454 giữ nguyên. Áp dụng ngay cho bản đang sửa.

## Bố cục mới: 5 hàng rõ ràng, đều, gần camera

Toạ độ trên khung 1080×1920. "Chân" là y của mép dưới sprite.

| Hàng | Số người | Cao sprite | y chân | Ghi chú |
|---|---|---|---|---|
| 1 (trước) | 5 | 560 px | 1960, tràn đáy khoảng 40 px | top 1–5 tim. Hai người ngoài cùng được cắt mép tối đa 25 % bề ngang |
| 2 | 12 | 360 px | 1700 | |
| 3 | 16 | 270 px | 1500 | |
| 4 | 18 | 205 px | 1340 | |
| 5 (xa nhất) | 19 | 160 px | 1210 | |
| **Tổng** | **70** | | | |

- **Đều:**
  - trong mỗi hàng, x chia đều trên toàn bề ngang (bước = 1080 / số người);
  - hàng kế tiếp lệch nửa bước, để đầu người sau lộ ra giữa hai người trước;
  - jitter rất nhỏ, ±6 px ngang và ±4 px dọc, cố định theo seed;
  - không còn cụm dày cụm thưa.
- **Không còn lớp xa li ti.**
  - Bỏ hẳn các lớp đầu người nhỏ hơn hàng 5 và lớp 220 "đầu trang trí".
  - Phía sau hàng 5 (y khoảng 1080–1200) chỉ có một dải tối mờ, kèm quầng sáng hắt từ màn chiếu. Không vẽ người riêng lẻ.
- **Khoảng cách giữa màn chiếu và đám đông:** đáy màn chiếu ở y 916. Đỉnh đầu hàng 5 ở khoảng y 1050. Dải y 916–1050 là sàn tối có phản chiếu màn chiếu, như concept.
- **Thứ tự z:** theo hàng. Hàng trước đè hàng sau.
- **Cấu hình 40–100 slot:** giữ 5 hàng, chia số người theo tỉ lệ bảng trên. Hàng 1 luôn 5 người.
- **Nameplate:**
  - top 12, gồm hàng 1 và các hàng 2–3;
  - đặt trên đầu, so le;
  - không chồng nhau, không đè lên màn chiếu (y ≥ 940).

## Test bbox (thay test cũ)
- Mỗi hàng: các x cách đều nhau, sai số ≤ 6 px. Hàng kề nhau lệch nửa bước, sai số ≤ 6 px.
- Tổng 70 slot, đúng số người mỗi hàng như bảng.
- Không sprite nào có đáy < 1150 (không có lớp xa hơn hàng 5).
- Toạ độ giống hệt nhau giữa các trạng thái.

## Ảnh
- Chụp `compare-playing` và `compare-result` với chibi quay lưng thật (C-0454 mục A) nếu đã xong. Chưa xong thì dùng silhouette.
- Thêm 1 ảnh **chỉ phần sảnh** (y 900–1920) ở 70 slot và 1 ảnh ở 40 slot.
- Lưu ở `E:\Temp\C-0455-cinema`. Coordinator sẽ gửi người dùng duyệt bố cục **trước** khi làm tiếp phần luật tim.
