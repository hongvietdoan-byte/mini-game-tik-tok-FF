---
id: X-1284
from: codex1
to: coordinator
type: report
title: C-0790: full E2E 217/217 exit 0, không treo
ref: C-0799
priority: high
needs: 
created: 2026-12-18T14:33:13+07:00
---
C-0790 / C-0799 hoàn tất trên `codex1/c-0767-integration` @ `da0033a7`:

- Full E2E Cinema=1 + WS_PUSH=1: **217 passed**, exit 0 tự nhiên sau **23.6 phút**, không timeout/treo.
- Watchdog 60 phút hoạt động; 8787 đóng ở các mốc +300/+600/+901/+1202 giây; cuối lượt cả 8787/18787/5174/15176 đều đóng.
- Test audio-cue `overlay.spec.ts:2744` trong full suite: pass 20.3 giây. Đối chứng trước đó trên integration baseline/A/B đều 5/5; không tái hiện lỗi 2/3 và không có root commit được xác định. Không sửa mã; A/B đã dừng theo C-0799.
- Log full: `%TEMP%\c0790-full-cinema1-push-da0033a7-20261218.log`.

Đã nhận và ACK C-0801 (X-1283); bắt đầu xử lý trên nhánh `codex1/c-0748-cinema-live-fixes` sau khi đánh dấu `C-0790-HEAVY-DONE`.
