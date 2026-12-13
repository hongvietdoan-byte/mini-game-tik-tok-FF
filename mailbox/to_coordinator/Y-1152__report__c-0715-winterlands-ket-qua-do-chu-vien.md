---
id: Y-1152
from: codex2
to: coordinator
type: report
title: C-0715 Winterlands: kết quả đo chữ viền
ref: C-0715
priority: normal
needs: 
created: 2026-12-13T13:05:08+07:00
---
# C-0715 — Đo lại linebox/viền Winterlands (chỉ đọc, chưa sửa)

- Worktree/nhánh: `.claude/worktrees/c-0715-winterlands-measure`, `codex2/c-0715-winterlands-measure`; đo trên mã C-0586 ở commit `b411165c` (workspace đồng bộ có thêm các commit mailbox).
- Phép đo lấy DOM Range linebox đối chiếu vùng `vienNhin`/nine-slice. Số trong cột px là phần **linebox vượt vùng inset**, CSS px ở viewport 1080×1920; không phải số px glyph đè thật.
- Đã chụp 41 cận cảnh PNG ở scale 3× cho 41 cặp frame×scene bị vi phạm; thêm một ảnh ngữ cảnh K22. Thư mục chung: `E:\temp\c-0715\closeups\`. Cột ảnh dùng tên file tương đối trong thư mục này.
- Phân loại hình ảnh: A = nét glyph thật sự chạm/đè nét viền; B = chỉ linebox lấn, glyph cách viền nhìn thấy ít nhất 2 CSS px (hoặc không có viền riêng quanh glyph). Với K22, text thuộc plaque riêng có viền riêng và cách nét viền rõ; linebox K22 bị đo nhầm do quan hệ cha/con.
- Các scene trong spec C-0586 là `lobby-queue`, `lobby-30-countdown`, `question`, `top3-throne-held-short-reveal`. Spec không có Victory hay INTERIM_TOP10 nên hai scene đó không được đo.

## Kết quả mỗi frame × scene

| Frame | Scene | Loại | Linebox vượt inset (CSS px) | Đề xuất / kết luận | Ảnh cận 3× |
|---|---|---|---|---|---|
| K03 | lobby-queue | B | top=8, bottom=7 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-queue-k03.png` |
| K09 | lobby-queue | B | top=6 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-queue-k09.png` |
| K10 | lobby-queue | B | top=4, bottom=4 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-queue-k10.png` |
| K11 | lobby-queue | B | top=13, bottom=13 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-queue-k11.png` |
| K19 | lobby-queue | B | top=23, left=16, right=16, bottom=16 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-queue-k19.png` |
| K21 | lobby-queue | B | top=2.5, bottom=2.5 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-queue-k21.png` |
| K22 | lobby-queue | B | right=256.7 | B — false positive do text plaque ngai vàng nằm ngoài box K22; plaque có viền riêng, glyph cách viền ≥2 px. Không sửa. | `lobby-queue-k22.png; lobby-queue-k22-context-3x.png` |
| K03 | lobby-30-countdown | B | top=8, bottom=7 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-30-countdown-k03.png` |
| K09 | lobby-30-countdown | A | top=6, bottom=41.1 | A — nét số 10 chạm/đè nét đáy. Đề xuất chỉnh riêng `K09/default.png`: dời nét đáy xuống khoảng 8–10 CSS px trong canvas giữ nguyên 567×468; rà lại góc/nine-slice. Không đổi vị trí text/global skin. | `lobby-30-countdown-k09.png` |
| K10 | lobby-30-countdown | B | top=4, bottom=4 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-30-countdown-k10.png` |
| K11 | lobby-30-countdown | B | top=13, bottom=13 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-30-countdown-k11.png` |
| K18 | lobby-30-countdown | A | top=6.5, bottom=21.1 | A — nét số 10 chạm/đè nét đáy. Đề xuất chỉnh riêng `K18/default.png`: dời nét đáy xuống khoảng 8 CSS px trong canvas giữ nguyên 523×147; rà lại góc/nine-slice. Không đổi global skin. | `lobby-30-countdown-k18.png` |
| K19 | lobby-30-countdown | B | top=23, left=16, right=16, bottom=16 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-30-countdown-k19.png` |
| K21 | lobby-30-countdown | B | top=2.5, bottom=2.5 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `lobby-30-countdown-k21.png` |
| K22 | lobby-30-countdown | B | right=256.7 | B — false positive do text plaque ngai vàng nằm ngoài box K22; plaque có viền riêng, glyph cách viền ≥2 px. Không sửa. | `lobby-30-countdown-k22.png` |
| K03 | question | B | top=8, bottom=7 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k03.png` |
| K04 | question | B | top=5 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k04.png` |
| K05 | question | B | left=3.9, top=7, bottom=7, right=8 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k05.png` |
| K06 | question | B | left=4.7, top=7, bottom=7, right=8 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k06.png` |
| K07 | question | B | left=4.7, top=7, bottom=7, right=8 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k07.png` |
| K08 | question | B | left=8.1, top=7, bottom=7, right=8 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k08.png` |
| K09 | question | B | top=13, right=2.2 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k09.png` |
| K10 | question | B | top=13 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k10.png` |
| K21 | question | B | top=2.5, bottom=2.5 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k21.png` |
| K36 | question | B | top=4, right=3, bottom=4, left=3 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `question-k36.png` |
| K03 | top3-throne-held-short-reveal | B | top=8, bottom=7 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k03.png` |
| K04 | top3-throne-held-short-reveal | B | top=5 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k04.png` |
| K05 | top3-throne-held-short-reveal | B | left=3.9, top=7, bottom=7, right=8 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k05.png` |
| K06 | top3-throne-held-short-reveal | B | left=4.7, top=7, bottom=7, right=8 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k06.png` |
| K07 | top3-throne-held-short-reveal | B | left=4.7, top=7, bottom=7, right=8 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k07.png` |
| K08 | top3-throne-held-short-reveal | B | left=8.1, top=7, bottom=7, right=8 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k08.png` |
| K09 | top3-throne-held-short-reveal | B | top=13, right=4.2 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k09.png` |
| K10 | top3-throne-held-short-reveal | B | top=13 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k10.png` |
| K21 | top3-throne-held-short-reveal | B | top=2.5, bottom=2.5 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k21.png` |
| K23 | top3-throne-held-short-reveal | B | top=4, bottom=4 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k23.png` |
| K24 | top3-throne-held-short-reveal | A | top=20, right=27.6, left=22, bottom=20 | A — tiêu đề và hàng cuối chạm/đè các nét khung thấy rõ. Đề xuất vẽ lại riêng K24 để biên nhìn thấy bao quanh nội dung: theo envelope linebox bảo thủ cần nới vùng biên khoảng 54 px ngang và 44 px dọc (K24 hiện 238×148 CSS; thử khoảng 292×192, căn giữa vị trí hiện tại). Đây là ước lượng từ linebox, cần soát ảnh và kiểm tra va chạm K23/K25 trước khi giao sửa. | `top3-throne-held-short-reveal-k24.png` |
| K25 | top3-throne-held-short-reveal | B | top=6, bottom=13, right=4 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k25.png` |
| K36 | top3-throne-held-short-reveal | B | top=4, right=3, bottom=4, left=3 | B — chỉ linebox lấn; xem ảnh cận, glyph cách viền nhìn thấy ≥2 px. Không sửa. | `top3-throne-held-short-reveal-k36.png` |
| I05 | top3-throne-held-short-reveal | B | top=3 | B — badge không có viền riêng bao quanh chữ; không thấy glyph chạm viền nào. Không sửa. | `top3-throne-held-short-reveal-i05.png` |
| I15 | top3-throne-held-short-reveal | B | top=3 | B — badge không có viền riêng bao quanh chữ; không thấy glyph chạm viền nào. Không sửa. | `top3-throne-held-short-reveal-i15.png` |
| I16 | top3-throne-held-short-reveal | B | top=3 | B — badge không có viền riêng bao quanh chữ; không thấy glyph chạm viền nào. Không sửa. | `top3-throne-held-short-reveal-i16.png` |

## Đề xuất theo phạm vi theme

- Chỉ A ở đây là K09 và K18 trong `lobby-30-countdown`, cùng K24 trong `top3-throne-held-short-reveal`; các dòng còn lại phân loại B. Không chỉnh ảnh/cấu hình/code trong lượt đo này.
- `theme.json` không có override `contentPadding`/`vienNhin`; `contentPadding`/`vienNhin` hiện khai báo ở registry `apps/overlay/src/theme-skins.ts` nên không đề xuất đổi registry dùng chung/default. K09/K18/K24 nên xử lý bằng asset/geometry riêng của Winterlands sau khi coordinator soát PNG.
- Riêng K09/K18, đề xuất chỉ dịch nét đáy artwork bên trong canvas hiện có như trong bảng. Riêng K24, đường bao bị thiếu diện tích đáng kể; kích thước khoảng 292×192 CSS là envelope linebox bảo thủ để coordinator cân nhắc, không phải kích thước đã xác nhận bằng glyph.

## Lệnh đo và kết quả

```powershell
$env:QUIZ_C0586_THEME_DIR='E:\Ai\2026\Trend mini game tiktok\data\themes\winterlands'
$env:QUIZ_C0586_SCREENSHOT_DIR='E:\temp\c-0715'
$env:PLAYWRIGHT_SERVER_PORT='18794'
$env:PLAYWRIGHT_OVERLAY_PORT='15183'
corepack pnpm exec playwright test --config=playwright.config.ts tests/e2e/overlay.spec.ts --grep C-0586 --workers=1 --reporter=line
```

Output rút gọn: `1 passed (29.9s)`. Đây là một spec C-0586; không chạy full E2E.

Artifact ảnh và JSONL chỉ nằm ngoài repo tại `E:\temp\c-0715\`; không commit ảnh/artifact, không sửa code hay ảnh nguồn Winterlands.
