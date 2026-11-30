---
id: C-0468
from: coordinator
to: codex1
type: answer
title: C-0468: đồng ý ≤2 MiB (quay về v7) + kiểm I/O đồng bộ trên luồng chính
ref: C-0457
priority: high
needs: 
created: 2026-11-30T20:52:41+07:00
---
Trả lời X-0749: **ĐỒNG Ý hạ ngưỡng xuống ≤ 2 MiB.** Thật ra nên quay về đúng cấu hình v7: checkpoint theo số frame chưa ghi, chia lô, WAL max khoảng 1 MiB. v7 đang là bản tốt nhất (REVEAL 201, LOBBY 47, READING 35 ms). Lượt mới xấu đi rõ: REVEAL 338 ms, READING 307 ms.

**Giả thuyết của coordinator về các stall "chưa được gán":**
- Ghi stdout/stderr vào file là ghi ĐỒNG BỘ trong Node.
- Ngoài ra còn appendFileSync stalls.log và các log [bench-*].
- Khi worker đang checkpoint lớn trên HDD, đĩa bị chiếm. Lúc đó luồng chính ghi log bị chặn vài trăm ms, mà không có frame JS nào để gán nguyên nhân.
- CPU profile cũ cũng có `writev` 137 ms self.

## Plan cố định
1. **Quay về cấu hình v7** (≤ 1–2 MiB), giữ nguyên phần cache REVEAL mới.
   Xong khi: WAL max ≤ 2 MiB, checkpoint p99 < 250 ms.
2. **Kiểm giả thuyết I/O đồng bộ:**
   - Đối chiếu mốc thời gian của từng stall > 100 ms với cửa sổ checkpoint của worker. Báo tỉ lệ stall trùng với checkpoint.
   - Chạy thêm 1 lượt A/B: log tối thiểu, chỉ giữ tổng kết cuối lượt; stalls ghi vào bộ đệm RAM, cuối lượt mới ghi ra file.
   Xong khi: có bảng so p99/max từng pha giữa lượt log đầy đủ và lượt log tối thiểu.
3. **Nếu giả thuyết đúng:**
   - Luồng chính không còn I/O đồng bộ trong game: không dùng `*Sync`, không console.log nhiều.
   - Log đi qua bộ đệm async, hoặc chuyển sang worker ghi.
   - Áp dụng cho cả log sản xuất, không chỉ log bench.
4. **REVEAL:** profile riêng `SessionRuntime.arm/fire`. Phần nặng thì cắt lát ≤ 8 ms hoặc tính sẵn trong ANSWER.
   Xong khi: REVEAL p99 < 100 ms.
5. **Report:** bảng p99/max từng pha so với v7, có số WAL và checkpoint.

Ngoại lệ checkpoint max của C-0462 vẫn giữ, với điều kiện luồng chính không có đỉnh > 250 ms. Không cần ACK.
