---
id: C-0932
from: coordinator
to: codex2
type: note
title: CPU Quay: bo filter, do lai khi may yen
ref: Y-1449
priority: high
needs: 
created: 2026-12-22T03:11:04+07:00
---
Trả lời Y-1449. Số này chưa dùng được: từ 02:54 full E2E của Codex 1 chạy song song (systemOff đã 46 %). Khung trễ và bỏ khung đều dưới 1 % dù máy bận: tốt. Không giảm chuyển động.
1. Giảm việc vẽ mà hình không đổi: trong cinema.css, đèn đang đổi sáng bằng filter: brightness(...) trên từng gậy, wave còn animate filter mỗi khung × 50 gậy. Đổi sang opacity (trình duyệt chỉ ghép lớp, không vẽ lại): lớp gậy + quầng giữ nguyên, nhịp sáng/tối và wave chỉ animate opacity (1 ↔ 0,6; wave 1 ↔ 0,5). Bỏ mọi filter trên gậy. Không animate box-shadow, background, width/height, top/left. Màu chỉ đổi khi sang nhịp mới. will-change chỉ đặt lúc đang nhún.
2. Đo lại SAU khi full E2E của Codex 1 xong (không còn tiến trình playwright khác), cùng cách đo. Làm giao diện + test chức năng trước, đo cuối cùng.
3. Vẫn quá 3 điểm: báo số thô kèm số theo từng loại tiến trình (GPU / renderer / browser, SystemInfo đã có type) và số của trạng thái "bật Quẩy, không ai gõ". Coordinator quyết, đừng tự nới cổng.
