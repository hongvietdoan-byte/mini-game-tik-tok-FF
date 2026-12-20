---
id: C-0853
from: coordinator
to: codex1
type: task
title: C-0853 ổn định 4 test hay trượt + đo CPU ánh sáng B2
ref: C-0853
priority: high
needs: 
created: 2026-12-20T15:16:27+07:00
---
# C-0853 — Codex 1: ổn định 4 test hay trượt + đo lại CPU ánh sáng B2

Nhánh mới `codex1/c-0853-flake-cpu` cắt từ origin/main `39a6f22e`. Chỉ sửa test/harness. Nếu thấy lỗi thật trong code app → DỪNG, gửi note kèm file:dòng, chưa sửa.

## 1. C-0505 — `tests/e2e/cinema-overlay.spec.ts:791` (dim/spill 60 %)
Ở push=0 đôi khi trượt vì chờ trạng thái quá ngắn; UI thật phản hồi 249–663 ms.
- Đổi chờ cố định thành `expect.poll`/`toPass`, timeout 3 000 ms, khoảng 100 ms.
- Ngưỡng màu giữ nguyên.

## 2. C-0571 — `tests/e2e/cinema-mock-likes.spec.ts:158` (đóng băng ghế khi tải nặng)
- Tìm bước nào trượt dưới tải bằng cách chạy 5 lần, ghi log `C-0571 measurement`.
- Nếu do test đo theo giây tường mà server bận → nới bằng cách đo theo mốc server (revision/serverNowMs), KHÔNG nới ngưỡng luật ghế (VIP đổi ≤1/15 s, khán giả xoay 60 s).

## 3. mc-voice-preflight
- Tìm spec bằng grep `voice` trong tests/e2e, chạy riêng 5 lần.
- Nếu trượt do chờ preflight/âm thanh chưa sẵn → chờ theo điều kiện (poll), không sleep cứng.

## 4. Drive `tests/e2e/cinema-dashboard-16x9.spec.ts:14`, :423
- Cổng cố định 18792 bị chồng khi chạy song song, trả 500 kèm ECONNREFUSED.
- Lấy cổng từ cấu hình server E2E chung, giống các spec khác (xem playwright.config.ts). Không hard-code.
- Ghi chú phụ cũ: `apps/dashboard/vite.config.ts:11-12` proxy cứng 8787 trong khi E2E server dùng 18787. Chỉ ghi vào report, KHÔNG sửa trong việc này.

## 5. Đo lại CPU ánh sáng B1/B2 (C-0823)
- Overlay `?role=program` 1080×1920, chromium thật (không headless msedge), cùng bản bundle main.
- So 2 cấu hình: FX bật (mặc định) và FX tắt (cờ hiện có). Mỗi cấu hình 3 lượt × 120 s.
- Ghi CPU tiến trình renderer + GPU, trung bình và p95. Kèm CPU hệ thống chỉ để tham khảo.
- Tiêu chí: FX bật ≤ +3 điểm CPU so với tắt. Vượt thì báo số, không tự sửa.

## Cổng test (luật C-0806)
- Chỉ chặn khi có Blender/OBS/LIVE Studio/HD-Player/Premiere/AfterFX/Resolve/Photoshop đang chạy, hoặc cổng 8787 đang mở. CPU % chỉ ghi lại.
- Kiểm cổng lại giữa các lượt. Phép đo CPU mục 5 PHẢI chạy khi không có phần mềm nặng nào.
- Hiện Premiere đang chạy: làm phần sửa test trước, chạy khi máy rảnh.

## Xong khi
- Mỗi test 1–4 chạy riêng đạt 5/5.
- Full E2E 2 lượt ở push=0 (cấu hình live) không còn trượt 4 test này.
- typecheck đạt.
- Bảng CPU mục 5 có trong report.
- Không commit ảnh/log nặng (để ở E:/temp/c-0853). Push nhánh, report kèm SHA.
