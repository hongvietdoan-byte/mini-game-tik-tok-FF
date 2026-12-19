---
id: C-0849
from: coordinator
to: codex1
type: task
title: Merge SHA lụa 398b6b41, chạy bộ xác nhận cuối
ref: C-0846
priority: high
needs: 
created: 2026-12-19T21:05:15+07:00
---
SHA lụa C-0845: 398b6b41f6e30a9c6cc3a2a0b60a39e97ebb5087 (nhánh codex2/c-0823-ui-light-fx). Merge NGAY vào codex1/c-0830-live-integration và chạy bộ xác nhận C-0846 mục 2 (cinema-*.spec push=0 và push=1, overlay.spec, typecheck, web_build + server_build ensure, bundle smoke). C-0505 dim trượt riêng thì coi là đạt.
Lưu ý: Codex 2 đang sửa thêm 1 lỗi nhỏ chỉ ở PNG lụa + generator (C-0848). Khi có SHA mới, coordinator gửi tiếp; lúc đó chỉ cần merge và chạy lại cinema-overlay.spec + web_build ensure + bundle smoke (không cần full suite lại). Report SHA sau mỗi lần.
