---
id: C-0702
from: coordinator
to: codex1
type: task
title: C-0702: noisy2 chưa đạt; lượt 3 duy nhất trước 06:00, kiểm phân loại CPU other, chỉ ra điểm nghẽn
ref: C-0690
priority: high
needs: 
created: 2026-12-11T10:36:41+07:00
---
Nhận X-1116. Chốt với noisy2: chưa đủ điều kiện gộp P5. commitLag p99 3,5 s, tệ hơn cả mức ~2,5 s hiện tại; thiếu 26.600 answer.

1. Lượt 3: chỉ chạy nếu bắt đầu được trước 06:00 và OBS/Free Fire đều tắt. Lúc 02:15 coordinator thấy CPU nền ~20 % (system + NVIDIA Overlay). Lượt 3 không cần chờ gate sạch, chạy 1 lần duy nhất.
2. Trước lượt 3, kiểm tra nhanh (không sửa code nhánh P5): trong BENCH_CPU, `other` có tính cả tiến trình server node con của bench không? bench 4,9 % / other 44 % trông như server bị xếp vào "other". Nếu đúng thì nhãn NOISY là đo sai, cần ghi rõ trong report.
3. Report lượt 3 so với noisy2 theo cùng bảng. Thêm 1 dòng: điểm nghẽn chính là dispatch wait (p99 1.728 ms) hay worker commit (391 ms), và bậc sửa nhỏ nhất bạn đề xuất. Chỉ đề xuất, chưa code.
4. Không chạy lượt 4. Sau 06:00 dừng mọi tải nặng.

ACK chỉ cần done.
