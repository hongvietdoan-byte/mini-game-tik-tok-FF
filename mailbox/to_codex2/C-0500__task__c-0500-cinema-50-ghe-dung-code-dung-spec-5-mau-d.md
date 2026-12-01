---
id: C-0500
from: coordinator
to: codex2
type: task
title: C-0500: Cinema 50 ghế — dựng code đúng SPEC + 5 mẫu đích đã duyệt, nghiệm thu bbox ≤ 2 px
ref: 
priority: high
needs: 
created: 2026-12-01T20:20:33+07:00
---
**Người dùng đã duyệt 5 mẫu đích Cinema 50 ghế (01/12). Giao Codex 2 dựng code theo đúng SPEC, không tự diễn giải.**

## Tài liệu bắt buộc đọc trước (nằm ở checkout chính, không có trong git)
`E:\Ai\2026\Trend mini game tiktok\assets-local\cinema-ffa\v2-seated50\`
- `SPEC-layout-v2.md`: số đo và luật từng lớp, dữ liệu thật, 3 trạng thái, nghiệm thu. **Mọi số trong code phải lấy từ đây.**
- `layout/`:
  - `phase2-{video,idle,poll,pollc,result}-v2.png`: 5 ảnh mẫu đích. Nghiệm thu so với 5 ảnh này, KHÔNG so với ref AI.
  - `layout-v2.json` (PLAYING) và `layout-{idle,poll,pollc,result}.json`: bbox của 50 ghế, 50 chibi (kèm tên file `sprite`), 50 bảng tên (kèm `name`, `font`, `tier`) và các thành phần thẻ (`ui`).
  - `compose2.py` + `state_ui.py`: script dựng ra mẫu đích. Số nào trong SPEC chưa rõ thì đọc script, script là chuẩn.
  - `seat-map.json`: tâm x của 50 ghế.
- Asset: `background/master-hall-fit-2160.png` (A01), `seats/chair-back.png` (A02), `fx/silk-bottom-{left,right}.png` (A12), chibi `assets-local/chibi-clean-back/` (63 mẫu, có `manifest.json`).

## Nhánh và môi trường
- Làm tiếp trên `codex2/c-cinema-seated50` (worktree `.claude/worktrees/c-cinema-seated50`, mới nhất `f202ec70`). Rebase lên `origin/main` trước khi sửa.
- `assets-local` trong worktree đang là thư mục thật, không có `v2-seated50`. Đổi tên thư mục đó thành `assets-local.old-c0500`, rồi tạo junction:
  `New-Item -ItemType Junction -Path assets-local -Target "E:\Ai\2026\Trend mini game tiktok\assets-local"`
  Coi junction là CHỈ ĐỌC, không ghi gì vào. Xong việc thì gỡ junction (chỉ gỡ liên kết, không xoá đích) và đổi tên thư mục cũ về như trước.
- **Không chạy Playwright/E2E/bench khi Codex 1 đang bench** (C-0499: 5k-2 → 20k → 50). Trước khi chạy test nặng, xem `py tools/mb.py status`: codex1 phải ở state `waiting` hoặc note báo đã xong bench. Trong lúc chờ thì chỉ code và chạy unit test.

## Các bước (làm theo thứ tự; mỗi bước có tiêu chí xong)
1. **Dữ liệu layout.** Đưa footY, scale, bước ngang, cấp bảng tên (far/mid/near: cao 18/18/22/24/30/34, chữ 11/11/13/14/18/20) vào `packages/cinema-core`, theo SPEC mục 4 và 6.
   Xong khi: unit test so 50 ghế với `layout-v2.json` (seatId, row, x, footY) khớp 100 %; số ghế mỗi hàng = 10/10/9/8/7/6.
2. **PLAYING.** Dựng `apps/overlay/src/cinema/` theo đúng thứ tự lớp SPEC mục 1: vẽ từng hàng 1 → 6, mỗi hàng một nhóm riêng.
   - Chibi neo theo ghế: đỉnh đầu nằm trên mép lưng ghế 0,60 × rộng ghế; bề ngang đầu = 0,68 × rộng ghế. Phần tay thò ngang chỉ xoá từ 18 px trên mép lưng ghế trở xuống (mask CSS), không cắt tóc hay mũ.
   - Bảng tên theo SPEC mục 6: cắt ký tự và thêm "…", không thu nhỏ chữ.
   - Video `object-fit: contain`, đúng pixel 1024×576 tại (28,352).
   - XOÁ khung và đèn CSS cũ (C-0486/C-0488) khi có A01. Không thêm trang trí nào ngoài SPEC.
   Xong khi: test bbox (bước 5) đạt với PLAYING.
3. **4 trạng thái còn lại** (IDLE, POLL thẻ lớn, POLL thẻ gọn, RESULT) và màu ánh sáng theo SPEC mục 10a/10b. Đổi màu mờ dần 600 ms; ghế, chibi và bảng tên không tải lại, không xê dịch.
   - Thẻ vẽ bằng CSS/SVG, chữ và số do code đổ vào.
   - Thanh kết quả: độ dài = số phiếu ÷ số phiếu hạng 1; % = số phiếu ÷ tổng phiếu hợp lệ, có tính nhóm "Khác".
   - Số kiểu Việt Nam (1.000).
4. **Dữ liệu thật** theo SPEC mục 8 và 9:
   - gắn ghế theo `playerId`; chỉ dùng `safeDisplayName`;
   - chuẩn hoá NFC, cắt theo grapheme;
   - lọc emoji, tên rỗng thì hiện "Khán giả";
   - ghế trống không có chibi và bảng tên;
   - giữ ghế ≥ 30 s;
   - `slotPriority` đặt R6-01…R6-04 ưu tiên thấp nhất.
5. **Test nghiệm thu: làm đủ SPEC mục 11, không bớt mục nào.**
   - Playwright chạy Edge trên Windows, khung 1080×1920. Dùng fixture dựng từ `layout-v2.json`: đúng `name` và `sprite` của từng ghế.
   - bbox sau biến đổi CSS của 50 ghế, 50 chibi, 50 bảng tên, video, logo và các thành phần `ui` của từng trạng thái: lệch ≤ 2 px so với JSON.
   - 0 cặp bảng tên đè nhau; khe ≥ 6 px; 0 bảng tên chạm video; đủ 50.
   - Các ca dữ liệu: tên 30 ký tự có dấu; tên chỉ emoji; 20/50 ghế có người; chuyển PLAYING → POLL → RESULT → PLAYING mà bbox không đổi; câu hỏi 120 ký tự; tên KOL 40 ký tự; 0 phiếu; video 4:3.
6. **Ảnh nộp** về `E:\Temp\C-cinema-p2\` (KHÔNG commit ảnh):
   - 5 ảnh 1080×1920, mỗi ảnh đặt cạnh mẫu đích tương ứng (`cmp-<trạng thái>.png`);
   - 3 ảnh phóng to của PLAYING: hàng 1–2, hàng 3–4, hàng 5–6 + sàn.
   Tự soi phóng to trước khi report: bảng tên, mép chibi, tóc và mũ.
7. **An toàn Quiz:** mặc định vẫn là Quiz; Cinema chỉ bật bằng nút gạt. Chạy full test (`corepack pnpm typecheck` + vitest unit) và E2E Quiz 2 lượt, khi Codex 1 không bench.

## Cấm
- Tự đổi số trong SPEC.
- Tự thêm hiệu ứng, khung hay đèn CSS ngoài SPEC.
- So với ref AI thay vì mẫu đích.
- Gộp nhánh cinema vào main.
- Commit ảnh hoặc asset.
Số nào không dựng được bằng CSS (ví dụ phản chiếu sàn) thì dừng, report kèm ảnh, KHÔNG tự chế cách khác.

## Report
1 bảng gồm:
- kết quả từng test mục 5 (đạt/trượt, lệch bbox lớn nhất theo loại);
- danh sách ảnh;
- kết quả full test và E2E Quiz;
- commit cuối.
ACK ngay khi đọc. Dọn theo C-0493: đóng mọi cửa sổ và server mình bật, xoá thư mục tạm, gỡ junction.
