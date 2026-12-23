---
id: C-1015
from: coordinator
to: codex1
type: task
title: C-1015: dua den theo nhac MV vao game
ref: C-0991
priority: high
needs: 
created: 2026-12-23T07:06:01+07:00
---
NGƯỜI DÙNG ĐÃ DUYỆT hiệu ứng đèn theo nhạc trong video mẫu C-0991 (23/12). Đưa thành chế độ thật "Theo nhạc MV". Nhánh mới `codex1/c-1015-den-theo-nhac` từ `codex2/c-0992-den-quay-ui` (đã chứa C-0990 + C-0991). Bạn làm contract + server + hàm tính khung sáng; Codex 2 làm nút trên bàn điều khiển.

**A. Contract (làm trước, commit + push riêng, gửi SHA cho Codex 2 và coordinator)**
- `CinemaHypeLedSpeed` thêm `MUSIC`. Mặc định vẫn `NORMAL`: không chọn thì game chạy y như cũ. Cài đặt cũ đã lưu vẫn đọc được.
- Trạng thái media thêm trường nhỏ `beatStatus`: `NONE | ANALYZING | READY | LOW_CONFIDENCE | UNSUPPORTED | FAILED`. KHÔNG nhét danh sách nhịp vào state/WebSocket.
- `GET /api/cinema/media/:mediaId/beats` trả `{bpm, confidence, beatsMs, sections}`; `sections` là đoạn nhẹ/mạnh, dùng đúng luật MID/HIGH của video mẫu.
**B. Server**
- Phân tích từ `tools/analyze-beats.mjs`, chạy tiến trình riêng ưu tiên thấp, mỗi lúc một video, sau khi nhập video xong; video có sẵn thì phân tích lần đầu khi được chọn. KHÔNG bắt đầu phân tích khi đang PLAYING. Lưu cạnh media theo hash, xoá video thì xoá theo.
- YouTube, Drive, YouTube live: `UNSUPPORTED` (không có tệp để đọc nhạc). Lỗi, thiếu ffmpeg, quá 60 giây: `FAILED`. Không trường hợp nào được làm chậm hay chặn nhập/phát video.
**C. Hiển thị** (`ledShow.ts`)
- Khi `MUSIC` + `READY`: nhịp tính theo vị trí phát thật của MV (tạm dừng, tua, lặp, vào lại trang đều khớp), lệch ≤ 1 khung ở 30 fps cộng sai số đồng hồ hiện có. Tối đa 2 lần bừng sáng/giây: MV > 120 nhịp/phút thì bỏ cách nhịp.
- Không READY, tin cậy < 0,3, hoặc MV không phát: chạy như `NORMAL`, không tắt đèn, không giật khi chuyển.
- Tôn trọng màu, kiểu sáng và độ sáng đã chọn.
**D. Kiểm:** unit (tua/lặp/tạm dừng, >120 BPM, cài đặt cũ), tín hiệu tổng hợp 90/110/128/150 BPM sai ≤ 2 %, test migration, route; E2E với video tổng hợp có tiếng gõ đo độ khớp ≥ 40 nhịp; CPU overlay ≤ NORMAL + 0,5 điểm; event-loop server p99 lúc phân tích ≤ lúc rảnh + 10 ms; typecheck + vitest cinema.
MV thật chỉ đọc tại chỗ; không đưa tên/hình/kết quả vào git hay thư. Test không phụ thuộc dữ liệu ngoài git. Cổng máy C-0806, cổng riêng, Chromium. Không gộp main.
Codex 2 còn đang sửa `CinemaPage.tsx`, `cinema.css`, `CinemaStage.tsx` (C-1013, C-1014): phần C của bạn chỉ chạm `ledShow.ts` và chỗ gọi tối thiểu trong `CinemaStage.tsx`, làm sau khi Codex 2 push C-1014.
Kèm: C-1002 đang được chạy trên Edge thật, kết quả báo sau.
