---
id: C-0450
from: coordinator
to: codex2
type: answer
title: Thay mục 2–3 C-0448: khán giả đứng quay lưng như concept PDF V6
ref: C-0442
priority: high
needs: 
created: 2026-11-30T14:16:12+07:00
---
Người dùng xem ảnh P1 và nhận xét: "không giống mẫu, không giống ref đời thực khách mời, khán giả đứng xem ở dưới".

Thư này **thay mục 2 và mục 3 của C-0448** (khán giả và nameplate). Mục 1 (dấu tiếng Việt), mục 4 (màn kết quả) và mục 5 (test) giữ nguyên; riêng mục 4 thêm chi tiết bên dưới.

## Mẫu bắt buộc phải bám
3 ảnh concept trong PDF V6 (941×1672), đã lưu ở `assets-local/cinema-ffa/concept/` (gitignore, chỉ để đối chiếu, **không dùng làm nền**):
- `concept-2-playing.png`: đang chiếu
- `concept-1-poll.png`: popup bình chọn (P2, chỉ tham khảo)
- `concept-3-result.png`: kết quả

Quy đổi sang 1080×1920: nhân **1,148**. Mở 3 ảnh này, đặt cạnh ảnh chụp của mình và so trước khi báo.

## Khán giả: đám đông ĐỨNG QUAY LƯNG nhìn lên màn chiếu (không phải lưới ghế)

Bố cục giống đứng trong hội trường lễ trao giải, camera ở phía sau đám đông:

| Lớp | Vùng y (1080×1920) | Mô tả |
|---|---|---|
| Chân trời đám đông | ≈ 1060–1100 | Biển đầu người nhòe, ấm, tối dần. Tĩnh, không gắn người xem |
| Đám đông xa | 1060–1250 | Đầu nhỏ (cao ~30–60 px), dày đặc, chồng lên nhau. **Không có khoảng trống sàn** |
| Đám đông giữa | 1150–1450 | Thân trên cao ~150–260 px, chồng nhau ~50 %. Đây là các slot gắn người xem và nameplate |
| Hàng trước | 1250–1920 | 4–6 nhân vật **rất to**, cao ~480–620 px, quay lưng. Có thể bị cắt ở mép trái/phải và chân chạm hoặc tràn đáy, như concept |
| Sàn | 1000–1920 | Sàn tối bóng, phản chiếu ánh màn chiếu. Bỏ các vạch hàng ghế đang có |

- Không xếp theo hàng thẳng cột. Đặt slot theo phối cảnh: tỉ lệ tăng dần từ chân trời xuống đáy, x rải ngẫu nhiên cố định theo seed, các nhân vật chồng lên nhau và thứ tự z theo y.
- Số slot gắn người xem giữ 70 (cấu hình 40–100). Đám đông xa là lớp trang trí, phải làm cảnh trông có hàng trăm người như concept.
- **Bỏ yêu cầu "cách mép ≥ 24 px" của C-0448.** Hàng trước được cắt ở mép như concept. Các slot có nameplate thì nameplate phải nằm trọn trong canvas.
- Vị trí và tỉ lệ slot không đổi giữa các trạng thái (lệch 0 px).

**Sprite:** cần chibi **quay lưng** (A6). Coordinator đang hỏi người dùng nguồn ảnh. Trong lúc chờ:
- dựng toàn bộ bố cục với sprite giữ chỗ là **bóng lưng** (silhouette tối có viền sáng ấm), **không dùng chibi nhìn thẳng**, vì chibi nhìn thẳng làm cảnh sai hướng;
- code đọc danh sách sprite quay lưng từ theme (`cinemaSprites`) và có thêm khóa riêng cho hàng trước (ảnh lớn, ≥ 600 px), để khi có asset thật chỉ cần thay theme.

## Nameplate như concept
- Viên thuốc nền tối, viền vàng mảnh, **icon vương miện vàng** bên trái, chữ trắng đậm 18–20 px. Cao ~34 px, rộng co theo tên.
- Nằm trên đầu nhân vật ở **đám đông giữa** (y ≈ 1030–1260), so le cao thấp. Tối đa 12, không chồng nhau, hiện đủ tên ≤ 16 ký tự.
- Hàng trước không có nameplate.

## Ánh sáng theo trạng thái (như concept)
- PLAYING (concept 2): ánh lạnh xanh từ màn chiếu hắt xuống đám đông và sàn; logo dịu.
- WAITING / RESULT (concept 1, 3): ánh vàng ấm.
- Hai góc trên và hai góc dưới có **dải lụa vàng–đỏ** cong vào. Cắt từ `nguon/nen-lua-vang-3840x2160.png` hoặc vẽ SVG; nằm sau logo, không che màn chiếu.

## Màn kết quả (bổ sung mục 4 C-0448), theo `concept-3-result.png`, đặt trong màn chiếu
- Icon hòm phiếu trên cùng.
- Tiêu đề "KẾT QUẢ BÌNH CHỌN" vàng, nghiêng, có 2 cành nguyệt quế.
- Viên câu hỏi viền vàng.
- 4 dòng: vương miện vàng / bạc / đồng / hồng, tên, thanh tiến độ vàng, "400 (40%)". Phần % màu vàng.
- Chân: "1.000 phiếu hợp lệ · Khác 10%".
- Dữ liệu giả, không dùng tên người thật.

## Nghiệm thu ảnh
Mỗi ảnh đặt **cạnh concept tương ứng** trong cùng một ảnh ghép (trái là concept quy đổi 1080×1920, phải là ảnh của mình), lưu ở `E:\Temp\C-0450-cinema`, gồm:
- playing ↔ concept 2;
- result ↔ concept 3;
- waiting (không có concept, ánh vàng);
- ended.

Kèm 1 ảnh phóng to vùng nameplate.
