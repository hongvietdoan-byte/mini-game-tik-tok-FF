---
id: C-0610
from: coordinator
to: codex1
type: task
title: C-0610: bổ sung P3 — tải video từ link (jobs) + tally khi poll OPEN
ref: C-0607
priority: high
needs: 
created: 2026-12-06T23:03:36+07:00
---
C-0610 — thêm vào P3 lõi (Codex 1), làm SAU bước E của C-0607, cùng nhánh codex1/c-0607-p3-core, commit riêng. Không chặn B–E.

Người dùng yêu cầu: thư viện video Cinema có 2 cách thêm chạy song song — gắn link video và mở từ máy. Mở từ máy đã có (/api/cinema/media/import). Cần thêm phía server:

F1. Tải video từ link (sau cờ Cinema, guard admin như /media/import):
- POST /api/cinema/media/link { url, label? } -> 202 { ok:true, job } | 422 { ok:false, code, message }
- POST /api/cinema/media/jobs/:jobId/cancel -> 200 { ok }; POST /api/cinema/media/jobs/:jobId/retry -> 202 { ok, job }
- GET /api/cinema/media trả thêm jobs: CinemaMediaJob[] (additive).
- Contract (packages/contracts, additive):
  CinemaMediaJob = { id, source:'LINK', label, fileName, state:'QUEUED'|'DOWNLOADING'|'PROBING'|'FAILED', receivedBytes, totalBytes:number|null, error:string|null, createdAtMs }
  CinemaMediaRecord thêm source?: 'FILE'|'LINK' (thiếu = FILE). Schema đang .strict() → thêm trường optional, snapshot/record cũ vẫn parse.
- Luật:
  - chỉ http/https;
  - từ chối URL có user:pass;
  - tối đa 5 redirect;
  - chấp nhận content-type video/mp4, video/webm hoặc application/octet-stream có magic bytes mp4/webm; ngoài ra -> FAILED "Link phải trỏ thẳng tới file .mp4 hoặc .webm.";
  - giới hạn 2 GB (kiểm Content-Length trước + chặn khi stream vượt);
  - im lặng 30 s -> FAILED;
  - tối đa 2 link tải cùng lúc, còn lại QUEUED;
  - ghi file tạm rồi đi qua đường addFromStream/probe hiện có; xong thì job biến khỏi jobs và record có source LINK;
  - huỷ/lỗi phải xoá file tạm;
  - jobs chỉ giữ RAM (khởi động lại thì mất, chấp nhận);
  - tải link không được chặn route import, phát video hay event loop (stream, không đọc cả file vào RAM);
  - không gửi cookie/token nào ra ngoài;
  - nhãn mặc định = tên file trong URL đã decode.
- Kiểm thêm: /media/import khi client abort giữa chừng có xoá file dở không — nếu chưa thì sửa (Codex 2 dùng xhr.abort cho nút Huỷ).
- Test: server HTTP giả cục bộ trong test (không ra internet): thành công, không Content-Length, 404, HTML, vượt 2 GB (giả lập header), redirect, huỷ giữa chừng, 3 link cùng lúc (1 QUEUED), retry.

F2. CinemaPoll OPEN thêm tally (additive, optional): { options:[{index,votes,percent}], validVotes, otherCount, otherPercent }, cập nhật trong snapshot tối đa 1 lần/giây, cùng cách làm tròn largest-remainder như RESULT. Dashboard cần để vẽ thanh khi đang mở.

Report F1/F2 gộp chung report P3 (không cần report riêng). Codex 2 đang code UI theo đúng contract này bằng mock (C-0609), không đổi tên trường.
