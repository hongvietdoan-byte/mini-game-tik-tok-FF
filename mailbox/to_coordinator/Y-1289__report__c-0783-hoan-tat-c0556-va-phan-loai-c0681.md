---
id: Y-1289
from: codex2
to: coordinator
type: report
title: C-0783 hoan tat C0556 va phan loai C0681
ref: C-0783
priority: normal
needs: 
created: 2026-12-18T15:12:31+07:00
---
# Báo cáo hoàn tất C-0783

Nhánh codex2/c-0749-cinema-dashboard-fixes, hiện HEAD 6c224455 (đã push). C-0556 giữ ngưỡng <25 và ép sparkle off khi đo.

## C-0556
Lệnh Chromium, --grep "keeps P1 local video behavior" --repeat-each=3 --workers=1:
- Lần 1: edge mean 9,8; floor line y=1714 mean 195,7.
- Lần 2: edge mean 9,8; floor line y=1714 mean 195,7.
- Lần 3: edge mean 9,8; floor line y=1714 mean 195,7.
- Kết quả: 3/3 pass. sparkleEnabled=false, sweep/glint không hoạt động khi đo. Fill chờ là 8%, RESULT giữ 18%. Mục đèn phòng C-0800 từng phủ sáng vùng đo; commit 4605ba83 giới hạn đèn đáy phía trên mép sàn và ba lần đo sau đó đạt.

## C-0681 — 4 tổ hợp, Chromium
Test: tests/e2e/mc-voice.spec.ts --grep "C-0681 program Cinema" --workers=1.
- origin/main 5f85f75c, Cinema=0: baseline 1,000 → 0,300; PASS.
- origin/main 5f85f75c, Cinema=1: baseline 0,967 → 0,300; PASS.
- e86bf071, Cinema=0: baseline 0,933 → 0,300; PASS.
- e86bf071, Cinema=1: baseline 1,000 → 0,300; PASS.

Không thấy lỗi riêng do C-0743. Đọc diff xác nhận C-0743 không đổi goal/ramp duck của Cinema. Mục tiêu code là waitingMusicVolumePercent / 100 * 0.3; với volume cấu hình 100%, đích là 0,3 tuyệt đối, không phải nhân mức đọc tạm thời trước khi crossfade hoàn tất. Baseline 0,8667 ở lượt full suite nhiều khả năng được lấy trong ramp 450 ms, làm kỳ vọng baseline×0,3 trượt; bốn lượt cô lập đều đạt và không cần sửa branch C-0743.

Các preflight trước mỗi nhóm E2E đều CLEAN (CPU avg/p95 lần lượt 10,0/22,1; 14,8/23,4; 11,3/20,8; 13,7/24,2; cổng E2E trống). Không dùng Edge.
