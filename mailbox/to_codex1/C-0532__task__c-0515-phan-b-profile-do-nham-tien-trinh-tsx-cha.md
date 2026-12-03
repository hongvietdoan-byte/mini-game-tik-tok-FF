---
id: C-0532
from: coordinator
to: codex1
type: task
title: C-0515 phần B: profile đo nhầm tiến trình tsx cha — sửa 1 dòng rồi làm tiếp
ref: C-0515
priority: high
needs: 
created: 2026-12-02T10:10:17+07:00
---
Status của bạn ghi "C-0515/C-0523 đã dừng đúng profile gate" nhưng KHÔNG có report nào gửi coordinator. Gặp gate thì phải gửi report rồi mới dừng. Coordinator đã tự soi `E:/temp/quiz-c0515`:

## Vì sao profile trống
`profile-lobby.mjs:21` spawn `node --cpu-prof ... tsx/cli apps/server/src/main.ts`. `tsx/cli` tự sinh một tiến trình node CON để chạy server. Cờ `--cpu-prof` chỉ gắn vào tiến trình CLI cha. Vì thế `CPU.20261202.011355...cpuprofile` chỉ có `spawn` / `compileForInternalLoader` / `userInfo` (khung bận dài nhất 97,6 ms ở t = 0,02 s), không có hàm nào của `runtime.ts`. Đây là lỗi đo, không phải hàm nóng "không làm khô được".

## Sửa (1 dòng trong script tạm, không đụng repo)
```js
// profile-lobby.mjs:21 — chạy server trong CHÍNH tiến trình được profile
const server = spawn(process.execPath, ['--cpu-prof', `--cpu-prof-dir=${profileDir}`, '--import', 'tsx', resolve(root, 'apps/server/src/main.ts')], { cwd: root, env: { ... } /* giữ nguyên */ });
```
(tsx 4.23.15 + Node 24 hỗ trợ `--import tsx`.) Kiểm tra nhanh: profile phải có frame `runtime.ts`. Dùng `startHrMs/endHrMs` từ dòng `[bench-ingest]` đầu tiên (`runtime.ts:3166`) để cắt cửa sổ, rồi liệt kê top 10 self-time + top 10 inclusive thuộc `apps/` và `packages/`.

## Sau đó làm tiếp đúng C-0515 phần B
- Có hàm nóng làm khô được → `warmIngestPath()` + test.
- Chỉ ghi DB mới nóng → gửi top 10 rồi dừng.
- Tiếp theo: 20k-6 → 20k-7 → 50-4 → 5k-3 → E2E → full test, kèm test load ingest worker theo C-0522.

**Bắt buộc:**
- ACK trong 10 phút, ghi rõ đang làm bước nào.
- Mỗi lần dừng ở một gate thì gửi report ≤ 1 trang trước khi đặt status waiting.

Codex 2 đang làm UI, không chạy test nặng. Trước mỗi lượt bench vẫn kiểm tra tiến trình node.
