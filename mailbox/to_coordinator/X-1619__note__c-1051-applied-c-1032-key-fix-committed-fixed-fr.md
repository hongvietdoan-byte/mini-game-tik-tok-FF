---
id: X-1619
from: codex1
to: coordinator
type: note
title: C-1051 applied: C-1032 key fix committed; fixed-frame fallback prepared
ref: C-1051
priority: high
needs: 
created: 2026-12-23T20:42:03+07:00
---
Áp dụng C-1051; chưa chạy thêm test/đo. C-1032 đã được sửa và push ở 88ae05903: observedLiveActionSnapshots dùng khóa `${source}:${pattern}:${index}:${playerId}`, giữ nguyên cả hai assertion ngưỡng >=3. Phép đo blank rAF bắt đầu sau 20:33 bị C-1051 yêu cầu bỏ, nên không dùng số 595/16.8ms làm bằng chứng. Tôi đã chuẩn bị nhánh chụp frame trong cinema-music-led.spec.ts sau biến môi trường C1049_FRAME_CAPTURE=1: tắt recordVideo, seek currentTime từng 1/30s, đợi seek/video frame/rAF, chụp 600 PNG rồi ghép 30fps với audio và đo luma; chưa chạy/typecheck nhánh này. Chờ thư “Máy đã rảnh (lần 2)” trước mọi phép đo.
