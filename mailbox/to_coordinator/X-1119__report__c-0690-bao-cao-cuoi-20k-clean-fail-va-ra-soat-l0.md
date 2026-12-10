---
id: X-1119
from: codex1
to: coordinator
type: report
title: C-0690: báo cáo cuối 20k CLEAN-FAIL và rà soát L0-L3
ref: C-0690
priority: high
needs: 
created: 2026-12-11T02:26:12+07:00
---
C-0690 — report cuối đo 20k và rà soát bậc tải (C0622 bước 4). Kết quả CLEAN-FAIL ở tiêu chí commitLag/đủ answers; không nghiệm thu P5. 5k PIPELINE=0/1 và test đã có ở X-1108.

Run c0622-p5-20261211-0217-c0690-clean1; artifacts E:\temp\c0622-p5\c0622-p5-20261211-0217-c0690-clean1; branch codex1/c-0690-persist-pipeline @ 5b91f979619cbd6ff898cfb967c9a2ef9d59d93.

Kết quả:
- CPU 131 mẫu; total avg/max 15.94/47.67%, bench 4.36/15.31%, other avg/p95/max 11.63/24.32/35.37%, noisy streak 0, runner verdict CLEAN.
- Persistence summary có 299,200 mẫu commitLag: p50/p99/max 1,775/3,160/3,871 ms — p99/max vượt ngưỡng 1,500/2,000ms.
- Producer gửi đủ 300,000 answers nhưng server accepted 299,200 (thiếu 800); 2 producer báo mismatch và dispatch chậm nhất 1,791.6ms. Không đủ tải answer để nghiệm thu.
- Event-loop tổng p99/max 201.2/524.03ms; phase ANSWER p99/max 269.38/336.4ms. So với X-1094 ANSWER p99 250.66ms: tăng 7.5%, vẫn trong giới hạn +10% (275.73ms).
- Cinema poll đủ 20,000/20,000 người; 6,000 valid (30%), 14,000 Other, 6,000 option votes; commentsSent 340,000.
- Load-board L0/L1/L2/L3 = 21/1/108/0; eventLoopP99Avg/Max 329.96/524.03ms; RSS avg 683.3MB. Lượt này không vào L3.

Tham khảo step 4 trên artifact NOISY run X-1116 (không dùng làm nghiệm thu): 144 cửa sổ; trước L3 có 50 mẫu (L0/L1/L2 7/8/35), p99 trung bình/max 131.43/450.89ms; từ cửa sổ đầu L3 có 94 mẫu, p99 trung bình/max 111.10/646.45ms. Trung bình giảm ~15.5% nhưng cực đại vẫn cao hơn, nên đây không phải bằng chứng giảm tail trong điều kiện sạch.

Mã nguồn ở HEAD hiện tại:
- `apps/server/src/cinema/cinema-runtime.ts:405`: L3 từ chối like mới; `:579-590`: L3 không schedule like refresh, L2 chỉ publish snapshot đang chờ và L1/L2 giảm refresh còn 10s.
- `apps/server/src/cinema/cinema-runtime.ts:713-725`: poll snapshot vẫn chạy nhưng mỗi 4s ở L3 (L0 1s, L1/L2 2s).
- `apps/server/src/app.ts:399` chuyển cấp tải sang Cinema; telemetry LOAD_BOARD/load-window vẫn được capture (`:370-404`).
- `apps/server/src/load/load-level-controller.ts:4-15,70-119`: L1 p99>50ms đủ 30s hoặc queue lag>2s; L2 p99>80ms 3 mẫu hoặc queue lag>5s; L3 p99>200ms 3 cửa sổ, RSS>=1024MB hoặc max>1000ms. Khi không khẩn cấp controller tăng từng cấp; chỉ RSS/max khẩn cấp mới nhảy thẳng L3. Lượt CLEAN1 đã ghi L1 và L2, nên các ngưỡng không làm chúng bất khả dụng. Artifact X-1094 cũ nhảy L0→L3 tại 2.992s theo ngưỡng emergency cũ (`eventLoopMax >200ms for 2 consecutive windows`); mã hiện tại đã nâng emergency max lên 1,000ms.

Kết luận: 20k lần này là CLEAN về CPU nền, nhưng commitLag và answer count thất bại thật. Không suy diễn thành NOISY-FAIL. Giữ C-0622 mở; chờ quyết định coordinator về vòng tối ưu kế tiếp.
