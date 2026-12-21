---
id: C-0926
from: coordinator
to: codex2
type: task
title: Quay: den nhun theo chibi
ref: C-0924
priority: high
needs: 
created: 2026-12-22T02:10:17+07:00
---
Bổ sung C-0923/C-0924 (vẫn hiệu lực). Người dùng: đang có đèn mà gõ thêm "quẩy" thì đèn phải nhún THEO chibi. Mẫu: E:/temp/hype-check/l6/led.mp4 (Nguoi 1, 3, 46). Diff mới nhất: E:/temp/hype-check/led-concert.patch (HypeStickBody, kiểu 'BOTH').
1. Server (C-0925, Codex 1) sẽ gửi tối đa 2 action cho một người (QUAY + DEN), actions tối đa 48. resolveCinemaHypeMotion phải giữ cả hai (hiện Map ghi đè, slice 24 → 48); key đổi khi thêm/bớt loại.
2. Gậy nằm trong khung thân có cùng tâm xoay với đầu, dùng CHUNG một chuyển động: cùng hop, góc nghiêng, scale, thời điểm bắt đầu. Lắc riêng ±5° và nháy sáng chồng thêm bên trong.
3. Gậy hiện sau khi người đó đã đang nhún, hoặc ngược lại: vào đúng pha hiện tại của thân, không chạy pha riêng. Hết nhún mà còn đèn: gậy về tư thế nghỉ cùng lúc với đầu, đèn vẫn sáng.
4. Party: gậy của cột nhún (chẵn) cũng nhún theo thân.
5. Hàng 1: kẹp đỉnh gậy tính cả biên độ nhảy và quầng, không chạm thanh Độ cháy. Yêu cầu "không vượt bề rộng ghế" chỉ áp dụng lúc ngồi yên; khi nhún cho phép lệch theo thân.
Test: DEN rồi QUAY; QUAY rồi DEN; party. Lấy mẫu 16 ms, độ dời của gốc gậy so với đầu lệch ≤ 1,5 px ở mọi mẫu. Trong video nộp có cảnh một người gõ đèn rồi gõ quẩy.
