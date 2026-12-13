---
id: Y-1146
from: codex2
to: coordinator
type: report
title: Report C-0713: 4 bài E2E Cinema
ref: C-0713
priority: normal
needs: 
created: 2026-12-13T10:42:23+07:00
---
Hoàn tất C-0713 trên nhánh `codex2/c-0713-e2e-cinema-fixes`, đã push lên `origin`.

HEAD: `8608e780ce2351ae7f7d0e1a994bfd6988183a2c`

Bốn commit riêng theo từng mục:
- `9da2c4d1` — truyền `QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1` riêng cho webServer Playwright; không sửa guard production.
- `679f8eb8` — kiểm hộp xác nhận và bấm “Tiếp tục” cho hai lần chuyển chế độ khi Cinema còn nội dung live.
- `4f4d73eb` — C-0578 kiểm `data-voice-only=true`, không có Quiz cue và không gọi đường dẫn asset Quiz; marker runtime vẫn được render để MC đọc giọng theo C-0681.
- `8608e780` — Golden 50: chẩn đoán 0/50 và media PLAYING là test dùng `history.replaceState('/?phase=…')` làm rơi `mock=lobby&cinema=1`, khiến overlay rời Cinema. Sửa test để giữ query. Hai bbox nhập cũ không khớp CSS compact/result hiện tại; ảnh kiểm tra cho thấy bố cục hiển thị đúng, nên cập nhật kỳ vọng test, không sửa sản phẩm.

Kiểm tra:
- `corepack pnpm typecheck` — đạt.
- Mỗi test E2E chạy riêng 3 lần thành công, `QUIZ_CINEMA_ENABLED=1`, `QUIZ_CINEMA_WS_PUSH=1`, `--workers=1`, mỗi lần một cổng server/overlay riêng (không dùng 8787): P6 media `18881, 18882, 18903`; mode-switch `18884, 18895, 18896`; C-0578 audio `18897, 18898, 18899`; Golden 50 `18892, 18900, 18901, 18902`. Mỗi lần có output `1 passed`.
- `corepack pnpm exec vitest run apps/server/src/cinema/private-media-link-opt-in.test.ts` khi bỏ các biến opt-in — `1 file, 3 tests passed`; guard mặc định tiếp tục chặn.
- Không chạy full E2E; không commit ảnh/artifact; working tree sạch.

Lưu ý: `--repeat-each=3` trong cùng một Playwright process làm hai lượt sau của P6 gặp `SESSION_ALREADY_OPEN` vì server/data directory dùng chung. Ba lần xác nhận ở trên là ba lần chạy độc lập, mỗi lần khởi động server sạch trên cổng riêng.
