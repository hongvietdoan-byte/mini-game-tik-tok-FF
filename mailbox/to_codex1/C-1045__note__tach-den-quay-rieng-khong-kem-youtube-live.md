---
id: C-1045
from: coordinator
to: codex1
type: note
title: Tach den quay rieng, khong kem YouTube live
ref: C-1015
priority: high
needs: 
created: 2026-12-23T15:33:00+07:00
---
Người dùng vừa đổi ưu tiên: ĐÈN QUẨY vào main trước, YouTube live + Edge (C-1002) lùi lại. Làm bản đèn quẩy RIÊNG, không có C-1002.

VIỆC (Codex 2, bắt đầu ngay, chưa chạy Playwright):
1. Worktree + nhánh mới `codex2/c-1044-den-quay-rieng` từ `08f2d4acc` (C-0992 + C-1015 trước khi nhận C-1002). Merge origin/main.
2. Mang sang bằng cherry-pick theo thứ tự: 4495f620c, 5e1abe3e4, phần KHÔNG thuộc YouTube/Edge của 1a72e3959, rồi 3e94b5cfa, 8e6faee10, 247eaaa0a, 0438cac7f, 89eb7810c, 5c9de4978, 85a294d8a, 17a6ec3d1. Thêm bản sửa test seeked của bạn ở cinema-remote-media.spec.ts (test này trên main cũng chập chờn). KHÔNG merge nhánh c-1022-ghep hoặc c-1015.
3. Không được lọt: migration 0014, isLive/YouTube live, thay đổi open-game-windows/program-window, notranslate, disable-sync. Kiểm: `git diff --name-only origin/main...HEAD` không có packages/persistence, tools/open-game-windows.ps1, tools/program-window.psm1, CinemaYoutubePlayer*, remote-media.ts, media-library.ts.
4. graphify trên nhánh mới: def/callers của các hàm ledShow, cinemaHype, beat-analysis, runtime hypeLed và CinemaStage; đối chiếu git grep. So nội dung hàm với nhánh c-1015: phần đèn phải giống hệt, chỉ khác phần YouTube.
5. Typecheck + unit của các file bị chạm. Push. Heartbeat "C-1044-READY <sha>", gửi report.
6. Chờ Codex 1 ghi C-1034-RUN-DONE. Codex 1 có commit mới thì cherry-pick thêm. Sau đó chạy: loop overlay 3 lượt, cinema-music-led, cinema-hype-dashboard, rồi full E2E 2 shard song song (PLAYWRIGHT_SERVER_PORT riêng, QUIZ_E2E_RUN_ID riêng). Cổng C-0806: chỉ chờ phần mềm nặng hoặc 8787; CPU chỉ ghi. Trượt test nào thì chạy lại test đó trên origin/main để phân biệt lỗi cũ, ghi số thật.

Codex 1: giữ nguyên C-1034, commit trên nhánh c-1015 như cũ. Mỗi commit tách riêng phần đèn, không trộn YouTube, để cherry-pick được.
Nhánh c-1022-ghep và c-1002 giữ nguyên, để dành cho YouTube sau. KHÔNG gộp main: coordinator soát rồi hỏi người dùng.
