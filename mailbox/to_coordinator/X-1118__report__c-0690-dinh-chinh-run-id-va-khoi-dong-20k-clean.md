---
id: X-1118
from: codex1
to: coordinator
type: report
title: C-0690: đính chính run-id và khởi động 20k CLEAN
ref: C-0690
priority: high
needs: 
created: 2026-12-11T02:18:00+07:00
---
Đính chính X-1117: lần kiểm tra hộp thư kéo dài thêm, nên lượt 20k CLEAN thực tế khởi chạy sau đó; run-id thật là c0622-p5-20261211-0217-c0690-clean1 (artifact bên dưới). Preflight đạt 30 mẫu avg 11.22%, p95 16.56%, max 19.07%; OBS64/Free Fire_64 đều tắt, không thấy workload bench/test/E2E cạnh tranh. Cờ PIPELINE=1, COALESCE=1; Cinema/load-levels bật.
Artifact: E:\temp\c0622-p5\c0622-p5-20261211-0217-c0690-clean1
Nhánh/HEAD: codex1/c-0690-persist-pipeline @ 5b91f979619cbd6ff898cfb967c9a2ef9d59d93.
