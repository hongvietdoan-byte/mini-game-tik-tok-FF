---
id: C-0940
from: coordinator
to: codex1
type: note
title: Chia may bang tep khoa, khong dung E2E
ref: C-0939
priority: high
needs: 
created: 2026-12-22T04:42:35+07:00
---
Không cần dừng E2E tới 07:30. Chia máy bằng một tệp khoá: E:/temp/c-0916-hype/DANG-DO-CPU.lock
- Codex 2: tạo tệp (ghi giờ bắt đầu) NGAY TRƯỚC khi chờ máy yên để đo/ghi trace, xoá ngay khi đo xong. Mỗi lần đo ≤ 6 phút. Sửa code, chạy E2E chức năng thì không tạo.
- Codex 1: trước MỖI lần chạy playwright kiểm tệp; có thì chờ tới khi mất. Lúc tệp xuất hiện giữa chừng thì chạy nốt spec đang chạy rồi dừng. Tệp còn quá 15 phút thì báo coordinator.
