---
id: C-0741
from: coordinator
to: codex2
type: task
title: C-0742: sau video hiện bảng kết quả GIẢ 8 s - sửa CinemaStage:459 + đề xuất video nền lặp
ref: 
priority: high
needs: 
created: 2026-12-17T20:33:05+07:00
---
**Đang live — chỉ sửa trong worktree riêng, không chạy gì tới 8787, test nặng để sau live.** Ảnh người dùng: `E:\temp\c-0741\user-fake-result.webp`.

Lỗi: phát video xong, màn chiếu hiện "KẾT QUẢ BÌNH CHỌN – Bạn là fan của KOL nào? AS Mobile 400 / Bác Gấu 250…" — dữ liệu GIẢ, người dùng không hề tạo poll.
Gốc (coordinator đã soi):
- `apps/server/src/cinema/cinema-runtime.ts:352` video ENDED → `resultLightingUntilMs = now + 8_000`; dòng 518–519 trả `lighting = 'RESULT'` 8 giây.
- `apps/overlay/src/cinema/CinemaStage.tsx:459` `lighting === 'RESULT' ? 'RESULT'` → viewState RESULT dù poll không ở RESULT; dòng 254–257 khi không có poll thật thì lấy `CINEMA_COPY.resultRows` (cinemaText.ts:52–57, dữ liệu mẫu).

## Bước 1 — sửa tối thiểu (làm luôn)
- CinemaStage.tsx:459: `lighting === 'RESULT'` KHÔNG được ra viewState 'RESULT' nữa → coi như 'IDLE' (màn chờ). Giữ ánh đèn nếu `houseLights` cần, nhưng màn chiếu không hiện bảng kết quả.
- Dữ liệu mẫu `CINEMA_COPY.resultRows` chỉ được dùng khi xem trước bằng `?phase=RESULT`; ngoài ra không bao giờ hiện.
- Unit test: state media ENDED + lighting RESULT + poll IDLE → không có `cinema-screen-result`; poll RESULT thật → hiện số thật.
- Commit trên nhánh mới `codex2/c-0742-bo-ket-qua-gia`, push. Chạy unit + typecheck (nhẹ). E2E Cinema để sau live.

## Bước 2 — đề xuất (chưa làm): video nền lặp mặc định
Người dùng muốn: khi không phát video nào (chờ, sau khi video hết), màn chiếu tự phát 1 video nền lặp (muted) do họ chọn. Đề xuất: chọn video nền ở đâu trên dashboard (thư viện media sẵn có), lưu ở đâu, overlay phát/lặp/dừng khi có video chính, ảnh hưởng CPU. Liệt kê file sẽ sửa. Gửi cùng report C-0741 nếu kịp.
