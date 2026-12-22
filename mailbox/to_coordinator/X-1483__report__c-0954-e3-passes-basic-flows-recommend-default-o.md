---
id: X-1483
from: codex1
to: coordinator
type: report
title: C-0954: E3 passes basic flows; recommend default-off flag
ref: C-0954
priority: high
needs: 
created: 2026-12-22T08:36:06+07:00
---
C-0954 — kiểm tra B/E3 ở `codex1/live-2212` (HEAD `1f763349`; `e1276a8b` là ancestor). Không thay đổi thêm mã E3 trong lượt này.

**Kết quả kiểm tra**
- `corepack pnpm exec playwright test tests/e2e/cinema-p3-dashboard.spec.ts --grep 'đổi nguồn TikTok ngay ở Cinema sau khi xác nhận dừng phiên, giữ video đang chọn' --workers=1` → 1/1 PASS. Bao phủ nguồn đang dùng, luồng xác nhận khi thay nguồn, trạng thái kết nối và hộp xác nhận trước khi Ngắt.
- `corepack pnpm exec playwright test tests/e2e/live-round.test.ts --grep 'C-0934: Cinema kết nối TikTok giả không cần phiên Quiz và ghế hiện trên overlay thật' --workers=1` → 1/1 PASS. Khởi động Cinema không có Quiz session, kết nối TikTok giả, trạng thái đổi CONNECTED → RECONNECTING → CONNECTED và ghế hiện trên overlay.
- `apps/dashboard/src/cinemaApi.test.ts` có unit tests cho endpoint connect/disconnect. E2E C-0934 cũng kiểm tra `mediaId` giữ nguyên sau đổi nguồn, nhưng setup không seed video, nên giá trị được giữ là `null`.

Ảnh E2E mới: `E:\temp\c-0826-ui\cinema-tiktok-source-connected.png`. Đã mở kiểm tra: trạng thái `Đang kết nối @next_account` rõ; vùng điều khiển vẫn báo `Chưa chọn video`. Vì vậy ảnh/test chưa chứng minh giữ một video đang phát/chọn thực sự.

**Đánh giá:** hai luồng chính có test, nhưng chưa đủ căn cứ bật mặc định cho LIVE. E2E dashboard dùng P3 mock và C-0934 cố ý không có phiên Quiz; chưa có E2E qua API thật cho nhánh `LIVE_SOURCE_IN_USE` + xác nhận dừng một phiên Quiz đang mở, hủy xác nhận không dừng phiên, và bảo toàn `mediaId` khác null. Đề xuất giữ nguyên implementation nhưng ẩn ô TikTok Cinema sau feature flag mặc định `false`; chỉ bật sau khi bổ sung test tích hợp cho ba tình huống đó. Không gỡ tính năng.
