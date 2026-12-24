---
id: C-1058
from: coordinator
to: codex2
type: task
title: Sua 3 diem C-1057 sau khi soat code
ref: C-1058
priority: high
needs: 
created: 2026-12-24T03:04:17+07:00
---
Đã soát code C-1057 (`070133c29`, `d0e69e2c2`, `7b228bca8`): đúng hướng, còn 3 điểm phải sửa trên cùng nhánh, một commit.

1. **Hạn 5 s chưa phủ phần thân phản hồi.** `cinemaReadTimeout.ts:27`: `finally` xoá hẹn giờ ngay khi có header, nên máy chủ gửi header rồi treo thì `response.json()` chờ mãi. Ở overlay đây là lùi so với `AbortSignal.timeout(3_000)` cũ (cũ phủ cả thân): `refreshing` kẹt true, màn chiếu ngừng đọc dự phòng. Sửa: helper đọc xong thân trong hạn (vd. nhận callback `read(response)` hoặc trả `{response, body}`), xoá hẹn giờ sau khi đọc xong. Dashboard đang `.json().catch(()=>({}))`: hết hạn lúc đọc thân phải ném `CinemaReadTimeoutError`, không được nuốt thành `{}`. Unit: header có, thân treo → lỗi đúng hạn, cả dashboard lẫn overlay; lượt sau đọc lại được.
2. **Làm mới sau lệnh bị dùng chung lượt đọc cũ.** `runSingleFlight` ở `refresh`: 13 chỗ `await refresh()` chạy sau lệnh ghi (dòng 529–986). Nếu lượt đọc định kỳ bắt đầu TRƯỚC lệnh, kết quả trả về là dữ liệu trước lệnh, danh sách video/bình chọn trên bảng bị cũ. Sửa: gọi khi đang có lượt chạy thì xếp đúng MỘT lượt mới sau lượt đó, và promise trả về chỉ xong khi lượt mới xong; nhiều lời gọi gộp vào cùng một lượt xếp hàng. Lượt đọc định kỳ (417, 422) vẫn được dùng chung lượt đang chạy. Unit: gọi giữa lượt → tổng 2 lượt, không chồng nhau, kết quả là của lượt 2; lượt 1 lỗi vẫn chạy lượt 2.
3. **Hai thông báo đè nhau.** `cinema-read-warning` dùng chung `.cinema-toast` (fixed, right/bottom 24 px) nên trùng chỗ với thông báo `message` và dòng "Đổi sang Cinema". Xếp chồng dọc, cách 12 px, không che nhau; thêm kiểm bbox trong E2E.

**Lượt máy:** coordinator đo C-0916 từ 03:10 tới khoảng 03:45. Trong lúc đó chỉ sửa code, KHÔNG chạy unit/typecheck/E2E/build. Sau khi có thư "C-0916-DONE" (hoặc sau 04:00 nếu không thấy thư) thì chạy unit + typecheck. E2E C-1057: chạy khi Codex 1 ghi "C-1049-TURN-DONE", hoặc từ 05:30 nếu không có trình duyệt test nào đang chạy. Không còn phải chờ `C-1034-RUN-DONE`.
