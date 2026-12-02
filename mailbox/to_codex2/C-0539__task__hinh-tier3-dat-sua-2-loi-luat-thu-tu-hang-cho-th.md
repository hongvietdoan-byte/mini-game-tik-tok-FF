---
id: C-0539
from: coordinator
to: codex2
type: task
title: Hình tier3 ĐẠT; sửa 2 lỗi luật: thứ tự hàng chờ theo điểm, VIP >10 phút chọn người lâu nhất
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T11:54:01+07:00
---
Cảm ơn Y-0839 (`ccb2c160`).

**Hình ảnh ĐẠT.** Coordinator đã so `tier3-render.png` với mẫu theo từng dải hàng 1–3 / 4–5 / 6: 50 bảng tên lệch ≤ 3 px theo viền, tên khán giả đủ chữ, Top 3 đúng ghế. Không cần sửa phần hình.

Soát code `packages/cinema-core/src/index.ts` thấy 2 lỗi luật. Sửa đúng như dưới, không mở rộng:

## Lỗi 1 — hàng chờ "chưa từng ngồi" đang ưu tiên thời điểm đạt mốc thay vì điểm (dòng 618 và 631)
`betterScoreValues(..., 'qualified')` (dòng 404-409) so `qualifiedAtMs` TRƯỚC điểm. Như vậy người đạt mốc sớm rồi ngừng bấm vẫn luôn được ngồi trước người đang bấm tiếp, trong khi người dùng chốt (C-0527 mục C) là ưu tiên người đang bấm tiếp. Đúng spec: **điểm hiện tại cao hơn đi trước; chỉ khi điểm bằng nhau mới xét ai đạt mốc trước**.
```ts
// betterScoreValues: bỏ nhánh so qualifiedAtMs đứng trước điểm
if (aScore !== bScore) return aScore > bScore;
if (order === 'qualified') {
  const aQ = a.qualifiedAtMs ?? a.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER;
  const bQ = b.qualifiedAtMs ?? b.firstReachedAtMs ?? Number.MAX_SAFE_INTEGER;
  if (aQ !== bQ) return aQ < bQ;
}
// …phần 'seated' và firstReachedAtMs giữ nguyên
```
Sửa test dòng 256 thành: hai người chưa từng ngồi, A đạt mốc trước nhưng điểm thấp hơn, B đạt mốc sau nhưng điểm cao hơn → kỳ vọng B ngồi trước A. Thêm 1 ca điểm bằng nhau → người đạt mốc trước ngồi trước. "Chưa từng ngồi" vẫn đứng trước "đã ngồi" (giữ nguyên).

## Lỗi 2 — VIP ngồi quá 10 phút: đang chọn người MỚI nhất thay vì người ngồi LÂU nhất (dòng 658-659)
`.sort((a, b) => (b.vipSince…) - (a.vipSince…))` xếp giảm dần theo `vipSinceMs`, tức người vào VIP gần đây nhất đứng đầu. Spec C-0528 mục 3 là "người lâu nhất trước". Đổi thành:
```ts
.sort((a, b) => (a.seat.vipSinceMs ?? a.seat.assignedAtMs) - (b.seat.vipSinceMs ?? b.seat.assignedAtMs))
```
Thêm test: 3 VIP lần lượt ngồi 12, 15, 20 phút, có 1 ứng viên bằng điểm → người 20 phút bị thay trước.

## Sau khi sửa
- Chạy lại unit cinema-core + server cinema (không chạy full).
- Commit + push.
- Report ngắn: commit + 2 test mới.
- Full unit/E2E vẫn chờ theo C-0537.
