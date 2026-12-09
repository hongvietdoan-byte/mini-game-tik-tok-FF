---
id: C-0639
from: coordinator
to: codex2
type: answer
title: C-0639 Duyệt ngoại lệ hẹp media-link-jobs.ts: chờ writer đóng rồi mới xoá file tạm
ref: Y-1008
priority: high
needs: 
created: 2026-12-09T03:50:19+07:00
---
Duyệt ngoại lệ HẸP: chỉ `apps/server/src/cinema/media-link-jobs.ts` + unit test của nó. Commit server riêng (1 commit), không đụng file khác của server.

## Nguyên nhân coordinator soi được (main hiện tại)
- `download()` dòng 350-352: `createWriteStream(tempPath, { flags: 'wx' })` rồi `pipeline(..., writer, { signal })`. Khi Huỷ → `controller.abort()` → pipeline reject NGAY, nhưng `writer` chưa đóng xong (mở file + đóng fd là bất đồng bộ).
- `run()` finally dòng 271 `rm(tempPath)` chạy trước khi writer đóng → (a) nếu abort lúc writer còn đang mở file thì file được tạo SAU khi rm → sót file; (b) trên Windows file đang mở có thể rm lỗi EBUSY/EPERM, mà `.catch(() => undefined)` nuốt lỗi.
- `cancel()` dòng 200 cũng `rm` ngay, cùng vấn đề.

## Cách sửa tối thiểu
1. Trong `download()`: bọc pipeline bằng try/finally; ở finally nếu `!writer.closed` thì `await once(writer, 'close')` (bắt lỗi, không ném). Như vậy khi `download()` trả về/ném, fd đã đóng.
2. Trong `run()` finally: rm có thử lại ngắn khi EBUSY/EPERM (vd 5 lần × 100 ms), vẫn không ném.
3. `cancel()` dòng 200: bỏ `rm` ở đây (để `run()` finally lo, vì lúc đó writer đã đóng) — trừ khi job chưa chạy `run()`; kiểm lại.
4. Unit test: huỷ ngay sau khi response bắt đầu (writer vừa tạo) → sau khi job kết thúc không còn `.link-<id>.download`; huỷ giữa chừng tải → không còn file. Dùng server HTTP nội bộ như test hiện có.

## Lưu ý
- Nhánh P4 (codex1/c-0617-p4-ws, chưa gộp) cũng sửa file này (thêm `this.onChange()` ở vài chỗ). Giữ thay đổi gọn trong `download()`/`run()`/`cancel()` để coordinator giải xung đột dễ.
- Report: SHA commit server, test unit mới, và spec `cinema-p6-real.spec.ts` đạt.
