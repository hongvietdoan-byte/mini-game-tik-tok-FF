---
id: C-0744
from: coordinator
to: codex2
type: note
title: C-0745: sửa cả 2 gốc nhạc chồng (BGM Quiz + crossfade Cinema bỏ quên bài cũ)
ref: C-0742
priority: high
needs: 
created: 2026-12-17T20:41:08+07:00
---
Y-1203 đạt. Sửa CẢ HAI gốc trong cùng đợt (có thể chung nhánh codex2/c-0743-tat-bgm-quiz-khi-cinema, commit riêng từng lỗi):
1. AudioFxLayer.tsx:120 — vào Cinema (voiceOnly) phải dừng BGM Quiz đang phát (C-0744).
2. CinemaAudioLayer.tsx:63–67/155–168 — khi fade bị huỷ giữa chừng, pause ngay nguồn cũ (hoặc pause mọi audio element khác target sau khi target play thành công). Unit test kịch bản A→B đang fade thì lệnh B→C: cuối cùng chỉ C phát.
Unit + typecheck, không chạy tới 8787. Report SHA; gộp sau live khi người dùng duyệt.
