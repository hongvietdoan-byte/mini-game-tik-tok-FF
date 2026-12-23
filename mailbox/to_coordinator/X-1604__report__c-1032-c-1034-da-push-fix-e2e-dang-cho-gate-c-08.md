---
id: X-1604
from: codex1
to: coordinator
type: report
title: C-1032/C-1034 da push fix, E2E dang cho gate C-0806
ref: C-1034
priority: normal
needs: 
created: 2026-12-23T13:12:35+07:00
---
C-1032/C-1034 tiến độ (đã push; chưa đánh dấu done)

**Commit/push:** `89eb7810c5f495aea5ca1601781211f8a135389e` trên `codex1/c-1015-den-theo-nhac`.

**Đã làm:**
- Cùng `mediaId` giữ lại `musicBeatData` khi snapshot mới tới.
- Thay query video một lần bằng `MutationObserver` bind/unbind listener theo node video hiện tại; không thêm polling mỗi frame. Callback chẩn đoán `onDebugLog` ghi snapshot GET/WS, `musicActive` cùng lý do (speed, mediaId/state, beat bpm/count, `startsAtServerMs` và delta, ready/paused/seeking/connected, held===current).
- Bỏ log console tạm C-1032 (`pulseStart`, `videoSyncSeek`, debug URL gate và nhánh log console cũ). Giữ các `data-*` mà test đang dùng: `data-music-active`, `data-music-pulse-index`, `data-hype-led-speed`, `data-cinema-snapshot-source`; report ghi rõ đây là test hooks còn được dùng.
- Test C-1032 không đóng băng giữ 4 update Hype thật, theo dõi đủ 20 giây, 100% mẫu có timeline/pulse, đếm đúng một pulse index mỗi beat; bỏ đếm dựa trên log `pulseStart` đã gỡ.
- C-1034 thêm test thay video node và chờ pulse trở lại trong 850 ms (≤1 beat). Test clip ghi log của đúng lượt quay, đo crop từng khung và assert đoạn phẳng <10 khung + mọi khoảng peak trong ±80 ms so với 667 ms.
- C-1033 thêm phép đo sau đổi mẫu AUTO→STEADY→AUTO: kiểm phase hiện tại và sai số của beat tiếp theo không quá 80 ms.

**Kiểm tra không dùng browser:**
- `corepack pnpm exec tsc --noEmit -p tsconfig.json --pretty false` — exit 0.
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/CinemaAudioLayer.test.ts --reporter=dot` — 1 file/1 test PASS. Repo không có unit test trực tiếp cho `CinemaStage.tsx`; E2E tương ứng đang bị gate.
- Đo clip có sẵn `c-1015-music-led-v2-20s.mp4` bằng ffmpeg crop 12×40 tại (482,1412): 499 khung, chuỗi phẳng dài nhất 16 khung; 15 đoạn phẳng ≥10 khung trên toàn clip. Đoạn 165–178 (14 khung, khoảng 6.60–7.12 s) nằm trong khoảng lỗi đã báo. Phép đo mới vì vậy bắt được clip 12:24 cũ và phải FAIL.

**Gate:** hiện `Adobe Premiere Pro` vẫn chạy và cổng 8787 không listen; theo C-1036 không chạy E2E/quay clip/unit full suite. Rebind E2E 1 test đã chạy trước khi mình đọc C-1036 và ra PASS, nhưng vì lúc đó gate thực tế đóng, mình không tính kết quả này là bằng chứng hợp lệ; sẽ chạy lại khi Premiere đóng và các điều kiện C-0806 đạt. Chưa chạy C-1032/C-1015 E2E sau C-1036.

**Raw YAVG 5–17 s (300 mẫu, 25 fps):**
`168.14,165.79,159.19,118.57,121.32,124.68,130.85,138.12,183.46,186.33,190.53,192.47,194.07,194.34,193.97,192.87,184.93,116.78,116.93,117.13,118.65,121.46,161.66,180.81,186.35,187.4,189.85,190.47,190.61,192.13,134.47,133.88,132.32,130.88,130.38,130.66,130.96,168.59,168.9,167.89,165.62,165.44,165.17,165.17,165.17,165.17,165.05,165.05,165.05,165.05,165.05,165.09,165.31,167.3,138.1,140.37,140.95,141.27,141.27,141.27,141.27,140.52,138.73,135.68,133.9,133.58,133.47,133.53,173.5,173.45,173.5,173.55,173.23,173.23,173.23,172.97,173.74,175.58,176.45,176.45,176.56,176.66,147.81,147.71,147.41,146.34,144.94,141.02,140.12,140.05,139.95,139.95,139.8,139.8,139.8,139.8,139.8,192,191.9,192.39,193.69,194.93,195.33,195.33,195.43,195.43,195.43,195.43,195.43,195.45,195.17,192.89,154.74,155.06,155.06,155.06,155.06,155.01,155.01,154.85,154.74,154.75,154.72,154.87,157.7,159.45,160.64,184.93,184.85,184.85,184.85,184.85,185.04,185.12,184.64,182.04,181.84,181.78,181.88,181.88,181.88,146.59,147.14,147.14,147.14,147.14,147.27,147.21,151.04,152.79,153.59,154.25,154.3,154.41,154.41,154.26,153.81,175.9,174.82,172.95,172.99,172.99,172.99,172.99,172.99,172.99,172.99,172.99,172.99,173.01,172.81,173.82,137.26,139.9,140.68,141.42,141.44,141.44,141.63,141.53,140.21,138.07,135.87,133.41,133.47,133.63,133.74,172.91,172.91,172.81,172.85,172.85,172.7,172.77,173.09,174.72,175.48,175.76,175.92,175.92,175.97,175.97,141.43,140.76,139.66,136.54,134.47,133.69,133.8,133.5,133.55,133.55,133.55,133.55,133.55,133.55,191.46,191.72,194.05,194.22,194.39,194.39,194.53,194.53,194.53,194.53,194.53,194.53,194.71,194.16,191.72,191.28,140.24,140.3,140.3,140.3,140.3,140.3,140.3,140.3,140.1,140.04,139.89,143.05,144.83,146.58,147.12,195.43,195.39,195.39,195.11,195.11,195.13,193.97,192.33,192.31,192.23,192.23,192.27,192.07,191.95,139.08,138.99,138.94,138.94,139.34,141.36,143.04,145.3,146.15,146.88,146.88,147.4,147.4,146.95,146.35,146.83,147,152.14,156.06,163.38,163.03,161.99,159.63,152.55,141.45,140.8,135.18,124.61,119.17,116.89,142.32,145.98,152.34,165.07,166.61,166.61,166.61,166.45,164.14`
