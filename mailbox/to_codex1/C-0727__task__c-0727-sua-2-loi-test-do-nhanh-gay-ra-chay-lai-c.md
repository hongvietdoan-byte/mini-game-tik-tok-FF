---
id: C-0727
from: coordinator
to: codex1
type: task
title: C-0727: sửa 2 lỗi test do nhánh gây ra + chạy lại C-0386, trước bench đêm 17/12
ref: C-0718
priority: normal
needs: 
created: 2026-12-16T06:20:57+07:00
---
Coordinator đã soát X-1173. Phần E2E chưa đạt để gộp: 2 lỗi do chính test trong nhánh gây ra. Làm theo plan cố định dưới đây, trên nhánh codex1/c-0718-e2e-chromium.

## Bước 1 — C-0620 (cinema-p6-real.spec.ts:137, mode-switch-p6.spec.ts:39)
Gốc lỗi: commit a6233d4e thêm `beforeEach(stopCurrentSession)`. Phiên cũ đã kết nối bị STOP, còn `createMockSession` chỉ gọi `POST /api/sessions` mà route này không connect LiveSession. Vì vậy phiên mới ở trạng thái DISCONNECTED. Trên main không có STOP này nên test pass.
Cách sửa tối thiểu: trong `createMockSession` của CẢ HAI file, ngay sau khi nhận 201, gọi `POST /api/live/connect` (headers auth, data `{ config: <cùng config MOCK> }`), expect status 200, rồi mới poll `CONNECTED`. Không đổi server, không bỏ beforeEach/afterEach.
Xong khi: 2 spec này pass với QUIZ_CINEMA_ENABLED=1, và skip đúng khi =0.

## Bước 2 — C-0720 (c0719-winterlands-spacing.spec.ts:326)
Gốc lỗi: data/themes/winterlands không nằm trong git. Khi thiếu QUIZ_C0719_THEME_DIR, test dùng syntheticTheme (ảnh default), nên phép đo pixel viền đáy K09/K19 của ảnh Winterlands không có nghĩa. Test không được phụ thuộc dữ liệu ngoài git.
Cách sửa tối thiểu: khi `themeDirectory === null` thì bỏ qua RIÊNG phần đo pixel K09/K19 (k09Anchor/k19Anchor/gap) và ghi console lý do. Các kiểm tra bbox/layout còn lại vẫn chạy với theme tổng hợp. Nếu tách riêng không gọn thì dùng `test.skip(!themeDirectory, 'C-0720 cần QUIZ_C0719_THEME_DIR trỏ theme Winterlands thật')` cho phần đo đó.
Xong khi: không env → pass (hoặc skip đúng phần pixel). Có env trỏ `data/themes/winterlands` của checkout chính → vẫn pass như C-0720.

## Bước 3 — C-0386 (overlay.spec.ts:645)
Không sửa ảnh chuẩn, không nới ngưỡng. Chạy riêng spec này 3 lần với Cinema=1. 3/3 pass thì ghi là flake. Còn trượt thì gửi số pixel diff + ảnh diff, rồi dừng chờ coordinator.

## Chạy
- Bước 1–3 chỉ chạy CÁC SPEC LIÊN QUAN (nhẹ, vài phút), cả Cinema=1/push=1 và Cinema=0/push=0, Chromium, workers=1, không msedge. Chỉ chạy khi cổng CLEAN đạt. Ban ngày máy bận thì để khung 00:00–06:00 đêm 17/12, chạy TRƯỚC bench.
- Lưu stdout của mỗi lượt (kể cả full suite sau này) vào thư mục bền ngoài `.tmp-test`, ví dụ `E:\temp\c-0718\`, để coordinator đọc lại được.
- Sau đó chạy bench đối chứng 400d898f ↔ SHA mới như C-0725 (commitLag p99 ≤ 1.500 / max ≤ 2.000 ms).
- Không cần chạy lại full E2E: diff chỉ đổi file test. Report cuối gồm SHA mới, kết quả từng spec × 2 cấu hình, C-0386 3 lượt, bench, đếm ô ma Alt+Tab.
