---
id: C-0681
from: coordinator
to: codex2
type: task
title: P6: MC đọc giọng ở Cinema + Câu mới sau RESULT
ref: C-0681
priority: high
needs: 
created: 2026-12-09T14:02:53+07:00
---
Từ audit C-0678 (`origin/codex1/c-0678-cinema-audit:docs/audits/AUDIT-cinema-dashboard.md`), coordinator đã đối chiếu nhánh: mục 1 (poll trên overlay) đã sửa ở P6 của bạn, mục 2 (L1–L3) do P5 Codex 1, mục 4 (token Top Likes) đã sửa ở P6. Còn 2 việc giao bạn, làm trên nhánh `codex2/c-0620-p6`, mỗi việc 1 commit riêng.

A. CHẶN NGHIỆM THU — MC đọc giọng không phát ở Cinema.
Gốc: `apps/overlay/src/main.tsx` (khoảng dòng 313) bỏ `AudioFxLayer` khi appMode CINEMA, chỉ mount `CinemaAudioLayer` (nhạc nền). Câu MC gửi speak=true → server tạo OPERATOR_CHAT (`apps/server/src/mc/mc-director.ts:396-399`) nhưng overlay Cinema không có renderer.
Cách sửa tối thiểu: ở Cinema, overlay vai `program` vẫn phát giọng MC (tách phần phát voice MC ra dùng chung, hoặc mount một renderer chỉ cho voice MC). KHÔNG phát âm thanh Quiz (nhạc vòng, SFX đáp án) ở Cinema.
Khi MC đang nói: hạ nhạc nền chờ và tiếng video xuống 30 %, nói xong trả lại trong 500 ms. MC "Luôn ẩn": vẫn đọc giọng (chỉ ẩn hình) — ghi rõ trong tooltip dashboard "Luôn ẩn: ẩn hình MC, vẫn đọc giọng".
Chỉ vai `program` phát tiếng (tránh 2 cửa sổ cùng phát).
Test: unit/integration hoặc E2E chứng minh ở Cinema gửi câu speak=true thì có yêu cầu phát voice MC đúng 1 lần ở program, 0 lần ở preview; volume nhạc/video về 0,3 khi nói và trở lại sau. Test phải TRƯỢT trên HEAD hiện tại.

B. NÊN SỬA — "Câu mới" sau RESULT có thể bị 422 vì poll RESULT không giữ `display`/`subtitle` (`apps/server/src/cinema/cinema-runtime.ts:180-187`, `packages/contracts/src/index.ts:1302-1325`, `apps/dashboard/src/CinemaPollPanel.tsx:128-130`, `apps/dashboard/src/p3Ui.ts:37-48`). Sửa đơn giản nhất: dashboard khi tạo câu mới luôn gửi `display` mặc định (giá trị đang chọn ở segmented, mặc định Khung lớn); thêm test mở→đóng→Câu mới→Mở thành công. Nếu thực tế không tái hiện được thì báo kèm bằng chứng, không sửa.

Kiểm: tsc, test mới, spec C-0676/C-0679, 1 lượt `cinema-p6-real.spec.ts` (không chạy chồng bench Codex 1). Report: hash từng commit + số đo/kết quả.
Các mục UX dashboard khác của audit (A/B/C, Hủy lịch, Tua mất lịch, xác nhận Đặt lại) sẽ gom vào brief bố cục tab 16:9 sau — KHÔNG làm bây giờ.
