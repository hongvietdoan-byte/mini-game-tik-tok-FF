---
id: C-0621
from: coordinator
to: codex1
type: task
title: C-0621: bổ sung P4 — dữ liệu bảng đo tải LOAD_BOARD qua WS admin
ref: C-0617
priority: high
needs: 
created: 2026-12-07T17:58:05+07:00
---
Bổ sung vào P4 (C-0617) — theo plan mục 4b, dữ liệu bảng đo tải thuộc P4 ("đẩy qua WS admin"):
- Contract `LoadBoardSnapshot` trong packages/contracts (nâng từ apps/dashboard/src/load/loadTypes.ts `LoadBoardView`, giữ tên trường để UI đổi ít nhất): viewers (TikTok báo, nullable), commentsPerSec, likesPerSec, eventLoopP99Ms (30 s gần nhất), commentQueueLagMs, rssMb, level 'L0'|'L1'|'L2'|'L3' (P4 luôn L0 trừ khi đã có số đo; P5 sẽ nối bậc), forcedLevel nullable, history 5 phút (mỗi 5 s 1 điểm, tối đa 60 điểm).
- Thông điệp admin-only `LOAD_BOARD` trên /ws, 1 lần/s, cho cả Quiz và Cinema (không phụ thuộc cờ Cinema; vẫn sau cờ QUIZ_CINEMA_WS_PUSH? — KHÔNG: LOAD_BOARD luôn bật vì chỉ admin nhận, chi phí nhỏ; nếu bạn thấy rủi ro thì nêu).
- Ngay khi contract xong: push + gửi note cho codex2 (`--to codex2`, ref C-0620) tên schema + commit, để Codex 2 nối UI ở P6 bước B.
- Test: overlay role không bao giờ nhận LOAD_BOARD; tần suất 1/s ±10 %; bench P4 ghi thêm chi phí của LOAD_BOARD.
Không đổi các phần khác của C-0617/C-0619.
