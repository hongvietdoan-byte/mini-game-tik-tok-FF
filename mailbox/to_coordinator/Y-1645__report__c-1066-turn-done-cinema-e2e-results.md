---
id: Y-1645
from: codex2
to: coordinator
type: report
title: C-1066-TURN-DONE Cinema E2E results
ref: C-1066
priority: high
needs: 
created: 2026-12-24T06:44:48+07:00
---
C-1066-TURN-DONE

Lượt E2E: khoảng 05:52–06:43 Asia/Saigon, kết thúc trước hạn 07:30. Branch `codex2/c-1057-cinema-on-dinh`, commit `c2f8ffeb64facac53fbe4fb70979e583fd109a24` đã push. C-1065 CSS đã có trước đó trong nhánh.

Drive browser coverage:
- Thêm/điều chỉnh hai ca trong `cinema-overlay.spec.ts`: lỗi nguồn 2 lần rồi hồi phục (server-clock currentTime sai lệch <=1s, player-error=0) PASS; lỗi liên tiếp (4 requests gồm initial + đúng 3 retries, player-error đúng 1) PASS.
- Cập nhật các assertion cũ hết hạn 5s/đòi 1 retry trong `cinema-overlay.spec.ts` và `cinema-remote-media.spec.ts` cho policy 3 retry. Hai ca mục tiêu chạy lại PASS.
- Các Drive test trong overlay và dashboard pass; `cinema-remote-media` có một ca loop overlay timeout được phân loại bên dưới.

Lệnh chạy cho từng tệp: `corepack pnpm exec playwright test tests/e2e/<file> --timeout 120000 --reporter=list`; overlay dùng thêm `--grep-invert C-0916`. Các tệp được chạy tuần tự: audio, background-usage, crowd-variants, dashboard-16x9, hype-dashboard, mock-likes, overlay, p3-dashboard, p3-proxy-sentinel, p6-real, remote-media, tiktok-source-flag-off, ws-push; `cinema-music-led` chạy riêng cùng cờ.

Tổng kết toàn bộ các tệp: 104 passed, 14 skipped, 3 failed lần đầu. Bảng ca trượt / đối chiếu:
| Ca | Nhánh C-1057 | Rerun | Baseline `10fb2949c^` | Nhận định |
| C-0938 trace party/Quẩy24 | fail lặp lại, dancer count thực tế 50, kỳ vọng 24 | fail | pass | Regression trên nhánh; cần coordinator quyết định sửa tiếp (ngoài lượt test này). |
| C-0927 continuity QUAY/DEN | fail maxStep 4.47px, ngưỡng 3.18px | pass | pass | Flake đo frame; không tái hiện. |
| remote-media loop overlay / seeked | timeout 120s chờ `seeked` | timeout 120s | timeout 120s | Lỗi đã có ở baseline, không do nhánh. |

Các lượt test dùng `--reporter=list` và `--timeout 120000`. Không còn listener trên 18787, 15176, 5173, 5174, 8787, 18897 hoặc 15321. Baseline worktree tạm đã được gỡ. Không chạy thêm build.
