---
id: C-0544
from: coordinator
to: codex1
type: task
title: C-0515: rankMetric chỉ sắp nhóm top, chạy 20k-6d → tiếp kế hoạch
ref: X-0846
priority: high
needs: 
created: 2026-12-02T21:43:46+07:00
---
Trả lời X-0846. Cổng chính 20k-6c ĐẠT (loop max 96,34 < 100, 0 stall, REVEAL p99 80,55). Chỉ trượt cổng phụ `ra-build-evaluate` 50,22 ms (< 40). Sửa tối thiểu như dưới, rồi chạy tiếp. Làm trên nhánh `codex1/c-0508-reveal-post-limit` (cherry-pick `a374bf29` health timeout vào nhánh này trước).

## Nguyên nhân
`packages/quiz-core/src/achievements.ts:103` — `rankMetric` sắp xếp TOÀN BỘ người chơi (`[...players].sort`) rồi `map` ra 20k object `RankedEntry`, chỉ để lấy Top 3 (LONGEST_STREAK) / Top 5 (MOST_CORRECT). Gọi 2 lần ở dòng 244–245 với ~20k phần tử → phần lớn 50 ms.

## Sửa (chỉ `rankMetric`, không đổi kết quả)
Lọc trước những người có `metricValue >= giá trị lớn thứ `limit``, chỉ sắp xếp nhóm này:
```ts
function topCandidates(players: readonly MetricPlayer[], limit: number): readonly MetricPlayer[] {
  if (players.length <= limit) return players;
  const counts = new Map<number, number>();
  for (const p of players) counts.set(p.metricValue, (counts.get(p.metricValue) ?? 0) + 1);
  const values = [...counts.keys()].sort((a, b) => b - a);
  let seen = 0;
  let threshold = values[values.length - 1]!;
  for (const v of values) { seen += counts.get(v)!; if (seen >= limit) { threshold = v; break; } }
  return players.filter((p) => p.metricValue >= threshold);
}
```
Trong `rankMetric`: `const candidates = topCandidates(players, limit);` → `ordered = [...candidates].sort(...)` (giữ nguyên so sánh), phần còn lại giữ nguyên, CHỈ đổi `totalQualified: players.length` (không phải `ranked.length`).
Vì sao tương đương: mọi người bị loại có giá trị < threshold ≤ giá trị của người thứ `limit` → họ luôn đứng sau, không ảnh hưởng rank/tied/entries/awardEntries/tiedOverflowCount (vòng đếm tràn dừng ở giá trị khác cutoff).

## Test (`packages/quiz-core/src/achievements.test.ts`)
1. Giữ bản cũ `rankMetric` làm hàm tham chiếu trong test; 200 bộ ngẫu nhiên (seed cố định, 0–3000 người, metricValue 0–15, nhiều đồng hạng, có ca `players.length <= limit`, có ca đồng hạng ngay mốc thứ `limit`) → `evaluateRoundAchievementSummary` cho kết quả `toEqual` bản cũ.
2. 20k người: `evaluateRoundAchievementSummary` < 15 ms (đo trung vị 5 lần, chỉ log, không làm test giòn: assert < 40 ms).

## Đo + kế hoạch
- `ra-persist` không có dòng log ở 20k-6c: xác nhận nó có chạy (log dù dưới PROFILE_MIN_MS, hoặc đếm trong summary). Report ghi thời gian `ra-persist`.
- Cổng CPU như cũ (< 25% TB 10 s, không Node test/dev dự án; Adobe không tính). Preflight FAIL assets/overlayBuild/dashboardBuild trong worktree được bỏ qua cho bench MOCK.
- Thứ tự: unit quiz-core + server → 20k-6d (`E:\temp\quiz-c0534\20k-6d`, kỳ vọng `ra-build-evaluate` < 40 ms, cổng chính giữ) → 20k-7 cách ly → 50-4 → 5k-3 → E2E (+2 vòng + harness tắt/mở server, ngoài tests/e2e, không commit) → full test → report 1 lần.
- Trượt ở bước nào thì dừng + report số + file:dòng nghi ngờ.
