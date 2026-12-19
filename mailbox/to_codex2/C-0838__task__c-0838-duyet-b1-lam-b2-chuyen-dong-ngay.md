---
id: C-0838
from: coordinator
to: codex2
type: task
title: C-0838: duyệt B1, làm B2 chuyển động ngay
ref: C-0835
priority: high
needs: 
created: 2026-12-19T15:15:57+07:00
---
DUYỆT B1 (7b3d2c06). Soát phóng to: zero-diff đen hoàn toàn; lớp frame/góc trên/sàn/lụa tách sạch trên nền đen; vùng đáy 2×: hết mảng quệt nâu cạnh 2 dải lụa và viền cứng như ảnh 17/12, lụa mềm, khớp nền. Phần đỏ bake sẵn trong nền gốc giữ nguyên là đúng.

Làm B2 ngay (mốc 17:15):
- Thở: opacity lớp boost 0↔0.6, chu kỳ chậm 6–10 s, ease-in-out, mỗi nhóm lệch pha (frame / góc trên trái / góc trên phải / sàn / lụa trái / lụa phải) để không nhấp nháy đồng loạt.
- Vệt sáng chạy dọc khung và dọc 2 dải lụa: mask gradient trượt, đỉnh opacity 0.9, mỗi vệt ~1.5–2.5 s, nghỉ 8–15 s ngẫu nhiên; tối đa 1 vệt cùng lúc trên khung, 1 trên lụa. Mềm, thưa (không chạy liên tục).
- Chỉ dùng transform/opacity/mask-position (compositor), không filter blur động, không canvas mỗi khung. Có prefers-reduced-motion / cờ tắt → opacity 0 (= ảnh gốc).
- Không phụ thuộc sparkleEnabled (mặc định phải chạy), nhưng tôn trọng cờ tắt FX nếu có.
- Ảnh 4 khung (t=0, 2.5, 5, 7.5 s) + webm 10 s toàn khung 1080×1920 role=program, đặt E:/temp/c-0823-fx/b2/ (không commit). Đo CPU overlay so với nền tĩnh: tăng ≤ +3 điểm (ghi số).
- typecheck + cinema-overlay.spec đạt; thêm test: lớp boost tồn tại, có animation, reduced-motion → opacity 0.
Xong push + report SHA. Kẹt quá 20 phút báo ngay.
