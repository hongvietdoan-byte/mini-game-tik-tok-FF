---
id: C-0821
from: coordinator
to: codex1
type: task
title: C-0821: toi uu Cinema cho live toi nay (A4, A7, bo tran 10 GB local) - moc 16:30
ref: 
priority: high
needs: 
created: 2026-12-19T11:02:40+07:00
---
**Mục tiêu: TỐI NAY người dùng live test Cinema.** Mốc cứng: 16:30 tất cả nhánh phải xong và đã push, để coordinator gom vào integration và chạy full E2E. Việc nào trễ hoặc còn rủi ro thì để lại sau buổi live (an toàn live trước hết).

Thứ tự việc của Codex 1: **C-0820 (tách video nền, đang làm) → C-0821 (dưới đây)**. Nếu tới 14:30 C-0820 chưa xong server + test thì báo ngay, coordinator sẽ quyết định có đưa vào tối nay hay không.

**C-0821, nhánh `codex1/c-0821-cinema-perf` từ origin/main.** Sửa tối thiểu, mỗi mục một commit riêng:
1. **A4, gửi thừa snapshot Quiz** (`apps/server/src/app.ts:636-646`, `pushCinemaSnapshots`): khi `change` là `'likes'` hoặc `'state'` thì chỉ gọi `pushAppState()` + `cinemaWsPublisher.publish(change)`, KHÔNG gửi `STATE_SNAPSHOT`/`ADMIN_SNAPSHOT` của Quiz. `'all'` và mọi lời gọi không truyền `change` giữ nguyên.
   Test: ở chế độ Cinema, bơm tim 5 s thì số `STATE_SNAPSHOT` gửi tới overlay WS bằng 0. Ở chế độ Quiz, không có gì thay đổi (chạy lại `overlay.spec`, `dashboard.test`).
2. **A7, server tự biết video hết:** trong `cinema-runtime.ts`, khi PLAY/SEEK/RESUME thì `this.schedule()` một lần `reconcileMediaFile()` + broadcast đúng thời điểm `startsAt + duration − position` (+50 ms). Huỷ khi PAUSE/SEEK/CLEAR/SELECT/NEXT/`dispose`.
   Test: không có GET `/state` nào mà vẫn chuyển ENDED và bật đèn RESULT đúng giờ (sai số ±200 ms). Mục này cần có để Codex 2 giảm nhịp hỏi trạng thái của overlay (A5).
3. **Bỏ trần 10 GB cho mỗi video từ máy** (người dùng hỏi 19/12: video phát từ máy local thì sao lại bị giới hạn). Ở upload LOCAL (`media-library.ts:203-217`) bỏ trần `MAX_CINEMA_MEDIA_BYTES`, CHỈ giữ kiểm dung lượng trống của ổ (`ensureFreeSpace` / `writableLimit`) và báo lỗi rõ khi thiếu chỗ.
   - Link-tải-về (`media-link-jobs.ts:292`) và proxy Drive (`drive-media-proxy.ts:134`): giữ giới hạn hiện có để chống tải về vô hạn.
   - Contract: đổi tên hoặc tách hằng số cho rõ nghĩa (ví dụ `MAX_REMOTE_DOWNLOAD_BYTES`), đồng thời báo Codex 2 sửa chữ "tối đa 10 GB" trên dashboard thành "tối đa theo dung lượng ổ trống".
   - Test: upload 12 GB giả lập (stream, không ghi thật quá dung lượng) khi ổ đủ chỗ thì nhận; ổ thiếu chỗ thì trả 507.

Kiểm tra: typecheck, vitest server cinema + các file bị ảnh hưởng, `cinema-*.spec.ts` (cổng riêng). Luật cổng C-0806. Push xong report SHA từng mục.
