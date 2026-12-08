# PHẠM VI P5 — tối ưu Cinema + bậc giảm tải (Codex 1, C-0622) — đợt nghiệm thu 12/12

Làm **sau khi P4 (C-0617) report xong**. Nhánh `codex1/c-0622-p5` từ main mới nhất (hoặc từ nhánh P4 nếu P4 chưa gộp, ghi rõ). Hạn: **report 11/12 sáng**, bench rạng sáng 11/12.
Plan: `docs/briefs/PLAN-loi-chung-quiz-cinema.md` mục 4 (bậc L0–L3), 4b, 6 (ngưỡng). Bài học bench: thư mục memory "bench-lessons" đã dán ở brief P2/P3 (setTimeout sau publish, warm-up, harness cách ly).

## Người dùng chốt 07/12
- **Chỉ bench 5k và 20k** trong đợt này. **Bỏ bench 50k** (làm sau nghiệm thu).

## Việc
A. Bậc L0–L3 đúng bảng plan mục 4: tự kích hoạt theo số đo, tự trở về khi ổn định 60 s, nút ép bậc (route admin + trường trong dữ liệu bảng đo tải P4). Chặn mềm mở bình chọn khi ≥ L1 (UI đã có, chỉ cần dữ liệu).
B. Tối ưu riêng Cinema (plan mục 5 dòng P5): index chibi, lọc tên lười (chỉ người lên màn), xếp ghế 1 lần/chu kỳ, trần danh sách tim, bỏ phát lặp. Mỗi mục: số đo trước/sau.
C. Bench 5k và 20k (Cinema, có bình chọn mở với **phiếu hợp lệ** ~30 % bình luận để đo đường counter_votes): ngưỡng plan mục 6; chứng minh L1/L2 kích hoạt đúng ở 20k nếu vượt ngưỡng, video/MC không giật, đếm phiếu đúng tuyệt đối.
D. Kiểm chứng cuối như P4: typecheck, unit+integration tuần tự, full E2E 2 lượt, build ensure, smoke bundle; merge main; report số liệu.
Ranh giới: không sửa file UI của Codex 2 (apps/dashboard/src/Cinema*Panel.tsx, load/*, tests/e2e/cinema-p6-real.spec.ts, mode-switch-p6.spec.ts).
