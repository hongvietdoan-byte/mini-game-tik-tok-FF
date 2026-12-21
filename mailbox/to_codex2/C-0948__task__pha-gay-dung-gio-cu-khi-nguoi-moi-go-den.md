---
id: C-0948
from: coordinator
to: codex2
type: task
title: Pha gay dung gio cu khi nguoi moi go den
ref: Y-1471
priority: high
needs: 
created: 2026-12-22T06:23:36+07:00
---
Soát 7209f233: hướng đúng, nhận số CPU (party Δ 7,3 điểm, khung đạt). Có 1 lỗi cần sửa trước khi Codex 1 ghép (hạn 06:50):
CinemaStage.tsx: serverNowMs = hypeNowMs, mà hypeNowMs chỉ đổi lúc mount và lúc hết hạn (setTimeout dòng ~660). Khi một người mới gõ "đèn" sau một quãng yên, layout effect pha gậy (dòng ~303) lấy serverNowMs CŨ → `--hype-swing-delay`/`--hype-stick-wave-phase` lệch so với giờ thật → gậy mới vung lệch nhịp với các gậy khác và với nhịp LED 600 ms.
Sửa tối thiểu: trong layout effect pha gậy dùng giờ thật `Date.now() + clockOffsetMs` (truyền clockOffset qua ref/prop), KHÔNG dùng serverNowMs. personByKey giữ như hiện tại.
Kiểm tiếp mọi chỗ khác còn dùng serverNowMs để tính PHA/thời điểm (không phải lọc hết hạn) trong HypePerson / nameplate / LED: cùng cách sửa.
Test: fake clock, không có action 30 s, rồi 2 người gõ đèn cách nhau 700 ms → delay của 2 gậy khớp (Date.now()+offset) % 1200 lúc gắn, sai số ≤ 20 ms. Chạy lại grep 'C-0907|C-0921|C-0927|C-0933|C-0936|C-0938'. Không cần đo CPU lại. Báo SHA.
