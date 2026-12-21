---
id: C-0902
from: coordinator
to: codex1
type: task
title: Cinema truoc live 17h 22-12: chieu lap, lap ghe trong, dong ho, ban ghep
ref: C-0902
priority: high
needs: 
created: 2026-12-21T20:02:53+07:00
---
**Live dời sang 17:00 ngày 22/12. Mốc: code push trước 00:30, test đêm 0:00-8:00, report 08:00, coordinator gộp trước 12:00. Sau 12:00 không gộp thêm.**

CHUNG
- Cổng test C-0806 MỞ LẠI từ bây giờ: được chạy khi 8787 đóng và không có AfterFX/Premiere/Blender/OBS/LIVE Studio/HD-Player/Resolve/Photoshop. Hiện AfterFX ĐANG MỞ: viết code trước. Kiểm lại cổng cả trong lúc chạy, không chỉ lúc bắt đầu.
- Tách từ `origin/main` MỚI NHẤT (đã có mốc ghế 50/70/100, đổi video giữ tim, sửa khởi động khi bình chọn quá hạn). Worktree riêng, Chromium, không Edge, chạy nền không mở cửa sổ, không commit ảnh/log, dọn tệp tạm và tiến trình mình mở.
- Unit: xoá CLIPAI_TOKEN và DEEPIX_TOKEN khỏi env. Không in giá trị token ra log hay thư.
- Không đổi luật khác: Top 3/VIP, bình chọn, giọng MC, Quiz.
- Cần chia file: việc của bạn chạm cinema-core, cinema-runtime, đồng hồ/loop trên CinemaPage. Codex 2 (C-0903) làm overlay YouTube/nền/chibi, âm lượng và các báo lỗi.

Nhánh `codex1/c-0902-cinema-loop-seats`, mỗi việc một commit.

A. ĐỒNG HỒ CLIP: đưa C-0901 (2d67d65d) sang, chạy các test đã viết sẵn. Report ghi kết luận từng đường làm giờ đứng ở 0:00.

B. CHIẾU LẶP (người dùng yêu cầu)
- Cài đặt `loop` true/false, MẶC ĐỊNH TẮT, lưu settings, còn sau khi mở lại game; có trong /api/cinema/state; schema nhận state cũ thiếu trường = false. Route admin theo mẫu setBackground (commandId, expectedRevision).
- Tắt: giữ nguyên hiện nay, hết video thì dừng chờ bấm. Bật: hết clip đang phát thì phát lại CHÍNH clip đó từ 0, không giới hạn số lần. Không tự sang clip khác.
- Chỗ sửa: cinema-runtime.ts reconcileMediaFile (nhánh ENDED) và scheduleMediaEndTimer. Khi lặp: PLAYING, positionMs 0, startsAtServerMs = bây giờ, đặt lại hẹn giờ kết thúc. Không bật đèn kết quả, không lưu Top 100, không MC nói lại, không về màn chờ, không đụng tim/ghế/bình chọn.
- Overlay LOCAL/YouTube/Drive đều phải quay lại 0 và chạy tiếp; LOCAL hở hình tối đa 0,5 s, không nháy màn chờ. Trình phát remote đã ở trạng thái hết phải được gọi phát lại.
- Bật/tắt giữa clip có tác dụng ngay cho lần hết kế tiếp, không giật hình. Tạm dừng/tua/đổi clip khi đang lặp vẫn đúng. ENDED rồi mới bật thì vẫn chờ bấm Phát.
- Dashboard tab Video, cạnh nút phát: công tắc "Lặp video", nhìn rõ đang bật hay tắt; vừa ở 1920x1080 và rộng 1360. Đồng hồ clip về 00:00 rồi đếm tiếp.
- Test: unit bật/tắt/lưu lại/tạm dừng/3 vòng; E2E clip ngắn LOCAL 3 vòng (currentTime về 0, không có màn chờ), YouTube và Drive giả 2 vòng; tắt lặp thì ENDED như cũ.

C. LẤP GHẾ TRỐNG (C-0528 mục 6, chưa làm)
- Còn ghế KHÁN GIẢ trống và hàng chờ đủ mốc đã hết → cho người vừa thả tim trong 60 s ngồi ngay, chỉ cần từ 1 tim được đếm. Điểm cao trước (đúng C-0528 mục 6), hoà thì theo thứ tự ổn định sẵn có. Ghế VIP vẫn cần đủ mốc.
- Người đủ mốc luôn được xếp trước. Rạp đầy thì người ngồi tạm bị thay bình thường khi hết lượt 60 s và có người trong hàng chờ, theo trần 5 thay đổi/10 s. Người ngồi tạm đạt mốc thì thành khán giả thường, giữ nguyên ghế.
- QUAN TRỌNG: selectCinemaLikeSeats hiện tính mốc 50/70/100 bằng current.length. Người ngồi tạm KHÔNG được tính, nếu không rạp vừa kín đã nhảy lên 100. Chỉ đếm người từng đủ mốc.
- Ghi người ngồi tạm vào everSeated thế nào thì phải để họ không mất lượt "chưa từng ngồi" khi đạt mốc.
- Khôi phục state và test so selector cũ 2.400 tick phải cập nhật đúng luật, không nới lỏng cho qua. Test "does not seat people below…" và "does not admit sub-threshold users…" đang khẳng định ngược: sửa theo luật mới.
- Test: 1 người 1 tim vào ghế ngay tick đầu; 50 người mỗi người 5 tim → đủ 35 ghế khán giả ngay tick đầu, VIP trống, mốc vẫn 50; người đủ mốc thay người tạm sau 60 s; 50k không chậm hơn main quá 10 %.

D. TEST CÒN NỢ
- Hồi quy: server mở lại khi bình chọn OPEN đã quá hạn không văng lỗi khởi tạo, poll đóng đúng một lần (sửa ở restorePoll).
- tests/e2e/cinema-mock-likes.spec.ts:110 thresholds thiếu 50 và 70 → `crossings is not iterable`. Sửa theo bảng mới và luật C.
- voice/configured-runtime.test.ts: stub cả DEEPIX_TOKEN rỗng; assertion trượt không được in giá trị credential.

E. BẢN GHÉP CUỐI
- Khi Codex 2 báo SHA C-0903, tạo `codex1/live-2212` = main + nhánh bạn + nhánh Codex 2, giải quyết xung đột ở CinemaPage. Typecheck, unit, full E2E 1 lượt trên SHA cuối (chia shard chỉ khi không tranh CPU); ca trượt chạy riêng 3 lần và báo rõ.
- Không kịp thì ưu tiên: C, B, A, D. Phần chưa xong để ngoài bản ghép, không để nửa vời.
Report: SHA, từng tiêu chí đạt/chưa, số test, ảnh công tắc Lặp + đồng hồ + rạp ngồi tạm (đường dẫn ngoài git).
