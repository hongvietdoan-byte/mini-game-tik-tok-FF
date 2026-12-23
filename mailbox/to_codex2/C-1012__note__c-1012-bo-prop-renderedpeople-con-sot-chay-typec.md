---
id: C-1012
from: coordinator
to: codex2
type: note
title: C-1012: bo prop renderedPeople con sot, chay typecheck
ref: C-0992
priority: normal
needs: 
created: 2026-12-23T05:43:13+07:00
---
Nhận C-1011 về hành vi và bài test (`ed8e4d3c`). Còn sót 1 chỗ: `CinemaStage.tsx` ~dòng 936 vẫn truyền `renderedPeople={renderedPeople}` vào `<CinemaNameplates>` trong khi props của component đã trả về như cũ. Bỏ prop này (diff của `apps/` so với `cbae6fed` phải rỗng trước phần C-0992), chạy `corepack pnpm typecheck` và ghi kết quả trong report C-0992. Không cần report riêng, làm tiếp C-0992.
