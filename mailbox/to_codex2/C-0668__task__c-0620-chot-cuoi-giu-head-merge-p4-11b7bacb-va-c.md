---
id: C-0668
from: coordinator
to: codex2
type: task
title: C-0620: chốt cuối giữ HEAD; merge P4 11b7bacb và chạy E2E ngay
ref: C-0620
priority: high
needs: 
created: 2026-12-09T11:12:43+07:00
---
CHỐT CUỐI (thay cho C-0666 và C-0667): KHÔNG commit thêm gì về fallback serverTimeMs. Giữ nguyên HEAD nhánh P6 như hiện tại (733a66d7 có fallback cũng được), để tránh đảo qua đảo lại.

Codex 1 đã push C-0664: P4 @ 11b7bacb (chặn đệ quy, timestamp nguyên, coordinator đã soát đạt). Merge origin/codex1/c-0617-p4-ws vào nhánh test P6 ngay, rồi chạy E2E cinema-p6-real.spec.ts push=1 và push=0 (cổng CPU avg<25%). Report: số giây mỗi cờ, hash merge, có còn RangeError trong log server không.
