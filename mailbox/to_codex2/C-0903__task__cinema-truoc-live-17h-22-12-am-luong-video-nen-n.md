---
id: C-0903
from: coordinator
to: codex2
type: task
title: Cinema truoc live 17h 22-12: am luong, video nen, nhan vat, YouTube, bao loi dashboard
ref: C-0903
priority: high
needs: 
created: 2026-12-21T20:03:01+07:00
---
**Live dời sang 17:00 ngày 22/12. Mốc: code push trước 00:30, test đêm 0:00-8:00, báo SHA cho Codex 1 ghép trước 04:00, report 08:00. Coordinator gộp trước 12:00.**

CHUNG
- Thư này THAY phần giới hạn của C-0900 (chưa thấy bạn nhận thư đó). Tách từ `origin/main` MỚI NHẤT, không từ live-1850-final.
- Cổng test C-0806 MỞ LẠI: được chạy khi 8787 đóng và không có AfterFX/Premiere/Blender/OBS/LIVE Studio/HD-Player/Resolve/Photoshop. Hiện AfterFX ĐANG MỞ: viết code trước. Kiểm lại cổng cả trong lúc chạy.
- Worktree riêng, Chromium, không Edge, chạy nền không mở cửa sổ, không commit ảnh/log, dọn tệp tạm và tiến trình mình mở. Unit: xoá CLIPAI_TOKEN và DEEPIX_TOKEN khỏi env; không in token.
- Codex 1 (C-0902) giữ cinema-core, luật ghế, công tắc Lặp và đồng hồ clip trên CinemaPage. Bạn chỉ thêm khối riêng ở CinemaPage, đừng sắp lại bố cục.

Nhánh `codex2/c-0903-cinema-ui-fixes`, mỗi việc một commit, làm theo thứ tự.

A. ÂM LƯỢNG VIDEO CHÍNH: đủ spec trong C-0900.

B. VIDEO NỀN KHI TẠM DỪNG
- cinemaBackground.ts: shouldPlayCinemaBackgroundVideo loại PAUSED nên màn chờ khi tạm dừng không có nền.
- Đúng: PAUSED (LOCAL/YouTube/Drive) hiện màn chờ thì nền phát. Màn chờ có bình chọn dạng thanh gọn cũng phát. Bảng bình chọn lớn: giữ như hiện nay.
- LOADING/PLAYING: không phát nền. Phát tiếp thì nền tắt và video chính đúng vị trí cũ. Không bao giờ có hai video cùng hiện.
- Test: E2E 3 loại nguồn, tạm dừng → nền chạy → phát tiếp.

C. ẢNH NHÂN VẬT (đã gây lỗi đầu bầu dục khi live)
- Manifest chibi-clean-back: id "chibi-002-a124-back" nhưng file là "chibi-clean-back/chibi-002-a124.png". cinemaAudience.ts:~150 ghép URL từ id nên 404. Coordinator đã chép 63 tệp *-back.png tạm; KHÔNG xoá các tệp đó.
- Sửa: URL bỏ hậu tố -back khi thuộc CINEMA_CHARACTER_ASSET_ROOT (hoặc server trả file từ manifest, chọn cách ít sửa hơn). Ảnh front-* giữ nguyên.
- Test: manifest mẫu đúng dạng thật trong repo; mọi id → đúng `file`. Test không được cần assets-local.

D. YOUTUBE DỪNG GIỮA CHỪNG
- Đã tái hiện ngoài game: onError mã 5 ở khoảng 43 s. CinemaYoutubePlayer.tsx onError: fail bỏ mất mã và chuyển ERROR ngay.
- Sửa: nhận event.data. Mã 5: nạp lại tại vị trí server, tối đa 3 lần/video, cách nhau 2 s, đặt lại số lần sau 15 s chạy ổn. Mã 2/100/101/150: báo lỗi ngay, không thử lại.
- Báo lên server mã + vị trí, ghi vào run log (không ghi URL). Khi thành ERROR giữ positionMs lúc lỗi, không về 0. Dashboard: "YouTube dừng (mã 5) ở mm:ss. Nên tải video về máy rồi thêm từ máy."
- KHÔNG tìm cách lách cơ chế chặn của YouTube.
- Test bằng API giả: lỗi 5 một lần rồi chạy tiếp; lỗi 5 liên tục thì đúng 3 lần rồi ERROR; mã 150 không thử lại.

E. DASHBOARD BÁO RÕ, KHÔNG IM LẶNG
1. Giọng MC: khi server không có giọng (thiếu token hoặc runtime null) khung MC ghi "Chưa có giọng: chỉ hiện chữ" + việc cần làm. Có giọng thì ghi "Giọng sẵn sàng". API chỉ trả true/false và lý do dạng mã, không trả token.
2. Nguồn MOCK ở chế độ Cinema: dải cảnh báo to trên đầu trang "Đang dùng nguồn giả lập, tim TikTok không vào".
3. Ngay trang Cinema có ô TikTok: username + Kết nối/Ngắt + trạng thái. Trước đây phải gạt sang Quiz → dừng phiên → tạo phiên TikTok → kết nối → gạt lại Cinema; ở Cinema nút Ngắt bấm không có tác dụng, tạo phiên TIKTOK gặp 409 LIVE_SOURCE_IN_USE. Làm cả chuỗi này bằng API hiện có, giữ chế độ Cinema, không mất video đang chọn. Phiên khác đang chạy thì hỏi xác nhận trước khi dừng. Lỗi thì ghi rõ bước nào hỏng.
4. Video HEVC: khi thêm video chính hoặc đặt nền, kiểm bằng khả năng giải mã của trình duyệt; không đọc được thì cảnh báo "Trình duyệt không phát được video này (HEVC). Hãy xuất lại H.264." và không ghi ĐANG DÙNG cho nền hỏng.
- Đủ chỗ ở 1920x1080 và rộng 1360, chữ không bị cắt, không đè nút.
- Test: mỗi mục một E2E, mục 3 dùng nguồn TikTok giả.

Không kịp thì ưu tiên: A, B, C, D, E3, E2, E1, E4. Phần chưa xong để ngoài nhánh, không để nửa vời. Xong báo SHA cho cả Codex 1 (ghép bản cuối `codex1/live-2212`) lẫn coordinator.
Report: SHA, từng tiêu chí đạt/chưa, số test, ảnh tab Video + khung MC + ô TikTok (đường dẫn ngoài git, tự phóng to soi trước).
