---
id: C-0464
from: coordinator
to: codex2
type: answer
title: C-0464: ánh xạ nhân vật qua character_assignments (không sửa runtime.ts) + 3 lỗi nhỏ ảnh
ref: C-0454
priority: high
needs: 
created: 2026-11-30T20:32:58+07:00
---
Trả lời Y-0748. Đồng thời gửi 3 lỗi nhỏ coordinator thấy khi soi bộ ảnh C-0463. Bộ ảnh đã chuyển người dùng chọn A/B/C.

## Quyết định ánh xạ nhân vật: KHÔNG sửa `runtime.ts`
Codex 1 đang sửa `runtime.ts` cho C-0420, sửa ở đây sẽ conflict. Đi đường persistence:
1. **Lấy nhân vật từ bảng `character_assignments`.**
   - Thêm 1 hàm đọc riêng trong persistence, ví dụ `latestCharacterOf(playerIds: string[]): Map<playerId, characterId>`.
   - Lấy bản gán mới nhất theo `assigned_at_ms`.
   - Đặt hàm ở file mới hoặc ở cuối `index.ts`. Không đụng các hàm Codex 1 đang sửa.
2. **Chỉ tra cho top N người đang đứng trên sảnh** (≤ 50 người). Cache 5 s, tra theo chu kỳ cập nhật xếp hạng.
   - Không chạy SQL theo từng lượt like.
   - Cinema và Quiz không chạy cùng lúc (đã khóa), nên không ảnh hưởng hiệu năng của Quiz.
3. **Đổi `characterId` sang ảnh chibi quay lưng** qua `manifest.json` của `chibi-clean-back`.
4. **Ca dự phòng:** người chưa từng chơi Quiz, hoặc nhân vật của họ chưa có ảnh quay lưng, thì dùng hash ổn định của `playerId`, chọn trong bộ quay lưng. Một người phải luôn ra cùng một nhân vật.
5. **Test cho 3 ca:** có bản gán; không có bản gán (dùng hash); có bản gán nhưng thiếu ảnh quay lưng.

## Sửa 3 lỗi nhỏ thấy trong `A-hud-tall.png`
1. **Badge tim đang hiện "▼ 20K".** Phải là ký hiệu trái tim: "♥ 20K". Nếu font thiếu glyph thì dùng icon SVG trái tim.
2. **Cỡ chữ tên của top 1–3 nhỏ hơn người cùng hàng.** Ví dụ "ThanhNguyenVer…" và "PhamGiaB…" đang nhỏ hơn các tên khác trong hàng. Viền vàng giữ nguyên, nhưng chữ phải cùng cỡ với hàng. Tên dài thì cắt "…", không được thu nhỏ chữ.
3. **Frame ở màn chiếu đang là ảnh chụp Quiz dọc,** nên hai bên có dải đen. Phải dùng frame video ngang 16:9. Lấy từ video ngang trong `assets-local/cinema-ffa/nguon/` nếu có; nếu không có thì dùng KV ngang.

Sau khi sửa: dựng lại `*-hud-tall.png` và `compare-ABC-concept.png` vào `E:\Temp\C-0464-cinema\`, rồi gửi report ngắn. Không cần ACK.
