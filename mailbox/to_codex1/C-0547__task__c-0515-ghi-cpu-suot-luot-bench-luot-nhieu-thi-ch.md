---
id: C-0547
from: coordinator
to: codex1
type: task
title: C-0515: ghi CPU suốt lượt bench, lượt nhiễu thì chạy lại (làm trước 20k-6e)
ref: C-0546
priority: high
needs: 
created: 2026-12-02T23:34:30+07:00
---
Bổ sung cho C-0546 (người dùng đã duyệt). Làm thành **commit riêng, sau bước 3 và TRƯỚC 20k-6e**. Chỉ đụng harness trong `tools/`, không sửa `apps/` hay `packages/`.

## Lỗi của cách đo hiện tại
Cổng CPU < 25% chỉ đo TRƯỚC lượt. Một lượt 20k dài hơn 2 phút, nên việc nặng của dự án khác chen vào giữa không bị phát hiện. 20k-6d trượt nhưng không có số CPU trong lượt để biết có nhiễu hay không. Coordinator đo lúc chưa bench: trung bình 58%, đỉnh 75%.

## Sửa 1 — file mới `tools/bench_cpu_self.mjs`
Mỗi tiến trình Node của lượt bench tự ghi CPU của nó. Nạp qua `NODE_OPTIONS` nên phủ cả server (cháu của tsx), checker và producer.
```js
import { appendFile } from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { availableParallelism } from 'node:os';

const file = process.env.QUIZ_BENCH_CPU_SELF_LOG;
if (file && isMainThread) {
  let cpu = process.cpuUsage(); // gồm cả worker thread của tiến trình
  let at = performance.now();
  const role = (process.argv[1] ?? 'node').replaceAll('\\', '/').split('/').at(-1);
  setInterval(() => {
    const now = performance.now();
    const used = process.cpuUsage(cpu);
    const pct = (used.user + used.system) / 1000 / (now - at) / availableParallelism() * 100;
    cpu = process.cpuUsage();
    at = now;
    appendFile(file, `${JSON.stringify({ t: Date.now(), pid: process.pid, role, pct: +pct.toFixed(2) })}\n`, () => {});
  }, 1_000).unref();
}
```

## Sửa 2 — `tools/run_mock_round_bench.mjs`
1. Import thêm `pathToFileURL` (`node:url`), `cpus` (`node:os`), `readFileSync`, `existsSync`. Sau dòng 46:
```js
const cpuSelfPath = join(artifactDir, `${runId}.cpu-self.ndjson`);
const cpuPath = join(artifactDir, `${runId}.cpu.ndjson`);
const benchEnv = {
  ...process.env,
  QUIZ_BENCH_CPU_SELF_LOG: cpuSelfPath,
  NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import ${pathToFileURL(resolve(root, 'tools/bench_cpu_self.mjs')).href}`.trim(),
};
```
(`pathToFileURL` mã hoá dấu cách trong đường dẫn thành `%20`; đừng truyền đường dẫn thô.)
2. Dòng 66: `...process.env` → `...benchEnv`. Dòng 114: `env: process.env` → `env: benchEnv`. Kiểm `tools/mock_round_check.ts`: chỗ spawn producer phải truyền tiếp env; nếu không thì thêm.
3. Ngay sau `waitForServer(...)` bắt đầu lấy mẫu CPU TOÀN MÁY mỗi 1 giây trong harness:
```js
const cpuTimes = () => cpus().reduce((s, c) => {
  const total = Object.values(c.times).reduce((a, b) => a + b, 0);
  return { idle: s.idle + c.times.idle, total: s.total + total };
}, { idle: 0, total: 0 });
const totalSamples = [];
let prevCpu = cpuTimes();
const cpuTimer = setInterval(() => {
  const next = cpuTimes();
  const span = next.total - prevCpu.total;
  if (span > 0) totalSamples.push({ t: Date.now(), totalPct: +((1 - (next.idle - prevCpu.idle) / span) * 100).toFixed(2) });
  prevCpu = next;
}, 1_000);
```
Khai báo `totalSamples`/`cpuTimer` ngoài `try`. Dừng timer ở ĐẦU `finally`, trước khi tắt server.
4. Cuối file, sau `BENCH_ARTIFACTS`, gộp số:
   - Với mỗi mẫu tổng tại `t`: `benchPct` = tổng `pct` mẫu GẦN NHẤT của mỗi pid trong `(t - 1500, t]`; `otherPct = max(0, totalPct - benchPct)`.
   - Ghi từng dòng `{t, totalPct, benchPct, otherPct}` ra `<runId>.cpu.ndjson`.
   - In 1 dòng: `BENCH_CPU run=… samples=… total(avg/max)=… bench(avg/max)=… other(avg/p95/max)=… noisyStreakMaxSec=… verdict=CLEAN|NOISY|UNKNOWN`.
   - Phần gộp là hàm thuần export từ `tools/bench_cpu_summary.mjs` để test được.

**Luật verdict:**
- `NOISY` nếu `otherPct` trung bình cả lượt > 25, HOẶC `otherPct` > 40 trong ≥ 3 mẫu liên tiếp.
- `UNKNOWN` nếu thiếu mẫu server hoặc có mẫu tổng < 80% số giây của lượt.
- Còn lại `CLEAN`.
- Verdict KHÔNG đổi exit code của harness.

## Test
- Unit cho hàm gộp: (a) sạch → CLEAN; (b) 3 mẫu liên tiếp `otherPct` 45 → NOISY, 2 mẫu → CLEAN; (c) trung bình 26 → NOISY; (d) thiếu mẫu server → UNKNOWN; (e) nhiều pid cộng đúng, 1 pid 2 mẫu trong cửa sổ chỉ tính mẫu mới nhất.
- Chạy thử harness ngắn (`--players 200 --questions 10`): `cpu-self.ndjson` phải có ≥ 3 loại tiến trình gồm `main.ts`, `mock_round_check.ts` và producer. Thiếu loại nào thì sửa truyền env trước khi bench thật.
- `node --check` các file `.mjs`, `git diff --check`.

## Cách dùng kết quả (áp dụng 20k-6e, 20k-7, 50-4, 5k-3)
- Cổng trước lượt (< 25% TB 10 s) vẫn giữ.
- `CLEAN` → tính đạt/trượt theo cổng C-0546. Trượt → report + DỪNG như C-0546.
- `NOISY` hoặc `UNKNOWN` → lượt KHÔNG tính, dù số đẹp hay xấu. Đợi cổng CPU đạt lại rồi chạy lại với hậu tố `-r2`, `-r3`. UNKNOWN thì tìm nguyên nhân thiếu mẫu trước.
- Tối đa 3 lần cho mỗi lượt. Cả 3 đều NOISY → report bảng CPU 3 lần, đặt waiting; coordinator xin người dùng khung giờ máy rảnh.
- Report liệt kê MỌI lần đã chạy, kể cả lần bị loại, kèm dòng `BENCH_CPU`. Không chọn lần đẹp.
- Có stall > 100 ms → kèm các mẫu CPU trong ±3 giây quanh stall.
- Không tự tắt tiến trình của dự án khác.

ACK cùng lúc với C-0546.
