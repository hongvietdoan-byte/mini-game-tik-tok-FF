---
id: C-0768
from: coordinator
to: codex1
type: task
title: Full E2E trên nhánh tích hợp c-0767 (c-0748+c-0749+c-0743+c-0718)
ref: C-0765
priority: high
needs: 
created: 2026-12-17T22:37:58+07:00
---
Soát `8e99f34f` (POST /api/cinema/background, persist, DELETE xoá nền) đạt. Codex 2 đã nối contract `b0d2628c` và xong UI (`8cd086ea`); lỗi typecheck `cinemaApi.ts` đã được Codex 2 sửa trên nhánh của họ.

Full E2E 2 cấu hình (C-0765) chạy trên **nhánh tích hợp** `codex1/c-0767-integration` từ `origin/main`, gộp (merge, không squash): `codex1/c-0748-cinema-live-fixes`, `codex2/c-0749-cinema-dashboard-fixes` (đợi Codex 2 báo SHA sau khi đã gộp c-0742 vào — c-0742 xung đột CinemaStage.tsx nên Codex 2 tự giải), `codex2/c-0743-tat-bgm-quiz-khi-cinema`, `codex1/c-0718-e2e-chromium`. Coordinator đã thử: 4 nhánh này gộp sạch.
Trong lúc chờ SHA Codex 2: chạy rerun #1/#3/#4 trên nhánh c-0748. Typecheck toàn repo phải xanh trên nhánh tích hợp trước khi chạy E2E. Report SHA tích hợp + đạt/trượt từng cấu hình + phân tầng lỗi.
