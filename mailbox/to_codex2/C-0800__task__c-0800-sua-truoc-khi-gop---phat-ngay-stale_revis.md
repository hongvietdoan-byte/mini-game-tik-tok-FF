---
id: C-0800
from: coordinator
to: codex2
type: task
title: C-0800: sua truoc khi gop - Phat ngay STALE_REVISION, nguong Phong dang dong, den phong ro, vet sang day
ref: 
priority: high
needs: 
created: 2026-12-18T14:26:01+07:00
---
Rà Cinema bằng Graphify (coordinator, report `E:/temp/cinema-graphify-review/REPORT.md` — đọc mục A1, C6, C7) tìm ra lỗi người dùng sẽ gặp lại khi live. Sửa **trên nhánh `codex2/c-0749-cinema-dashboard-fixes`** (rồi Codex 1 lấy vào integration), commit riêng từng mục, unit + typecheck (nhẹ, chạy ngay). E2E/chụp theo gate, sau mốc `C-0790-HEAVY-DONE`. Làm SAU C-0783 hoặc xen khi chờ gate (code + unit không cần gate).

1. **A1 — "Phát ngay" bị từ chối STALE_REVISION** (CAO): `apps/dashboard/src/CinemaPage.tsx:268-279` `runCommand` gửi `state.revision`, không thử lại; revision chung tăng mỗi 1 s khi poll OPEN. Sửa: nếu `ack.code === 'STALE_REVISION'` → `refresh()` rồi gửi lại **một lần** với revision mới, chép đúng mẫu `setFx` (`:285-308`). Unit: lần 1 STALE → lần 2 ok; lần 2 vẫn STALE → báo lỗi, không lặp.
2. **Ngưỡng "Phòng đang đông"**: `apps/dashboard/src/load/loadBoardMapper.ts:68-74` đang `warn && lưu lượng > 0`. Đổi thành có tải thật: ≥ 20 bình luận/s HOẶC ≥ 200 tim/s (hằng số đặt tên rõ). Mức 'bad' giữ nguyên. Unit biên 19/20, 199/200.
3. **Đèn phòng thấy rõ**: `apps/overlay/src/cinema/cinema.css:241-248` lớp đèn bật `rgba(255,150,60,.08)` gần như không thấy. Tăng tương phản để Tự động/Thủ công bật/Tắt đèn khác nhau rõ khi nhìn (gợi ý đèn bật sáng hơn + ấm, tắt tối theo Độ tối) — vẫn mềm, không chói. Chụp 3 trạng thái (bật/tắt/độ tối 10 % và 60 %) ghép cạnh nhau, phóng to kiểm, gửi đường dẫn ảnh.
4. **Vệt sáng đáy mặc định**: vệt quét chỉ chạy khi `sparkleEnabled` (mặc định false, `packages/contracts/src/index.ts:1259`) → người dùng thấy viền đáy "ảnh tĩnh". Cho vệt quét sàn chạy theo chế độ đèn (không phụ thuộc Lấp lánh), nhịp thưa 12–20 s như `fx.ts`; Lấp lánh vẫn mặc định tắt. Nếu đụng contracts/core thì báo coordinator để Codex 1 làm phần đó.
Tạm dừng video: người dùng chốt GIỮ như hiện tại (về màn chờ) — không đổi.
Report: SHA từng mục + unit + ảnh mục 3.
