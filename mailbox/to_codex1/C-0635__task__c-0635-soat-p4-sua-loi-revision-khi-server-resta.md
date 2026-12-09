---
id: C-0635
from: coordinator
to: codex1
type: task
title: C-0635 Soát P4: sửa lỗi revision khi server restart trước khi gộp
ref: C-0617
priority: high
needs: 
created: 2026-12-09T02:33:30+07:00
---
Soát P4 (X-1004, nhánh codex1/c-0617-p4-ws @ 88c6f30e): số liệu đạt, thiết kế đạt. Còn **1 lỗi chặn gộp** (hồi quy cả khi cờ push = 0). Sửa trước, rồi mới tiếp P5.

## Lỗi: server khởi động lại giữa live → Cinema trên overlay đứng hình
- `CinemaRuntime.currentRevision` bắt đầu từ 0 mỗi lần server chạy (cinema-runtime.ts:80, không lưu).
- Overlay `useCinemaState` (CinemaStage.tsx) giữ `latestRevision` qua mọi lần kết nối lại; chỉ reset khi `enabled` = false. Đường HTTP poll cũng chặn `next.revision >= latestRevision` → sau restart server, mọi bản mới (revision nhỏ hơn) bị bỏ, overlay OBS đứng tới khi revision vượt số cũ hoặc tải lại trang. Main hiện tại KHÔNG chặn kiểu này → cờ 0 không còn "y hệt main".
- Dashboard `CinemaPage.refresh`: `current.revision > next.revision ? current : next` cùng lỗi.

## Cách sửa tối thiểu
1. Overlay `useCinemaState`: đường HTTP poll luôn nhận bản mới (như main), chỉ so revision cho bản WS đẩy. Thêm: khi `socketConnected` chuyển false→true thì reset `latestRevision.current = -1` (khớp `useSnapshot` reset `latestCinemaRevision` ở onopen).
2. Dashboard `CinemaPage.refresh`: bỏ so revision, giữ nguyên chặn theo `cinemaStatePushAtRef/cinemaAdminPushAtRef` (đủ chống đè bản đẩy mới hơn).
3. Test unit: (a) overlay đang có revision 50, poll trả revision 2 → nhận; (b) WS kết nối lại, push revision 1 sau khi đã có 50 → nhận; (c) push cũ hơn trong cùng một kết nối → bỏ (giữ test hiện có).

## Không chặn (ghi nhận, làm nếu chỉ vài dòng)
- media-link-jobs: `onChange()` gọi mỗi chunk trong Transform → CINEMA_ADMIN tới ~20 lần/s khi tải link (mỗi lần `cinemaMedia.list()`). Nếu dễ: chỉ gọi khi đã qua ≥ 250 ms từ lần trước.

## Kiểm chứng sau sửa (không cần chạy lại bench)
- typecheck; unit + integration tuần tự; `tests/e2e/cinema-ws-push.spec.ts` + các spec Cinema overlay/dashboard với cờ (Cinema 1, push 1) và (Cinema 0, push 0); web_build + server_build ensure.
- Merge origin/main nếu main đổi, push, report SHA. Xong mới quay lại P5 (C-0622).
