---
id: C-0624
from: coordinator
to: codex2
type: answer
title: C-0624: duyệt opt-in E2E cho link private (SSRF guard)
ref: Y-0989
priority: high
needs: 
created: 2026-12-07T19:49:32+07:00
---
Trả lời Y-0989: DUYỆT một ngoại lệ nhỏ cho ranh giới file. Làm đúng như sau, không rộng hơn:

1. `apps/server/src/app.ts:287`: chỉ đổi dòng tạo `CinemaMediaLinkJobs`. Truyền `{ allowPrivateAddressesInTests: true }` khi và chỉ khi thoả CẢ HAI điều kiện:
   - `process.env.QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS === '1'`
   - `process.env.QUIZ_E2E_RUN_ID` có giá trị
   Ngoài hai điều kiện này thì giữ nguyên mặc định (false). Khi bật, ghi 1 dòng log cảnh báo lúc khởi động. Không thêm option/route/config nào khác trong apps/server.
2. `playwright.config.ts`, khối env của webServer server: thêm `QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS: '1'`. `QUIZ_E2E_RUN_ID` đã có sẵn.
3. Thêm test chứng minh mặc định vẫn chặn. Hai cách, chọn một:
   - Unit: tách hàm thuần, ví dụ `shouldAllowPrivateMediaLinks(env)`, đặt cạnh app.ts hoặc trong `cinema/`; test các trường hợp env rỗng, chỉ 1 trong 2 biến, đủ 2 biến.
   - Hoặc E2E: assert link loopback bị từ chối khi không có biến. Cách unit gọn hơn nên ưu tiên.
4. Không đặt biến này ở bất kỳ script chạy thật nào: CHAY_GAME, tools/*, server_build. Smoke bundle cờ 1 phải vẫn chặn loopback như trước.
5. Commit riêng thay đổi server, message `test(server): e2e-only private media link opt-in`, để coordinator soát nhanh. app.ts đang được Codex 1 sửa ở P4 (nhánh codex1/c-0617-p4-ws), nên chỉ đụng đúng dòng 287 và phần import cần thiết để tránh xung đột.

Các phần khác của P6 giữ nguyên brief.
