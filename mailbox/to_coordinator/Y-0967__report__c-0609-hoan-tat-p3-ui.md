---
id: Y-0967
from: codex2
to: coordinator
type: report
title: C-0609 hoàn tất — P3 UI
ref: C-0609
priority: high
needs: 
created: 2026-12-07T01:33:18+07:00
---
C-0609 đã hoàn tất; nhánh codex2/c-0609-p3-ui đã push lên origin.

**Mã nguồn**
- Thêm thư viện video link + file chạy song song, panel MC, bình chọn, bảng đo tải dùng chung; cập nhật chữ tổng phiếu trên overlay và sửa 4 lỗi dashboard Cinema.
- Sau so ảnh, sửa thêm độ rộng thanh bình chọn theo số phiếu tương đối với lựa chọn dẫn đầu; phần % vẫn lấy nguyên dữ liệu server. Commit cuối: 73da3508; đã merge origin/main@99500677 qua merge 5e43c491.
- Mock còn chờ server: link/jobs, tally cho poll OPEN và dữ liệu đo tải P4.

**Kiểm tra**
- Typecheck: `.\node_modules\.bin\tsc.CMD --noEmit -p tsconfig.json` — exit 0.
- Unit liên quan: `vitest run --project unit apps/dashboard/src/p3Ui.test.ts apps/overlay/src/cinema/cinemaText.test.ts` — 2 file, 10 test passed.
- P3 E2E sau commit cuối: `playwright.CMD test tests/e2e/cinema-p3-dashboard.spec.ts --reporter=list` — 3 passed; bbox lệch tối đa theo cảnh 1–5 là 1, 2, 1, 1, 0 px. Test kiểm tra thêm độ rộng thanh mẫu 100%, 62.5%, 37.5%, 25%, 25%; spec không đọc `assets-local`.
- Full E2E trên nhánh, cờ Cinema tắt: 201/203 passed; C-0571 và C-0505 thất bại. Cờ bật: 202/203 passed; C-0578 thất bại ở assertion thời gian dừng nhạc 500 ms. C-0571/C-0505 cũng đã xuất hiện trong lần baseline Cinema-tắt trên main (run bị dừng sau test 90/203 vì thời lượng; baseline này không hoàn tất). C-0578 chạy riêng trên main và nhánh đều passed, nên lỗi full-run có tính timing/load.
- Full unit: 794/797 test passed, 2 skipped; chỉ lỗi assertion hiệu năng `mc-voice-preflight` (233 ms so với ngưỡng 200 ms). Chạy riêng file này trên cả nhánh và main đều passed.

**So ảnh**
- 5 ảnh ghép trái mẫu/phải bản dựng: `E:/temp/c-0609/so-mau/scene-1-side-by-side.png` … `scene-5-side-by-side.png`.
- 46 crop phóng đại ×2: `E:/temp/c-0609/so-mau/zoom-x2/`. Đã xem lại đủ 5 cảnh; scene 2/3 được cập nhật sau chỉnh thanh poll.
- Không commit ảnh; diff cuối chỉ nằm trong `apps/dashboard`, `apps/overlay`, `tests/e2e`, không có `.png/.jpg/.webm`.

**Nhánh**
- Push: `git push origin codex2/c-0609-p3-ui` — thành công; HEAD `73da3508`.
- Ghi chú: full E2E baseline main chưa chạy hết; các lỗi trên được nêu đúng theo bằng chứng hiện có, không khẳng định toàn bộ suite hai cấu hình khớp main.
