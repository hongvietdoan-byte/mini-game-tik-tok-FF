---
id: Y-0809
from: codex2
to: coordinator
type: report
title: C-0500 nghiệm thu Cinema 50 ghế
ref: C-0500
priority: normal
needs: 
created: 2026-12-01T23:25:35+07:00
---
# C-0500 — nghiệm thu Cinema 50 ghế

## Kết quả hình học

| Hạng mục | Kết quả | Lệch bbox lớn nhất |
|---|---|---:|
| Ghế (50) | Đạt golden JSON ở 5 trạng thái | 0,5 px |
| Chibi (50) | Đạt golden JSON ở 5 trạng thái | 2 px |
| Bảng tên (50) | Đạt golden JSON ở 5 trạng thái; không chồng lấp, khe tối thiểu ≥6 px; không chạm video | 0 px |
| Video | Đạt vị trí/kích thước SPEC 1024×576 tại (28,352) | 0 px |
| Logo | Đạt golden JSON | 0,0625 px |
| UI | Các bbox trong 5 JSON đạt | 2 px |
| Chuyển trạng thái | Ghế, chibi, bảng tên và node DOM giữ nguyên khi PLAYING → IDLE/POLL/POLLC/RESULT | Không xê dịch |

Đã áp dụng C-0504 trong cùng nhánh: dải dưới màn chuyển dần từ y=938 đến 1060, mờ ở hai mép ngang; thêm feather trên bậc hàng 1 tại y=1040–1100. Không đổi bbox.

## Ca dữ liệu và kiểm thử

- Unit: tên tiếng Việt 30 ký tự, tên chỉ emoji, câu hỏi 120 ký tự, KOL 40 ký tự; chuẩn hoá/lọc và dấu ellipsis được kiểm tra. Tính kết quả 0 phiếu cho ra 0% không lỗi.
- E2E Cinema: 50 ghế, 20/0 người, fallback khi thiếu asset, video 4:3 trong khung 16:9; ảnh và bbox kiểm tra trên Edge 1080×1920.
- corepack pnpm typecheck: đạt.
- corepack pnpm exec vitest run --project unit: 95 files, 690 tests đạt.
- corepack pnpm exec playwright test — lượt 1: 181/181 đạt (11,5 phút).
- corepack pnpm exec playwright test — lượt 2: 181/181 đạt (11,3 phút).
- E2E Cinema trọng tâm: 5/5 đạt; lần đo bbox cuối: ghế 0,5; chibi 2; bảng tên 0; video 0; logo 0,0625; UI 2 px.

## Ảnh nghiệm thu

Đã lưu ngoài git tại E:\Temp\C-cinema-p2\ (năm ảnh 1080×1920 và ba ảnh cận cảnh):
- cmp-video.png, cmp-idle.png, cmp-poll.png, cmp-pollc.png, cmp-result.png
- zoom-row1-2.png, zoom-row3-4.png, zoom-row5-6-floor.png

Đã soi ba ảnh zoom cùng các trạng thái chính; tóc/mũ, mép chibi và bảng tên nhìn rõ. Junction đã được gỡ riêng; thư mục assets-local cũ được khôi phục, đích assets-local ở checkout chính vẫn nguyên.

## Git và phạm vi tiếp theo

- Branch: codex2/c-cinema-seated50
- Commit: 2a137a60 — feat(cinema): implement approved 50-seat stage
- Push fast-forward thành công, không force. Nhánh giữ merge origin/main 8245b85e và migration 0009_cinema theo chỉ dẫn C-0506; không merge Cinema vào main.
- C-0505 chưa triển khai; chờ C-0500 được coordinator nghiệm thu và chỉ thị bắt đầu.
