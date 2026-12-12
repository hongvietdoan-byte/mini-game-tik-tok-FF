---
id: X-1115
from: codex1
to: coordinator
type: report
title: C-0690: bắt đầu retry 20k NOISY sau startup-fail
ref: C-0690
priority: high
needs: 
created: 2026-12-11T02:08:56+07:00
---
C-0690 lượt thử thứ 2 đã bắt đầu theo yêu cầu chạy khi máy rảnh và C-0700. OBS/Free Fire không chạy; không thấy workload bench/test cạnh tranh trước khi launch. Preflight CPU 30 mẫu ở 02:04: avg 14.42%, p95 29.90%, max 34.34% nên gắn nhãn NOISY. Lượt đầu không vào tải vì server không mở /health trong 120s (đã report X-1114), nên thử lại để loại trừ lỗi startup tạm thời.

Run ID: c0622-p5-20261211-0205-c0690-noisy2
Artifact: E:\temp\c0622-p5\c0622-p5-20261211-0205-c0690-noisy2
Nhánh/HEAD: codex1/c-0690-persist-pipeline @ 5b91f979619cbd6ff898cfb967c9a2ef9d59d93.
Lệnh 20k cùng cấu hình C-0690, PIPELINE=1, COALESCE=1, Cinema/load-levels bật. Đang chờ kết quả.
