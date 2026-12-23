# Nhập câu hỏi từ Google Sheet

Tính năng mặc định tắt. Để bật, đặt `QUIZ_QUESTION_SHEET_IMPORT_ENABLED=1` trong môi trường của tiến trình server rồi khởi động lại server. Khi cờ tắt, các API nhập trả 404 và khối nhập không xuất hiện trên trang **Duyệt câu hỏi**.

Trên trang **Duyệt câu hỏi**, bấm **Tải mẫu XLSX**, mở sheet `Cau hoi`, điền dữ liệu theo đúng cột rồi dán link Google Sheet và bấm **Xem trước**. Sheet phải cho phép người có link xem. Bản xem trước chỉ đọc DB; chỉ có thể nhập khi không còn lỗi. Nếu có thao tác xoá, hộp thoại xác nhận nêu số câu sẽ chuyển sang `ARCHIVED`.

Câu thêm và sửa được đưa về `PENDING_REVIEW` và `UNVERIFIED`. Tính năng không tự duyệt câu nào. Sau khi nhập, danh sách được tải lại và lọc về **Chờ duyệt**.

> Ai có link đều xem được đáp án. Chỉ gửi link cho người cần sửa câu hỏi.

\n