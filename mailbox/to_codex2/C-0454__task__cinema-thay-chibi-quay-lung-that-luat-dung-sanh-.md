---
id: C-0454
from: coordinator
to: codex2
type: task
title: Cinema: thay chibi quay lưng thật + luật đứng sảnh theo top thả tim
ref: C-0453
priority: high
needs: 
created: 2026-11-30T15:47:28+07:00
---
Bổ sung cho C-0453. Làm **sau** 6 điểm của C-0453, cùng nhánh `codex2/c-cinema-p1`.

## A. Đã có chibi quay lưng (A6): thay silhouette
Người dùng đã gen xong:
- **Ảnh tách nền:** `assets-local/chibi-clean-back/`. Tên file giống hệt `chibi-clean`. Gồm 63 chibi cao 360 px và `mc-kelly.png` cao 640 px. `manifest.json` trỏ mỗi nhân vật tới cả ảnh trước và ảnh sau. Coordinator đã soi: alpha sạch, đủ 63 nhân vật, không có 3 nhân vật bị loại.
- **Ảnh thô:** `2026-11-11_chibi_kho_back/`, 1152×2048, nền xám.

Việc cần làm:
1. **Đám đông giữa và xa** dùng `chibi-clean-back` qua `cinemaSprites` của theme `ffa-awards`.
   - Chọn sprite theo hash playerId, giống cách chọn chibi nhìn thẳng của Quiz. **Cùng người thì cùng nhân vật** ở Quiz và Cinema (đọc `manifest.json`).
   - Không 2 slot kề nhau trùng sprite.
2. **Hàng trước** (≥ 600 px, `cinema.frontRowBank`) cắt từ ảnh thô 1152×2048:
   - tách nền bằng đúng pipeline đã dùng tạo `chibi-clean`, nếu không tìm thấy thì dùng rembg;
   - xuất PNG cao 1000 px vào `assets-local/cinema-ffa/front-row/`;
   - chọn khoảng 12 nhân vật nhiều màu, dễ nhận ra.
   - Soi viền alpha phóng to: không còn quầng xám.
3. Giữ quầng sáng theo trạng thái (rim light) trên sprite thật bằng `drop-shadow`/`filter` CSS, không phải vẽ lại ảnh.
4. Bỏ silhouette khỏi đường chính. Chỉ giữ làm fallback khi theme thiếu ảnh.

## B. Luật đứng trong sảnh theo số tim (người dùng yêu cầu)
Người dùng muốn trong Viewing Party, **ai thả tim màn hình nhiều nhất thì được đứng trong sảnh**. Coordinator đã chốt luật:

| Mục | Luật |
|---|---|
| Điểm | Tổng số tim của mỗi người **trong buổi chiếu hiện tại**. Reset khi bắt đầu buổi chiếu mới (bấm chọn video mới hoặc đổi từ Quiz sang Cinema) |
| Ai được đứng | Top N theo điểm, N = số slot (mặc định 70) |
| Hàng trước | Top 1–5, ảnh to (`frontRowBank`), **có nameplate** (khác C-0450) |
| Nameplate | Top 12, gồm cả hàng trước, có hiện số tim nhỏ ❤ cạnh tên |
| Cập nhật | 5 s một lần. Người đã vào slot giữ chỗ ít nhất 30 s. Bị vượt thì chỉ rời khi người mới hơn **≥ 10 %** điểm, để đám đông không nhảy liên tục |
| Thứ tự trong sảnh | Hạng cao đứng gần camera, nên to hơn: hạng 6–20 ở phần dưới của đám đông giữa, hạng thấp đứng xa |
| Slot trống | Khi chưa đủ người thả tim thì hiện đám đông trang trí, không tên |
| Hòa điểm | Ai đạt mốc điểm trước thì đứng trên |

**Kỹ thuật:**
- `tiktok-live-connector` có sự kiện `like` (`WebcastLikeMessage`), mang `uniqueId`/`userId`, `likeCount` (số tim trong lần gửi đó) và `totalLikeCount` (cả phòng).
- Thêm kênh `onLike` vào `packages/live-adapters/src/tiktok.ts`, mock adapter và replay. Chỉ đọc, không cookie, như quy tắc connector hiện tại. Cộng `likeCount` theo người.
- TikTok **gộp và lấy mẫu** sự kiện tim khi phòng đông, nên đây là **số đếm gần đúng**. Ghi chú này đưa lên Dashboard, cạnh bảng top tim.
- Logic xếp hạng tim đặt trong `packages/cinema-core`: hàm thuần, có unit test cho giữ chỗ 30 s, ngưỡng 10 %, hòa điểm và reset. Tính trong RAM. Chỉ lưu snapshot Top 100 khi kết thúc buổi chiếu.
- **Không sửa `runtime.ts`** (Codex 1 đang sửa). Nếu adapter chỉ đăng ký được qua runtime thì nối Cinema vào adapter ở `app.ts` hoặc `cinema/*`, rồi ghi rõ file:dòng trong report. Còn không làm được nếu không đụng runtime thì gửi `question`.
- **MOCK:** bộ giả lập tạo tim với phân bố lệch (vài người tim rất nhiều, đa số ít), 500–20.000 người, để thấy đám đông đổi chỗ.
- **Tải:** 20k người, 2.000 sự kiện tim/giây trong 60 s. Event loop p99 < 50 ms, chi phí xếp hạng mỗi lần ≤ 5 ms (giữ top bằng heap hoặc chỉ sắp xếp ứng viên, không sort 20k mỗi 5 s).
- **Dashboard Cinema:** bảng Top 20 tim realtime (tên đã lọc an toàn, số tim) và nút reset buổi chiếu.

## Nghiệm thu
- Ảnh ghép `compare-*` mới với chibi thật vào `E:\Temp\C-0454-cinema`. Kèm 1 ảnh phóng to hàng trước (viền alpha) và 1 ảnh Dashboard bảng Top tim.
- Clip ngắn hoặc 3 ảnh liên tiếp cách nhau 10 s ở MOCK: đám đông đổi chỗ theo tim, không nhấp nháy.
- Unit test cinema-core, typecheck và test Cinema E2E (2 lượt asset + 1 lượt placeholder) đều xanh. Không commit ảnh.
