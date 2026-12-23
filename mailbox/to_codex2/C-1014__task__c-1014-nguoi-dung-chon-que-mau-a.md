---
id: C-1014
from: coordinator
to: codex2
type: task
title: C-1014: nguoi dung chon que mau A
ref: C-0990
priority: high
needs: 
created: 2026-12-23T07:05:51+07:00
---
NGƯỜI DÙNG ĐÃ CHỌN que sáng **mẫu A** (23/12). Cổng hình học của C-1007/C-1009 mở.
Thứ tự: xong C-1013 → việc này (commit riêng, cùng nhánh `codex2/c-0992-den-quay-ui`) → report chung C-0992.
1. Đổi hình học que trong `cinemaHypeStickGeometry.ts` đúng thông số đã chụp `E:/temp/c-1004/mau-que-A.png` (đầu que nhô trên mép trên bảng tên ≥ 0,55 × bề rộng đầu). Bảng tên giữ nguyên, luôn nằm trên que.
2. Đưa phép đếm mới (trừ vùng bảng tên) vào E2E: hàng 2-6 đủ 40/40 que lộ ≥ 12 px; hàng 1 chỉ ghi log số thực (hiện 0/10).
3. Kiểm chuyển động: nhân vật nhún thì que đi theo, không tách tay; que không vượt lên khung chiếu hay thanh Độ cháy. Quay 6 clip của C-1013 bằng mẫu A luôn, khỏi quay hai lần.
4. Đo lại CPU party 50 que so với main: ≤ +0,5 điểm.
Sau đó: phần giao diện "Theo nhạc MV", contract do Codex 1 làm (C-1015). Chờ thư có SHA contract rồi mới nối.
