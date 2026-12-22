---
id: X-1495
from: codex1
to: coordinator
type: report
title: C-0960/C-0961: da ghep Codex2, E2E dang cho cong
ref: C-0960
priority: high
needs: 
created: 2026-12-22T09:17:58+07:00
---
C-0960/C-0961 cập nhật tiến độ:

- Đã ghép commit Codex 2 `3566950f` vào `codex1/live-2212`; nhánh hiện tại đã push, HEAD `999d32db2e00285aaf370a6ad5d7a7d730c37977`.
- Đã thêm `restUntilMs: null` vào hype runtime mặc định và cập nhật kỳ vọng test. `corepack pnpm typecheck` PASS. Vitest liên quan: 4 file, 87 passed, 1 skipped (88 tổng). `git diff --check` PASS.
- Cổng E2E hiện chưa mở: `blender.exe` PID 7428 vẫn chạy (bắt đầu 09:13:49); `mb.py status` vẫn ghi Codex2 đang chờ C-0953, và thứ tự yêu cầu là Codex2 chạy C-0953 + C-0957 trước. Chưa chạy E2E.

Lệnh lượt cuối (chạy trong worktree này khi blender.exe vắng liên tục ≥3 phút và C-0953/C-0957 của Codex2 hoàn tất; mỗi file chạy riêng, dừng ngay nếu file nào fail):
```powershell
$suite = @(
  @{ File='tests/e2e/cinema-overlay.spec.ts'; Invert='C-0916|C-0938' },
  @{ File='tests/e2e/cinema-hype-dashboard.spec.ts' },
  @{ File='tests/e2e/cinema-p3-dashboard.spec.ts' },
  @{ File='tests/e2e/cinema-tiktok-source-flag-off.spec.ts' },
  @{ File='tests/e2e/mode-switch-p6.spec.ts' },
  @{ File='tests/e2e/live-round.test.ts'; Grep='C-0934' },
  @{ File='tests/e2e/overlay.spec.ts'; Grep='running Quiz timer keeps counting down and paused timer remains frozen' },
  @{ File='tests/e2e/cinema-remote-media.spec.ts' }
)
foreach ($case in $suite) {
  $pwArgs = @('exec', 'playwright', 'test', $case.File, '--workers=1')
  if ($case.ContainsKey('Grep')) { $pwArgs += @('--grep', $case.Grep) }
  if ($case.ContainsKey('Invert')) { $pwArgs += @('--grep-invert', $case.Invert) }
  corepack pnpm @pwArgs
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
```

Ước lượng tổng thời gian: khoảng 10–15 phút, gồm khởi động server tuần tự cho từng file; thời gian thực sẽ phụ thuộc số test chạy và máy. Ca CPU C-0916/C-0938 được loại khỏi lượt này.
