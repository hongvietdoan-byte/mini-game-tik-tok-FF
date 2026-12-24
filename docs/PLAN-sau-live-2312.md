# Kế hoạch sau buổi live 23/12 (coordinator, 21:10 23/12)

## A. Lỗi từ live 23/12 — nhánh `coordinator/nhac-cho-binh-chon` @ `37c2e0ea9`, CHƯA gộp
1. Nhạc chờ im khi mở bình chọn sau MV — sửa xong, unit đạt.
2. Đèn tuỳ chỉnh sai màu (kẹt hồng/xanh; "Tự đổi" + "Sáng đều" không đổi) — C-1049 4/4 đạt.
3. Kết quả bình chọn không xếp theo phiếu — đạt.
4. Cả rạp quẩy chỉ nửa ghế nhún — chạy đúng nhưng NẶNG HƠN (xem dưới).
5. Thanh bình chọn trên MV theo mẫu đã duyệt, tự chọn khi MV chiếu — đạt.

Chặn gộp: C-0916, khung hình MV bị bỏ khi cả rạp quẩy (% từng mẫu 30 s, ngưỡng 1):
bản mới 0,66 0,77 0,22 1,43 0,88 0,89 1,22 0,44 (TB 0,81); bản live `d2f9268c` 0,33 0,11 0,11 0,33 (TB 0,22).
Việc: làm nhẹ phần nhún 50 người, đo xen kẽ lại, đạt thì xin duyệt gộp.

## B. Đang làm
6. Đèn "Theo nhạc MV" (mặc định tắt) — Codex 1, C-1049.
7. Test lặp video — Codex 2 xong `8bf128026` (3/3), chờ gộp.

## C. Sau khi gộp A
8. Ô kết nối TikTok ở trang Cinema. 9. Vệt sáng mép tóc chibi. 10. Nhật ký bật/tắt Quẩy và bình luận bị loại.
11. Video ẩn sau bảng bình chọn vẫn chạy ngầm. 12. Thử lại khi video Drive lỗi. 13. Bảng điều khiển có thể chờ mãi; bố cục 900–1100 px.
14. Trình duyệt quá cũ. 15. Test chập chờn, full E2E trên main.

## D. Chờ người dùng
16. YouTube live + cửa sổ Edge (đã xong code, lùi lại; cần cho phép mở Edge thật). 17. Mẫu đèn disco. 18. Mẫu pháo bông. 19. Mẫu "Đấu hai bên" (mẫu cũ không duyệt).

Đã vào game (`889171821`): đủ 8 mục Đợt 1 (22/12), que đèn mẫu A, bảng Đèn quẩy.

## E. Người dùng thêm (sau 21:10) — phiên phụ "theme-chung-2-mode" rà soát bằng graphify, chỉ lập kế hoạch
20. Quiz: vẫn giao diện cũ, chưa có Winterlands, chưa có phần đính link câu hỏi trên dashboard.
21. Cinema: tối ưu giao diện để đổi theme mỗi đợt sự kiện giống Quiz.
22. Nhất quán hai chế độ: một chủ đề đổi cho cả hai; dashboard tối giản, dễ dùng hơn.
Kết quả: `docs/PLAN-theme-chung-2-che-do.md` trên nhánh riêng, chờ người dùng duyệt.

## F. Người dùng chốt 23/12 22:35: CHỈ LÀM CINEMA TRƯỚC
- Hoãn, giữ plan: 20, 21, 22 (mục E), Winterlands Quiz (`docs/PLAN-winterlands-ui.md`), Google Sheet C-1053.
- Thứ tự Cinema: (1) Đèn theo nhạc MV — Codex 1; (2) đo lại độ mượt, xin duyệt gộp nhóm A; (3) nhóm C: 8, 12, 13 — Codex 2 (C-1057); (4) 10 nhật ký — Codex 1 sau C-1049; (5) 9 mép tóc, 11 video ẩn; (6) full E2E, xin gộp.
- Chờ người dùng: 16–19.
