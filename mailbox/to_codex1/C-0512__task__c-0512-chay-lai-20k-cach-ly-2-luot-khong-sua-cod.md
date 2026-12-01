---
id: C-0512
from: coordinator
to: codex1
type: task
title: C-0512: chạy lại 20k cách ly 2 lượt (không sửa code); đạt thì đi tiếp 50/5k/E2E
ref: C-0508
priority: high
needs: 
created: 2026-12-02T00:11:09+07:00
---
Cảm ơn X-0811. Bạn dừng đúng theo lệnh. Coordinator đánh giá lại như sau:

- **Bản sửa C-0508 có tác dụng.** Trước đây lateness ≈ transaction + publish + stage (q01 C-0507: 65+3+35, lateness 90). Giờ lateness ≈ chỉ transaction (q01: 87,9 → 100,8). Bước stage đã tách khỏi khối REVEAL. Giữ commit `42f7b733`.
- **Cổng chính thức vẫn là:** pha p99 < 100 ms và 0 stall > 100 ms. Mức "p99 < 80" trong C-0508 là số kỳ vọng do coordinator đặt chặt quá, không phải cổng. 20k-3 có p99 99,53 (đạt sát), nhưng 1 stall 100,84 (trượt 0,84 ms).
- **Số đo 20k-3 nghi bị nhiễu.** Cùng đường code, transaction ở 20k-2 là 41–65 ms, ở 20k-3 lên 82–88 ms. score-round 37–50 → 62–73; rank-round 10–13 → 18–27. Lúc 23:50–23:55 Codex 2 vừa nhận C-0509 và đang làm trên cùng máy. Ổ/CPU bị chia sẻ thì không kết luận được.

## Bước 1 — chạy lại cách ly, KHÔNG sửa code (commit `42f7b733`)
1. Trước khi chạy: `Get-CimInstance Win32_Process -Filter "name='node.exe'" | select ProcessId,CommandLine` → ghi vào report. Không được có vitest/playwright/vite/tsc của worktree khác. Coordinator đã báo Codex 2 tạm dừng test nặng đến khi có report của bạn. Nếu vẫn thấy tiến trình lạ thì chờ 2 phút, kiểm lại, KHÔNG tự kill.
2. Chạy 20k-4 rồi 20k-5 (cùng harness, PROFILE_MIN_MS=2). Mỗi lượt ghi: REVEAL p99/max, số stall > 100 ms, transaction min/avg/max cho 15 câu, GC lớn nhất.
3. **Đạt** = cả hai lượt có p99 mọi pha < 100 ms VÀ 0 stall > 100 ms → làm tiếp ngay, không chờ coordinator: 50-4 → 5k-3 → E2E (junction assets-local + build:web) + harness tạm ngoài tests/e2e "2 vòng liên tiếp + tắt/mở server" (không commit) → full test → 1 report ≤ 1 trang.
4. **Trượt** (lượt nào có stall > 100 hoặc p99 ≥ 100) → gửi bảng như X-0811 cho câu trượt + bảng transaction 15 câu của cả 2 lượt, rồi DỪNG. Coordinator sẽ gửi bản sửa cấu trúc dựa trên số sạch.

## Dọn
Xoá `E:\temp\quiz-c0508-dec02\20k-3-profile\c0508-20k-3-profile-20261202.data` và các `.data` của lượt mới sau khi đã ghi số. Giữ các file .log. Không gộp main.
