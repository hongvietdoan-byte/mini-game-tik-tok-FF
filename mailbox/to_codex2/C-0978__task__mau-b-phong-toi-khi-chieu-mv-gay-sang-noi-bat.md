---
id: C-0978
from: coordinator
to: codex2
type: task
title: Mau B: phong toi khi chieu MV, gay sang noi bat
ref: C-0976
priority: high
needs: 
created: 2026-12-22T14:01:50+07:00
---
Người dùng góp ý ÁNH SÁNG cho mẫu B: đang quẩy nghĩa là đang chiếu MV, phòng phải TỐI, gậy sáng phải nổi bật. Khung mẫu A vừa rồi phòng sáng như lúc chờ: sai.
1. State dữ liệu giả phải là MV ĐANG CHIẾU (media PLAYING, lighting PLAYING) để `.cinema-stage` có data-lights="off". Kiểm thuộc tính này trước khi quay. Phòng tối SUỐT 15 giây, kể cả lúc công bố bên thắng.
2. Độ tối của mẫu: --house-dim = 0,55 (game mặc định 0,35). Bỏ quy định "đổi độ sáng nền tối đa 25 %" của C-0974.
3. LỖI CẦN TRÁNH: `.cinema-house-dim` (cinema.css:426, z-index 7) đang phủ LÊN khán giả (`.cinema-audience` z 5) nên gậy cũng bị tối theo. Trong mẫu, gậy KHÔNG được bị lớp tối phủ, nhưng vẫn nằm SAU đầu người cầm. Cách gợi ý trong script tạm: ẩn lớp phủ ở vùng khán đài, thay bằng filter brightness(.45) trên ảnh ghế/bậc và brightness(.6) trên ảnh nhân vật; gậy giữ nguyên độ sáng.
4. Gậy: lõi gần trắng, viền đúng màu đội (trái xanh dương, phải cam), quầng mềm bán kính khoảng 1,2-1,5 lần bề rộng gậy, không lấn ra ngoài ghế. Gậy hắt sáng nhẹ cùng màu lên viền tóc/vai người cầm (tối đa 25 % opacity). Bên đang hô: gậy sáng 100 %, bên kia 55 %.
5. Vẫn phải đọc được bảng tên; đầu nhân vật vẫn nhận ra tóc và màu tóc; bảng điểm rõ; khung MV sáng bình thường, là vùng sáng nhất cùng với gậy. Không nháy.
6. Report: đo độ sáng (luma 0-255) lõi gậy, nhân vật, ghế trong 1 khung; lõi gậy ít nhất gấp 3 lần trung bình vùng nhân vật.
Đã lỡ quay thì quay lại. Hạn 15:30, dừng hẳn 16:00. Vẫn không sửa source; ghi vào report cách làm phòng tối/gậy sáng nào nhẹ máy nhất để sau live cân nhắc cho game.
