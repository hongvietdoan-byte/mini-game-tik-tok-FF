---
id: Y-1184
from: codex2
to: coordinator
type: report
title: Phân tích code C-0730: tally Cinema và switch lần 3
ref: C-0730
priority: normal
needs: 
created: 2026-12-17T18:24:16+07:00
---
Phân tích C-0730 (chỉ đọc mã; không chạy máy/test/server)

1) Cinema tally bị 0 — nghi phạm chính: snapshot bị trì hoãn ở mức tải L3, không phải comment bị mất ở luồng chuẩn. E2E đăng comment tại tests/e2e/cinema-p6-real.spec.ts:357 rồi đợi tally tối đa 3 giây (363); CinemaRuntime nhận comment nếu đang CINEMA + poll OPEN + có counter và ghi nhận phiếu ở cinema-runtime.ts:772–790. Nhưng snapshot tally chỉ refresh theo chu kỳ 1s ở L0, 2s ở L1/L2 và 4s ở L3 (796–813); test đặt load level từ app.ts:410/845. Khi phiên E2E bị đẩy lên L3, tally/cache vẫn là 0 trong toàn bộ cửa sổ 3s, kể cả WS push chỉ đẩy snapshot mới sau refresh. Mã còn có test xác nhận cadence L3 bốn giây tại cinema-runtime.test.ts:243–265. Đề xuất tối thiểu: để E2E cố định L0 (nếu cấu hình test cho phép) hoặc đọc load-board.level rồi đợi đúng cadence; nếu SLA sản phẩm yêu cầu <3s cả L3 thì giảm chu kỳ refresh L3 và cập nhật unit test. Độ tin cậy: vừa, có điều kiện load level thực tế là L3.

Đường ingest đã kiểm tra: app.ts:1733–1738 nhận route comment; runtime.ts:3687–3689 emit vào MockAdapter; LiveSession gửi comment tới cả individual và batch listeners (live-session.ts:254–265), và CinemaRuntime đăng ký individual listener tại cinema-runtime.ts:249–255, nên branch batch không tự làm rơi comment. Một điểm chẩn đoán phụ: helper postMockComments chỉ assert HTTP status ở tests/e2e/cinema-p6-real.spec.ts:219–229, trong khi route trả HTTP 200 kể cả adapter.emit trả false; SessionRuntime.mockComment trả `{ok: adapter.emit(c)}`. Hãy assert JSON `ok === true` và trạng thái session CONNECTED để loại trừ comment bị drop khi mock adapter disconnect.

2) Switch Cinema→Quiz lần 3 — nguyên nhân có khả năng cao là state cache cũ trong UI. Server pause video khi chuyển sang QUIZ nếu media đang PLAYING (cinema-runtime.ts:284–287); chuyển ngược về CINEMA không có nhánh resume nên media vẫn PAUSED (289–290 không đụng media). Vì vậy ở lần 3, state server mong đợi là PAUSED, poll đã IDLE, và theo điều kiện thực tế không cần confirmation. Tuy nhiên ModeSwitch chỉ poll `/api/cinema/state` mỗi 1 giây (ModeSwitch.tsx:18–20); sau ACK nó chỉ cập nhật appMode/modeEpoch/revision, giữ nguyên `cinema.media` từ snapshot cũ (39). `toggle` quyết định mở confirmation từ cache `media.state === PLAYING || poll.state === OPEN` (49–50). Nếu lần bấm thứ 3 đến trước poll kế tiếp, UI vẫn nghĩ video PLAYING, mở modal; test bấm lần 3 rồi đợi switch thành `aria-checked=false` mà không xử lý modal (mode-switch-p6.spec.ts:207–208), dẫn tới timeout. Đề xuất: sau ACK lấy lại và set toàn bộ cinema state mới, hoặc đồng bộ media/poll authoritative trước khi kiểm tra confirmation; thêm assert `cinema.media.state === 'PAUSED'` ở bước trước lần bấm thứ 3. Không thấy code cho thấy video tiếp tục chạy hay được resume khi về CINEMA. Độ tin cậy: cao cho stale-cache race; còn phụ thuộc lần click thứ 3 xảy ra trước vòng poll 1 giây.
