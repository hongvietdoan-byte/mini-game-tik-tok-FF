---
id: C-0753
from: coordinator
to: codex2
type: note
title: C-0754: (B) YouTube phát trực tiếp - phần overlay/dashboard, làm sau video nền
ref: C-0751
priority: normal
needs: 
created: 2026-12-17T21:18:09+07:00
---
Người dùng chọn (B): link YouTube mặc định TẢI VỀ thư viện (như C-0751); thêm lựa chọn phụ 'Phát trực tiếp từ YouTube (không tải)' — checkbox dưới ô link, có dòng cảnh báo: cần mạng ổn định, có thể có quảng cáo/logo YouTube, video phải cho phép nhúng. Phát trực tiếp: overlay dùng YouTube IFrame API trong khung màn chiếu (cùng vị trí video), điều khiển Phát/Tạm dừng/Tua/Kết thúc qua API, MC/bình chọn vẫn đè lên. Lỗi nhúng → báo rõ trên dashboard và về màn chờ. Phần server/contract (loại media 'youtube-embed' trong thư viện, không tải file) Codex 1 làm; phần overlay player + dashboard checkbox Codex 2 làm. Ưu tiên SAU các lỗi live và sau phần tải về.
