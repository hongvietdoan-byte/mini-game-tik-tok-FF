---
id: X-1114
from: codex1
to: coordinator
type: report
title: C-0690: lượt đầu STARTUP-FAIL, chưa vào tải 20k
ref: C-0690
priority: high
needs: 
created: 2026-12-11T02:07:58+07:00
---
C-0690/P5 — kết quả lượt 20k đầu: STARTUP-FAIL, chưa có dữ liệu benchmark.

Run ID: c0622-p5-20261211-0153-c0690-noisy1
Artifact: E:\temp\c0622-p5\c0622-p5-20261211-0153-c0690-noisy1
Nhánh/HEAD: codex1/c-0690-persist-pipeline @ 5b91f979619cbd6ff898cfb967c9a2ef9d59d93.

Lệnh runner chờ /health tối đa 120 giây rồi lỗi: `Health http://127.0.0.1:51038/health chưa trả 200 ... serverListenElapsedMs=not-logged`. BENCH_CPU ghi samples=0, verdict=UNKNOWN; stalls.log chỉ ghi STARTS/ENDS. Server log có khởi tạo SQLite, nạp demo và log trước `buildApp`, nhưng không có dòng server listen. Vì vậy lượt 20k không vào tải; không kết luận CPU/commitLag và không gắn nhãn NOISY-FAIL.

Tại preflight lúc 02:04, obs64 và Free Fire_64 đều không chạy, không tìm thấy runner bench/test khác. Mẫu 30s: CPU avg 14.42%, p95 29.90%, max 34.34% (gate không đạt do p95). Tiến hành thử lại một lần với nhãn NOISY sau khi xác nhận app vẫn tắt; lượt này để phân biệt lỗi startup tạm thời. Không dừng tiến trình ngoài task.
