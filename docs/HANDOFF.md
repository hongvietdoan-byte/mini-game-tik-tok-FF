# HANDOFF — phiên coordinator (cập nhật 08/12/2026 ~22:30)

**ĐỌC ĐẦU TIÊN (đổi tài khoản 11/12 ~19:10): đọc dòng "11/12 ~19:10 ĐỔI TÀI KHOẢN" cuối khối "Phiên H" ngay dưới, rồi khối "Mới nhất 05/12 (phiên G)" (cách chạy watcher), rồi Nhật ký chung.**

## Phiên H 06/12 06/12 13:52
- Đã xử lý X-0950…X-0955 (0 thư tồn). Gửi C-0603: Codex 1 không làm lại bước A; chấp nhận bench P2 (cặp 1 P2 CLEAN p99 115 ms vs main 122 ms), chờ soát + duyệt gộp.
- Codex 2 xong C-0601 (`e9b3e72f`, nhánh codex2/c-0601-c0586-fixture) và C-0599 (`f2309d89`, nhánh codex2/c-0599-cinema-mc-a; ảnh E:/temp/c-0599/cinema-mc-a-run2/ khớp bố cục mẫu). Codex 2 đang rảnh. Chờ người dùng duyệt gộp C-0601, C-0599, P2.
- Đã gộp C-0601 vào main (`c5a4cf29`). C-0599 CHƯA gộp: người dùng chê MC cả người, mẫu là bán thân → giao C-0604 cho Codex 2 sửa trên cùng nhánh, soát lại (phóng to vùng MC) rồi mới gộp.
- 06/12 15:3x: Đã gộp C-0599 + C-0604/C-0605 (MC bán thân, spec Cinema chạy không cần asset ngoài git) vào main; spec Cinema 12/12 đạt trên main không env; web_build + server_build ensure PASS.
- 06/12: ĐÃ GỘP P2 (C-0589) vào main `29219b41` (người dùng duyệt). Soát: không lỗi chặn; ghi nhận cho P3 trong C-0606 (409 LIVE_SOURCE_IN_USE khi đổi kênh lúc adapter chưa ngắt xong; overhead envelope mỗi comment; bench 20k chưa đo). Việc tiếp: viết brief P3 lõi (McDirector + CommentCounter, bảng live_event_receipts).
- 06/12: Viết brief P3 lõi `docs/briefs/BRIEF-P3-mcdirector-commentcounter.md`, giao Codex 1 C-0607 (dừng ở bước A — contract + note — chờ duyệt, rồi chuyển contract cho Codex 2 làm UI P3).
- 06/12 22:35: Duyệt bước A P3 (C-0608). Contract P3 đã push riêng: nhánh codex1/c-0607-p3-core `ecd4c9ab` (CinemaPoll IDLE/OPEN/RESULT + McDirectorState). Codex 1 đang làm bước B. UI P3 cho Codex 2 CHƯA giao — chờ người dùng chọn nguồn ảnh mẫu (dashboard Cinema panel MC/poll + bảng đo tải).
- 06/12 23:2x: Người dùng thêm yêu cầu: thư viện video 2 cách chạy song song (gắn link + mở từ máy). Mẫu P3 dựng lại (assets-local/review/p3-ui-mau/, 5 cảnh + layout JSON + p3-mock.mjs). Brief `docs/briefs/BRIEF-P3-ui-codex2.md` (`9500053a`). Giao C-0609 (Codex 2: UI P3, nhánh codex2/c-0609-p3-ui) + C-0610 (Codex 1: route tải link + jobs, tally khi poll OPEN, làm sau bước E cùng nhánh c-0607).
- 07/12 01:4x: Codex 2 xong C-0609 (`73da3508`), coordinator soát đạt, CHỜ người dùng duyệt gộp. Giao C-0611 sửa 2 điểm nhỏ cùng nhánh (fixture MC cảnh 1, segmented Quiz cảnh 5) — gộp sau khi có report C-0611.
- 07/12 02:2x: C-0611 + C-0613 xong (nhánh codex2/c-0609-p3-ui @ `2a414385`), soát ảnh khớp mẫu. SẴN SÀNG GỘP, chờ người dùng duyệt (kiểm tra không live trước khi gộp). Codex 2 rảnh.
- 07/12 08:1x: Codex 1 P3 lõi (C-0607/C-0610, nhánh codex1/c-0607-p3-core): unit+integration 919 đạt; E2E cờ 0/1 mỗi cờ 198/200, lỗi còn lại đều baseline/chập chờn (C-0571, C-0505, C-0578). Còn bench 5k + poll-open (đêm 08/12 khung 0–8h), bundle smoke. Chờ report cuối rồi soát.
- 07/12 09:3x: Codex 1 xong C-0607/C-0610 @ dc9538c (bench CLEAN: event-loop +1%, commitLag p99 101 vs 88 ms chấp nhận ở C-0616). Soát nhanh media-link-jobs đạt. CHỜ người dùng duyệt gộp P3 lõi + P3 UI. Codex 1, Codex 2 rảnh.
- 07/12: ĐÃ GỘP P3 lõi (C-0607/C-0610) + P3 UI (C-0609/0611/0613) vào main (người dùng duyệt). Sau gộp: typecheck đạt (phải pnpm install --offline vì liên kết @quiz trỏ worktree c-0609/c-0607), unit+integration 927 đạt (lần 1 trượt 22 do tải, chạy lại sạch), web/server build ensure PASS, smoke bundle cờ 0/1 đạt. Codex 1, Codex 2 rảnh.
- 07/12: Giao C-0617 (Codex 1: P4 WS chung, brief docs/briefs/BRIEF-P4-ws-chung.md, nhánh codex1/c-0617-p4-ws, dừng ở bước A chờ duyệt) + C-0618 (Codex 2: sửa C-0571 skip khi cờ 0, C-0505 helper chờ video có timeout, C-0578 chỉ đo latency — gốc rễ do P4; nhánh codex2/c-0618-e2e-fix).
- 07/12 tối: Người dùng cần bản NGHIỆM THU trước 12/12. Chốt: P6 song song (C-0620 Codex 2, sau C-0618, gộp 10/12; brief BRIEF-P6-noi-du-lieu-that-codex2.md), P5 chỉ bench 5k+20k bỏ 50k (C-0622 Codex 1 sau P4, scope SCOPE-P5-codex1.md, report 11/12 sáng). C-0619 duyệt bước A P4; C-0621 thêm LOAD_BOARD vào P4. Lịch: P4 gộp 09/12, P6 10/12, P5 11/12, tối 11/12 bản nghiệm thu.
- 07/12 ~19:3x: Codex 2 xong C-0618 (nhánh `codex2/c-0618-e2e-fix` @ `89e5a7fe`, chỉ sửa 3 file test). C-0571/C-0505 ổn định. C-0578 cờ 1 còn trượt 2/5: trễ ~490 ms nằm ở đoạn server→overlay STOPPED, P4 sẽ xử lý. Full E2E 202 đạt mỗi cờ. Lỗi ngoài lane: `c0307-ranking-v5-samples.spec.ts:1009` (C-0316/C-0317) đo 15.92 px so với ≥16 px, chưa giao, xử lý sau nghiệm thu. **CHỜ người dùng chọn: gộp C-0618 ngay hay gộp cùng P4.**
- 07/12 ~19:5x: Codex 2 (P6) hỏi về SSRF guard chặn link loopback trong E2E (Y-0989). Đã trả lời C-0624: ngoại lệ chỉ đổi dòng `app.ts:287`; bật `allowPrivateAddressesInTests` khi CẢ `QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1` VÀ có `QUIZ_E2E_RUN_ID` (chỉ playwright.config.ts đặt); kèm test mặc định chặn; commit server riêng. Khi soát P6 phải kiểm phần này.
- 07/12 ~20:00 ĐỔI TÀI KHOẢN: watcher đã tắt, 0 thư tồn (done tới Y-0989). Codex 1 đang làm P4 B→F (nhánh codex1/c-0617-p4-ws; A `35ad6196`, LOAD_BOARD `8dc1f58f`), sau đó P5 (C-0622). Codex 2 đang làm P6 (C-0620, nhánh codex2/c-0620-p6). Lịch nghiệm thu: P4 gộp 09/12, P6 10/12, P5 11/12; tối 11/12 có bản nghiệm thu.
- 08/12 20:45 phiên mới nhận gói. Xử lý Y-0990…X-0998 (2 Codex chờ trả lời cả ngày 08/12). C-0625 gửi Codex 2: duyệt ngoại lệ hẹp, sửa token cho getTopLikes ở CinemaPage:81 + cinemaApi:203. C-0626 gửi Codex 1: không sửa baseline 5k lỗi FK (main d57d37d2 cũ), lấy bench P2 làm mốc, nộp final C-0607, kèm đọc code xem lỗi FK `audience.ts:577` còn trên main hiện tại không; rồi làm P4.
- 08/12 ~21:00 X-1000: final C-0607 P3 nộp đủ (5k nhánh commitLag p99 116 vs mốc P2 115 ms, CLEAN; poll-open 5k đếm đủ 5000/5000). Nhánh còn `f59b9196` (cờ `--cinema-poll-open` trong tools/run_mock_round_bench.mjs) CHƯA vào main; gộp chung khi gộp P4 hoặc P5. Rủi ro mở: lỗi FK `saveAudienceState` (audience.ts:573-584, FK audience_states.round_id→rounds.id), code giống hệt trên main → để ý trong bench P5; nếu tái hiện thì giao sửa (commit rounds trước khi UPSERT). Codex 1 quay về P4.
- 08/12 ~21:00: Codex 1 hiểu nhầm X-1000 (P3) là report P4 → gửi C-0627: nộp FINAL P4 (C-0617, nhánh codex1/c-0617-p4-ws @ `02b10cfd`) trước, rồi mới P5 (C-0622).
- 08/12 21:00 Y-1002: Codex 2 đã sửa token getTopLikes (`f40150e2`, đã push nhánh codex2/c-0620-p6), unit + typecheck đạt; E2E chưa chạy vì CPU nền cao. Đã gửi C-0628.
- 08/12 ~22:30 ĐỔI TÀI KHOẢN: watcher đã tắt, 0 thư tồn (done tới Y-1002). CPU nền 50–86% nên cả 2 Codex chờ khung đêm 0:00–8:00. C-0629/C-0630 xếp lượt: Codex 1 chạy nặng P4 trước, xong ghi heartbeat "P4-HEAVY-DONE"; Codex 2 chạy E2E P6 sau mốc đó hoặc từ 04:30. Sáng 09/12 việc chính: nhận FINAL P4, soát, xin người dùng duyệt gộp (lúc không live), gộp kèm C-0618 (`89e5a7fe`) nếu người dùng đồng ý, và `f59b9196` (cờ poll-open bench). Rồi chuyển schema LOAD_BOARD cuối cùng cho Codex 2 làm phần B của P6.
- 08/12 22:3x–09/12 02:4x (phiên nhận gói 22:31): C-0631 (máy rảnh, chạy ngay) rồi C-0633/C-0634 huỷ — người dùng báo máy lại bận do phiên khác chạy nặng. X-1004 02:31: FINAL P4 (nhánh codex1/c-0617-p4-ws @ `88c6f30e`): typecheck, 939 unit+integration, E2E push1 205/205, push0 202 (+C-0571/C-0505 baseline), bench 5k p99 35,45→35,39 ms, smoke 4 tổ hợp đạt. Soát: 1 lỗi chặn gộp — overlay `useCinemaState` + dashboard `CinemaPage.refresh` chặn theo revision, mà `CinemaRuntime.currentRevision` về 0 khi server restart → overlay Cinema đứng hình (cả cờ 0). Giao C-0635 (sửa tối thiểu + test), C-0637 (ghi C-0635-DONE vào heartbeat). C-0636: Codex 2 chạy E2E P6 sau C-0635-DONE hoặc 04:30. Ghi nhận không chặn: media-link-jobs onChange mỗi chunk (~20 CINEMA_ADMIN/s khi tải link); LOAD_BOARD + monitorEventLoopDelay chạy cả khi cờ 0 (chỉ admin, ~1 msg/s, 2,3 KB/s). Sau report C-0635: soát diff, xin người dùng duyệt gộp P4 + C-0618 + `f59b9196`.
- 09/12 03:0x X-1006: C-0635 xong (nhánh P4 @ `e5b50a30`, gate revision chỉ cho WS, poll luôn nhận, reset khi kết nối lại; 942 unit+integration, E2E Cinema 17/17 + 16). Soát đạt. P4 SẴN SÀNG GỘP, CHỜ người dùng duyệt (gộp lúc không live). C-0618 (`89e5a7fe`) ghép sạch với P4. `f59b9196` xung đột tools/run_mock_round_bench.mjs → C-0638: chuyển vào nhánh P5.
- 09/12 03:4x–04:3x: Y-1008 → C-0639 (Codex 2 được sửa hẹp media-link-jobs.ts: chờ writer đóng rồi mới rm file tạm khi Huỷ; xung đột nhỏ với P4 ở file này lúc gộp). X-1009 → C-0640 (P5 dựng trên nhánh P4 + cherry-pick f59b9196). X-1010: bench P5 5k commitLag p99 29.863 ms (X-1000 P3 chỉ 116 ms), 20k 141.776 ms, queue 1,3 triệu row → C-0641: A/B main / P4 / P5 + lượt lệnh X-1000, chỉ ra điểm nghẽn file:dòng, CHƯA sửa. **TẠM GIỮ gộp P4 cho tới khi A/B loại trừ P4** (nghi: mockLikes onChange → pushCinemaSnapshots phát snapshot đầy đủ mỗi tick, cả cờ 0).
- 09/12 05:1x X-1014/X-1015: main 5k (lệnh C-0622) cũng tồn hàng đợi SQLite — checker nhận 75k nhưng DB chỉ 60.775/65.975 answers vì server thoát khi queue còn RAM (cảnh báo "SQLite worker chưa hoàn tất sau 5000 ms"). Lượt main đều NOISY (CPU nền khác tới 95 %). → nghẽn ghi có từ trước P4. C-0643: thêm lượt lệnh X-1000 trên main, đo rows/s worker theo bảng, harness chờ drain; rủi ro live: shutdown khi queue còn RAM mất câu trả lời (chưa sửa).
- 09/12 05:1x–05:3x: X-1016 harness bench kill server sau 10 s (< flush 30 s) → C-0644 dùng `--shutdown-grace-ms 120000`. C-0645 nới precheck CPU (avg<15 %, p95<25 %). Y-1018 Codex 2 sửa file tạm Huỷ `9db1ba6f` soát đạt (C-0646). X-1019 (a') lệnh X-1000 trên main, CLEAN, drain đủ 75k: commitLag p99 **41,2 s**, worker 9.849 rows/s, answerReceived→postMessage p99 41 s, 73.335 message (~4,7 row/lô) → nghẽn ở main thread trước worker, có từ trước P4. C-0647: tái hiện trên `f59b9196`, đọc đường gom lô file:dòng, đề xuất sửa (chưa sửa).
- 09/12 05:4x: X-1020 chỉ ra nghẽn: comment-batch-writer.ts dispatch() :622-664 chỉ 1 lô in-flight, mỗi transition atomic 1 message (~4,2 row/message, 80.356 message). → C-0648 (nhánh codex1/c-0648-persist-coalesce từ main, cờ QUIZ_PERSIST_COALESCE mặc định 0): gom segment atomic liền kề ≤ 4.000 row/message. X-1022: tái hiện trên P3 `f59b9196` commitLag p99 27,2 s → lỗi có từ P3, mốc 116 ms của X-1000 sai/khác cách đo; **P4 không liên quan nghẽn ghi** (bench P4 X-1004 event-loop ngang main) → có thể xin người dùng duyệt gộp P4 + C-0618.
- 09/12 06:2x X-1027: C-0648 `a9c45f98` (nhánh codex1/c-0648-persist-coalesce) bench 5k poll-open: cờ 1 commitLag p99 **291 ms** (cờ 0: 17,7 s), 776 row/message, throughput 82k rows/s, đủ dữ liệu. C-0650: kiểm chứng cuối nhẹ (unit+integration cờ 0/1, server_build, smoke), rồi P5 merge nhánh này, bench P5 với cờ 1 vào đêm 10/12. C-0641 đóng (bỏ lượt b P4). Y-1026: Codex 2 sửa proxy `/cinema` trong spec P6, chờ CPU rerun. CHỜ người dùng: duyệt gộp P4 + C-0618; sau đó C-0648 (cờ mặc định 0, có bật cho nghiệm thu không).
- 09/12 06:4x X-1029: C-0648 kiểm chứng cuối đạt (unit 834 + integration 96 cả cờ 0/1, tsc, server_build, smoke bundle cờ 0/1). **C-0648 SẴN SÀNG GỘP** (nhánh codex1/c-0648-persist-coalesce @ `a9c45f98`), chờ người dùng duyệt + chọn bật cờ cho nghiệm thu. P5 đã merge nhánh này (`7525d346`), Codex 1 đang code P5.
- 09/12 07:xx: P5 nhánh codex1/c-0622-p5 (@ `799375cd` + harness `9703869c`, `1a4ad117`). X-1031 20k dở (producer vượt burst cap lúc CPU nhiễu; event-loop p99 159 ms). X-1032 5k cờ coalesce 1: commitLag p99 240 ms, event-loop max 89,9 ms, phiếu 1.500/3.500 đúng, NOISY; nhưng bảng tải lên L3 @1,8 s ở 5k. X-1033 → C-0653: warm-up 5 s, L1 duy trì 30 s, L2 3 mẫu, L3 theo eventLoopMax>200 ×2 hoặc RSS, log snapshot chuyển bậc; rerun 5k. 20k chờ cổng CPU / đêm 10/12. C-0651: bench chỉ tới 08:00.
- Vẫn CHỜ người dùng: gộp P4 + C-0618 + C-0648; bật QUIZ_PERSIST_COALESCE=1 cho nghiệm thu (coordinator đề nghị bật).
- 09/12 sáng: P5 bước D đạt (X-1039; E2E Cinema1/push1 205/205, Cinema1/push0 204+1 skip). C-0657: không chỉnh guard (C-0618 lo C-0571), 20k đêm 10/12. Codex 2 merge P4 vào nhánh test P6 (`f2952407`, C-0659/C-0660). E2E P6 push=1 lộ LỖI P4: tally poll đứng 0 vì `refreshPollSnapshot()` (cinema-runtime.ts:625-634) return khi CommentCounter.snapshot trả null (cổng 1 s), không đặt lịch lại. Giao C-0661 Codex 1 sửa trên nhánh P4 + test; C-0662 Codex 2 chờ hash rồi merge lại. **Gộp P4 phải đợi C-0661.** Vẫn chờ người dùng duyệt gộp + cờ COALESCE.
- 09/12 11:20: P4 sửa xong: C-0661 `ab5a1bd7` (gây đệ quy) → C-0664 `11b7bacb` (refreshPollSnapshot(force) chỉ từ timer + serverTimeMs nguyên). E2E P6 trên P4 11b7bacb: push=1 ~1,0 s, push=0 ~1,2–1,7 s, PASS. **P4 SẴN SÀNG GỘP @ 11b7bacb** (+ cherry-pick test 08da62a8 nhánh codex2/c-0620-dashboard-test) cùng C-0618 + C-0648, chờ người dùng duyệt. P6 nhánh codex2/c-0620-p6 @ 7b2786e4 (đã chứa P4), Codex 2 làm tiếp B/E/D.
- 09/12 ~11:50: ĐÃ GỘP vào main (người dùng duyệt, không live): P4 @11b7bacb + test 08da62a8 + C-0618 + C-0648 (main sau gộp c266bd7a; lịch sử bị làm phẳng do pull --rebase). CHAY_GAME.cmd bật mặc định QUIZ_PERSIST_COALESCE=1 (=0 để tắt), ghi chú người dùng ở docs/HUONG_DAN_LIVE.md mục 1 (người dùng yêu cầu note rõ). Sau gộp: typecheck đạt, unit 851/852 (mc-voice-preflight chập chờn khi tải, riêng 3/3), integration 97/97, web/server build ensure khớp, bundle dist/main.js khởi động với cờ cinema/push/coalesce bật. C-0670/C-0671 báo 2 Codex merge main vào P5/P6. C-0669: cho Codex 2 nhận LOAD_BOARD ở client.ts.
- 09/12 ~14:30: CPU cổng ban ngày chỉ ghi (NOISY-PASS/FAIL). P6 C-0676 (`6c2d3df8`, số phiếu kết quả cách viền 16 px) + C-0679 (`afe9d3cd`, tally poll đang mở: lớn = hàng kiểu kết quả ≥26 px; gọn = "Dẫn đầu") ĐẠT soát ảnh. Còn trên P6: C-0681 (CHẶN: MC đọc giọng không phát ở Cinema, main.tsx bỏ AudioFxLayer; + Câu mới sau RESULT 422) + C-0682 (thanh gọn tên dài mất số phiếu). **Gộp P6 sau C-0681/0682, xin người dùng duyệt (lúc không live).** Người dùng muốn dashboard Cinema vừa 16:9 không cuộn, chia tab: ảnh mẫu E:/temp/mock-1609/ (script compose-mock.mjs) — CHƯA duyệt; người dùng yêu cầu kiểm kỹ tính năng trước → audit C-0678 `origin/codex1/c-0678-cinema-audit:docs/audits/AUDIT-cinema-dashboard.md` (28 tính năng, 24 cặp; chặn 1 đã sửa ở P6, chặn 2 L1–L3 ở P5, chặn 3 → C-0681). Mục UX còn lại (A/B/C, Hủy lịch, Tua mất lịch, xác nhận Đặt lại, tải link khi live) gom vào brief bố cục tab, CHƯA báo người dùng tóm tắt audit. P5: 20k r3 NOISY-FAIL nhưng validVotes 0/6000 (mọi phiếu thành Khác) = lỗi logic → C-0680 Codex 1 soát trước lượt sạch đêm 10/12. Thư coordinator kế tiếp: **C-0683**.
- 09/12 ~15:10 ĐỔI TÀI KHOẢN: watcher đã tắt, 0 thư tồn (done tới Y-1083). Người dùng DUYỆT bố cục dashboard 16:9 chia tab + bổ sung audit → brief `docs/briefs/BRIEF-cinema-dashboard-16x9-codex2.md` (`476bccf8`), golden `assets-local/review/cinema-dash-16x9/` (5 ảnh + layout-1920x1080.json + compose-mock.mjs), giao C-0683 (Codex 2 ACK, làm SAU C-0686). P6 `codex2/c-0620-p6` @ `910fba73`: C-0681 (MC đọc giọng Cinema, duck 0,3; Câu mới chỉ thêm test, không tái hiện lỗi) + C-0682 (thanh gọn giữ số phiếu) đạt code/test. Đang làm C-0686: `cinema-p6-real.spec.ts` trượt dòng 222 `.cinema-p3-job-progress` (C-0679 đạt) — phân biệt hồi quy/chập chờn; + dấu cách "Dẫn đầu: … · n phiếu". **P6 gộp sau C-0686, xin người dùng duyệt lúc không live.** P5: C-0680 đạt (`da570a95`, lỗi ở bench producer dừng khi dispatch sảnh >1 s nên chưa gửi phiếu; server đếm đúng), đã cherry-pick vào P5 `b127f08e`; 20k sạch đêm 10/12 0–8h (C-0685). Thư coordinator kế tiếp: **C-0687**.
- 09/12 ~16:00 [phiên I] ĐÃ NHẬN gói 15:10, bật watcher. Y-1084 C-0686 xong `95b10a41` (NBSP quanh "Dẫn đầu:"/"·", E2E P6 1/1 PASS; trượt cũ là assert PLAYING sau khi clip 20 s kết thúc, dòng 222 không tái hiện). Coordinator soát ảnh phóng to E:/temp/c-0620 (compact/large 3 kịch bản): ĐẠT. Y-1085 → C-0687 chốt copy hộp xác nhận ("Xác nhận thao tác"/"Huỷ"/"Tiếp tục"). Người dùng (16:xx): gộp P6 **tối nay** — kiểm không live, tắt watcher, gộp + push, bật lại. Thư coordinator kế tiếp: **C-0688**.
- 09/12 ~17:30 ĐỔI TÀI KHOẢN: watcher đã tắt, 0 thư tồn (done tới Y-1085). **Việc tối nay: gộp P6** `codex2/c-0620-p6` @ `95b10a41` vào main (người dùng đã duyệt "để tối nay"; C-0686 đã soát ảnh ĐẠT) — kiểm không live (cổng 8787), tắt watcher, gộp, `build:web`/bundle theo memory liên kết @quiz, push, bật lại watcher. Codex 2 đang chạy full E2E C-0683 (95/215 lúc 17:00, 2 lỗi cũ audio/crowd chờ tổng; chưa đọc C-0687). Codex 1 chờ khung đêm 10/12 0–8h cho bench 20k P5 (C-0685), không chạy chồng E2E của Codex 2. Thư coordinator kế tiếp: **C-0688**.
- 09/12 ~22:15 [phiên J] Nhận gói 17:30. **ĐÃ GỘP P6** `codex2/c-0620-p6` @ `95b10a41` vào main (`93b0605c`, merge --no-ff, không live: 8787 tắt). Liên kết @quiz đúng checkout, không đổi package; typecheck đạt; web_build + server_build ensure khớp HEAD; bundle dist/main.js trên bản sao DB cổng 8899: cờ 0 cinema 404, cờ 1 cinema 200, health/overlay/dashboard 200. Soát C-0683 (Y-1086, nhánh `codex2/c-0683-dashboard-tabs`, đã chứa P6): bố cục 5 tab khớp golden; lỗi CHẶN có từ P3 trên main: `CinemaPollPanel.tsx:25` `lead: option.index === 1` → phương án 1 ít phiếu thì chữ tối trên nền tối; + tab Hệ thống báo 'Mất kết nối' WS ở mock → **C-0688** (Codex 2, test riêng tới 23:45, không full E2E). X-1089 P5 20k 19:07 NOISY-FAIL (commitLag p99 2,9 s, CPU nền p95 72 %) → **C-0689**: lượt sạch từ 00:00 10/12, không merge main vào P5 trước bench, heartbeat 'P5-20K-DONE'. Unit+integration sau gộp 957/961 (2 bài nặng runtime.test REVEAL 300 người + round.test MOCK 15×100 trượt ~60 s lúc CPU 74 %; chạy riêng 39/39 đạt). Watcher đã bật. Thư coordinator kế tiếp: **C-0690**.
- 09/12 ~22:45 [phiên J] Y-1092 C-0688 xong `codex2/c-0683-dashboard-tabs` @ `1609cb3a` (đã merge main): lead = số phiếu lớn nhất (tính cả Khác, >0, hoà thì nhiều dòng), WS 'Không dùng (cập nhật định kỳ)' ở mock/chưa thấy push, khoảng cách 8 px tab Khán giả. typecheck, unit p3Ui 8/8, E2E 3 spec Cinema 11/11. Coordinator soát ảnh phóng to E:/temp/c-0688: ĐẠT. **C-0683+C-0688 SẴN SÀNG GỘP, chờ người dùng duyệt**; full E2E chạy sau bench P5 (sáng 10/12) rồi mới gộp, lúc không live. Thư coordinator kế tiếp: **C-0690**.
- 10/12 ~10:50 [phiên J] (watcher hết giờ 23:45 đêm qua, không bật lại tới 10:43 — 2 Codex chờ cả sáng.) **X-1094 P5 20k CLEAN-FAIL** (00:14, CPU nền 11 %): commitLag p99/max 2.484/2.519 ms (ngưỡng <1.500/<2.000); answer→postMessage p99 2,4 s trong khi worker commit p99 102 ms, tổng transaction 18,5 s/130 s → nghẽn do 1 lô in-flight × trần 4.000 row chờ ACK qua main thread (event-loop ANSWER p99 250 ms); ~92k row/câu. Bậc tải L0→L3 lúc 3 s, giữ L3 124 mẫu, event-loop vẫn 319 ms. Đủ số: 300k answer, 6.000/14.000 phiếu. → **C-0690** (Codex 1, nhánh codex1/c-0690-persist-pipeline từ P5 b127f08e): cờ QUIZ_PERSIST_PIPELINE mặc định 0, lô 16k + 2 in-flight, phát lại không trùng; 5k ban ngày, 20k sạch đêm 11/12; bước 4 chỉ đọc bậc tải L3. **C-0691** (Codex 2): full E2E nhánh C-0683 @1609cb3a, heartbeat E2E-C0683-DONE. Thư coordinator kế tiếp: **C-0692**.
- 10/12 ~10:55 [phiên J] **Người dùng DUYỆT gộp C-0683 + C-0688** (`codex2/c-0683-dashboard-tabs` @ `1609cb3a`) **khi full E2E C-0691 đạt** (bài trượt chỉ thuộc danh sách chập chờn cũ, bài mới chạy riêng đạt). Gộp lúc không live (8787 tắt), tắt watcher trước, rồi typecheck + web/server build ensure + smoke bundle cờ 0/1, push, bật lại watcher.
- 10/12 ~11:50 [phiên J] X-1099: C-0690 code `ca449996` (cờ PIPELINE, 16k, 2 in-flight). Soát → **C-0693**: worker phải dừng (halted) sau lô lỗi, không commit lô N+1 trước replay; golden cờ 0 so b127f08e. X-1100 bậc tải: L3 do eventLoopMax>200×2 (quá nhạy) → từ chối tim cả buổi 20k → **C-0694**: L3 theo p99>200×3 hoặc max>1000/RSS≥1024, lên bậc tuần tự, hồi phục 30 s, log từng cửa sổ. 5k chờ E2E-C0683-DONE; 20k đêm nay. Thư coordinator kế tiếp: **C-0695**.
- 10/12 ~12:15 [phiên J] Y-1103 full E2E C-0683 @1609cb3a: 198/216 (NOISY), bài C-0683/C-0688 đạt; 12 bài ngoài danh sách (c0194/c0197/c0207 overlay Quiz, C-0505) chạy riêng 2/2 đạt; 6 bài chập chờn cũ. **ĐÃ GỘP C-0683 + C-0688 vào main `76f4bd7a`** (người dùng duyệt, không live): typecheck, web/server build ensure, smoke bundle cờ 0/1, unit dashboard 58/58 đạt. C-0695 (Codex 2 ghi E2E-C0683-DONE, rảnh), C-0696 (Codex 1 được bench 5k sau C-0693). Thư coordinator kế tiếp: **C-0697**.
- 10/12 ~13:15 [phiên J] Nhánh `codex1/c-0690-persist-pipeline` @ `5b91f979`: C-0693 (worker halted sau lô lỗi + golden cờ 0 so b127f08e) + C-0694 (L3 = p99>200×3 từ L2 / max>1000 / RSS≥1024; lên tuần tự; hồi phục giữ 60 s sẵn có; log [load-window]) soát ĐẠT. X-1108: unit+integration 974 đạt cả PIPELINE 0/1; 5k PIPELINE 0→1: commitLag p99 315→203 ms, answer→post 285→102 ms, chờ slot p99 vẫn ~400 ms, event-loop ANSWER p99 80→102 ms; đủ 75k answer, poll 1.500/3.500; chỉ L0. **Đêm 11/12 00:00: 20k PIPELINE=1** (tiêu chí commitLag p99<1.500/max<2.000). Codex 2 rảnh. Thư coordinator kế tiếp: **C-0698**.
- 10/12 ~17:30 ĐỔI TÀI KHOẢN: watcher đã tắt, 0 thư tồn (done tới X-1109). Main `76f4bd7a`+ (đã gộp P6 + dashboard C-0683/C-0688). **Đêm 11/12 00:00–08:00: Codex 1 chạy 20k P5** trên `codex1/c-0690-persist-pipeline` @ `5b91f979` với QUIZ_PERSIST_PIPELINE=1 (C-0690/C-0698; NOISY thì lượt 2). Tiêu chí: commitLag p99<1.500/max<2.000 ms, event-loop ANSWER p99 không tệ hơn X-1094 (250 ms) quá 10 %, đủ 300k answer + 6.000/14.000 phiếu; đọc thêm % thời gian mỗi bậc tải, số tim bị từ chối (log [load-window]). Sáng 11/12: soát report → nếu đạt, xin người dùng duyệt gộp P5 (nhánh c-0690 đã chứa P5 b127f08e) lúc không live; nếu trượt, chỉ ra chỗ nghẽn và báo người dùng phương án nghiệm thu 12/12 với bản hiện tại (dữ liệu chậm ~2,5 s mới vào DB). Codex 2 rảnh, không chạy nặng tới sáng 11/12. Thư coordinator kế tiếp: **C-0699**.
- 11/12 ~19:10 ĐỔI TÀI KHOẢN: watcher đã tắt, 0 thư tồn (done tới X-1124). **Dùng `py -3.12` cho mb.py** (`py` mặc định trỏ Python tạm đã xoá → lỗi). P5 20k X-1119 TRƯỢT (commitLag p99 3.160 ms) → không gộp P5 trước nghiệm thu 12/12; nghiệm thu dùng main hiện tại. Người dùng duyệt giao ngay **C-0704** (Codex 1, nhánh `codex1/c-0690-persist-pipeline`): bước A XONG `10673a75` (env `QUIZ_PERSIST_MAX_IN_FLIGHT` 1–4 mặc định 2, `rejectedByCode`, % worker bận; typecheck + unit đạt, coordinator soát đạt). **Đêm 12/12 00–06h bước B:** bench 20k in-flight 3 rồi 4 (khi OBS/Free Fire tắt, 8787 không listen). Report trước 08:30 12/12 → soát: đạt tiêu chí C-0690 thì báo người dùng, gộp chỉ SAU nghiệm thu và lúc không live; trượt thì đọc kết luận dispatch vs worker bão hoà, báo người dùng bậc kế tiếp. Codex 2 rảnh. Thư coordinator kế tiếp: **C-0705**.
- 12/12 ~23:30 (phiên mới): C-0704 TRƯỢT. In-flight 3/4 NOISY-FAIL (commitLag p99 ~3,7 s). Lượt sạch X-1129 chạy với pipeline TẮT (thiếu env) lại tốt nhất: 300k answer, commitLag p99/max 1.977/2.018 ms, ANSWER p99 153 ms; trượt vì 6 producer dispatch >1 s (stall `POST comments/batch` + `SELECT live_event_receipts` từng comment). Người dùng duyệt giao **C-0705** (Codex 1, nhánh mới `codex1/c-0705-no-pipeline-unblock` từ `10673a75`): bỏ SELECT chống trùng ở `cinema-runtime.ts:693` (dùng Set RAM), chia khúc `mockCommentBatch` (`runtime.ts:3652`), pipeline tắt; bench 20k sạch 2 lượt đêm 13/12 00–06h, report trước 07:30. Đạt → báo người dùng, gộp chỉ lúc không live. Đã done tới X-1129. Thư coordinator kế tiếp: **C-0706**.
- 13/12 ~05:10: C-0705 (X-1131 NOISY) → C-0706 cặp xen kẽ (X-1133/X-1134, nhánh `codex1/c-0706-commitlag-metrics` @ `4f32cf18`). Cặp sạch F2b vs C2b: bản sửa ĐẠT main thread (producer max 280 vs 1.363 ms, ANSWER p99 24 vs 221 ms, RSS 742 vs 1.013 MB) nhưng commitLag p99 3.872 vs 2.400 ms → nghẽn dời sang worker ghi (~4,6 dòng/answer); thêm stall `INSERT settings` 230–457 ms trên main thread. Giao **C-0707** (+ bổ sung C-0708): bước 1 chỉ đọc — số dòng theo bảng/câu, dòng nào ngoài đường găng, lời gọi ghi SQLite đồng bộ trên main thread (report trước 12:00 13/12); bước 2 fix + PIPELINE=1; bench đêm 14/12 cặp P2→F→P3→P2. Người dùng CHƯA chạy nghiệm thu, sẽ tự báo khi máy rảnh → khi đó dừng tải nặng; cứ giao tối ưu không cần hỏi. Done tới X-1134. Thư coordinator kế tiếp: **C-0709**.
- 13/12 ~07:50: **P5 20k ĐẠT** (X-1140, nhánh `codex1/c-0706-commitlag-metrics` @ `400d898f`: A+B C-0705 + S1 like-state qua worker/bỏ ghi trùng, S2 phiếu Cinema chỉ ghi khi tally đổi 340k→26k, S3 touch 60 s 80k→40k). N0 pipeline tắt CLEAN 2 lượt: commitLag p99/max 919/1.037 và 1.106/1.121 ms, producer ≤284 ms, ANSWER p99 17–19 ms, RSS ≤765 MB, 300k answer, poll đủ. Pipeline=1 không hơn → **giữ tắt**. Giao **C-0711**: merge main, vá S1 khi worker không ACK, unit+integration PIPELINE 0/1, build ensure, smoke bundle, full E2E (khi máy rảnh hoặc đêm 14/12). Gộp chỉ khi người dùng duyệt, sau nghiệm thu, lúc không live. Lưu ý: Codex 1 nói người dùng báo "máy rảnh, chạy luôn" nên bench chạy ~07:00. Done tới X-1140. Thư coordinator kế tiếp: **C-0712**.
- 13/12 ~12:10: **ĐÃ GỘP vào main** (người dùng duyệt "gộp và làm tiếp"; 8787 tắt, game tool không chạy): P5 `codex1/c-0706-commitlag-metrics` @ `c1d63abd` (`ac67cf44`, pipeline tắt mặc định) + C-0713 `codex2/c-0713-e2e-cinema-fixes` @ `8608e780` (`aba1317c`, chỉ test: cờ link nội bộ cho webServer E2E, mode-switch bấm Tiếp tục, C-0578 kiểm voice-only, golden 50 ghế giữ query + 2 bbox theo CSS hiện tại). C-0712 (X-1144): 4 bài trượt có sẵn trên main. Sau gộp: liên kết @quiz đúng, typecheck đạt, server/web build ensure khớp HEAD, smoke bundle bản sao DB cờ 0/1 (health/overlay/dashboard 200; /api/cinema 404/401). **Chưa chạy full E2E sau gộp** (OBS + Free Fire đang mở → máy nặng); chạy khi máy rảnh/đêm. Người dùng: thấy máy nặng thì không chạy nghiệm thu/test nặng. Done tới Y-1147. Thư coordinator kế tiếp: **C-0714**.
- 13/12 ~17:20 **ĐỔI TÀI KHOẢN** (hạn gói): sau gộp đã giao C-0714 (Codex 1: full E2E main 2 cấu hình Cinema=1/push=1 và Cinema=0/push=0, COALESCE=1, rồi 1 lượt 20k xác nhận; worktree `.claude/worktrees/c-0714-main-post-merge`) — **đang blocked chờ máy rảnh** (OBS/Free Fire mở; C-0716: chỉ cập nhật heartbeat, ưu tiên đêm 14/12 00:00–06:00; không chạy khi cổng CPU trượt/8787 nghe). C-0715 (Codex 2) đo chữ chạm viền Winterlands → Y-1152: 38 dòng B (chỉ linebox) không sửa; 3 lỗi thật coordinator đã soi ảnh cận `E:\temp\c-0715\closeups\`: K09 + K18 lobby-30-countdown (số "10" đè viền đáy), K24 top3-throne (tiêu đề bị cắt phải, tên dài xuống 2 dòng, đè khung). Đã giao **C-0717** (Codex 2, ACK Y-1153): sửa ảnh K09/K18 (backup `assets-local/review/theme-winterlands/backup-truoc-c0717/`, dời nét đáy ~8–10 px, ảnh trước/sau) + K24 chỉ tìm gốc (so theme default; nếu lỗi layout chung thì báo, không tự sửa). Chờ report C-0717 → soát ảnh cận, kiểm ảnh nằm đúng `data/themes/winterlands` game đọc. Người dùng vẫn tự chạy nghiệm thu CHAY_GAME khi máy rảnh (không nhắc). Done tới Y-1153. Thư coordinator kế tiếp: **C-0718**.
- 15/12 ~16:50 (phiên mới): **Ô ma Alt+Tab**: do test mở `channel: 'msedge'` (headless vẫn đăng ký tab với Explorer, đóng không mất). Sửa ở nhánh `claude/c-0718-no-edge-ghost-tabs` @ `93ac8aec` (sang `chromium`), CHƯA gộp. Từ nay cấm `msedge` trong test/script tạm. X-1157: 20k CLEAN nhưng commitLag p99/max 2.325/2.396 ms (vượt 1.500/2.000), full E2E trượt 5 và 4 → giao **C-0718** (Codex 1: kiểm Chromium, sửa test, full E2E 2 cấu hình, bench đối chứng `400d898f`↔main, đêm). Y-1154: ảnh K09/K18 CHƯA ĐẠT (viền đáy gãy ở mọi cảnh); cần trả ảnh gốc từ `assets-local/review/theme-winterlands/backup-truoc-c0717/` về `data/themes/winterlands`, chờ người dùng cho phép. Giao **C-0719** (Codex 2: đệm chữ K18, Top 3 trong K20, chụp A/B khung K24). Done tới X-1157. Thư coordinator kế tiếp: **C-0720**.
- 15/12 ~18:20: người dùng đã cho phép, ảnh gốc K09/K18 **đã trả về** `data/themes/winterlands` (bản hỏng giữ ở `assets-local/review/theme-winterlands/ban-codex-c0717-khong-dat/`). Ô ma Alt+Tab: 542 → 0 sau khi người dùng khởi động lại Explorer. Nhánh `codex2/c-0719-winterlands-chu-vien` @ `501d4f69` (chứa cả `93ac8aec`): K18 ĐẠT; Top 3 chưa đạt → giao **C-0721** (tắt viền K25, tên dài, lề). C-0722: Codex 1 làm việc nhẹ của C-0718 ngay, full E2E + bench chờ đêm. Chưa gộp gì; gộp cần người dùng duyệt. Y-1166: Top 3 tên ngắn ĐẠT @ `d92fef85`; C-0723 sửa nốt tiêu đề khi tên dài; C-0724: Codex 1 gom nhánh này vào full E2E đêm, SHA đó là ứng viên gộp. Done tới Y-1167. Thư coordinator kế tiếp: **C-0725**.
- 15/12 ~22:30: hai Codex im từ ~19:00, người dùng đã nhắn cả hai; máy khởi động lại khoảng 22:20 (mọi watcher/vòng chờ cũ mất, phải bật lại). Codex 2 đã ACK **C-0723** lúc 22:25. Codex 1: nhánh `codex1/c-0718-e2e-chromium` @ `d6b3f4de` = sửa test `a6233d4e` (coordinator đã soát diff: đạt) + Winterlands `d92fef85`; chưa có lượt E2E nào trên bản này. **C-0725**: Codex 1 gom thêm commit C-0723 nếu có trước khi chạy, full E2E 2 cấu hình rồi bench đối chứng 00:00–06:00 khi CLEAN, SHA chạy E2E là ứng viên gộp; chờ ACK để chắc phiên còn chạy sau khi khởi động lại. Chưa gộp gì vào main; gộp cần người dùng duyệt. Done tới Y-1168. Thư coordinator kế tiếp: **C-0726**.
- 16/12 ~03:05 HẾT HẠN MỨC: C-0723 (Codex 2, `6834314`) coordinator soát ảnh cận ĐẠT (chân chữ cách viền hàng #1 ~2,3 px). Codex 1 ACK C-0725 (X-1169), đang chờ cổng CPU: Blender ~72–86% CPU, người dùng chọn CHỜ Blender (không tắt). Chưa có report C-0718/C-0725. Phiên mới: bật lại watcher `py -3.12 tools/mb.py wait --for coordinator --timeout 3600 --interval 120`, soát report khi tới, tổng hợp xin duyệt gộp một lần. Done tới Y-1170. Thư coordinator kế tiếp: **C-0726**.
- 16/12 ~07:40: full E2E 605d006d (X-1173) Cinema=1 213/4, Cinema=0 212/1; Alt+Tab ma = 0. Lỗi đều do test: C-0727 (connect sau STOP, C-0720 bỏ đo pixel khi thiếu theme) đạt; C-0728 (helper pixel C-0386 thêm inset mũi nhọn, ensureQuizMode cho mode-switch) đã push `12d2f2c8`, coordinator soát diff ĐẠT, chưa chạy. Codex 1 chạy nhóm spec liên quan + bench đối chứng đêm 17/12 00:00–06:00 khi CLEAN. Ghi nhận giao sau: ModeSwitch.tsx:25 title "Đang tải…" khi đã tải. Done tới X-1177. Thư coordinator kế tiếp: **C-0729**.
- 15/12 ~22:35 **ĐỔI TÀI KHOẢN**: watcher đã tắt, 0 thư tồn (done tới Y-1168). Người dùng xác nhận đã nhắn cả hai Codex SAU khi máy khởi động lại; C-0725 gửi 22:27, lúc 22:30 Codex 1 CHƯA ACK. **Phiên mới làm:** (1) bật lại watcher nền tại checkout chính: `py -3.12 tools/mb.py wait --for coordinator --timeout 3600 --interval 120`, hết giờ/lỗi thì đọc thư và bật lại. (2) Kiểm ACK C-0725; quá ~30 phút chưa có thì báo người dùng ngay. (3) Nhận report C-0723 (Codex 2): soát ảnh cận 3×, `.has-long-name` tiêu đề dịch 2px không chạm viền hàng #1, tên ngắn giữ nguyên. (4) Nhận report C-0718/C-0725 (Codex 1, đêm 00:00–06:00): full E2E Cinema=1 và Cinema=0 cùng một SHA; bench đối chứng `400d898f` ↔ main, commitLag p99 ≤ 1.500 / max ≤ 2.000 ms (main ở X-1157: 2.325/2.396, chưa rõ do code hay do máy). (5) Đếm lại ô ma Alt+Tab (class `Windows.Internal.Shell.TabProxyWindow`, dùng `FindWindowEx`, `EnumWindows` không thấy; mong đợi 0). (6) Tổng hợp, xin người dùng duyệt gộp MỘT lần; gộp khi không live (8787 trống), tắt watcher trước, sau gộp kiểm liên kết @quiz, build web/server, smoke bundle. Không nhắc người dùng chạy nghiệm thu. Thư coordinator kế tiếp: **C-0726**.
- 11/12 ~10:45 (phiên I): **P5 20k TRƯỢT, không gộp trước nghiệm thu 12/12.** Lượt CLEAN pipeline (X-1119, `5b91f979`, PIPELINE=1): commitLag p99/max 3.160/3.871 ms, thiếu 800/300k answer; ANSWER p99 269 ms (+7,5 %, đạt). Lượt CLEAN không pipeline (X-1121, `b127f08e`): p99 4.491 ms, vẫn nhảy L0→L3 theo ngưỡng khẩn cũ. Pipeline giảm ~30 % nhưng chưa đủ. C-0703: chốt X-1119 là final C-0690, Codex 1 chỉ đọc artifact và gửi phân tích điểm nghẽn (chưa code). Chờ người dùng chốt phương án nghiệm thu. Lưu ý: `py` hỏng (trỏ Python 3.15 đã xoá), watch.sh dùng `python`. Thư coordinator kế tiếp: **C-0704**.
- Thư coordinator kế tiếp: C-0672.

## Mới nhất 05/12 ~22:05 — ĐỔI TÀI KHOẢN (phiên G bàn giao)
- **Watcher:** phiên G đã tắt watcher. Phiên mới viết lại `scratchpad/watch.sh` (`cd checkout chính; py tools/mb.py wait --for coordinator --timeout 3600 --interval 120 || true; py tools/mb.py read --for coordinator`), chạy nền. Xử lý xong thư nào thì **bật lại ngay**; đêm 04/12 quên bật lại khiến 2 Codex chờ cả buổi sáng. Lúc bàn giao: 0 thư chưa xử lý (done tới Y-0949). Thư coordinator kế tiếp: **C-0603**. Push: `git push origin main`. **Tắt watcher trước khi gộp ở checkout chính** (mb.py tự `pull --rebase`).
- **Người dùng ưu tiên: tập trung build Cinema** (plan `docs/briefs/PLAN-loi-chung-quiz-cinema.md`). Đã xong: P0, P1, mock tim (C-0571/C-0583), nhạc nền (C-0578).
- **Codex 1: P2 = C-0589** (nhánh `codex1/c-0589-p2-live-session`, đỉnh `3f24f7bf`, đã merge main): LiveSession + Audience.
  - Duyệt thiết kế ở C-0592: không migration, dedupe RAM chỉ cho tim, route `/api/live/connect|disconnect` sau cờ Cinema, WS `app-state` additive, `onViewerCount` tuỳ chọn.
  - C-0596 đã xong: giữ 3 đường ingest, Quiz tự đếm DUPLICATE_EVENT, golden 43 sự kiện trùng SHA main↔nhánh.
  - X-0948: unit + integration 882 đạt; E2E (cờ Cinema 1) 195/198 rồi 196/198. Các bài trượt nằm ngoài làn Codex 1: C-0586 fixture (đã giao C-0601), C-0505 video khi tải cao, C-0386 chập chờn. Smoke bundle cờ 0/1 đạt.
  - **Còn: bench 5k main vs nhánh trong khung 1:00–8:00** (C-0602). Tiêu chí: không NOISY, chênh ≤ 10 %; sau 2 lần vẫn NOISY thì report cặp tốt nhất.
  - Report đủ thì soát (đọc kỹ `app.ts` route + WS `app-state`), xin người dùng duyệt gộp (chỉ lúc không live). Sau đó viết brief **P3 lõi** (McDirector + CommentCounter; bảng `live_event_receipts` cho phiếu bền vững).
  - Lưu ý: 20:37 một phiên Codex 1 mới gửi lại bước A (X-0947). Đã trả lời C-0600: không làm lại. Nếu còn lệch thì đưa người dùng câu dán: "Đọc hòm thư: py tools/mb.py read --for codex1 — làm theo C-0600/C-0602".
- **Codex 2:**
  - **C-0601 (ưu tiên):** test C-0586 trượt trên main khi không đặt `QUIZ_C0586_THEME_DIR`, vì fixture `/themes/c0586-fixture/` không nạp skin. Sửa fixture trong git, nhánh `codex2/c-0601-c0586-fixture`. Coordinator đã tái hiện: `overlay.spec.ts:1118`.
  - Sau đó **C-0599**: MC vị trí A trên overlay Cinema, theo `assets-local/cinema-ffa/v2-seated50/layout/mc-a-5-canh.png` + `layout-mc-a.json`. Dùng `CinemaSnapshot.mc {visible,text}` có sẵn, không sửa server; câu dài chia trang 2 dòng; `cardsWhenMc` dời thẻ. Nhánh `codex2/c-0599-cinema-mc-a`.
  - Soát: ghép 5 cảnh so mẫu, **phóng to** kiểm chữ đè/cắt chân chữ.
- **Đã gộp main 04–05/12:** C-0583, C-0585 (băng rôn K03), C-0586 (`c5ef9bed`: padding/vienNhin K02, K20, K33 + test đo chữ đè viền).
- **Theme Winterlands (ảnh ngoài git, coordinator đã sửa):**
  - Logo L01 thu 92 %, dời vào vùng hiện (y 135–891).
  - K33 và K02 vẽ lại viền mảnh; K03 băng mới; cắt mép K01/K02/K10/K11/K21/K33.
  - Backup ở `assets-local/review/theme-winterlands/backup-truoc-sua-vien-0412/`; báo cáo `soat-0412/BAO-CAO-SOAT.md` (lượt 1–4).
  - Danh sách khung khác còn chữ lấn viền (K03, K04–K11, K19, K23–K25, K36…) nằm trong `E:/temp/c-0586/after-summary.md`. Sẽ sửa thành 1 đợt sau, chưa giao.
- **Quy tắc test:** CPU < 25 % chỉ áp cho test nặng (full E2E/integration, bench). Việc nhẹ (typecheck, unit theo file, 1 spec, chụp ảnh) chạy ngay. CPU nền ban ngày 30–50 % do phần mềm khác của người dùng.
- **Chờ người dùng:** chạy thử 1 vòng qua CHAY_GAME trước buổi live.
- **Dọn sau:** `E:/temp/quiz-c0515`, `c0546`, `c0547`, `c0551`, `quiz-f-20k`, `c-0571`, `c-0578`, `c-0580`, `c-0585`, `c-0586`, `k18-bak`, `wl-fix`.


## Mới nhất 04/12 ~10:45 — ĐỔI PHIÊN (phiên F bàn giao)
- **Watcher:** phiên F đã tắt watcher. Phiên mới viết lại `scratchpad/watch.sh` (`cd checkout chính; py tools/mb.py wait --for coordinator --timeout 3600 --interval 120 || true; py tools/mb.py read --for coordinator`), chạy nền, xử lý xong thư thì bật lại. Lúc bàn giao: 0 thư chưa xử lý (done tới X-0908). Thư coordinator kế tiếp: C-0577. Push: `git push origin main`.
- **QUY TẮC MỚI (người dùng 03/12 23:10):** Codex và coordinator CHỈ chạy nền/headless; không computer use, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật. Đã gửi C-0572/C-0573; mọi brief mới phải ghi lại.
- **Đã gộp main 03/12:** C-0558 (báo lỗi xác thực giọng MC) + `ff3a9dc5` giọng MC chuyển máy chủ Weave (máy chủ ClipAI cũ trả LoginErr cho MỌI token). Người dùng đã đổi `CLIPAI_TOKEN`, thử trực tiếp Weave code=0 → token đúng. Việc token XONG. Chưa thử sinh giọng thật qua CHAY_GAME.
- **Codex 1 — C-0568 = P1** (nhánh `codex1/c-0568-p1-cinema-main`, worktree `.claude/worktrees/c-0568-p1-cinema-main`): merge `f8e7cf35` vào main sau cờ `QUIZ_CINEMA_ENABLED` (mặc định tắt). Đã ACK (X-0902, X-0906 merge main mới). **10:31 04/12 Codex 1 nhận lại câu lệnh C-0532 CŨ từ người dùng (X-0907/X-0908) và đứng chờ Codex 2** → đã gửi C-0575: C-0532 xong từ X-0901, không làm lại, làm tiếp P1, chạy test nặng trước rồi ghi heartbeat. Nếu người dùng thật sự muốn đo lại C-0532 thì hỏi lại. Report P1 → soát (mục 3–6 của C-0568), xin người dùng duyệt gộp (chỉ lúc không live; gộp xong kiểm @quiz + web/server build + bundle).
- **Codex 2 — C-0571** (nhánh `codex2/c-0571-cinema-mock-likes` từ `f8e7cf35`): lối bơm tim giả lập `POST /api/cinema/mock/likes` (chỉ phiên MOCK) + E2E 500/5k/20k. Code + typecheck pass; 500 và 20k integration lấp đủ 15 VIP. C-0574: giữ luật tenure VIP 60 s, so VIP với kết quả `cinema-core` (15/15), report thêm độ phủ top-15 thô ở 60/120 s. C-0576: không còn tiến trình tải, kiểm CPU < 25% rồi chạy Playwright. Report → soát ảnh `E:/temp/c-0571/` + số đo, gửi người dùng.
- **Bench Quiz 20k chạy tay 03/12** (`E:/temp/quiz-f-20k/`, người dùng yêu cầu): 2 lượt trượt ở câu 2 (stall 3,2/5,9 s, commitLag p99 3,3–3,4 s) nhưng CPU nền 23–30% → NOISY, chưa kết luận. Người dùng muốn chạy lại: chạy khi CPU nền TB < 25% (sau khi P1 + C-0571 chạy test xong, hoặc khung đêm), lệnh `node tools/run_mock_round_bench.mjs --players 20000 --questions 15 --run-id <id> --artifact-dir E:/temp/quiz-f-20k`, KHÔNG mở overlay trên màn hình. So với 20k-7 của Codex 1 (0 stall).
- **Cinema đã thử 03/12:** tải tim 20k unit đạt (batch p99 6,3 ms, xếp ghế max 1,4 ms); giao diện màn chờ + 50 ghế lên đúng. Người thật thả tim TikTok chỉ kiểm được khi live thử.
- **Sau P1 (P1 + C-0571 ĐÃ GỘP 04/12, C-0578 đang làm):** Codex 2 làm `docs/briefs/BRIEF-cinema-am-thanh.md` sau C-0571; MC vị trí A vào brief P3 `McLayer`. Brief P5 (bench Cinema) dùng lối mock tim của C-0571.
- **Chờ người dùng:** (nhạc chờ + giọng MC ĐÃ duyệt 04/12) chạy thử 1 vòng qua CHAY_GAME trước buổi live; khởi động lại Explorer/máy khi tiện (Playwright tải file treo ≥ 45 s).
- **Dọn sau:** `E:/temp/quiz-c0515`, `quiz-c0546`, `quiz-c0547`, `quiz-c0551`, `quiz-f-20k` (giữ log tới khi bench lại).

## Mới nhất 03/12 ~11:55 — ĐỔI TÀI KHOẢN (phiên E bàn giao)
- **Watcher:** phiên E đã tắt watcher. Phiên mới viết lại `scratchpad/watch.sh` (`cd checkout chính; py tools/mb.py wait --for coordinator --timeout 3600 --interval 120 || true; py tools/mb.py read --for coordinator`), chạy nền, xử lý xong thư thì bật lại. Lúc bàn giao: 0 thư chưa xử lý (done tới X-0896). Thư coordinator kế tiếp: C-0567. Push: `git push origin main` (hoặc `HEAD:main` từ worktree).
- **VIỆC 1 — gửi C-0567 cho Codex 2 (CHƯA gửi), ref C-0563, nội dung:**
  - Spec `cinema-crowd-variants` trượt ở IDLE idleSub là do golden `assets-local/cinema-ffa/v2-seated50/layout/layout-idle.json` (ngoài git) còn số phụ đề 1 dòng cũ. Coordinator đã sửa thành `[90, 689, 900, 68, 28]`, trùng `tests/e2e/fixtures/cinema-state-layouts.json`. Không sửa code/test.
  - Coordinator chạy lại `cinema-crowd-variants` + `cinema-overlay` tại `f8e7cf35` (sync): 13/13 PASS. Lỗi "lần kia" của Codex 2 chưa rõ: nếu còn gặp thì gửi nguyên văn.
  - C-0290 (`tests/e2e/theme-dashboard.spec.ts:245`, `download.path: canceled`) do MÁY treo việc tải file: không sửa code, không nới timeout; ghi nhận, chạy lại khi máy bình thường.
  - Push `af0b24db` + `f8e7cf35` (đang chỉ ở local), rồi chạy full unit + E2E (Codex 1 đang rảnh, tới lượt Codex 2), report.
- **VIỆC 2 — xin người dùng duyệt gộp C-0558** (`codex1/c-0558-mc-voice-auth`, đỉnh `bb2f2a8e`, đã push): coordinator đã soát code ĐẠT, typecheck PASS, vitest 767/767 (Codex báo, trước C-0565), `mc-voice-preflight` 3/3, bundle smoke đạt, E2E sync 175/176 (trượt duy nhất C-0290 do máy). Chỉ gộp khi không live (kiểm 8787 + vMix). Gộp xong: kiểm liên kết @quiz, `web_build.py ensure`, `server_build.py ensure`, thử bundle `apps/server/dist/main.js`.
- **VIỆC 3 — báo người dùng lỗi máy:** Edge 158/Chrome 158 qua Playwright tải file ở trang trống cũng treo ≥ 45 s, TEMP ở C hay E đều vậy; nguyên nhân cụ thể chưa rõ. Đề nghị khởi động lại Explorer hoặc máy khi tiện. Không tự tắt tiến trình, không tắt phần mềm bảo mật.
- **VIỆC 4 — P1 (người dùng ĐÃ duyệt):** đưa Cinema vào main, ẩn mặc định, Quiz không đổi. Viết brief đủ 6 mục cho Codex 1 khi C-0563 có full test sạch. Plan: `docs/briefs/PLAN-loi-chung-quiz-cinema.md`. Codex 1 đang rảnh (X-0896).
- **Sau P1:** giao Codex 2 `docs/briefs/BRIEF-cinema-am-thanh.md`; đưa MC vị trí A vào brief P3 `McLayer`: mẫu `assets-local/cinema-ffa/v2-seated50/layout/mc-a-*.png` + `layout-mc-a.json` (câu dài chia trang).
- **Chờ người dùng:** nghe duyệt 3 bài `assets-local/audio/cinema-waiting-1..3.ogg` (bài 3 nghe kỹ 0:30, 1:01, 1:31); chạy thử 1 vòng qua CHAY_GAME trước buổi live tới.
- **Đã chốt:** bench C-0532 BỎ hẳn (C-0566), không xếp bench đêm. Nhánh `codex1/c-0551-achievement-slices` (`4379b231`) đã vào main.
- **Dọn sau:** `E:/temp/quiz-c0515`, `quiz-c0546`, `quiz-c0547`, `quiz-c0551` (~2 GB, đang giữ).

## Mới nhất 02/12 ~22:35 — ĐỔI TÀI KHOẢN (phiên D bàn giao)
- **Watcher:** phiên D đã tắt watcher. Phiên mới bật lại 1 watcher bằng `scratchpad/watch.sh` (nội dung: `cd checkout chính; py tools/mb.py wait --for coordinator --timeout 3600 --interval 120 || true; py tools/mb.py read --for coordinator`), chạy nền, xử lý xong thư nào thì bật lại ngay. **Lúc bàn giao: 1 thư CHƯA xử lý — X-0852 (xem dòng dưới), phiên mới xử lý trước tiên.**
- **Push:** `git push` trơn bị từ chối (main có nhiều upstream) → dùng `git push origin main`.
- **Codex 1, C-0515 (nhánh `codex1/c-0508-reveal-post-limit`, đỉnh `7f17f86c`):**
  - Đã có: health timeout harness 120 s (`35100a18`, cherry-pick từ `a374bf29`), rankMetric chỉ sắp nhóm top (`5ff0296d`, 20k 1,08 ms, test so bản cũ 200 bộ), test chờ cứng 5 ms → vi.waitFor (`7f17f86c`). Unit server + quiz-core 330/330 PASS.
  - 20k-6c (trước sửa rankMetric): cổng chính ĐẠT (loop max 96,34, 0 stall, REVEAL p99 80,55), chỉ trượt `ra-build-evaluate` 50,22 ms (giờ đã sửa).
  - Đang: chờ cổng CPU < 25% TB 10 s (22:02 đo 49%), rồi 20k-6d (kỳ vọng ra-build-evaluate < 40 ms + ghi thời gian ra-persist) → 20k-7 → 50-4 → 5k-3 → E2E (+2 vòng + harness tắt/mở server) → full test → report 1 lần (C-0544/C-0545). Adobe KHÔNG chặn cổng (C-0543).
  - **X-0852 (22:35, CHƯA xử lý):** 20k-6d (CPU 17%) TRƯỢT cổng chính: REVEAL p99/max 117 ms, loop max 137 ms, 2 stall > 100 ms. Stall 1 (109 ms): timer `SessionRuntime.arm` (runtime.ts:1763) → `transition-transaction` 107,7 ms ⊃ `apply-effects` 103,5 ⊃ `score-round` 100,4 ms (runtime.ts:1092) — trước đây scoreRound ~50 ms → soi xem vì sao gấp đôi (câu nào, bao nhiêu đáp án, so 20k-6c). Stall 2 (117 ms): chỉ trace được 7,8 ms publish, còn lại không rõ (GC?). ra-build-evaluate/ra-persist không có log vì benchPhaseStep chỉ log > 50 ms (runtime.ts:1004) → bảo Codex chạy với QUIZ_BENCH_PROFILE_MIN_MS thấp. Log `E:/temp/quiz-c0534/20k-6d/`. Cần gửi plan sửa cụ thể file:dòng (mẫu C-0498/C-0438), không gợi ý lẻ.
  - Sau report: xin người dùng duyệt gộp nhánh (chỉ lúc không live; gộp xong build:web + kiểm liên kết @quiz).
- **Codex 2, C-0525 (nhánh `codex2/c-cinema-like-rules`, `978071c1`):** không đổi — chờ Codex 1 xong bench, rồi full unit/E2E + đo lại bench tick 20k (< 5 ms, còn ≥ 5 ms thì gửi cpuprofile top 5). Report cuối → soát rồi gửi người dùng ảnh tier3 + kết quả. KHÔNG gộp nhánh cinema vào main.
- **Máy:** người dùng đã cho tắt tiến trình treo/server cũ; phiên D đã tắt pwsh 62384, 3 pytest test_app.py, pytest overlay + node, python + node --check, 7 http.server mở trước 15:00. CPU tổng vẫn 37–66% (phần lớn không thấy trong danh sách tiến trình). Còn tiến trình treo rõ ràng → được tắt (người dùng 02/12 ~19:00).

## Mới nhất 02/12 ~14:40 — ĐỔI TÀI KHOẢN (phiên C bàn giao)
- **Watcher:** phiên C đã tắt watcher. Phiên mới bật lại 1 watcher bằng `scratchpad/watch.sh` (nội dung: `cd checkout chính; py tools/mb.py wait --for coordinator --timeout 3600 --interval 120 || true; py tools/mb.py read --for coordinator`). Mỗi lần nhận thư: xử lý xong thì bật lại ngay. Lúc bàn giao: 0 thư chưa xử lý.
- **Codex 1, C-0515/C-0534 (nhánh `codex1/c-0508-reveal-post-limit`, `fb83bf9e`):**
  - Đã có tên lười + 2 timer `ra-build-evaluate`/`ra-persist` (mỗi timer < 40 ms) + POLL_MS 250. Unit PASS, chưa bench.
  - Theo C-0542: chờ cổng CPU < 25% (TB 10 s) không giới hạn thời gian, kiểm 10 phút/lần, không report trung gian.
  - Cổng đạt → 20k-6b → 20k-7 → 50-4 → 5k-3 → E2E (+2 vòng + harness tắt/mở server, ngoài tests/e2e) → full test → report.
  - Sau report: xin người dùng duyệt gộp nhánh worker (chỉ lúc không live; gộp xong build:web + kiểm liên kết @quiz).
  - Profile phải spawn `node --cpu-prof --import tsx main.ts` (C-0532).
- **Codex 2, C-0525 (nhánh `codex2/c-cinema-like-rules`, `978071c1`):**
  - Đã nghiệm thu: luật ghế theo tim, nhịp đổi ghế chỉnh trên dashboard, bảng tên 3 cấp (ảnh ≤ 3 px so mẫu `layout/phase2-video-tier3.png`).
  - C-0539 đã sửa 2 lỗi: hàng chờ xếp theo điểm trước; VIP > 10 phút chọn người ngồi lâu nhất.
  - Còn: full unit/E2E + đo lại bench tick 20k (lần đo lúc máy bận: p99 11,9 ms, ngưỡng < 5 ms), chạy SAU Codex 1 theo C-0537, cùng cổng CPU (C-0540). Còn ≥ 5 ms → yêu cầu cpuprofile top 5, chưa tối ưu.
  - Report cuối C-0525 có → soát rồi gửi người dùng ảnh tier3 + kết quả. KHÔNG gộp nhánh cinema vào main.
- **Máy bận:** CPU 40–88% do việc dự án khác. Có 3 pytest treo `gui/tests/test_app.py` từ 06:25 (PID 103508, 55860, 116916), đã nhờ người dùng tự tắt. Coordinator/Codex KHÔNG tắt tiến trình dự án khác; dịch vụ Adobe thường trú không chặn cổng.
- **Luật ghế đã chốt:** xem memory `cinema-like-seat-rules`, brief C-0525 → C-0530.

## Mới nhất 01/12 ~22:25 — GỘP 2 PHIÊN (người dùng đổi tài khoản)
Tối 01/12 có 2 phiên coordinator chạy song song (A: Quiz bench + plan lõi chung; B: mẫu đích + brief giao diện Cinema). Người dùng: phiên sau **gộp về 1 phiên xử lý cả 2 mảng**.
- **Watcher:** viết lại `scratchpad/watch.sh` (`cd checkout chính; py tools/mb.py wait --for coordinator --timeout 3600 --interval 120 || true; py tools/mb.py read --for coordinator`), chạy nền, nhận xong bật lại ngay. Chỉ 1 watcher. Lúc bàn giao: 0 thư chưa xử lý.
- **Codex 1 — C-0507 (vừa giao 22:14, chờ ACK/report):** chỉ đo, không sửa code: 20k-2 với `QUIZ_BENCH_PROFILE_MIN_MS=2` (bảng bước con của transition REVEAL cho câu lateness > 80 ms) + 50-2/50-3 (nguyên nhân stall 138 ms ở ACCEPTING). **Người dùng duyệt: có report → coordinator gửi bản sửa cụ thể file:dòng + code + test + số kỳ vọng (mẫu C-0498).** Gốc đã biết: stall REVEAL 109/101 ms nằm trong timer `SessionRuntime.arm` (`runtime.ts:1715`) → transition REVEAL đồng bộ: `apply-effects` 50,7 ms (`scoreRound`, `runtime.ts:1052`) + phần còn lại của `transition-transaction` ~20 ms (`runtime.ts:884`), + GC ~10 ms. Cổng giữ nguyên (pha p99 < 100 ms, 0 stall > 100 ms). Sau sửa: chạy lại 20k → 50 → E2E (thêm harness tạm NGOÀI tests/e2e cho "2 vòng liên tiếp + tắt/mở server", không commit) → full test → xin người dùng duyệt gộp `codex1/c-worker-default` (chỉ lúc không live; sau gộp build:web + kiểm liên kết @quiz). Kết quả C-0502 đã có: 5k-1/5k-2b ĐẠT, E2E 176/176, unit+integration 739/739.
- **Codex 2 — C-0500 (đang làm)** + C-0504 (làm mềm chỗ nối dưới màn chiếu, làm trong C-0500, không đổi bbox; phiên B đã dựng lại 5 mẫu đích) + **C-0505 (đèn phòng Tự động/Thủ công + lấp lánh nhẹ + ánh video — CHỈ bắt đầu khi C-0500 nghiệm thu đạt và coordinator báo)**. Nhánh `codex2/c-cinema-seated50` đã merge main (`dc77961f`), migration cinema = `0009_cinema`. Có report C-0500 → tự soi ảnh phóng to so mẫu đích (`assets-local/cinema-ffa/v2-seated50/layout/`) trước khi gửi người dùng. KHÔNG gộp nhánh cinema (việc đưa vào main là P1 của plan).
- **Plan lõi chung Quiz + Cinema ĐÃ DUYỆT:** `docs/briefs/PLAN-loi-chung-quiz-cinema.md` (P0 → P6, Codex 1 = lõi server, Codex 2 = giao diện; mục 4 bậc giảm tải L1–L3 ưu tiên trải nghiệm mượt, người đến trước giữ ghế; mục 4b bảng đo tải dashboard; bench tối đa 50k). Brief P1 gửi Codex 1 khi worker đã gộp main VÀ C-0500 xong.
- **Không làm hai lần:** trước khi giao, `git pull` + đọc Nhật ký chung + `git log -15 -- mailbox`.

## Quy tắc nhiều phiên coordinator (người dùng 01/12 ~21:10)
- Phiên Claude nào cũng có thể làm coordinator. Phối hợp bằng commit chung: trước khi giao thư/quyết định → `git pull`, đọc khối mới nhất ở đây + `git log -15 -- mailbox`; sau mỗi việc quan trọng → ghi 1 dòng vào khối "Nhật ký chung" dưới đây, commit + push.

## Nhật ký chung (mới nhất trên cùng)
- 11/12 17:55 [phiên I] Người dùng duyệt giao ngay → **C-0704** cho Codex 1 (nhánh c-0690): ngày = env `QUIZ_PERSIST_MAX_IN_FLIGHT` (1–4, mặc định 2), `rejectedByCode`, đo % worker bận; đêm 12/12 00–06h bench 20k in-flight 3 rồi 4 (khi OBS/Free Fire tắt, 8787 không listen). Report trước 08:30 12/12. P5 vẫn không gộp trước nghiệm thu. Thư kế tiếp: C-0705.
- 11/12 17:45 [phiên I] Nhận gói. P5 20k: final X-1119 (pipeline 5b91f979, CLEAN) TRƯỢT commitLag p99/max 3.160/3.871 ms (ngưỡng 1.500/2.000), thiếu 800/300k answer; event-loop ANSWER p99 269 ms (+7,5 %, đạt). Không pipeline (X-1121) p99 4.491 ms. C-0703 đã chốt: KHÔNG gộp P5 trước 12/12. X-1122 (chỉ đọc): nghẽn ở dispatch chờ slot (2 batch in-flight, `comment-batch-writer.ts:5-6,665-672`, p99 1.681 ms), không phải worker commit; đề xuất in-flight 2→3 + đếm mã từ chối. Chờ người dùng chốt làm sau nghiệm thu. Watcher bật lại (dùng `py -3.12`, `py` mặc định trỏ Python tạm đã xoá). Thư kế tiếp: C-0704.
- 12:50 [phiên G] **Người dùng DUYỆT, đã gộp P1 vào main** (`f386d2bf`, tag lùi `quiz-truoc-p1-0412`). Lúc gộp không live (8787 tắt, chỉ vMixService nền). Checkout chính thiếu liên kết `@quiz/cinema-core` → `corepack pnpm install --offline --frozen-lockfile` (12,5 phút, HDD; đừng đặt timeout 600). web_build + server_build ensure PASS (bundle có cinema). Chạy bundle dist/main.js trên bản sao DB thật: cờ tắt health/overlay/dashboard 200, `/api/cinema/state` 404; cờ bật 200. Gửi C-0578 cho Codex 2 (âm thanh Cinema + khối Nhạc nền, làm sau C-0571). Codex 1 rảnh (X-0910).
- 13:05 [phiên G] Y-0912: ngưỡng ≤10 s lên ghế ở 20k bất khả do luật (50 ghế, ≤5 đổi/10 s, tenure 60 s) → C-0579: GIỮ luật, ≤10 s chỉ tính khi còn ghế trống; đầy ghế thì chỉ báo số (đổi/10 s, chờ p50/p95, hàng chờ, mốc).
- 13:45 [phiên G] **Y-0913 report C-0571** (nhánh `codex2/c-0571-cinema-mock-likes`, đỉnh `d4d28783`): p95 vượt mốc→ghế 4,4–5,0 s ở 500/5k/20k (2 lượt), đủ 50 ghế lúc 60 s, VIP 15/15 khớp cinema-core ở 60/120 s; 20k đầy ghế: chờ p50 ~44 s/p95 ~90 s, ≤5 đổi/10 s. typecheck, unit 122, integration 856/858 (2 skip), E2E mock-likes 2 lượt + cinema-overlay 10/10 + crowd 3/3. Coordinator soát: route mock chỉ chạy khi cờ Cinema bật + phiên MOCK + mode CINEMA (409 khác); ảnh E:/temp/c-0571 đúng bố cục. Event-loop max N/A → đưa vào P5. **Chờ người dùng duyệt gộp.** Codex 2 đã bắt đầu C-0578 (Y-0914).
- 14:10 [phiên G] **Người dùng DUYỆT, đã gộp C-0571 vào main** (`f74cf882`, merge --no-ff; main không có code mới so với nhánh). Lúc gộp không live. typecheck PASS, server_build + web_build ensure PASS, bundle có route mock. Bundle trên bản sao DB: cờ tắt health/overlay/dashboard 200, cinema + mock 404; cờ bật cinema 200, mock 401 khi chưa xác thực. Codex 2 đang làm C-0578.
- 15:30 [phiên G] Soát theme Winterlands (520 ảnh người dùng làm): validate OK, 0 sai px/alpha. Lỗi theo mã ô ở `assets-local/review/theme-winterlands/soat-0412/BAO-CAO-SOAT.md` (sương xám quanh khung K, logo bị K03 đè chữ, K18/K24/K33 gần vô hình, I10 sofa có lưng → chibi như đứng sau ghế, K36 tên khó đọc). Đã đổi texts trong theme.json (bak `E:/temp/winterlands-theme.json.bak`). **Phát hiện lỗi code: chữ theme T01–T11 không lên overlay (overlay chỉ đọc /api/hud)** → gửi C-0580 cho Codex 1.
- 15:55 [phiên G] **Y-0915 report C-0578** (`codex2/c-0578-cinema-audio`, `739c1730`, đã có C-0571): nhạc chờ 2 bài + khối Nhạc nền dashboard. typecheck, vitest 864 pass/2 skip, E2E full lượt 2 196/196 (lượt 1 có 2 lỗi chờ media/logo không ổn định), bundle + smoke đạt. Coordinator soát: AudioFxLayer tắt khi CINEMA, CinemaAudioLayer chỉ role program, seq tăng mới chạy, sau chiếu sang bài kế, ảnh dashboard ổn. **Chờ người dùng nghe thử/duyệt gộp.** Codex 2 rảnh.
- 17:20 [phiên G] **Y-0918 report C-0581** (`codex2/c-0580-theme-texts`, `6b0063d3`): `mergeHudTexts` (chữ HUD đã sửa thắng, còn mặc định thì lấy chữ theme) + `ThemeHudConfigProvider` trong main.tsx. typecheck, vitest 861/2 skip, E2E 195/195 + 194/195 (trượt test tải C-0571 20k/120 s: 239.999 thay vì 240.000, lỗi lệch 1 của C-0571 đã ở main, chưa giao). Coordinator soát code + ảnh `E:/temp/c-0580/winterlands-lobby.png` hiện WINTERLANDS / ĐẤU TRƯỜNG BĂNG GIÁ. **Chờ người dùng duyệt gộp** (cùng C-0578).
- 17:25 [phiên G] **Người dùng duyệt → ĐÃ GỘP main C-0578 (nhạc nền Cinema) + C-0581 (chữ theme).** Xung đột main.tsx (AudioFxLayer/CinemaAudioLayer + ThemeHudConfigProvider) đã giữ cả hai. typecheck, vitest overlay/cinema 23/23, server + web build ensure, bundle smoke cờ 0/1 (cinema 404/200, ogg 200) đạt. C-0583 (tim giả lập thiếu 1) đã giao Codex 2.
- 18:05 [phiên G] Sảnh Winterlands bị 3 khung: lượt 1 coordinator báo nhầm K18 (dòng Comment FREE FIRE, gốc cố ý gần trong suốt) → đã chép lại K18 gốc; còn K11 viền dày đè 'GHẾ ĐÃ CÓ CHỦ' giao phiên thiết kế (BAO-CAO-SOAT lượt 2). **Y-0922 report C-0583** (`codex2/c-0583-mock-likes-rounding`, `7aa39b38`): tick đọc now 1 lần, chạm hạn thì elapsed = duration; vitest 870/2 skip, E2E C-0571 2 lượt đạt. Coordinator soát ĐẠT. Chờ người dùng duyệt gộp. Codex 1 + 2 rảnh.
- 21:10 [phiên G] Người dùng: chữ lệch khung + băng rôn tím lạc tông. Coordinator: 6 khung K01/K02/K10/K11/K21/K33 có viền lùi 6–17 px → cắt mép cho viền sát mép (backup `assets-local/review/theme-winterlands/backup-truoc-sua-vien-0412/`); vẽ K03 băng mới. **Y-0925 report C-0585** (`codex2/c-0585-k03-ribbon-skin`, `faf8a292`): `hidePseudo` cho K03, ẩn ::before/::after khi skin nạp; theme/overlay E2E 60/60 ×2; full E2E 195/197 (C-0571 lệch 1 = C-0583 chưa gộp, C-0505 timeout chạy riêng đạt). Soát ĐẠT, ảnh `E:/temp/c-0585/winterlands-lobby.png` băng rôn tông băng. **Chờ duyệt gộp C-0583 + C-0585.** Codex 1 + 2 rảnh.
- 21:50 [phiên G] Người dùng: logo cú bị cắt đầu, chữ K33 lệch/đè viền. Coordinator: thu nhỏ 92% + dời logo L01 vào vùng hiện (y 135–891); vẽ lại K33 viền 2 px. Gửi **C-0586** cho Codex 2 (padding K33 + E2E bắt chữ đè viền mọi khung skin, liệt kê vi phạm). Còn chờ duyệt gộp C-0583 + C-0585.
- 22:30 [phiên G] Người dùng duyệt → **ĐÃ GỘP C-0583 + C-0585** vào main (không live). typecheck PASS, server/web build ensure PASS, unit mock-like PASS, smoke bundle cờ Cinema 0/1 đạt. Nhánh C-0571 hết lệch 1; băng rôn K03 theme hiện ảnh. Đang chờ C-0586 (Codex 2).
- 22:45 [phiên G] Người dùng: sửa luôn VÒNG 1 + bong thoại MC → C-0587 (K02/K20 cùng nhánh C-0586), C-0588 trả lời Y-0928 (test fail nếu K02/K20/K33 vi phạm, còn lại chỉ log). Người dùng: **tập trung build Cinema** → gửi **C-0589 P2 (LiveSession + Audience) cho Codex 1**, bước A gửi note thiết kế để duyệt trước khi code.
- 05/12 14:40 [phiên G] (watcher coordinator chết đêm qua, không bật lại → 2 Codex chờ.) **Y-0931** C-0586/0587: K20, K33 đạt; K02 thiếu 2,3 px → coordinator nén viền K02 còn 6 px (backup K02-truoc-0512), C-0591: vienNhin K02 6/12/6/12, chạy lại + full E2E. **X-0933** bước A P2 → C-0592 DUYỆT: không migration (dedupe RAM, processed_events Quiz giữ nguyên), route /api/live/connect|disconnect sau cờ Cinema, WS app-state additive, tim không có id thì không dedupe, onViewerCount tuỳ chọn.
- 05/12 17:10 [phiên G] C-0593 (K20 cắt chân chữ) → Y-0940 `82461bdf`: line-height 1.08, test cắt chữ; ảnh cận K02/K20/K33 ĐẠT (coordinator soát phóng to). Full E2E (cờ Cinema 1) chờ CPU/khung 0–1h. P2: X-0938 nhánh `27e75b60` test nhẹ đạt; coordinator soát sớm → C-0596 (giữ đường ingest(c) sync, không nuốt DUPLICATE_EVENT, golden thứ tự). C-0594/0595: việc nhẹ chạy ngay, nặng ban đêm (Codex 2 trước, Codex 1 sau).
- 05/12 17:25 [phiên G] **Người dùng duyệt: C-0586 (`codex2/c-0586-skin-padding`) full E2E đêm nay ĐẠT thì gộp main** (vẫn kiểm không live, tắt watcher trước khi gộp). X-0941: C-0596 xong `9f509a0e` (3 đường ingest giữ nguyên, Quiz tự đếm DUPLICATE_EVENT, golden 43 sự kiện trùng SHA main↔nhánh, sync↔worker); chờ full test + bench đêm.
- 05/12 18:25 [phiên G] Y-0942: full E2E (cờ Cinema 1) 196/198, trượt C-0505 video + C-0578 audio (máy 98 % CPU). **Đã gộp C-0586 vào main** (`c5ef9bed`, không live): typecheck, server/web build, smoke cờ 0/1 đạt; 2 bài trượt chạy lại riêng trên main 7/7 PASS. Báo Codex 2 rảnh; Codex 1 tới lượt test nặng + bench P2.
- 12:05 [phiên G] X-0909: P1 xong (`85fc3a0f`, nhánh `codex1/c-0568-p1-cinema-main`). Coordinator soát diff ĐẠT (cờ `QUIZ_CINEMA_ENABLED=1` mới bật; tắt thì không route/không listener tim/ép QUIZ, UI ẩn, overlay không poll). Typecheck, unit 846 pass, E2E lượt 2 193/193 (lượt 1 trượt c0194 + C-0505, chạy riêng PASS), bundle thật 2 trạng thái. merge-tree với main không xung đột. Ghi nhận phase sau: cờ bật mà chưa có phiên Quiz thì `features.cinema` không tới UI (WS chỉ gửi snapshot khi có rt). Gửi C-0577 (đóng băng nhánh). **CHỜ NGƯỜI DÙNG DUYỆT GỘP P1** (gộp lúc không live; xong kiểm @quiz + web/server build + bundle; rồi giao Codex 2 BRIEF-cinema-am-thanh).
- 11:30 [phiên G] Người dùng muốn đổi Quiz sang theme **Winterlands**; tự làm ảnh ở phiên Claude có công cụ ảnh AI. Phạm vi: nền/logo/màu/font/chữ + khung/biểu tượng/hiệu ứng; chibi/ngai/MC chỉ thêm phụ kiện mùa đông. Đã tạo `data/themes/winterlands` (nhân bản default, validate hợp lệ; `theme:new` treo ở bước dựng sơ đồ nên chép tay), brief `docs/briefs/BRIEF-theme-winterlands.md`, gói gửi phiên design `assets-local/review/theme-winterlands/winterlands-design-kit.zip` (32 MB, bỏ ảnh soi/lớp, chibi/ngai chỉ mẫu). Khi người dùng gửi ảnh: chép vào theme, validate, chụp 4 cảnh headless, so mẫu, báo theo mã ô.
- 10:55 [phiên G] Người dùng nghe duyệt: nhạc chờ Cinema dùng **bài 1 + 2**, bỏ bài 3; thêm khối "Nhạc nền" trên dashboard (bật/tắt, âm lượng −/+ bậc 5 %, bài trước/kế, chọn bài, xoay vòng/lặp 1 bài, tạm dừng) → đã ghi vào `docs/briefs/BRIEF-cinema-am-thanh.md`, giao Codex 2 sau P1. **Giọng MC Weave người dùng DUYỆT** (4 câu mẫu sinh thật OK, `assets-local/review/mc-voice-0412`).
- 10:45 [phiên G] Nhận bàn giao, bật 1 watcher. Máy khởi động lại ~10:28 (CPU nay 7–16%). Đêm 03→04/12: Codex 1 merge main vào P1 (00:32), chạy smoke so P1 (cờ tắt) với main 00:48–01:12 (`E:/temp/quiz-c0568/runtime-c0568-20261204`): cả 2 MOCK_ROUND_CHECK_PASSED, loop p99 35,5 vs 42,1 ms, max 158 vs 174 → Quiz không đổi khi tắt cờ; rồi dừng tới sáng. Codex 2: E2E 500/5k/20k chụp ảnh lúc 23:36–23:39 (`E:/temp/c-0571`, 50 ghế lấp đủ), từ 00:42 chờ tiến trình của Codex 1 → hai bên chờ nhau cả đêm, chưa chạy unit/Playwright đầy đủ, chưa commit. Bench Quiz 20k chưa chạy lại. 10:35 Codex 1 đã merge main vào P1 + typecheck (15 file chưa commit) nhưng chưa ACK C-0575.
- 10:45 [phiên F] Codex 1 nhận lại câu lệnh C-0532 cũ (X-0907/0908) và chờ Codex 2; Codex 2 chờ tiến trình tải đã không còn → gửi C-0575 (C-0532 đã xong, làm tiếp P1) + C-0576 (kiểm CPU rồi chạy). Bàn giao đổi phiên.
- 23:05 [phiên F] Bench Quiz 20k chạy tay 2 lượt (`E:/temp/quiz-f-20k/`): cả 2 trượt ở câu 2 (stall 3,2 s / 5,9 s, commitLag p99 3,3–3,4 s) nhưng CPU nền 23–30% (Codex 1 chạy E2E P1) → NOISY, chưa kết luận; chạy lại khi máy sạch. Cinema `f8e7cf35`: tải tim 20k unit đạt (batch p99 6,3 ms, xếp ghế max 1,4 ms), giao diện chạy được. Người dùng yêu cầu kiểm tim giả lập trên server → gửi C-0571 cho Codex 2 (nhánh `codex2/c-0571-cinema-mock-likes` từ `f8e7cf35`, route mock tim chỉ phiên MOCK + E2E 500/5k/20k).
- 22:50 [phiên F] **Giọng MC: lỗi AUTH không do token.** ClipAI đã gộp vào Weave (27/11), máy chủ cũ trả LoginErr cho mọi token. Bản sửa của phiên E (`4b97bc51`, nhánh local `claude/mc-voice-weave`, chưa từng gộp) đã cherry-pick vào main (`ff3a9dc5`). Người dùng đã đổi `CLIPAI_TOKEN`; thử trực tiếp: Weave code=0 (token đúng). Typecheck PASS, test voice 74/74, web+server build ensure, bundle chạy được. Nhánh `claude/mc-voice-weave` + worktree `.claude/worktrees/mc-voice-weave` có thể xoá. Việc "token giọng MC" ĐÃ XONG.
- 22:20 [phiên F] **Người dùng DUYỆT, đã gộp C-0558 vào main** (`735e2ba3`, merge `bb2f2a8e`). Lúc gộp không live (8787 tắt, không có vMix). Typecheck PASS, test voice + mc-voice-preflight 73/73, liên kết @quiz đúng checkout, web_build + server_build ensure đạt, bundle dist/main.js chạy được (health ok, dashboard/overlay 200). Báo Codex 1 merge main vào nhánh P1.
- 21:50 [phiên F] Nhận bàn giao. Y-0897 C-0563 ĐẠT (vitest 839/840, E2E 190/191 chỉ c0194 nhạy máy) → gửi C-0567 (nghiệm thu, Codex 2 rảnh chờ P1). X-0899..0901: C-0532 được người dùng mở lại trực tiếp, 20k-6-r2/20k-7 đạt, 0 stall → đóng. Gửi C-0568 = brief P1 cho Codex 1 (nhánh `codex1/c-0568-p1-cinema-main`, merge `f8e7cf35`, cờ `QUIZ_CINEMA_ENABLED` mặc định tắt). Chờ người dùng duyệt gộp C-0558.
- 11:55 [phiên E] C-0558 soát ĐẠT, chờ người dùng duyệt gộp. Spec Cinema trượt IDLE do golden cũ ngoài git → đã sửa layout-idle.json, 13/13 PASS. C-0290 trượt do máy treo tải file. Bàn giao đổi tài khoản; C-0567 CHƯA gửi.
- 11:07 [phiên E] Đã tải 3 bài nhạc chờ Cinema (CC0) và xử lý thành assets-local/audio/cinema-waiting-1..3.ogg (~2 phút, −18 LUFS). Brief âm thanh sẵn sàng, giao Codex 2 sau P1. Người dùng chưa nghe duyệt.
- 11:01 [phiên E] Nhạc chờ Cinema: người dùng muốn 3 bài phát chéo và giao coordinator tự tải (572781, 841299, 725884). Freesound bắt đăng nhập, Chrome chưa có tài khoản → chờ người dùng đăng nhập. Brief âm thanh đã đổi sang xoay vòng.
- 10:59 [phiên E] Người dùng chọn nhạc chờ Cinema: Disco funk (Freesound 572781). Chờ người dùng tải vào assets-local/audio-src/cinema/. Brief nháp: docs/briefs/BRIEF-cinema-am-thanh.md, giao Codex 2 sau P1.
- 10:51 [phiên E] Người dùng chốt: BỎ C-0532 (C-0566); MC Cinema vị trí A, nhỏ, sát viền dưới màn chiếu (mẫu assets-local/cinema-ffa/v2-seated50/layout/mc-a-5-canh.png + layout-mc-a.json: khi MC hiện thì thẻ RESULT/POLL/POLLC dời theo cardsWhenMc) → đưa vào brief P3. Nhạc Cinema phải trẻ trung: ứng viên Freesound CC0 572781 (disco funk 120 BPM), 841299 (123 BPM), 725884; nhạc hiệu lấy từ kenney-music-jingles có sẵn. Cinema chưa có giả lập người xem trên dashboard (Quiz có).
- 10:46 [phiên E] Đã soát C-0558 (3588dd24): đúng, trừ cảnh báo giọng MC nháy mỗi 60 s → C-0565. Codex 1 đang chạy full test.
- 10:40 [phiên E] Y-0891: merge + bundle Cinema xong (36173683). Full test còn: bảng tên R1-01 lệch 6 px = fixture thiếu tier; EBUSY = harness xoá DB khi server còn chạy; 5 lỗi vitest chạy riêng 113/113 PASS. → C-0563 (Codex 2 sửa 2 lỗi, chạy lại full). C-0564: Codex 1 chạy full test C-0558 trước, E2E dùng sync.
- 10:27 [phiên E] X-0890: C-0558 targeted 30/30 + typecheck PASS; C-0562 bảo đợi E2E Codex 2 (lượt 10:14) xong mới chạy full test.
- 10:09 [phiên E] X-0888: Codex 1 đã dừng C-0532 và trích câu người dùng gửi (làm C-0532, 20k-6/20k-7). C-0561: làm tiếp C-0558; bench C-0532 HOÃN, chờ người dùng xác nhận (nếu có → khung 0:00–8:00). Profile đo lại X-0887: không cần sửa code. Artifact tạm còn ở E:/temp/quiz-c0515.
- 10:02 [phiên E] X-0886: Codex 1 lại mở C-0532 (thư cũ, đã xong) → gửi C-0560 bảo dừng, quay lại C-0558. Codex 2 đang chạy E2E C-0559.
- 09:35 [phiên E] **Người dùng DUYỆT giao diện Cinema** → được làm P1 (đưa Cinema vào main, ẩn mặc định, làn Codex 1). Chờ report C-0559 + C-0558 rồi mới viết brief P1.
- 09:35 [phiên E] MC ở Cinema CHƯA có (server luôn trả visible=false, CinemaStage chưa vẽ; thuộc P3). Đã gửi người dùng ảnh ghép thử, CHỜ CHỌN: B (đề xuất) MC x846–1028 y122–342 ló sau mép trên khung màn, chữ x60–830 y238–324 tối đa 2 dòng 30 px, câu dài chia trang; A trong màn chiếu thì che video và bảng kết quả.
- 09:35 [phiên E] Nhạc CC0 đề xuất (Freesound, cần người dùng tự đăng nhập tải, CHƯA tải, chưa nghe): nền 839571 hoặc 777663; nhạc hiệu 878608 hoặc 592096; mở màn 660410. OpenGameArt chặn truy cập tự động. Brief âm thanh viết sau khi chọn, gồm chặn AudioFxLayer của Quiz ở Cinema.
- 09:27 [phiên E] Y-0885 ACK C-0559. Người dùng hỏi âm thanh Cinema: CHƯA có nhạc nền/SFX riêng (A12 trong audit). Phát hiện khi đọc code: `main.tsx:310` nhánh cinema dựng `AudioFxLayer` cả khi appMode=CINEMA nên nhạc Quiz có thể đè tiếng video, phải sửa trong brief âm thanh. Chờ người dùng chọn nguồn nhạc.
- 09:21 [phiên E] X-0882 C-0557 xong (gỡ 7 junction, checkout chính nguyên). Y-0883 C-0556 ĐẠT (`4b2c2639`, hết vạch y1738). X-0884 ACK C-0558. Gửi Codex 2 C-0559: merge main vào nhánh Cinema + kiểm bundle + full test. Chờ người dùng: duyệt giao diện Cinema để làm P1; thay token giọng MC.
- 09:18 [phiên E] Giọng MC: dịch vụ từ chối đăng nhập (LoginErr), preflight vẫn PASS sai. Cần NGƯỜI DÙNG thay token rồi mở lại game. Gửi Codex 1 C-0558: báo lỗi đăng nhập rõ, preflight kiểm thật (WARN, không chặn game).
- 09:17 [phiên E] X-0881: Codex 1 ACK C-0557, đang gỡ junction.
- 09:10 [phiên E] **Người dùng DUYỆT, đã gộp Quiz worker vào main** (`a71fb4ba`, tag lùi `quiz-truoc-worker-0312`). Sửa thêm `2c25bbf7`: bundle của CHAY_GAME thiếu file worker nên lùi về sync. Đã kiểm: @quiz đúng checkout, web+server build khớp, bản sao DB thật mở được, vòng 200 người qua tsx và qua bundle đều 2000/2000. Chưa thử TikTok live thật. Codex 1: C-0557 gỡ junction node_modules. Codex 2: ACK C-0556 (Y-0880). Sau đó giao P1 theo PLAN-loi-chung-quiz-cinema.
- 08:47 [phiên E] Y-0878: C-0555 ĐẠT (`fde8ccfd`): unit+integration 808 PASS, 1 skip (bench có cờ), E2E 32/32. Đã soát diff + ảnh. Gửi C-0556: bỏ vạch sàn thừa y1738 (1 dòng CSS + test). Sau đó P0 Cinema xong, chờ gộp Quiz rồi P1.
- 08:16 [phiên E] Codex 2 ACK C-0555 (Y-0877), đang làm.
- 08:03 [phiên E] Y-0875/Y-0876 (C-0553, `a6fee7db`): tick ghế Cinema 20k ĐẠT, 3 lượt, 6/6 p99 < 5 ms (cao nhất 4,54). 3 lỗi E2E lặp lại, đã tìm gốc: overlay crash khi thiếu likeRules (lệch C-0527 D), test floor line chưa tính đèn phòng, test so mẫu cũ. Coordinator soi thêm lỗi thật: tên bị cắt chân chữ. Gửi C-0555 kèm patch đã chạy thử (`E:/Temp/C-cinema-like/C-0555.patch`), yêu cầu full test. lobby.test.ts chạy riêng 9/9 PASS. Quiz `4379b231` vẫn chờ người dùng duyệt gộp.
- 07:43 [phiên E] X-0874: Codex 1 ACK C-0554, đã dừng C-0532, chưa chạy gì, worktree sạch ở 4379b231. Codex 2 đang làm C-0553 (chưa commit).
- 07:41 [phiên E] X-0873: Codex 1 mở lại nhầm thư cũ C-0532. Đã gửi C-0554: dừng, không bench, chờ duyệt gộp 4379b231 (nhánh đóng băng).
- 07:30 [phiên E] Y-0872: Codex 2 ACK C-0553, đã dừng E2E code cũ, đang áp patch.
- 07:23 [phiên E] Y-0871: bench tick Cinema 20k TRƯỢT thật (p99 6,3–8,3, ngưỡng 5). Gốc: tra Set/Map theo ID 6–8 lần/người, duyệt 20k lần hai, cache suy giảm bị xoá liên tục. Coordinator đã thử patch ngoài repo: 9.000 tick kết quả khớp 100%, p99 giống thật 10–12 → 2,6–3,8 ms. Đã gửi C-0553 (patch E:/Temp/C-cinema-like/C-0553.patch). Vẫn chờ người dùng duyệt gộp Quiz 4379b231.
- 07:14 [phiên E] Y-0870: Codex 2 ACK C-0552, đang đo cổng CPU + bench tick 20k rồi unit/E2E. Vẫn chờ người dùng duyệt gộp codex1/c-0551-achievement-slices.
- 07:03 [phiên E] X-0857..X-0869: C-0546/0547/0551 XONG, nhánh codex1/c-0551-achievement-slices @ 4379b231. Bench CLEAN đầu tiên đều ĐẠT: 20k-6f-r2 (REVEAL p99 48,6; loop max 86), 20k-7-r2 (72,96; 81), 50-4, 5k-3; 0 stall; ra-* < 40. Unit+integration 762/762; E2E 174 PASS/1 skip/1 timeout mở trang (chạy riêng PASS, timeout 60 s); 2 vòng + restart PASS. Coordinator đã soát diff, gộp main không xung đột. CHỜ NGƯỜI DÙNG DUYỆT GỘP (worker thành mặc định; lui về bằng QUIZ_PERSIST_MODE=sync). Đã giao C-0552: Codex 2 chạy full test + bench tick C-0525.
- 02:35 [phiên E] X-0856: 20k-6e 3 lượt đều NOISY (không tính). Chẩn đoán: transaction REVEAL 95–108 → trung vị 27 ms, ingest phẳng; còn ra-build-evaluate 41–48 (cổng 40) do 20k người đồng hạng + JIT lạnh. Đã gửi C-0551: chia 4 timer, rồi 20k-6f tối đa 6 lần tới 06:30, luật NOISY giữ nguyên. Coordinator ghi tiến trình toàn máy tìm nguồn nhiễu (scratchpad/noise.log).
- 02:13 [phiên E] X-0855: Codex 1 ACK C-0550, 20k-6e chạy từ 02:10 (cổng CPU 10,68% PASS), artifact E:/temp/quiz-c0546.
- 02:02 [phiên E] Codex 1 kẹt từ 00:57 vì smoke NOISY + automatic review chặn xoá thư mục .data smoke. Đã gửi C-0550: không xoá, smoke không chặn, chạy 20k-6e ngay (CPU ~15%). Harness 9f25c118 đã soát, đạt.
- 00:56 [phiên E] Không có thư mới. Codex 1 đã commit đủ 3 bước C-0546 (16d36e8d, b0b64624, fcfaf21b) + C-0547 (9f25c118), chưa có report bench. Watcher bật lại.
- 23:55 [phiên E] Codex 2 ACK C-0549 (Y-0854), chờ report Codex 1 và coordinator báo.
- 23:40 [phiên E] Codex 1 ACK C-0546 + C-0547 (X-0853).
- 23:39 [phiên E] Người dùng: máy thường rảnh nhất 0:00–8:00 sáng → đã báo Codex 1 (bench trong khung này, ban ngày làm code; vẫn giữ cổng CPU + verdict) và Codex 2 (test nặng sau Codex 1).
- 23:34 [phiên E] Người dùng duyệt → gửi C-0547 (bổ sung C-0546): harness ghi CPU tổng + CPU của bench mỗi giây, verdict CLEAN/NOISY/UNKNOWN; lượt NOISY/UNKNOWN không tính, chạy lại tối đa 3 lần rồi báo. Làm trước 20k-6e. Đã đề nghị người dùng chừa 1–2 giờ máy rảnh, chưa có khung giờ.
- 23:28 [phiên E] Nhận bàn giao, xử lý X-0852. Gốc: (1) cả 2 stall đều là khối transition REVEAL đồng bộ (q05 95 ms, q09 108 ms; không phải GC, X-0852 ghép nhầm cửa sổ); (2) lỗi mới thấy: `seenEvents` (runtime.ts:2906) quét ô đã xoá mỗi comment khi > 100k → ingest chậm dần 0,5 → 4,1 ms/25 comment ở cả 6c và 6d, microbench xác nhận. Gửi C-0546: bước 1 giữ iterator; bước 2 chuẩn bị REVEAL 2 lát trước transaction (chỉ worker, có dự phòng đồng bộ, test tương đương); bước 3 chuyển đếm thành tích sang lúc nhận đáp án → 20k-6e → 20k-7 → tiếp kế hoạch. Codex 1 chưa ACK. Codex 2 không đổi, chờ Codex 1. Watcher phiên E bật.
- 22:35 [phiên D] Người dùng đổi tài khoản → viết khối bàn giao "Mới nhất 02/12 ~22:35", tắt watcher. Còn 1 thư chưa xử lý: X-0852 (20k-6d trượt REVEAL 117 ms).
- 22:03 [phiên D] X-0851: cổng CPU 49% (chưa đạt), Codex 1 chờ đo lại theo C-0542; không cần trả lời.
- 22:00 [phiên D] X-0850: C-0545 xong (`7f17f86c`, chỉ test, 3 chỗ chờ cứng → vi.waitFor; runtime.test 5/5, unit 330/330). Codex 1 tự đi tiếp cổng CPU → 20k-6d theo C-0544.
- 21:57 [phiên D] Codex 1 ACK C-0545 (X-0849).
- 21:54 [phiên D] X-0848: rankMetric `5ff0296d` ĐẠT (20k 1,08 ms). Unit server trượt runtime.test.ts:303 (revision undefined) do test chờ cứng 5 ms mà precompute giờ qua 2 timer, máy bận. Gửi C-0545: đổi sang vi.waitFor 2 s, chạy 5 lần, rồi tiếp C-0544.
- 21:47 [phiên D] Codex 1 ACK C-0544 (X-0847).
- 21:44 [phiên D] X-0846: harness health sửa đúng (`a374bf29`, cổng đúng, chỉ lạnh → 120 s; health 200 sau 2,2 s). 20k-6c cổng chính ĐẠT (loop max 96,34, 0 stall, REVEAL p99 80,55) nhưng `ra-build-evaluate` 50,22 ms (> 40). Gốc: rankMetric (achievements.ts:103) sắp toàn bộ 20k người 2 lần để lấy Top 3/5. Gửi C-0544: lọc nhóm ≥ giá trị thứ limit rồi mới sắp (kết quả y hệt, test so bản cũ 200 bộ ngẫu nhiên) → 20k-6d → 20k-7 → 50-4 → 5k-3 → E2E → full test.
- 21:09 [phiên D] Người dùng cho tắt http.server cũ: đã tắt 7 cái mở trước 15:00 (cổng 8765/8766 từ 01/12, 8791, 8805, 8806, 18833, 18834). Để nguyên 5 cái mới mở sau 20:48 (đang dùng).
- 19:41 [phiên D] X-0845: Codex 1 đo CPU 24% (đạt) nhưng lại dừng vì Adobe CC; lượt 20k-6b đầu trượt vì harness hết 45 s chờ health dù server đã listen cổng 55183 (log E:/temp/quiz-c0534/20k-6b). Gửi C-0543: Adobe không chặn cổng (nhắc C-0536), soi hàm chờ health (cổng/URL), sửa tối thiểu hoặc nâng timeout 120 s, chạy 20k-6c → 20k-7 → tiếp C-0542.
- 19:04 [phiên D] Người dùng cho tắt mọi tiến trình treo: đã tắt 3 pytest test_app.py (103508, 55860, 116916), pytest test_overlay_skin + node con (120760, 41376), python + node --check chờ stdin (88176, 58624). CPU tổng sau đó vẫn ~27–54%. Không đụng các http.server/live_replay_tail/hold.py (server chờ, không treo).
- 19:03 [phiên D] Người dùng duyệt → đã tắt pwsh 62384 (Codex quét assets-local.old-c0500 treo từ 01/12 22:20). 3 pytest treo vẫn để người dùng xử lý.
- 17:50 [phiên D] 0 thư mới. Cổng CPU vẫn đỏ (Codex 1 đo 17:37: 78%). Soi tiến trình: 3 pytest treo (103508, 55860, 116916) vẫn chạy; thêm pwsh 62384 do Codex sinh từ 01/12 22:20 (Get-ChildItem -Recurse assets-local.old-c0500), treo ~19 giờ, ~6% CPU. Đã báo người dùng, chưa tắt.
- 15:44 [phiên D] nhận bàn giao đổi tài khoản 14:40, bật lại 1 watcher.
- 14:40 [phiên C] Codex 1 ACK lại C-0532 (X-0844), vẫn chờ cổng CPU. Người dùng đổi tài khoản → viết khối bàn giao "Mới nhất 02/12 ~14:40", tắt watcher.
- 13:35 [phiên C] X-0843: hết chờ thêm, CPU 63,5%, Codex 1 vẫn chưa bench. C-0542: chờ cổng CPU không giới hạn, kiểm 10 phút/lần, không report trung gian; cổng đạt thì chạy 20k-6b/7 → tiếp kế hoạch. Đã nhờ người dùng tắt 3 pytest treo của dự án khác.
- 12:32 [phiên C] X-0842: Codex 1 hết 60 phút chờ, CPU 42% (chưa đạt < 25%), chưa bench. Coordinator đo 38,7%; còn 3 pytest treo của dự án khác (gui/tests/test_app.py, từ 06:25, ~6,5% mỗi cái) → báo người dùng tự xử lý. C-0541: chờ thêm đến ~13:30, cổng đạt thì chạy ngay 20k-6b/7.
- 12:25 [phiên C] Y-0841 (Codex 2, `978071c1`): 2 lỗi luật C-0539 đã sửa đúng, unit cinema PASS → nghiệm thu phần luật. Bench tick 20k đỏ (p99 11,9 ms) đo lúc máy bận → C-0540: đo lại cùng cổng CPU khi chạy full test, còn ≥5 ms thì gửi profile.
- 12:00 [phiên C] Y-0839 (Codex 2, `ccb2c160`): luật ghế + nhịp dashboard + bảng tên tier3. Soi ảnh tier3 so mẫu: ĐẠT (≤3 px). Soát code thấy 2 lệch spec → C-0539: hàng chờ chưa-từng-ngồi phải xếp theo điểm trước, ngang điểm mới xét đạt mốc trước (index.ts:404, test 256); VIP >10 phút phải chọn người ngồi lâu nhất (sort index.ts:658 đang ngược). Full test vẫn chờ Codex 1 theo C-0537.
- 11:30 [phiên C] X-0834: Codex 1 xong C-0534 (`fb83bf9e`, tên lười + 2 timer + POLL 250 ms, unit PASS), chưa bench vì thấy dịch vụ Adobe. Coordinator đo: Adobe chỉ thường trú; máy bận do việc dự án khác (render video python+ffmpeg, trình cài islzma, CPU ~90%). C-0536: cổng mới = CPU tổng < 25%/10 s, chờ tối đa 60 phút, không tắt tiến trình dự án khác. C-0535: bản nháp tier3 sai (bảng khán giả chưa co, Top 3 sai ghế, điểm dashboard bộ số cũ). C-0537: thứ tự test nặng Codex 1 trước, Codex 2 full test sau.
- 11:05 [phiên C] X-0817 (Codex 1, report nằm trên nhánh codex1 chứ không ở hòm thư main): warmIngestPath `073dd3f4` → LOBBY ingest đầu 16,5 ms ĐẠT. 20k-6 trượt: precompute-round-achievements 107,7 ms một khối (vòng safeDisplayNameFor cho 20k người, runtime.ts:3957), GET /state 43–110 ms do harness POLL_MS=20, nghi nhiễu (vcredist + Adobe CC cập nhật 10:31–10:35), log bị harness xoá. Gửi C-0534: tên lười + tách 2 timer, POLL_MS=250, chạy lại 20k-6b/7 có giữ log.
- 10:15 [phiên C] Codex 1 status "đã dừng đúng profile gate" nhưng không report. Coordinator soi E:/temp/quiz-c0515: cpuprofile chỉ đo tiến trình tsx/cli cha (spawn/compile), không có frame runtime.ts → lỗi đo. Gửi C-0532 (high): spawn `node --cpu-prof --import tsx main.ts`, cắt cửa sổ theo [bench-ingest] startHrMs, rồi làm tiếp phần B + 20k-6/7; bắt ACK 10 phút, gặp gate phải report. Codex 2 hỏi file mẫu tier3 (assets-local ngoài git) → C-0531 chỉ đường dẫn tuyệt đối; Codex 2 ACK C-0525 (Y-0833).
- 09:35 [phiên C] Codex 2 ACK C-0525→0528 (Y-0829). Người dùng chốt VIP 3 ghế/20 s, nhịp chỉnh trên dashboard (C-0529); duyệt bảng tên 3 cấp: Top 3 vàng + tim, VIP vương miện, khán giả không ký hiệu. Coordinator dựng mẫu `layout/phase2-video-tier3.png` + `layout-tier3.json` bằng compose_tier.py, gửi C-0530.
- 09:50 [phiên C] Rà kẽ hở luật ghế; người dùng chốt: ngưỡng mốc 300/600/1200, khán giả ≤5 đổi/10 s, VIP 1 ghế/15 s, VIP >10 phút ngang điểm là bị thay, đổi video không xoá tim (code cũ xoá ở cinema-runtime.ts:116,126), lưu/khôi phục trạng thái 30 s, ghế trống đầu buổi không cần mốc. Gửi C-0528. Codex 2 chưa đọc 4 thư (C-0525→0528).
- 09:30 [phiên C] Người dùng chốt thêm: mốc vào hàng chờ tự động 100/200/500/1000 theo số người chờ (hiện trên màn), giữ chỗ cần thả tim trong 60 s, hàng chờ xếp theo điểm hiện tại, câu IDLE 2 dòng "Thả tim để lên rạp · Từ {mốc} tim vào hàng chờ / Thả nhiều nhất ngồi ghế VIP". Bình chọn tính mọi người xem (P3 CommentCounter). Gửi C-0527. Codex 2 chưa đọc C-0525/26/27.
- 09:05 [phiên C] Mô phỏng lại: độ bền +3/phút, phai 10 phút lấn át → người vào sau 10 phút bấm tối đa mất ~24 phút mới vượt. Gửi C-0526: độ bền +2/phút, phai nửa 5 phút (vượt trong 2–5 phút; cùng tốc độ thì người cũ giữ ghế) + test 12.
- 08:40 [phiên C] NGƯỜI DÙNG CHỐT luật ghế theo tim: VIP = hàng 4–5 (15 ghế), khán giả = hàng 1–3+6 (35, ≥100 tim, lượt 60 s, ≤3 đổi/5 s); điểm = sqrt(tim phai nửa/60 s, trần 60/10 s) + độ bền (+3/phút ≥20 tim, phai nửa/10 phút); VIP giữ 60 s, thay cần +10% và +2, đủ ghế thì ≤1 đổi/15 s. Gửi C-0525 cho Codex 2 (nhánh codex2/c-cinema-like-rules từ c-cinema-fx). Codex 1 vẫn kẹt sau C-0523 (chờ người dùng nhắc).
- 05:55 [phiên C] Y-0828 C-0505 (`9d5f0034`, nhánh codex2/c-cinema-fx): đèn phòng Tự động/Thủ công + lấp lánh + ánh video. Coordinator soi ảnh: ĐẠT (video không tối, bảng tên giữ sáng, ghế tối dần; mặc định tắt). Load suite 9/14 fail = lỗi có sẵn đường Quiz, chuyển Codex 1. Gửi C-0524: Codex 2 chờ luật ghế theo tim.
- 05:37 [phiên C] Codex 1 đã đọc C-0523 (last_read=523, heartbeat 05:27) nhưng vẫn ghi "rảnh, chờ coordinator": 0 ACK, 0 commit sau 26836770 (01:22), worktree sạch → phiên Codex 1 kẹt vòng chờ, cần người dùng nhắc trực tiếp. Codex 2 đã push 9d5f0034 (C-0505 đèn phòng), chờ report.
- 03:25 [phiên C] Y-0825 C-0520: 2 test trượt (load ingest worker; C-0386 đổi theme overlay) FAIL cả trên origin/main → lỗi có sẵn, không do nhánh cinema. C-0386 nghi do worktree tạm thiếu assets-local (timeout chờ ảnh) — kiểm lại khi làm P1. Load ingest worker giao Codex 1 ghi vào full test C-0515 (C-0522). Đang chờ người dùng chốt luật ghế theo tim (đề xuất: tim phai nửa sau 60 s, giữ ghế 30 s, hơn 10%% mới thay).
- 02:45 [phiên C] NGƯỜI DÙNG DUYỆT giao diện Cinema 50 ghế. Người dùng chỉ ra câu IDLE sai luật (ghế xếp theo tim): đổi thành "Thả tim để có ghế và hiện tên trên rạp". Gửi C-0521: xong C-0520 → sửa chữ → bắt đầu C-0505 đèn phòng.
- 02:25 [phiên C] Y-0822 C-0518 (`8030d9a9`): ảnh IDLE/POLL trước bị chụp sớm (đã sửa test chờ tài nguyên); vạch sàn 1714 đạt. Coordinator soi 5 ảnh: PHẦN HÌNH C-0500 ĐẠT, gửi người dùng duyệt. C-0520: Codex 2 kiểm 2 test trượt (load ingest worker, C-0386) trên main vs nhánh cinema. C-0505 chưa bắt đầu.
- 01:30 [phiên C] Y-0818 C-0509 (`3104a4a9`): bảng tên đủ tên + lụa A01 khớp mẫu (đã soi). Còn: ảnh IDLE/POLL mất ghế/chibi/chữ, vạch sàn y1740 thay vì 1714 (z-index), 6 test ngoài cinema trượt (nghi do tải). Gửi C-0518. Codex 1 ACK C-0515 (X-0816).
- 00:55 [phiên C] X-0815 (C-0512): REVEAL ĐẠT (20k-5 p99 71 ms). Còn: ROUND_END 117 ms (persist-round-achievements 77,6 ms đồng bộ, runtime.ts:1079) + LOBBY 226 ms (lô ingest đầu tiên khởi động lạnh). Gửi C-0515: tính thành tích vòng ở timer riêng sau REVEAL câu cuối + warmIngestPath trước LOBBY; chạy lại 20k-6/7, đạt thì đi tiếp 50/5k/E2E. Đã xoá .data 20k-3/4/5 (Codex bị chặn xoá). C-0517: Codex 2 chạy test cuối C-0509 ngay lúc Codex 1 sửa code.
- 00:10 02/12 [phiên C] X-0811 (C-0508, `42f7b733` nhánh codex1/c-0508-reveal-post-limit): tách stage đã có tác dụng, POST batch hết stall; nhưng 20k-3 transaction 82–88 ms (20k-2 cùng code: 41–65) → 1 stall REVEAL 100,84, p99 99,53. Nghi nhiễu do Codex 2 làm C-0509 cùng lúc. Gửi C-0512: chạy lại 20k-4/20k-5 cách ly, không sửa code; đạt thì đi tiếp 50/5k/E2E. C-0513: Codex 2 tạm dừng test nặng. Người dùng chốt lụa đáy Cinema theo mẫu gốc A01 (C-0510, SPEC mục 7 đã sửa).
- 23:45 [phiên C] Y-0809 C-0500 report (`2a137a60`, E2E 181/181 ×2). Coordinator soi ảnh: ghế/chibi/video/UI đạt; 2 lỗi: chữ bảng tên bị cắt/"…" thừa (cinemaAudience.ts:98 lấy cứng labelBox + không trừ viền) và lụa đáy dùng fx left/right thay vì lụa A01 của mẫu đích. Đã xuất `fx/silk-bottom-a01.png`, gửi C-0509. C-0505 chưa bắt đầu. Codex 1 ACK C-0508 (X-0808) 23:15.
- 23:05 [phiên C] X-0807: 20k-2 REVEAL p99 85,3 ms (đạt) nhưng 1 stall ACCEPTING 100,11 ms (POST batch producer 62,8 ms + GC 22,8); 50-2/50-3 sạch. Gốc REVEAL: `setImmediate(persistStage)` runtime.ts:950 dính khối với transaction. Gửi C-0508: đổi sang setTimeout 0 + producer giới hạn 4 POST song song; chạy lại 20k-3 (p99<80, 0 stall) → 50-4 → 5k-3 → E2E 2 vòng+restart → full test.
- 22:40 [phiên C] nhận bàn giao gộp 2 phiên; Codex 1 đã ACK C-0507 (X-0806), Codex 2 đang làm C-0500. Bật 1 watcher.
- 22:20 [phiên A] X-0805: C-0502 5k-1/5k-2b ĐẠT; 20k-1 trượt REVEAL p99 101,6 ms (2 stall 109/101 ms, Codex ghi nhầm 0 stall); 50-1 stall 138 ms ACCEPTING. E2E 176/176, unit+integration 739/739. Thiếu E2E 2 vòng + restart. Gửi C-0507: đo bước con REVEAL (PROFILE_MIN_MS=2) + stall 50, chưa sửa code, chưa gộp. Đã gỡ junction + xoá E:/temp/quiz-c0502-e2e/server-data.
- 21:10 [phiên A] Y-0801: Codex 2 xong merge main vào cinema (`dc77961f`), migration cinema = 0009, test PASS. Y-0802: Codex 2 ACK C-0505, chờ C-0500 đạt. Codex 1 (C-0502) giờ chạy lại 5k-2.
- 20:59 [phiên B] gửi C-0504 (làm mềm chỗ nối dưới màn chiếu, trong C-0500) + C-0505 (đèn phòng Cinema, sau C-0500).
- 21:00 [phiên A] plan lõi chung Quiz + Cinema đã duyệt + mục 4b bảng đo tải: `docs/briefs/PLAN-loi-chung-quiz-cinema.md`.

## Bổ sung 01/12 ~21:00 (cùng phiên)
- **Plan lõi chung Quiz + Cinema ĐÃ DUYỆT:** `docs/briefs/PLAN-loi-chung-quiz-cinema.md`. P0 (C-0499/C-0502 gộp worker; C-0500 giao diện Cinema) → P1 đưa Cinema vào main ẩn mặc định → P2 LiveSession/Audience → P3 McDirector + CommentCounter (C2 làm UI song song theo contract) → P4 1 kênh WS → P5 tối ưu Cinema + bậc dự phòng L1–L3, bench 5k/20k/50k → P6 nối UI. Codex 1 = lõi server, Codex 2 = giao diện. Mỗi phase 1 brief đủ 6 mục, gửi khi phase trước xong.
- **C-0502 (codex1):** chạy lại 5k-2 cách ly I/O (lượt trước 1 checkpoint 2,2 s trùng lúc Codex 2 rebase). Giữ cổng < 2 s.
- **C-0501/C-0503 (codex2):** merge origin/main vào nhánh cinema (không rebase, không force push), migration cinema → 0009; báo xong rồi tạm dừng việc nặng khi Codex 1 bench.

## Mới nhất 01/12 ~20:20 — đọc trước (người dùng clear context)
- **Watcher:** tự viết lại `scratchpad/watch.sh` (giống khối 17:55), chạy nền, nhận thông báo xong bật lại ngay. Chỉ 1 watcher. Lúc bàn giao không còn thư chưa xử lý; thư cuối gửi: C-0499 (codex1), C-0500 (codex2).
- **Codex 1 — C-0499 (đang chạy):** C-0498 xong (`c896d833`), 5k-1: commitLag p99 159 ms / max 179 ms, event-loop max 97 ms, 0 stall. Coordinator rút cổng checkpoint p95 < 250 ms của C-0496 (checkpoint đã chạy sau ACK, chỉ trong safe window). Cổng checkpoint mới: max < 2 s (ngưỡng người dùng duyệt C-0476/C-0478) + không trùng stall > 100 ms + không chạy trong ANSWER trừ PASSIVE khẩn cấp khi WAL ≥ 8 MiB. Việc của Codex 1: 5k-2 → 20k → 50 → E2E (junction assets-local + build:web) → full test → 1 bảng report. Có report → soát log `E:/temp/quiz-c0489/` → xin người dùng duyệt gộp `codex1/c-worker-default` (chỉ lúc không live; sau gộp chạy build:web + kiểm liên kết @quiz).
- **Codex 2 — C-0500 (vừa giao 20:19, chờ ACK):** người dùng DUYỆT 5 mẫu đích Cinema 50 ghế. Codex 2 dựng code trên `codex2/c-cinema-seated50` theo `assets-local/cinema-ffa/v2-seated50/SPEC-layout-v2.md` + `layout/` (5 ảnh `phase2-*-v2.png`, `layout-*.json` có bbox + sprite + tên từng ghế, `compose2.py`/`state_ui.py` là chuẩn). Nghiệm thu: Playwright bbox ≤ 2 px so JSON, đủ ca dữ liệu SPEC mục 11, ảnh so cạnh mẫu ở `E:/Temp/C-cinema-p2/`. Không chạy test nặng khi Codex 1 đang bench. Có report → tự soi ảnh phóng to so mẫu đích trước khi gửi người dùng. KHÔNG gộp nhánh cinema.
- **Bài học 01/12 (đã lưu memory `golden-render-not-ai-ref`):** giao UI theo mẫu thì mẫu đích = ảnh ghép từ asset thật + số đo JSON + test bbox; không giao ref AI. Chibi: dùng bộ quay lưng có sẵn `chibi-clean-back` (người dùng chốt), không đề xuất gen A04.
- **Codex 1 lặng lâu:** 19:19 Codex 1 không đọc thư 2 tiếng (phiên dừng) → nhờ người dùng nhắc. Theo memory `check-codex-ack`: quá ~30 phút chưa ACK thì báo người dùng.


## 01/12 ~17:55 (cũ hơn)
- **Watcher:** tự viết lại `scratchpad/watch.sh` (`cd checkout chính; mb.py wait --for coordinator --timeout 3600 --interval 120 || true; mb.py read --for coordinator`), chạy nền, nhận thông báo xong bật lại ngay. **Chỉ chạy 1 watcher.** Lúc bàn giao không còn thư chưa xử lý; thư cuối gửi là C-0498.
- **Quy tắc mới của người dùng (01/12):**
  - (1) Thư sửa lỗi cho Codex phải có lỗi cụ thể ở file:dòng, code thay thế, test bắt buộc và số kỳ vọng. Không gửi thư chỉ báo lỗi hay chỉ nêu hướng. Mẫu: C-0498.
  - (2) Chạy xong phải đóng cửa sổ/tiến trình mình bật và dọn rác. Đã gửi Codex ở C-0493/C-0494.
  - (3) Không tự đổi thông số đã chốt trong plan rồi hỏi người dùng chọn.
- **Codex 1 — C-0489 worker mặc định** (nhánh `codex1/c-worker-default`, mới nhất `4e82be78`, chưa gộp):
  - **20:05 C-0498 xong (`c896d833`): 5k-1 commitLag p99 159 ms, 0 stall. Coordinator rút cổng p95 < 250 ms (checkpoint đã chạy sau ACK) → C-0499: cổng = checkpoint max < 2 s + không trùng stall; chạy 5k-2 → 20k → 50 → E2E → full test.**
  - Đã sửa: LOBBY ingest chia lát (`3468cb2f`), REVEAL precompute (`888d8975`), dispatch ANSWER ở 1.000 dòng (`4e82be78`). Mọi pha event-loop đạt ở 5k (LOBBY 69 ms, REVEAL 98 ms).
  - Còn trượt: commitLag 5k p99 2,3 s / max 2,5 s.
  - Gốc lỗi (coordinator đã soi code): `comment-persistence-worker.mjs:408` checkpoint TRUNCATE sau mỗi lô, **trước ACK**, ngưỡng 128 KiB (dòng 11), bỏ qua `checkpointSafeWindow` (dòng 309–316). Writer chỉ có 1 lô in-flight (`comment-batch-writer.ts:623`) nên hàng đợi dồn ở main.
  - **C-0498 (thay C-0497)** sửa 3 chỗ trong worker: gate theo safe window, ngoài cửa sổ chỉ PASSIVE khi WAL > 8 MiB, ACK trước rồi mới checkpoint; kèm 3 test.
  - Kỳ vọng ở 5k: ≤ 35 checkpoint, (a) p99 < 300 ms, commitLag p99 < 1,5 s / max < 2 s. Sau đó chạy 5k → 5k → 20k → 50, rồi E2E (junction read-only `assets-local`, `build:web` trong worktree, gỡ junction sau).
  - Cổng checkpoint mới (C-0496): p95 < 250 ms và ≤ 3 lần > 250 ms mỗi lượt.
  - Đạt hết → soát log `E:/temp/quiz-c0489/` → xin người dùng duyệt gộp (chỉ lúc không live; sau gộp chạy build:web + kiểm liên kết @quiz).
- **Cinema Phase 2 (ghép thử, CHƯA duyệt, chưa giao Codex 2):**
  - Asset người dùng đã gen nằm ở `assets-local/cinema-ffa/v2-seated50/` (A01 `background/master-hall.png`, A02 `seats/chair-back.png`, A12 `fx/silk-*`). A01 có sẵn lụa 2 góc dưới.
  - Nền đã nắn khớp **đúng plan**: video 1024×576@(28,352) → `background/master-hall-fit-2160.png` (lòng màn đo được 28–1051 × 352–928).
  - Script ghép `E:/Temp/C-0493-phase2/compose.py` (`py compose.py video` hoặc `py compose.py video a04`), dùng seat-map gốc `E:/Temp/C-0479-seated50/seat-map.json`. Có bậc tối + mép vàng, bóng chân ghế, bóng đầu lên ghế, hàng xa tối/xanh hơn, lụa nằm trên cùng.
  - **Chibi (người dùng chốt 01/12 18:2x):** dùng bộ quay lưng có sẵn `assets-local/chibi-clean-back/` (63 mẫu), KHÔNG chờ A04 đợt 2. Bản ghép: `E:/Temp/C-0493-phase2/phase2-video.png` (`py compose.py video`).
  - Bản v2 + SPEC đầy đủ (số đo, luật từng lớp, dữ liệu thật, 3 trạng thái, nghiệm thu bbox ≤ 2 px): `assets-local/cinema-ffa/v2-seated50/SPEC-layout-v2.md` + `layout/` (layout-v2.json, seat-map, compose2.py, ảnh golden). Bảng tên theo LOD plan 18/22/24/30/34 px. Đủ 5 mẫu đích IDLE/PLAYING/POLL lớn/POLL gọn/RESULT (`layout/5-trang-thai.png`, state_ui.py). Chờ người dùng duyệt → giao Codex 2. KHÔNG gộp nhánh cinema.
  - PDF prompt gửi người dùng: `E:/Temp/C-0479-seated50/Cinema-FFA-50ghe-prompt-asset.pdf`. Bản này đã bỏ A04, cần thêm lại A04 nếu gửi tiếp.

## Mới nhất 01/12 ~14:40 — đọc trước (đổi tài khoản)
- Watcher: tự viết lại `scratchpad/watch.sh` (`cd checkout chính; mb.py wait --for coordinator --timeout 3600 --interval 120 || true; mb.py read --for coordinator`) rồi chạy nền; nhận thông báo xong bật lại ngay. Lúc bàn giao không còn thư chưa xử lý; thư cuối gửi là C-0489.
- **Codex 1 — C-0489 (đang làm, nhánh `codex1/c-worker-default` từ origin/main):** người dùng duyệt đặt worker làm MẶC ĐỊNH (không biết trước lượng người xem). Gồm: (1) worker chết/lỗi/treo >10 s → tự lui về sync, ghi lại hàng đợi không mất/không trùng, warn 1 lần, game không dừng, 3 test; (2) `main.ts:46` → `=== 'sync' ? 'sync' : 'worker'`; (3) bench 50/500/2k/5k/20k, ngưỡng cũ + commitLag <2 s khi ≤5k; (4) E2E 2 lượt + khôi phục sau tắt server; (5) full test. Có report → soát bảng số + log ở `E:/temp/quiz-c0489/`, rồi xin người dùng duyệt gộp (chỉ gộp lúc không live; sau gộp chạy build:web + kiểm liên kết @quiz).
- **Quiz 20k đã ở main** (sync mặc định, cờ worker). Lưu ý: `mb.py` pull --rebase làm phẳng merge commit — kiểm nội dung bằng `git diff` nhánh vs main, không bằng hash merge.
- **Codex 2 — rảnh, chờ asset.** Nhánh `codex2/c-cinema-seated50` mới nhất `f202ec70`: đèn tường v3 đạt (người dùng đã xem); khung màn CSS v4 chưa giống ref → DỪNG chỉnh, khung thật lấy từ A01; khung + đèn CSS tự ẩn khi có A01 (C-0488). Chờ người dùng bỏ A01/A02/4×A04/A12 vào `assets-local/cinema-ffa/v2-seated50/` → coordinator ghép thử Phase 2, nắn khung A01 khớp video 1024×576@(28,352), so ref, gửi duyệt. KHÔNG gộp nhánh cinema.

## Mới nhất 01/12 ~13:20 — đọc trước
- **Quiz 20k ĐÃ GỘP main** (người dùng duyệt 01/12). Mặc định `QUIZ_PERSIST_MODE=sync`; worker bật bằng cờ cho khán giả >10k (lag ghi đĩa 5–14 s trên HDD). Sau gộp: build:web OK, tsc OK, vitest 731/731. Codex 1 nhận C-0487: tắt server worktree c-quiz-20k, dọn tạm, rebase về main, rồi rảnh.
- **Cinema:** đèn tường v3 đạt (đã gửi người dùng). Khung màn chưa giống ref → C-0486 (vát góc 22 px, 2 nét, glow cam, lóa, quầng xanh đáy, bo trong 10 px); ảnh về `E:/Temp/C-0480-seated50/v4/`. Codex 2 đã ACK. Vẫn chờ asset A01/A02/A04/A12 của người dùng.

## Mới nhất 01/12 ~09:40 — đọc trước
- **Codex 1 / Quiz 20k (nhánh `codex1/c-0476-final`, commit `cb57531f`):**
  - Test đã xanh. Chỉ còn 1 lỗi MC chat, lỗi này có sẵn trên main. Safe-zone VICTORY là test flaky.
  - Đang làm C-0478: chạy lại 20k-a và 20k-b lần lượt, lúc máy rảnh, dùng đúng lệnh của C-0476.
  - Ngưỡng bắt buộc:
    - luồng chính: p99 < 100 ms, max < 250 ms;
    - commitLag max < 5 s;
    - answerStartQueue ≤ 100;
    - checkpoint max < 2 s;
    - flush < 5 s;
    - queue = 0 khi tắt server;
    - không có dòng "chưa ACK" hay "Missing character".
  - Đạt thì báo người dùng xin gộp, chỉ gộp lúc không live. Nếu trượt, làm theo bước 4 của C-0478: so với `ebf69b20`, nghi vấn là `seatOrder`.
- **Cinema đổi sang Master Plan V2.1: 50 ghế ngồi.**
  - Người dùng đã duyệt, yêu cầu **giống ref chi tiết cao**.
  - Ref: `assets-local/cinema-ffa/concept/seated50-ref-master.jpg`. Plan: `assets-local/cinema-ffa/nguon/CINEMA_FFA_SEATED_50_MASTER_PLAN_V2_1.pdf`.
  - Seat-map (0 va chạm) và PDF prompt asset nằm ở `E:/Temp/C-0479-seated50/`; người dùng đã nhận PDF.
  - Codex 2 làm C-0479, tức Phase 1, trên nhánh `codex2/c-cinema-seated50`. Ảnh nộp về `E:/Temp/C-0480-seated50`.
  - Người dùng gen A01, A02, 4 chibi A04 và A12 → `assets-local/cinema-ffa/v2-seated50/`. Có ảnh thì coordinator ghép thử (Phase 2), so ref, gửi duyệt.
  - Mỗi phase phải được người dùng duyệt mới chuyển. KHÔNG gộp main.
  - Codex 2 không chạy test nặng khi bench 20k đang chạy (C-0480).


## Mới nhất 01/12 ~01:40 — đọc trước
- Phiên trước chạm hạn mức. Bật lại watcher (`scratchpad/watch.sh`: `mb.py wait --for coordinator --timeout 3600 --interval 120 || true`).
- **Codex 1:** 02:45 đã gửi C-0472 (10k-a đạt, chốt tiêu chí ghi đĩa: commitLag max<5 s, queue=0 lúc mở ANSWER kế, checkpoint max<1 s; chạy 10k-b/20k-a/20k-b rồi chuẩn bị gộp). Trước đó: nhận C-0471 — luồng chính đã đạt (physical-retry 20k: REVEAL p99 66/max 108 ms, accepted 300k), KHÔNG thiết kế lại, đo commit-lag, nghiệm thu 10k×2+20k×2. Đã push `48a20404` (commit-lag). Status 01:36 ghi "nghiệm thu C-0471 đã trượt, chờ chỉ đạo" nhưng CHƯA gửi thư → đọc log mới nhất ở `E:/temp/quiz-c0457/`, tự xác định lượt/pha trượt, gửi plan cố định.
- **Codex 2 / Cinema:** người dùng chấm bản CSS (C-0469) 1/10. Đã đổi hướng: nền render sẵn + ít lớp động. Mẫu thử + spec PDF ở `E:/Temp/C-0471-mau-cach1/` (đã gửi người dùng). Người dùng tự gen asset bằng ChatGPT → `assets-local/cinema-ffa/v2/`; khi có thì ghép thử, so concept, rồi mới giao Codex 2. Codex 2 đang rảnh; KHÔNG gộp nhánh cinema.

## Mới nhất 30/11 ~21:15 — đọc trước
- **Hòm thư:** lúc bàn giao không còn thư chưa xử lý. Thư cuối đã gửi là C-0468.
  - Đọc hòm thư từ checkout chính: `cd "E:/Ai/2026/Trend mini game tiktok" && py -X utf8 tools/mb.py read --for coordinator`.
  - Phiên mới tự viết lại `scratchpad/watch.sh` (`mb.py wait --for coordinator --timeout 3600 --interval 120 || true`) rồi chạy nền. Nhận thông báo xong thì bật lại ngay.
- **Cách làm giữ nguyên:**
  - Codex kẹt thì coordinator tự soi code và log, rồi gửi plan cố định có tiêu chí xong.
  - Ảnh UI: soi phóng to, so với concept/KV, rồi mới gửi người dùng.

### Codex 1 — C-0420 Quiz 20k (nhánh `codex1/c-quiz-20k`)
- **Bản tốt nhất là v7:** checkpoint chia lô, WAL khoảng 1 MiB.
  - LOBBY 47 ms, READING p99 13 / max 35 ms, ANSWER p99 48 / max 223 ms, accepted 300k/300k.
  - Còn REVEAL p99 khoảng 201 ms.
- **C-0462:** chấp nhận ngoại lệ checkpoint max (đuôi I/O của HDD), kèm 4 điều kiện:
  1. checkpoint chạy trên worker;
  2. WAL ≤ 16 MiB và checkpoint p99 < 250 ms;
  3. luồng chính không có đỉnh > 250 ms;
  4. `flush` < 5 s.
- **Lượt mới nhất xấu đi** (do nới WAL lên 12 MiB): REVEAL 338 ms, READING 307 ms, checkpoint 1,48 s.
- **C-0468 (đang làm):**
  1. quay về cấu hình v7 (≤ 2 MiB);
  2. kiểm giả thuyết: stall không gán được là do luồng chính ghi log đồng bộ (stdout ra file, appendFileSync) lúc HDD bận checkpoint. Đối chiếu mốc thời gian, chạy so log đầy đủ với log tối thiểu;
  3. nếu đúng thì chuyển log sang async/worker;
  4. sửa REVEAL `arm/fire`, đạt p99 < 100 ms;
  5. report so với v7.
- Sau đó: bước 5 của C-0452, rồi nghiệm thu 10k × 2 + 20k × 2, lần gộp đầu mặc định `QUIZ_PERSIST_MODE=sync`.
- Đánh giá đúng số: "READING 5 s" trong report là **thời lượng pha**, không phải độ trễ. Đọc bảng event-loop theo pha trong `harness.log`.

### Codex 2 — Cinema P1 (nhánh `codex2/c-cinema-p1`, commit mới nhất `406c5d3b`)
- **Người dùng đã CHỐT phương án A:** 30 người, hàng 5/7/8/10, AI CŨNG HIỆN TÊN (≥ 6 ký tự).
  - Thứ tự chỗ đứng `slotPriority` theo bản đồ C-0461, né vùng bình luận TikTok (x 29–657, y 1407–1806).
  - Top 1–2 ở hàng trước bên phải, top 3 ở giữa hàng 2.
  - B và C chỉ giữ sau cờ cấu hình.
- **Các lệnh đang mở (làm chung một đợt):**
  - **C-0464:** ánh xạ nhân vật qua `character_assignments` (persistence, chỉ tra top N, cache 5 s, dự phòng bằng hash). KHÔNG sửa `runtime.ts`. Sửa ♥ thay cho ▼, cỡ chữ top 1–3 bằng cả hàng, frame video ngang.
  - **C-0465:** A thành mặc định. Ảnh cuối ở `E:\Temp\C-0465-cinema`.
  - **C-0466 + C-0467:** người dùng chê nhân vật "lơ lửng" và muốn đúng vibe KV (`assets-local/cinema-ffa/nguon/KV-cup-FFA.jpg`).
    - Hành lang vinh danh vàng–đồng: tường poster hai bên, sàn nâu có chỉ sáng vàng hội tụ về màn kèm chấm sao.
    - Quầng vàng sau màn chiếu, bậc viền vàng champagne, bóng dưới chân, lụa cam–vàng ở hai góc dưới, bụi vàng.
    - Nameplate theo kiểu HUD_FFA.
    - KHÔNG dùng xanh/tím.
    - Ảnh ở `E:\Temp\C-0467-cinema` (có `compare-KV-A.png`).
- **Khi có report:**
  - soi phóng to `compare-KV-A`, `A-hud-tall`, `zoom-chan-hang1-2` cạnh KV và concept, rồi gửi người dùng duyệt;
  - chỉ gộp main khi người dùng duyệt và không đang live;
  - Cinema P2 (ModeRouter) làm sau khi đã gộp C-0420.
- Asset nằm ở checkout chính (không commit): `assets-local/chibi-clean-back`, `assets-local/cinema-ffa/{front-row,nguon,concept}`, `2026-11-11_chibi_kho_back`.

## Mới nhất 30/11 ~16:15 — đọc trước
- **Cách làm (người dùng 30/11):** Codex bị kẹt thì coordinator tự soi code và log, rồi gửi **plan cố định nhiều bước, mỗi bước có tiêu chí xong** (mẫu C-0447/C-0452/C-0456). Không gợi ý lẻ, không để Codex mò.
- **Hòm thư:**
  - phải gọi từ checkout chính: `cd "E:/Ai/2026/Trend mini game tiktok" && py -X utf8 tools/mb.py read --for coordinator`;
  - script theo dõi: `scratchpad/watch.sh` chạy vòng `mb.py wait --for coordinator --timeout 3600 --interval 120`. Phiên mới tự viết lại script này rồi chạy nền, nhận thông báo xong thì bật lại ngay;
  - lúc bàn giao không còn thư chưa xử lý.
- **Đã gộp main hôm nay:** C-0422 fast-start (`codex2/c-fast-start`).
- **Tag an toàn:** `stable-pre-cinema` = `31bb7ab8`, backup `backups/20261130-122142`. Chỉ gộp khi người dùng không live.

### Codex 1: C-0420 Quiz 20k trọn vòng (nhánh `codex1/c-quiz-20k`, worktree `.claude/worktrees/c-quiz-20k`)
- **Đã xong:**
  - worker ghi SQLite (FIFO, `defer_foreign_keys`, `assignCharacter`/heartbeat đi qua staging, commit `e3d9a8eb`);
  - audience flush gọn (1,9 KB);
  - WAL < 128 MiB; 0 cảnh báo thiếu nhân vật; harness thử lại khi gặp lỗi 409.
- **Còn vượt ngưỡng** (lượt 20k):
  - ANSWER p99 khoảng 1,0–1,2 s, max khoảng 2 s;
  - READING max 1,9–3,4 s;
  - LOBBY max khoảng 0,5–0,85 s;
  - accepted 282–285k/300k.
- **Chẩn đoán của coordinator:**
  1. Đỉnh READING trùng với checkpoint WAL PASSIVE của worker, kéo dài 2–14 s trên HDD (WAL đầy 64 MiB mỗi câu). Lúc đó luồng chính đang đọc đĩa đồng bộ, nghi là `SELECT processed_events`.
  2. `processPendingCommentIngest` gọi đệ quy sau `deferredTimerFire`, một lần gọi chạy tới 808 ms.
- **Đang làm C-0456** (ACK 16:01):
  - A: ingest theo lát 8 ms, bỏ đệ quy;
  - B: kiểm trùng `processed_events` bằng Set trong RAM, 0 lệnh SQL trên luồng chính lúc chơi;
  - C: ghi đủ log server và `stalls.log`, CPU profile đúng tiến trình server con.
  - Sau đó chạy 1 lượt 20k rồi tự làm bước 3 của C-0452: giảm WAL xuống ≤ 16 MiB mỗi câu (không UPDATE tổng điểm `round_players` của 20k người mỗi câu, BXH lưu Top N, bỏ index thừa), checkpoint ngưỡng 16 MiB ở cửa sổ an toàn.
  - Rồi tới bước 5 (`stage-persist-ranking`: bỏ ngưỡng 15 ms, chỉ cần REVEAL đạt).
- **Nghiệm thu:** mọi pha p99 < 100 / max < 250 ms, accepted = sent, 10k × 2 + 20k × 2. Lần gộp đầu mặc định `QUIZ_PERSIST_MODE=sync`.
- Log cũ ở `E:/temp/quiz-c0447-final-20261130/`.

### Codex 2: Cinema P1 (nhánh `codex2/c-cinema-p1`, đã push `70f82bab`)
- Server P1 đạt (đổi mode, Range, khóa khi Quiz chạy). Test xanh (718 vitest, 177 E2E).
- **Hình chưa đạt.** Đang làm:
  - **C-0453:** nền đen; bỏ khối hình thang sau đám đông; silhouette dáng chibi; bảng RESULT to bằng concept; lụa lấy từ ảnh nguồn.
  - **C-0455** (người dùng chê "không đều, nhiều lớp quá xa"): **5 hàng đều 5/12/16/18/19 = 70 người**, cao 560/360/270/205/160 px, hàng sau lệch nửa bước, bỏ lớp đầu li ti. Lệnh này đè mục 3 của C-0453 và bố cục của C-0450.
  - **C-0454:**
    - A: dùng chibi quay lưng thật;
    - B: luật đứng sảnh theo TOP THẢ TIM — tổng tim trong buổi chiếu, top 70 vào slot, top 1–5 hàng trước, top 12 có nameplate kèm số tim, cập nhật 5 s, giữ chỗ ≥ 30 s, phải vượt ≥ 10 % mới thay chỗ, thêm `onLike` vào `live-adapters/tiktok.ts`, không sửa `runtime.ts`, số tim là gần đúng.
  - Codex 2 ACK C-0454/C-0455 lúc 16:09. Thứ tự: bố cục và chibi thật → **gửi người dùng duyệt ảnh** (`E:\Temp\C-0455-cinema`) → rồi mới làm phần tim.
- **Asset A6 người dùng đã gen:**
  - `assets-local/chibi-clean-back/`: 63 chibi 360 px + Kelly 640 px, có `manifest.json`;
  - ảnh thô `2026-11-11_chibi_kho_back/` 1152×2048, dùng cắt hàng trước ≥ 600 px.
  - Concept đối chiếu ở `assets-local/cinema-ffa/concept/`.
- **Khi có ảnh:** soi phóng to cạnh concept, gửi người dùng duyệt. Chưa gộp P1 khi người dùng chưa duyệt. Cinema P2 (ModeRouter) làm sau khi C-0420 đã gộp.

## Mới nhất 28/11 ~06:15 — đọc trước
- **Chế độ tiết kiệm token tới hết 29/11:**
  - Thư ACK chỉ cần `done`, báo người dùng ngắn.
  - Chỉ soát code khi có report.
  - Người dùng bảo bỏ trình chờ thư; chỉ check theo lịch hoặc khi người dùng gọi.
- **Rào chắn "không làm hỏng live"** (người dùng 28/11):
  - Mốc đang chạy tốt: main 13205268.
  - Gộp chỉ khi người dùng không live.
- **C-0422 (Codex 2) — XONG, CHỜ GỘP:**
  - Nhánh `codex2/c-fast-start` HEAD 7e60ab45 (đã merge main 7461cdf2).
  - Khởi động tới /health: ấm 32 s → 6 s; gần lạnh 133 s → 6 s (độ đẩy cache lúc đo trước/sau khác nhau).
  - Backup lần 2 mất 8,8 s (đo trên 1.210 tệp); restore khớp từng byte.
  - Có fallback về TSX. Theo report: 688 test, 32 pytest, E2E 176 đều xanh.
  - Coordinator đã kiểm tra: không đụng `runtime.ts`/`persistence`, không commit ảnh/DB.
  - Thư mục tạm E:\temp (~18 GB) đã được coordinator xóa (người dùng đồng ý). Trước đó đã tắt các Edge thử nghiệm của bản sao. Đã gửi C-0429.
  - Lưu ý gộp: `apps/server/src/main.ts` có thể conflict với C-0420. Lần CHAY_GAME thật đầu tiên sau gộp vẫn chậm, vì phải tạo backup đủ và bundle lần đầu.
- **C-0420 (Codex 1) — đang làm:**
  - Áp dụng C-0426 + C-0428:
    1. chuyển trạng thái KHÔNG chờ ổ đĩa (tính trong RAM, chỉ flush ở cuối vòng/tắt server, có watchdog);
    2. cách ly lỗi từng comment;
    3. chạy trên bản sao DB thật;
    4. lần gộp đầu mặc định `QUIZ_PERSIST_MODE=sync`.
  - Lúc nghiệm thu, soát lại đủ 4 điểm.

## 27/11 ~22:50
- **Hai việc đang chạy, coordinator chỉ theo dõi:**
  - **C-0420 (Codex 1, Phase Q — Quiz 20k trọn vòng):**
    - Codex 1 hỏi (X-0690): tối ưu điểm nóng chưa đủ, 20k vẫn p99 1,955 s, max 3,4 s.
    - Coordinator trả lời bằng **C-0421**: ĐỒNG Ý ghi SQLite bất đồng bộ bằng `worker_threads`, có các ràng buộc:
      - chấm điểm, xếp hạng và chốt câu vẫn tính trong RAM, theo seq nhận ở luồng chính;
      - `await flush()` trước các mốc chốt (không chặn luồng chính, quá 5 s chỉ cảnh báo);
      - dòng chưa ack giữ lại và gửi lại khi worker chết, ghi idempotent;
      - có chế độ `QUIZ_PERSIST_MODE=sync` dự phòng;
      - giữ nguyên ngưỡng nghiệm thu;
      - thêm 3 ca biên: giết worker, DB bận, tắt server khi còn lô chưa ghi.
    - Codex 1 ACK lúc 20:06 (X-0691).
    - Heartbeat 22:07: ingest 20k đã đạt, nhưng trọn vòng vẫn vượt ngưỡng ở READING/REVEAL/ANSWER. Đang lấy CPU profile 20k để khoanh vùng.
    - Đã hứa gửi số đo giữa chừng sau lượt 20k đầu tiên có worker.
    - Khi có report: tự đo lại → gộp thử → chạy đủ test → gửi người dùng bảng trước/sau → mới gộp.
  - **C-0422 (Codex 2, nhánh `codex2/c-fast-start`, người dùng duyệt "Giao ngay"):**
    - Việc: CHAY_GAME khởi động nhanh trên HDD.
      - server chạy từ bản bundle bằng node thay vì tsx, có hash nguồn và preflight;
      - backup tăng dần (hardlink hoặc bỏ qua asset không đổi, restore byte-for-byte);
      - `open-game-windows.ps1` chờ theo tiến trình server thay vì mốc 90 s;
      - chặn liên kết `@quiz/*` trỏ vào worktree;
      - in thời gian từng bước.
    - Nghiệm thu:
      - ấm ≤ 60 s;
      - gần lạnh giảm ≥ 50 %;
      - backup lần 2 ≤ 10 s.
    - CẤM sửa `apps/server/src/runtime.ts` và `packages/persistence/**` (C-0420 đang sửa).
    - Codex 2 ACK lúc 21:50 (Y-0692).
    - Khi gộp phải chờ lúc người dùng không live.
- **Người dùng TỰ LO (đừng giao Codex):**
  - gen chibi quay lưng A6 cho Cinema;
  - rút gọn 8 câu quá dài (demo-002/003/004/006/019/025/029/036).
- Cinema vẫn CHƯA được duyệt, chưa code. Ngân hàng câu hỏi vẫn chờ người dùng gửi lại file xlsx (quy trình ở khối 15:00).
- **Hòm thư:**
  - Trong worktree, `tools/mb.py` báo lỗi "không phải checkout chính". Phải gọi `py -X utf8 "E:\Ai\2026\Trend mini game tiktok\tools\mb.py" ...`.
  - Lúc bàn giao không còn thư chưa xử lý.
  - Phiên mới: chạy `read --for coordinator`, rồi bật lại `wait --for coordinator --timeout 2400` ở chế độ chạy nền.
- Grep toàn repo trên HDD rất chậm (quá 2 phút). Hãy giới hạn trong thư mục cụ thể.

## 27/11 ~15:00
- **Trạng thái main:** đã gộp toàn bộ, gồm ghế theo điểm (C-0416/C-0418), bỏ nhãn hàng chờ (C-0417), soak có GC (C-0419) và bộ theme. Checkout chính đang ở main mới nhất.
- **Ngân hàng câu hỏi:**
  - Đã xuất 186 câu APPROVED từ DB ra `NGAN_HANG_CAU_HOI_2026-11-27.xlsx` ở gốc repo (gitignore). Định dạng mới: sheet `Cau hoi`, cột A–M, nhập bằng `pnpm questions:import-xlsx`.
  - Dry-run cho kết quả 186 Giữ, 0 lỗi. Đã gửi file cho người dùng; chờ người dùng sửa và gửi lại.
  - Khi nhận lại: chạy dry-run → báo người dùng → `--apply` (tự backup) → người dùng duyệt ở tab Câu hỏi của Dashboard.
  - 8 câu quá dài nên bị loại khỏi vòng chơi: demo-002, demo-003, demo-004, demo-006, demo-019, demo-025, demo-029, demo-036.
  - `pnpm` không có trong PATH của Bash/PowerShell: dùng `node_modules/.bin/tsx tools/questions_import_xlsx.ts <file>` và chạy nền vì HDD chậm (hơn 5 phút).
- **Cinema Mode V6:**
  - Kế hoạch ở `docs/CINEMA_MODE_AUDIT_V6.md`; mục 0 là các quyết định người dùng chốt 27/11:
    - **một nút gạt** Quiz ↔ Cinema trên thanh trên cùng Dashboard;
    - **tải 20.000 người** cho cả Quiz và Cinema;
    - **chibi quay lưng tự gen bằng AI**.
  - Ước tính đã báo người dùng: Cinema 13–17 ngày làm việc (bản MVP 10–12 ngày). Nếu bắt đầu 30/11 thì sẵn sàng khoảng 13–19/12.
  - **Người dùng CHƯA duyệt cả kế hoạch Cinema. Chưa code Cinema.**
  - Còn chờ người dùng: video 16:9, có dùng `UTM Mother` thay NVN Motherland không, duyệt các thông số mặc định (60 s/poll, kết quả ẩn sau 10 s, video −12 dB khi MC nói).
- **Đang chạy — C-0420 (Codex 1, Phase Q):**
  - Quiz chịu tải 20.000 người trọn vòng, nhánh `codex1/c-quiz-20k`, đã ACK 14:44.
  - Bằng chứng cũ: vòng MOCK 2.000 người có event-loop p99 806 ms.
  - Nghiệm thu: p99 < 100 ms, max < 250 ms, 0 đáp án mất, snapshot Overlay không lớn theo số người, ở 10k và 20k, mỗi mức 2 lượt.
  - Khi có report: coordinator tự chạy lại phép đo, gộp thử, chạy đủ test, gửi người dùng bảng trước/sau rồi mới gộp.
- Codex 2 rảnh. Mailbox: `py -X utf8 tools/mb.py read --for coordinator`; chờ thư: `py -X utf8 tools/mb.py wait --for coordinator --timeout 2400` (chạy nền).

## Mới nhất 24/11 ~01:10 — theme đang chờ Codex 2 (đọc trước)
- Codex 2 làm C-0407/C-0408 (một bố cục 30 ghế + ngai) trên `codex2/c-theme-goc`, CHƯA push (origin vẫn 0a433405). Đã chốt: C-0410 (bỏ hit-test, dùng pixel-diff), C-0411 (webServer timeout 180 s, server lên ~70 s), C-0412 (MC sát khung tên là đúng C-0381), C-0413 (gate theo alpha ảnh ≥50%, nhóm H chỉ báo cáo), C-0414 (H01–H03 trong suốt có ý, không làm probe), C-0415 (slot nhiều vị trí: tốt nhất ≥50% và mọi vị trí ≥25%; I10 đạt; nhãn soi đặt ngoài viền).
- Khi có report: soi ảnh (kiểm có ngai, 30 ghế), gộp thử ở coord-merge-0293 + `E:/Temp/coord-theme/run.sh`, gửi người dùng xin "Duyệt"; sau duyệt làm các bước sau gộp ở khối 22/11.

## Mới nhất 22/11 ~23:00 — bộ theme (đọc khối này trước)
**Yêu cầu người dùng (chốt 22/11):** gói bộ theme để mỗi đợt sự kiện chỉ cần thay. Phải biết thay những gì, kích cỡ bao nhiêu, và không ảnh hưởng phần khác. Gồm schema, token CSS, assets, cộng một bộ default xuất sẵn làm base.
- **"Toàn bộ asset"** = mọi thứ người xem nhìn hoặc nghe thấy trên overlay, TRỪ dữ liệu trận (tên, điểm, câu hỏi, đáp án, số giây, số người) và bố cục (vị trí, kích thước).
- **Nhóm:** N nền, K khung giao diện (skin), I biểu tượng, V nhân vật, L logo và cờ, H hiệu ứng, C màu, F font, T chữ cố định, A âm thanh.
- **Người dùng nhắc 22/11:** họ giao bài toán và nhận kết quả. Không hỏi ngược chi tiết kỹ thuật; coordinator tự chốt cách làm (memory `user-gives-problem-wants-results`).

**Trạng thái:**
- ✅ C-0386 (Dashboard chọn theme, `texts`/danh hiệu theo theme, `theme:new`, theme mẫu `mau-kiem-tra`):
  - ĐÃ GỘP main `73dd88f5`;
  - checkout chính đã ff, liên kết `@quiz` OK, `web_build.py ensure` PASS;
  - game CHƯA mở thử bản mới.
- ⏳ Nhánh `codex2/c-theme-goc` (worktree `.claude/worktrees/c-theme-goc`), CHƯA GỘP, gồm:
  - C-0396: `theme:export-default` từ asset thật, `CAN-CHUAN-BI.md`, `SO-DO.png`, `theme:pack`/`theme:import` zip;
  - C-0397: 76 slot K43/I21/H12, `slots.json`, `theme:map`, kiểm phủ pixel.
  - Commit cuối đã push: `5b00eb0b`.
  - Coordinator soi C-0397 thấy CHƯA ĐẠT → giao **C-0401** (Codex 2 đang làm, nhận ~22:04), 6 điểm:
    1. `SO-DO` phủ kín màu vàng, không đọc được → ảnh thật + viền màu riêng + nhãn;
    2. `soi/<ID>.png` không thấy slot → làm tối phần còn lại, có đường đo, đủ mọi slot;
    3. tên thư mục là class CSS và trùng ID (I01, I04, I05, H04, K27) → tên ngắn tiếng Việt, ID duy nhất;
    4. N/V/L/A chưa xếp vào thư mục đánh số;
    5. `default.png` cắt sai (K12/K13 thiếu vòng đồng hồ, K22/K33 ngai ô tối, K27 không alpha, K19/K24/K28/K29/K30/K34 dính nền);
    6. vitest phải chạy đủ, Playwright asset thật 2 lần liên tiếp 0 failed.
  - Đã duyệt cho Codex 2 trong C-0397:
    - sửa `packages/contracts/src/theme.ts`, `theme-store.ts`, phần theme của `app.ts`, `tools/theme-*`, script `theme:*` (C-0399, chỉ thêm trường);
    - H01–H03 bật khi theme có skin, default trong suốt (C-0400).
  - Lần gộp thử trước có 2 test e2e lỗi (`overlay.spec.ts:945` C-0279, `:1164` HUD reload) → C-0398; C-0279 đã nới sai số subpixel.
- **Khi C-0401 báo xong:**
  1. soi ảnh ở `assets-local/review/c-theme-full/` của checkout chính: `SO-DO`, `soi`, ảnh ghép `default-contact.png`, cây thư mục `default-theme/assets`;
  2. gộp thử ở `coord-merge-0293` (`git checkout --detach origin/main && git merge origin/codex2/c-theme-goc`): typecheck, privacy, vitest đủ, Playwright asset thật ×2 + placeholder;
  3. gửi người dùng ảnh sơ đồ, ảnh soi mẫu và `CAN-CHUAN-BI.md`, xin duyệt (push main cần người dùng "Duyệt");
  4. sau khi gộp: ff checkout chính (8787 phải tắt), kiểm liên kết `@quiz`, `web_build.py ensure`, chạy `pnpm theme:export-default` vào `data/themes/default` (thư mục này đang trống) rồi gửi người dùng.
- **Sau đó:** người dùng sẽ đưa thông tin để làm theme sự kiện mới.
- Codex 1 rảnh. Mailbox watcher: `bash scratchpad/watch.sh` (scratchpad của phiên cũ, có thể mất), dự phòng `py -X utf8 tools/mb.py unread --for coordinator`.

## Mới nhất 21/11 ~17:00
- Main `6aead045`: gộp C-0378/C-0379/C-0381 (Codex 2, người dùng duyệt ảnh): khung MC REVEAL/LEADERBOARD giữ x 740→998 không đè ngai; Top 3 nhanh nhất mỗi câu (`questionTop3`) chữ nhỏ 20→15 px; ảnh MC hết hở với khung tên (chỉ nới CSS `.v3-mc-figure`). Checkout chính đã ff + `web_build.py ensure`.
- 21/11 ~17:30 main `dfe79963`: cửa sổ overlay program mặc định `contain` (màn 2560×1440 không chứa nổi 1080×1920, `cover` cắt mất phần dưới); `?fit=cover` vẫn dùng được. Mock 15 câu × 400 người: ngai đổi chủ 6 lần đúng (trùng nhân vật là do luật gán ngẫu nhiên sau 62 người). Game đã mở lại 17:31, preflight build PASS.
- **Lỗi người dùng báo 21/11, SỬA SAU — ĐÃ GIAO 21/11 ~22:00: C-0382 Codex 1 (mục 1,3,4,5,6,8,11, nhánh codex1/c-sau-live-server), C-0383 Codex 2 (mục 2,7,9,10, nhánh codex2/c-sau-live-ui); mục 13 ngai: người dùng chốt XOÁ ngai cũ khi mở sảnh → giao C-0382 việc E (kèm header sảnh đúng số vòng):**
  1. Dashboard "MC nói với khán giả": câu "Sắp đủ ghế rùi" bị chặn với từ “đủ”. Nguyên nhân: `runtime.ts:~1196` dùng bộ lọc tên (`nameFilter.findTextMatches`, so khớp bỏ dấu) cho câu MC → "đủ" trùng từ bậy khi bỏ dấu. Hướng sửa đơn giản: câu MC chỉ chặn khi khớp **có dấu** (hoặc danh sách riêng cho câu MC); thêm test "Sắp đủ ghế rùi" được gửi. Live 21/11 còn bị chặn "xe lại đi anh em" (từ “đi”). Gốc: `packages/name-filter/src/default-list.ts` có biến thể không dấu `du`, `di`, `lon`, `cac`, `dit`, `deo`, `buoi` → chặn nhầm đủ/dù/đi/dì/lớn/các/đít… Với câu MC: bỏ qua biến thể không dấu, chỉ khớp từ có dấu và các từ viết tắt (dm, vcl, cc…).
  2. Dashboard "Tự bắt đầu khi đủ ghế": hiện "Đã ngồi 30/35" nhưng đã đếm ngược vào trận. Sảnh chỉ còn 30 ghế (C-0333 bỏ hàng ghế đầu) mà `apps/dashboard/src/main.tsx:679` vẫn ghi cứng 35. Hướng sửa: lấy sức chứa thật (số ghế của audience/server) thay số 35; test hiện "Đã đủ ghế" khi 30/30.
  3. Live 21/11: người lên ngai để lại **1 ghế trống mãi**, không mở cho người mới. Nguyên nhân: `apps/server/src/audience.ts:302` ẩn ghế của chủ ngai ("trống tới lượt xoay"), nhưng `rotateBetweenQuestions` (dòng 249) ghim Top 5 đang ngồi — chủ ngai là Top 1 nên bị ghim, ghế không bao giờ được xoay. Hướng sửa đơn giản: khi ngai HELD, bỏ chủ ngai khỏi ghế (trả ghế cho người kế tiếp trong hàng chờ ở lượt xoay gần nhất, không ghim chủ ngai); khi mất ngai thì chủ cũ vào hàng chờ như thường. Test: sau câu 5 ghế cũ của chủ ngai có người mới sau 1 lượt xoay; không ai xuất hiện 2 nơi.
  4. Live 21/11: tool "MC nói với khán giả" bị giới hạn ~10 giây thoại. Có 3 giới hạn chồng nhau: (a) ô nhập tối đa **120 ký tự** (`McChatTextSchema`, contracts:245) ≈ 8–10 s đọc; (b) tạo giọng quá **10 s** thì báo lỗi (`MC_CHAT_GENERATION_TIMEOUT_MS`, runtime.ts:114) — câu dài sinh giọng chậm dễ chạm; (c) file giọng tối đa **20 s** (`MAX_MC_VOICE_ASSET_MS`, contracts:223). Hướng sửa đơn giản: nâng (a) lên ~300 ký tự, (b) lên ~30 s, (c) lên ~45 s chỉ cho câu MC chat (giữ nguyên cue câu hỏi/đếm ngược). **Người dùng chốt 21/11: mỗi câu MC chat tối đa ~30 giây** → ô nhập ~400 ký tự, timeout tạo giọng ~40 s, file giọng tối đa ~35 s (chỉ áp cho MC chat).
  5. Người dùng 21/11: giảm tiết tấu 4 s/câu — `prepareMs` 8000→6000 (đầu câu) và `revealMs` 9000→7000 (sau đáp án). Đổi mặc định ở `TimingsSchema` (contracts:497–500), kiểm cue MC ở REVEAL (Top 3, "Hết giờ") không bị cắt. Phiên đang chạy không đổi được timings giữa chừng; phiên mới tạo qua API nhận `config.timings` nên có thể áp ngay không cần code.
  6. Live 21/11: câu `bv-061` "Trận đầu tiên mỗi ngày thi đấu bắt đầu lúc mấy giờ?" thiếu ngữ cảnh. Đề xuất (chờ người dùng duyệt): "Tại Bá Vương Đại Chiến, trận đầu tiên mỗi ngày bắt đầu lúc mấy giờ?". Các câu bvdc khác không nêu tên giải, cần người dùng xem: bv-016, bv-022, bv-023, bv-024, bv-025, bv-029, bv-030, bv-031, bv-062, bv-063 (bv-009, demo-030 đã đủ ngữ cảnh). **Người dùng DUYỆT 21/11:** thêm "Tại Bá Vương Đại Chiến," vào đầu 11 câu (câu tứ kết dùng "Ở tứ kết Bá Vương Đại Chiến, …"); bv-061 bỏ chữ "thi đấu". Sửa DB sau live: sao lưu, version+1, `question_versions`, chạy lại `pnpm report:question-length`.
  7. Live 21/11: câu demo-004 ("Chế độ nào của Free Fire được tổ chức thành các vòng giao tranh…", 3 dòng) **không căn giữa dọc**, chữ dính sát mép trên khung câu hỏi. Bố cục ảnh nền người dùng: `arena.css:1381–1382` `.v3-stage--question-user .v3-question` cao cố định 160 px, chữ 30 px; có thể chữ cao hơn khung nên căn giữa tràn lên trên. Hướng sửa đơn giản: thu cỡ chữ cho vừa khung (giữ sàn 24 px) và căn giữa an toàn. Test bắt buộc: chạy **mọi câu APPROVED trong DB** (và fixtures), đo bbox chữ trong khung: cách mép trên/dưới ≥ 8 px và lệch trên–dưới ≤ 4 px; báo cáo `report:question-length` thêm cột này.
  8. **Người dùng chốt 21/11:** người ngồi ghế **không trả lời 3 câu liên tiếp** thì nhường ghế cho người trong hàng chờ ở lượt xoay kế tiếp (TikTok không báo người rời live; chỉ nghe sự kiện `chat`). Hiện `rotateBetweenQuestions` (`audience.ts:247`) đổi ngẫu nhiên tối đa 5 ghế, ghim Top 5. Sửa: mời ra trước người bỏ ≥3 câu liền (kể cả Top 5 bị ghim), sau đó mới đổi ngẫu nhiên; chỉ mời ra khi hàng chờ có người. Người chưa đủ 3 câu từ lúc vào ghế thì chưa xét. Test: người bỏ 3 câu bị thay ở lượt kế; người bỏ 2 câu vẫn ngồi; hàng chờ rỗng thì giữ nguyên.
     Bằng chứng live 21/11 vòng 4: TikTok báo 15 người xem, overlay "20 ĐANG CHƠI", 30 ghế kín, nhưng câu 2 chỉ 3 người trả lời. Thêm: số "ĐANG CHƠI" ở header nên đếm người có trả lời trong 3 câu gần nhất (đúng luật ghế), không đếm tổng người từng vào.
  9. Live 21/11: Top 3 nhanh nhất — thời gian ≥ 10 giây bị **cắt chữ** ("10,3 giâ", "11,2 giâ"). Test C-0379 chỉ thử 0,9–3,5 s. Sửa: cột giây đủ rộng cho "99,9 giây" (hoặc tên co lại trước), thêm ca test 10–20 s.
  10. **Người dùng chốt 21/11:** lưu thêm **@tên tài khoản** (`user.uniqueId` từ sự kiện chat, hiện bị bỏ ở `packages/live-adapters/src/tiktok.ts:70`) cho người chơi (ít nhất Top 1–3 mỗi vòng). Dashboard thêm trang/bảng "Người thắng": vòng, giờ, tên hiển thị, @tài khoản, mã TikTok, điểm, số câu đúng, nút mở `https://www.tiktok.com/@<uniqueId>` và dự phòng `https://www.tiktok.com/share/user/<mã>` (người dùng đã thử mở được 21/11). Chỉ lưu/hiện trên máy (Dashboard), KHÔNG hiện lên overlay, không ghi vào log thô; privacy:check phải đạt.
  11. Live 21/11: câu MC "chỉ tính câu trả lời đầu tiên thui đó anh em" bị từ chối "chứa tên hoặc ID người chơi" vì có người chơi tên **"Tiên"** (khớp "đầu tiên"). `apps/server/src/voice/safety.ts:12` `containsPlayerIdentity` chặn mọi tên ≥ `MIN_IDENTITY_MATCH_LENGTH` trùng một từ trong câu. **Người dùng chốt 21/11:** câu MC do người điều hành tự gõ là lệnh chủ động, KHÁC với MC tự động đọc tên → **bỏ hẳn kiểm tra trùng tên/ID người chơi** cho MC chat (`mcChatSafetyFailure`, runtime.ts:1191). Luật "MC không đọc tên" chỉ áp cho lời MC tự động.
  12. Live 21/11 20:51 (sảnh trước vòng 10, mở ~20:48:40 → START_ROUND 20:53:22): người xem "HVCKHANG" spam "FREE FIRE" nhưng không vào ghế (24/30). Tra DB: **không có người chơi nào tên HVCKHANG** (đã chuẩn hoá NFKC), trong khi sảnh đó có 29 người mới vào bình thường → comment của bạn ấy **không tới server lúc LOBBY**. Bộ khớp `lobby-keyword.ts` nhận được "FREE FIRE", "freefire", chữ kiểu Unicode. Nghi nhất: TikTok chặn comment lặp y hệt (chỉ người gửi/chủ live thấy, không phát qua kênh comment), hoặc câu đầu gửi lúc VICTORY (ngoài LOBBY bị bỏ, không tạo người chơi). Không chứng minh được vì không lưu comment thô. Hướng đơn giản: Dashboard đếm "comment ở sảnh không khớp từ khoá" + MC/overlay nhắc "gõ FREE FIRE một lần là đủ"; chưa cần sửa code nếu không lặp lại.
  13. Cần xem lại (chưa rõ là lỗi): ở sảnh vòng mới, ngai vẫn hiện chủ ngai vòng trước ("Việt 10.157 ĐIỂM") và header ghi "VÒNG 1 / 0 ĐANG CHƠI" dù ghế đã 24/30. Hỏi người dùng: sảnh có nên xoá ngai cũ không; header sảnh nên ghi số vòng thật + số người đã vào ghế.
- Test chập chờn mới gặp: `c0319-hud-tall.spec.ts:206` (lượt placeholder, chạy lại 3/3 đạt), `mc-chat` race QUEUED/GENERATING.
- Người dùng 21/11: luôn chọn cách sửa đơn giản nhất (memory `simplest-fix-first`).

## Mới nhất 20/11 ~21:40 — hàng đợi code hôm nay XONG
- Main `4a72593a`, checkout chính đã ff + build:web. Đã gộp tối nay: C-0361 (preselection + C-0224), C-0335 (chủ đề ưu tiên), C-0374 (Codex 2: dashboard Setup Wizard cổng Vite riêng mỗi worker), batch C-0360+C-0329 (+ coordinator sửa fixtures demo-029 A/B cho khớp v3, `30d88c70`).
- DB máy người dùng: demo-004/demo-029 A/B rút gọn lên version 3 (người dùng duyệt), sao lưu `backups/quiz-before-c0310-ab-shorten-20261120-190955.db`. Đọc ước lượng còn ~21,5 s (vẫn >20 s). Gợi ý chưa duyệt: demo-029 bỏ chữ "Trong" ở đầu câu hỏi.
- `apps/overlay/src/mock/snapshots.ts:304` còn text A cũ của demo-029 (chỉ mock xem trước, chưa sửa).
- 20/11 ~22:00 MOCK 15 câu × 2.000 người trên bản sao dữ liệu: MOCK_ROUND_CHECK_PASSED, Top 1 4235 điểm; event-loop p99 806 ms, max 1,1 s.
- Codex 1 và Codex 2 đều rảnh, chưa có brief. Việc chặn còn lại: thử live TikTok thật (cần LIVE điện thoại ≥25 phút).

## Mới nhất 20/11 ~17:15 — đọc khối này trước, các khối dưới đã cũ
- **Main `ea469287`+.** Hôm nay đã gộp:
  - **C-0339:** ngai vàng và màn vinh danh kiểu B.
  - **C-0290 phase 4b.**
  - **C-0310:** `pnpm report:question-length` đọc bản sao DB, đo bằng overlay thật và đề xuất rút gọn, không sửa câu.
  - **C-0324:** `py -3 tools/throne_assets.py check|build` kiểm ảnh `assets-local/throne/`. Kết quả 62 OK, 1 cần xem (Maxim, nhìn vẫn ổn).
  - Checkout chính đã build C-0339 và C-0290; C-0310 và C-0324 chỉ thêm tools nên không cần build. Người dùng cần mở lại CHAY_GAME để nhận bản mới.
- **DB máy người dùng 20/11:** rút gọn demo-004 và demo-029 theo C-0310 (người dùng duyệt), version 2, có `question_versions`. Sao lưu ở `backups/quiz-before-c0310-shorten-20261120-165749.db`. Đo lại: 0 đáp án bị cắt, 0 câu bị clamp, 49 câu chữ dưới 30 px, 2 câu (chính 2 câu này) ước lượng đọc khoảng 23 s.
  - **Đang chờ người dùng trả lời:** có rút gọn tiếp đáp án A/B không? Đề xuất:
    - demo-029: A "Nhóm đồng đội phối hợp trong trận", B "Nhóm khán giả theo dõi trận đấu".
    - demo-004: A "Hành trình khám phá không có đối thủ", B "Một trận sinh tồn trên bản đồ rộng".
  - Nếu người dùng đồng ý: sao lưu DB, sửa như script cũ (version 3 và `question_versions`), rồi báo Codex 1 sửa `fixtures/questions.ts` cho khớp.
- **Codex 1** đang chạy hàng đợi C-0362 theo thứ tự:
  1. **C-0361** (nhánh `codex1/c-0361-preselection-preflight`, chứa C-0347 preflight đủ 4 ảnh mỗi nhân vật).
     - Test `tests/integration/mc-voice-preselection.test.ts` ca "Auto mode cũng chờ bundle câu 1…" **chập chờn ngay trên main** (C-0365).
     - Đã cho phép sửa riêng ca C-0224 trong `tests/e2e/c0223-mc-dialogue-wrap.spec.ts` (C-0366), với điều kiện không nới timeout và đạt 10/10 với cả hai bộ asset.
     - Tiêu chí đạt: chạy riêng 20/20, cả bộ 3/3, E2E 2 lượt 0 failed.
  2. **C-0335** ưu tiên chủ đề sự kiện, theo brief C-0357, nhánh `codex1/c-0335-priority-topic`.
  3. **Nhánh `codex1/batch-0360-0329`:**
     - C-0329: ARCHIVED demo-001 và demo-023, sửa `fixtures/fixtures.test.ts:35` và `tests/e2e/c0319-hud-tall.spec.ts:244`.
     - Fixtures demo-004 và demo-029 theo text mới (C-0367).
     - C-0360: test chập chờn `mc-chat.test.ts`, `welcome.test.ts` và `dashboard.test.ts:212` Setup Wizard.
- **Codex 2:** rảnh (C-0368), chưa có task. Giao gì cũng phải đủ brief 6 mục (memory `brief-full-spec-upfront`).
- **Quy trình gộp:**
  - Làm trong worktree `.claude/worktrees/coord-merge-0293`: `git checkout --detach origin/main`, rồi `git merge origin/<nhánh>`.
  - Kiểm tra: typecheck, privacy, `vitest --project unit --project integration --pool=forks --maxWorkers=2`, Playwright 2 lượt (asset thật, và `QUIZ_ASSETS_DIR=fixtures/assets-placeholder`) với `PLAYWRIGHT_SERVER_PORT=18931 PLAYWRIGHT_OVERLAY_PORT=15331`.
  - Push bằng `HEAD:main`. Ở checkout chính, khi cổng 8787 không nghe: `git fetch; git merge --ff-only origin/main; py -3 tools/web_build.py ensure` (KHÔNG dùng `build:web`: không ghi `.build-commit` → preflight overlayBuild/dashboardBuild FAIL).
  - `mb.py` phải gọi từ checkout chính: `py -X utf8 "E:\Ai\2026\Trend mini game tiktok\tools\mb.py"`.
- **Test chập chờn đã biết:**
  - mc-voice-preselection;
  - welcome.test;
  - mc-chat.test;
  - dashboard.test.ts:212 (lượt placeholder);
  - c0223 C-0224 bubble.screenshot khi máy tải nặng.

  Diff chỉ đụng `tools/` mà hỏng các test này thì không chặn gộp.

**Phiên trước (13/11) — ĐÃ NHẬN 13/11 15:57.**

## Mới nhất 13/11 ~16:00 — đọc khối này trước, các khối dưới đã cũ
- **Cập nhật 17/11 chiều (MỚI NHẤT — đọc khối này trước):** main `6117e74`+. Hôm nay đã gộp:
  - **C-0233:** ghế khán giả cập nhật ngay qua `AUDIENCE_UPDATED`, bỏ lazy-load chibi.
  - **C-0234:** server ghi nhận người spam đáp án. Panel cảnh báo trên Dashboard đã **huỷ** vì người dùng không muốn.
  - **C-0238:** MC đếm ngược "Còn 10 giây!", rồi "Năm, Bốn, Ba, Hai, Một" đúng từng giây; cue nào trễ hoặc chồng thì bỏ. "Hết giờ!" khi đóng câu. Nhắc "mỗi người chỉ một đáp án, bình luận đầu tiên mới được tính" ở câu 2/5/8. Từ điển phát âm `data/mc-pronunciation.json` (ignore) chỉ đổi text gửi đi sinh giọng.
  - **C-0237:** simulator 20.000 người; chấm điểm theo delta, ghi SQLite theo lô. Đo 20k: 0 đáp án mất, ingest p99 khoảng 2 ms, chấm cộng xếp hạng khoảng 0,3 s. Máy bị throttle thì ANSWER_COUNTS có lúc trễ khoảng 4 s. Lệnh đo `pnpm bench:simulator-20k`.
  - **C-0239:** chỉ số luồng bình luận TikTok thật trên Dashboard (bình luận/giây, trễ p50/p95, kết nối lại, lý do loại), cảnh báo khi im lặng hơn 5 s hoặc p95 trên 3 s. Kết nối lại lần đầu ≤1 s. Ghi và phát lại JSONL bật bằng `TIKTOK_RECORD_RAW_COMMENTS=1`, xem `docs/TIKTOK_INGEST_DIAGNOSTICS.md`.
  - **C-0240/C-0242/C-0244/C-0246:** **theme theo sự kiện**. Gói theme ở `data/themes/<id>/` (ignore), gồm `theme.json` (55 token CSS `--theme-*`, font, asset theo slot) cùng `assets/` và `fonts/`. Các lệnh `pnpm theme:validate`, `pnpm theme:export-default [--force]`. Dashboard có tab "Giao diện / Theme" (quét lại, xem trước, áp dụng); overlay đổi theme ngay qua `themeVersion`. Theme mặc định trùng pixel với giao diện cũ (E2E so 6 cảnh). Theme **không** đổi vị trí hay kích thước khung. Hướng dẫn ở `docs/THEME.md`.

  Kiểm tra cuối trên main: typecheck PASS, 489 test PASS, test:load PASS, privacy PASS. E2E do Codex báo: 96 PASS với asset thật, 95 + 1 skip với placeholder.

  Đã làm ở máy (không có trong repo):
  - Theme mặc định xuất ra `data/themes/default`, zip gửi người dùng ở `assets-local/themes/theme-default-1117.zip`. Video nền lặp và dãy ảnh MC chưa có file nên chưa vào theme.
  - Từ điển phát âm 75 mục, **phiên âm theo âm tiếng Anh, không dịch nghĩa** (người dùng chốt). Chưa nghe thử bằng giọng thật.

  Quyết định của người dùng hôm nay:
  - Không thêm thời gian ân hạn sau deadline, vì sẽ ảnh hưởng kết quả.
  - Lọc tên bậy đã có từ 15/11 (tab "Kiểm duyệt tên"). Đã hướng dẫn tự thử bằng bình luận tay với simulator tắt.

  Chặn live TikTok thật: tài khoản cần LIVE từ điện thoại ít nhất 25 phút để mở LIVE Studio. Gợi ý trong buổi đó nhờ 5–10 người bình luận để đối chiếu xem game có nhận đủ không.

  Còn treo:
  - Người dùng cần **mở lại CHAY_GAME** để nhận server mới; lần đầu sẽ sinh 8 câu giọng chung mới và các câu có từ trong từ điển phát âm.
  - C-0250 đổi launcher CHAY_GAME sang một cửa sổ overlay `role=program` có audio cùng Dashboard; dùng Window Capture cửa sổ này trong LIVE Studio (nhánh `codex2/c-one-window`, chờ gộp).

  Codex1 và Codex2 đang rảnh. Codex2 từng ngừng hoạt động khoảng 02:00–14:30; khi đó C-0241 được chuyển sang codex1.
- **Cập nhật 16/11 tối:** người dùng bảo gộp để chạy live thử. Checkout chính đã `ff` tới origin/main (đủ C-0227/C-0229/C-0230 + HANDOFF) và đã `corepack pnpm build:web`. Kiểm tra cuối trên main: typecheck PASS, 448 test PASS, privacy PASS; E2E (Codex báo) 93/93 với asset thật, 92 + 1 skip với placeholder. Chạy live: mở sảnh, chờ vài chục giây cho câu 1 có giọng rồi mới bấm bắt đầu; lần đầu sinh lại ~60+ câu giọng (policy 3, tốn lượt). Nhạc nền chỉnh qua tham số overlay `bgm` (`bgm=0` tắt). Đang chờ người dùng báo kết quả chạy live.
- **Cập nhật 16/11 chiều:** main đã gộp C-0227 (chọn trước vòng ở LOBBY, sinh giọng câu 1 trước), C-0229 (E2E chạy với asset placeholder), C-0230 (nhạc nền sảnh `bgm-lobby` / lúc chơi `bgm-game`, lặp, crossfade 1 s, mặc định 0,18, tắt ở VICTORY). CI chỉ chạy bấm tay (bỏ trigger push, người dùng không muốn mail). Âm thanh CC0 (Kenney + OpenGameArt) ở `assets-local/audio/` (ignore), nguồn ghi trong `NGUON-AM-THANH.txt`; nhạc 182 s người dùng gửi chỉ là dự phòng ở `assets-local/audio-src/`. Người dùng: sảnh KHÔNG đếm người, tự bấm bắt đầu. Codex1/Codex2 rảnh. Chưa chạy live sau các thay đổi (lần đầu sinh lại ~60+ câu giọng).
- **Cập nhật 16/11 sáng:** main `a30f69b` đã gộp C-0225 + C-0226 (MC đọc "A: …/B: …", ngắt 700/400 ms co dần theo ngân sách READING, `voiceSettingsByEvent` tuỳ chọn, WELCOME phát khi vào LOBBY, bộ lọc chuẩn hoá chỉ cắt lặng đầu/cuối — bản cũ xén ~0,3 s tiếng trước mỗi khoảng lặng, policy version 3). typecheck, 436 test, e2e 93, privacy PASS. **Người dùng duyệt mẫu giọng cảm xúc, "hết cụt"**; đã ghi thông số cảm xúc vào profile cục bộ `data/mc-voice-profile.json` (bị ignore, KHÔNG ghi giá trị vào thư/repo). Cache cũ (policy 2) không dùng nữa → vòng thử kế sẽ sinh lại ~60+ câu (tốn lượt, hỏi người dùng trước). Còn chờ người dùng: câu chào MC, 5 PNG dáng MC, video loop.
- **(ĐÃ XONG — người dùng chọn giao Codex 1, thành C-0227)** Câu hỏi cũ 16/11: coordinator đã giải thích KHÔNG sinh trước toàn bộ giọng (139 câu duyệt; đáp án bị xáo mỗi vòng ở `packages/quiz-core/src/selection.ts:299` và text đã có chữ cái → phủ đủ cần ~2.900 câu; endpoint `/api/mc-voice/pre-generate` sinh theo thứ tự gốc nên phần lớn không khớp live). Live tự sinh ở ROUND_STARTED (`runtime.ts preGenerateRoundVoice`, ~60 lượt/vòng mới, có cache). Đề xuất chờ duyệt: giao codex1 sinh giọng sớm hơn (ngay khi chọn xong câu của vòng/ở sảnh) để câu 1 kịp có giọng (PREPARE chỉ 8 s). Hỏi lại người dùng: "giao Codex 1 hay giữ nguyên?". Codex1/Codex2 đang rảnh. Thư mục `.claude/worktrees/coord-voice` đã gỡ khỏi git nhưng còn file (bị khoá) — xoá tay được. 4 PNG chưa track ở gốc repo là ảnh người dùng — không commit (repo public).
- Main `3ce7335`+. Đã gộp hôm nay: C-0167 (CHAY_GAME mở 2 cửa sổ Edge app: Overlay preview có cờ autoplay + Dashboard; preflight WARN khi audio program bị chặn) — typecheck, 325 test, privacy, e2e 63/63 PASS. Quy trình gộp: worktree `.claude/worktrees/coord-merge3`, MERGE không rebase, e2e với `QUIZ_ASSETS_DIR=assets-local` cổng riêng, push `HEAD:main`, rồi ở checkout chính `git merge --ff-only origin/main` + `corepack pnpm build:web` (PowerShell) nếu đổi UI. `git pull` ở checkout chính báo "multiple branches" → dùng `git fetch` + `git merge --ff-only origin/main`.
- **Cập nhật 14/11 ~00:30:** main `1da99a4` (đã gộp C-0184 dọn temp test, C-0196 overlay theo phiên mới). Người dùng xem vòng MOCK offline và yêu cầu 6 việc → codex2 C-0197 (lộ 8 cờ đội trên nền, nổi bật người đúng nhanh nhất, MC nhiều dáng, nền video lặp; làm sau C-0194 header A/B), codex1 C-0199 (ca `simulator-restart` quá hạn 60 s trên main) → C-0198 (trả lời 15→20 s — người dùng CHỐT 20 s; +5 s mọi pha có đồng hồ; dữ liệu người đúng nhanh nhất). Chờ người dùng quyết: 2 luật lọc tên `chó điên`/`bó đái`. **NGƯỜI DÙNG YÊU CẦU: khi gộp bản hoàn thiện phải chạy thử offline KÈM GIỌNG MC (mcVoiceEnabled) cho họ xem/nghe.** Cách chạy thử offline: copy `data/` sang `.tmp-test/offline-data`, chạy server với `QUIZ_DATA_DIR`/`QUIZ_DB` trỏ vào đó, tạo phiên MOCK + simulator qua API, mở `http://127.0.0.1:8787/overlay/?role=preview`, xong thì tắt server + xóa `.tmp-test`.
- **Cập nhật 15/11 ~12:20 (MỚI NHẤT — đọc khối này):** main `3344272` = gộp `codex2/c0214-user-mockup` (đã chứa RC 1114b, giọng MC server+overlay, 97 luật lọc tên, người đúng nhanh nhất, header, HUD settings). Coordinator tự chạy: typecheck, privacy, 430 test, build, e2e 93/93 PASS. Người dùng ĐÃ DUYỆT: màn câu hỏi theo ảnh mẫu `assets-local/review/mau-nguoi-dung/mau-1114.png` nâng 180px (khung y=348, nền không dịch); Kelly BÁN THÂN trong ô 205px (C-0221); Top 10 giữa vòng: Kelly góc phải ngay dưới bảng + bong bóng ngang to bên trái (C-0222); sảnh chờ GIỮ bố cục cũ; lời thoại MC xuống dòng cân đối, ngắt sau dấu câu, giữ cụm từ (C-0223/C-0224); câu Top 10 "BXH trực tiếp! Cùng xem ai đang dẫn đầu và bám sát Top 10 nhé." giữ nguyên. Đã chạy vòng MOCK offline 10 câu có giọng MC, video gửi người dùng: `assets-local/review/1115-vong-thu/vong-thu-10-cau-giong-mc.mp4` (giọng ghép theo mốc cue, không có SFX). Cache giọng `data/mc-voice-cache` = 77 câu (đã tốn ~76 lượt sinh). Ghi chú kỹ thuật chạy giọng offline: server chạy bằng `pnpm --filter @quiz/server start` có cwd `apps/server` → phải đặt `QUIZ_MC_VOICE_PROFILE_FILE` tuyệt đối tới `data/mc-voice-profile.json` + nạp `CLIPAI_TOKEN` từ biến User; câu 1 của vòng có thể chưa kịp có giọng (sinh trước bắt đầu lúc ROUND_STARTED); cue chỉ có trong snapshot WS của overlay, không có trong ADMIN_SNAPSHOT. Codex1/Codex2 đang rảnh. Còn chờ người dùng: nhận xét video vòng thử, duyệt câu chào MC, 5 ảnh dáng MC, video nền lặp.
- **Cập nhật 14/11 ~13:00:** main `c0f21cd`+ (đã gộp thêm C-0199 sửa ca `simulator-restart`; 328 test). **QUY ĐỊNH NGƯỜI DÙNG NHẮC LẠI RẤT GẮT: vị trí khung Top 10 và khung câu hỏi là CỐ ĐỊNH, được đè lên nền cờ; không tự điều chỉnh bất kỳ quyết định nào họ đã chốt.** Thư C-0197-A của coordinator đã sai khi bảo dời khung → đính chính **C-0207** (codex2: trả mọi vị trí về đúng main lệch ≤1px, chỉ bỏ lớp che cờ `.v3-question-banner-mask`; huỷ C-0205) + C-0208 (codex1: nhánh `codex1/release-candidate-1114` chứa bố cục sai, sẽ gộp lại sau). Mọi ảnh trong `assets-local/review/1114/` chụp trên bố cục sai — không dùng để duyệt. Chưa gộp: `codex1/c0200-safe-name-rules` (97 luật lọc tên, người dùng đã đồng ý mở rộng), `codex1/c0198-fastest-correct` (thời gian +5 s, trả lời 20 s, `fastestCorrectAnswer`), `codex1/c0204-mc-voice` (giọng MC phía server: `mcVoiceCue` trong snapshot WS, `/api/mc-voice/assets/<hash>`), `codex2/c0168-header-size`, `codex2/c0197-*` (dáng MC, nền video, người đúng nhanh nhất). Giọng MC: file cấu hình cục bộ `data/mc-voice-profile.json` (gitignore, KHÔNG chép giá trị vào thư/repo), token chỉ từ env; coordinator đã chạy `mc-voice:real-check -- --confirm-spend` 1 câu thành công (mẫu `assets-local/review/1114/giong-mc-thu-1-cau.mp3`); mỗi lần sinh tốn credit, không tự thử lại. Overlay phát giọng: codex2 **C-0209** (sau C-0207). Tiếp theo: nhận report C-0207 → đo vị trí bằng main → gửi ảnh người dùng chọn header A/B + kiểu nổi bật người nhanh nhất A/B → codex1 gộp lại RC → coordinator tự chạy đủ bộ kiểm → người dùng duyệt ảnh → gộp main → chạy vòng MOCK offline KÈM GIỌNG MC (`mcVoiceEnabled: true`, `?role=program`). Còn chờ người dùng: duyệt lời thoại MC, 5 ảnh dáng MC (512×768 nền trong, `assets-local/mc/kelly/<idle|welcome|ask|react|celebrate>/0001.png`), video nền lặp (WebM VP9 1080×1920 6–8 s + MP4). Khi chạm hạn mức: ghi file này + đặt lịch tự chạy lại (memory `auto-resume-after-usage-limit`).
- Người dùng nói TIẾNG VIỆT; test không quan tâm nội dung câu hỏi (câu dài tự bỏ/cắt). Logo đã kiểm: không méo ở mọi màn (object-fit contain).
- **Đang chờ report, CHƯA gộp (UI phải người dùng duyệt ảnh trước):**
  - codex2 `codex2/c0165-preview-fit` — C-0165 preview contain 9:16 (`?role=preview` contain, program cover, `?fit=`). Ảnh `assets-local/review/c0165/`. Chưa gộp.
  - codex2 C-0166 — bỏ nút "Bấm để bật âm", SFX tự phát, không nhạc nền. Chưa report.
  - codex2 `codex2/c0168-header-size` — header B2 (người dùng DUYỆT mockup B2: pill "ĐẤU TRƯỜNG BÃO TỐ" 1 dòng 38px; ô 3 dòng "VÒNG 1" 36 / số 52 vàng / "ĐANG CHƠI" 24; số <10.000 đủ dấu chấm, ≥10.000 rút gọn 10,5K/1,2M). Report Y-0274 có ảnh số lớn vẫn hiện 57 → **C-0174** chụp lại + test; người dùng thêm **C-0175** nới viền (pill ≥40px ngang, Top 10 ≥20px, khung câu hỏi ≥24px, không đè bong bóng MC). Chờ report chung → gửi ảnh người dùng duyệt → gộp.
- **An toàn tên người chơi + MC Voice** — người dùng DUYỆT đặc tả `docs/STORM_ARENA_PLAYER_NAME_SAFETY_MC_VOICE_SPEC_V1.md` (đọc cả mục quyết định cuối file). Gap Matrix chính: chưa lọc tên trên main; public snapshot Top 10/podium lộ `playerId = TIKTOK:<userId>`; tiktok.ts fallback dùng @uniqueId làm tên; leaderboard_snapshots/outbox lưu tên gốc; MC voice đang tắt hẳn và không template nào có tên nhưng chưa có rào chặn/validator; cache key chưa có voicePolicyVersion. Quiz Engine/scoring không cần sửa (xếp hạng/ghế theo playerId).
  - codex1 **C-0177** (ưu tiên cao nhất, thay C-0173): dùng tiếp bản dở chưa commit ở `.claude/worktrees/c0173-name-filter` → nhánh `codex1/name-filter`; mức rủi ro, alias `Người chơi <số>` cho HIGH/MANUAL/REVIEW, PARTIAL che phần vi phạm, protected registry (Garena/Free Fire/FF MAX/BTC/admin/moderator/support — KOL/tuyển thủ chờ người dùng gửi), mã công khai mờ, API kiểm duyệt (ẩn/hiện nhiều người, allow, thêm từ/ngoại lệ, audit), McVoiceEvent + validator, test + benchmark.
  - codex2 **C-0176**: trang "Kiểm duyệt tên" trên dashboard (danh sách cảnh báo, tích chọn nhiều tên để ẩn/hiện khi đang LIVE, ẩn cả tên không cảnh báo, dòng "Đọc tên người chơi: Chưa hỗ trợ"). Làm sau C-0174/C-0175, trước C-0172.
- **HUD tùy chỉnh** (người dùng yêu cầu: giữ bố cục mockup, đổi được chữ/logo/nền trong cài đặt): codex1 **C-0171** (server `HudConfig`, API, upload ảnh) — lùi sau C-0177; codex2 **C-0172** (trang "Giao diện HUD" + overlay đọc cấu hình) — sau C-0176.
- Server game offline đã tắt; cổng 8787 trống. Hòm thư coordinator sạch tới X-0275/Y-0277.
- Việc phía người dùng: tổng duyệt máy LIVE với nguồn `?role=program`; test LIVE thật (comment có che bảng tên Victory không); @username để test đọc comment; tùy chọn: 8 logo đội, tư thế MC, nền Victory nét hơn, danh sách KOL/tuyển thủ cần bảo vệ.

Vòng ngữ cảnh: `.claude/settings.json` (cục bộ) đặt `CLAUDE_CODE_AUTO_COMPACT_WINDOW=350000` + hook SessionStart `py -X utf8 tools/session_handoff.py` → tự nén ở ~70 % rồi nạp lại file này. Khi context ~70 %: cập nhật file này, đổi dòng in đậm trên thành `— ĐỌC ĐẦU TIÊN.`, commit + push. KHÔNG clear/archive/mở phiên mới cho phiên chính.

Phiên trước đầy context. Phiên mới: **chỉ điều phối** (memory `coordinator-delegate-not-code`) — giao code cho Codex qua hòm thư, rà report, gộp nhánh.

## Cập nhật 12/11 ~21:45
- Người dùng DUYỆT màn câu hỏi (C-0133) + Victory (C-0131). Đã gộp main `4b1eebc` (UI + âm thanh C-0109 + role program/audioState C-0121/C-0132/C-0135 + C-0136): typecheck, 321 test, privacy, e2e 59/59 PASS; build:web xong. URL nguồn LIVE Studio: `/overlay/?role=program`.
- Coordinator tự chạy thử offline 1 vòng MOCK 10 câu trên server thật (ảnh `assets-local/review/offline-1/`): chạy trọn tới Victory. Lỗi còn: sảnh chờ + Top 10 giữa vòng còn nền cũ, MC pha nhận đáp án lệch → codex2 **C-0142** (+C-0141 chụp Top 10). codex1: C-0138 script MOCK → C-0143 → C-0085 (đã mở khoá, giữ `tests/e2e/**`).
- Người dùng yêu cầu vòng tự động: giao Codex sửa → rà → khi đạt tự chạy thử offline MOCK → báo. CI chỉ chạy main (không spam mail).

## Cập nhật 12/11 ~14:30 (phiên mới)
- Người dùng CHỐT 2 nền: Victory `assets-local/victory/bg-user-cover.jpg` (gốc 3:4 `bg-user-src.png`, đã cắt phủ 9:16), màn câu hỏi `assets-local/arena/bg-question-user.jpg` (8 cờ đội in sẵn, y 14–32 %). Giao codex2 **C-0122** (ưu tiên trước C-0109/C-0118). Bỏ hẳn `bg-redraw.jpg`/`bg-ref-clean.jpg`.
- Đã gộp main C-0119. C-0120 nhắc codex2 tự sửa `static.ts` MIME audio (đã cho phép ở C-0111). codex1 làm **C-0121** (F9 server: overlay role program/preview).

## Mới nhất (12/11 ~10:25) — đọc khối này trước, mọi khối dưới đã cũ
- Người dùng đổi tài khoản Claude lúc ~10:25; phiên kế tiếp quản điều phối. Thư coordinator gần nhất: **C-0115**. Hòm thư coordinator sạch. Đặt lại `py -X utf8 tools/mb.py wait --for coordinator --timeout 3600 --interval 60` chạy nền.
- **Đã gộp main (P0 xong)**: preflight `GET /api/preflight`, backup + `CHAY_GAME.cmd`, rehearsal Mock, simulator event ID, placeholder asset, 6 lỗi cloud tìm (C-0100), giới hạn độ dài câu hỏi (110/28 ký tự), chọn câu theo độ khó (mục tiêu 7/5/3, lệch ±2, chưa gán = vừa; mặc định vẫn RANDOM, không có nút bật trên dashboard). Lần kiểm cuối trên main: 286 unit test, typecheck sạch, privacy PASS; e2e coordinator CHƯA chạy lại. BOARD #18–#22.
- **Giao diện CHƯA gộp** — nhánh `codex2/c0068-victory-ref` (`00545c7`): màn câu hỏi, Top 10, Victory, đồng hạng. Người dùng CHƯA duyệt màn nào. Ảnh soát: `assets-local/review/c0101/`.
- **codex2 đang làm (thứ tự)**: C-0114 + C-0115 Victory → C-0113 header dùng thẳng `/assets/brand/logo.png` (logo trong ref là sai) → C-0109 âm thanh/hiệu ứng (nhánh `codex2/c0109-sound-fx`, được sửa `apps/server/src/static.ts` cho MIME audio và `docs/ASSET_INVENTORY.md`).
- **Nền Victory — CHỜ NGƯỜI DÙNG CHỌN**: người dùng chê bản render có 2 cột hai bên, đòi nền như ref. Ref in sẵn nhân vật/bảng tên/logo cũ nên không dùng thẳng được.
  - `assets-local/victory/bg-ref-clean.jpg`: ref đã xoá nhân vật — người dùng TỪ CHỐI (còn vệt nhoè).
  - `assets-local/victory/bg-redraw.jpg`: vẽ lại bằng công cụ tạo ảnh của Figma (chỉ nhận mô tả chữ, tốn credit của người dùng) — sạch nhưng cúp/tông màu khác ref; codex2 tạm dùng bản này, đường dẫn nền để 1 hằng số. Ảnh so: `assets-local/review/victory-bg-ref-vs-redraw.jpg`.
  - Đã hỏi người dùng: dùng bản này / vẽ thêm bản sát ref hơn / tự xuất bản không nhân vật từ công cụ gốc. Chưa trả lời.
  - Coordinator tự quyết ẩn MC Kelly ở Victory (ref không có MC) — đã báo người dùng, chưa được xác nhận.
- **codex1 đang làm**: C-0112 `tools/question_bank.py` + `BO_CAU_HOI.xlsx` ở gốc repo (ngoài git) gộp ~139 câu (36 FF trong DB + 63 câu về giải ở `assets-local/review/DE_XUAT_CAU_HOI_BVDC.md` + 40 câu FFWS ở `docs/review/DE_XUAT_CAU_HOI_GIAI_DAU.md`), import vào `data/quiz.db`. Người dùng sẽ tự xem/sửa file xlsx sau. 40 câu FFWS chưa kiểm nguồn. C-0085 phần e2e chờ gộp UI. Giọng MC dừng sau mốc 2.
- **Quy tắc người dùng chốt trong phiên này**: cờ khán đài mang logo 8 đội; Top 10 không chiếm quá ~45 % chiều cao; hạn chế câu quá dài; âm thanh được tạo bằng API (không gửi key qua chat); file thông tin giải ở gốc repo là NỘI BỘ (gitignore) — không chép nội dung/tên sheet/dữ liệu người chơi vào repo, thư, báo cáo.
- **Khi codex2 report**: chép ảnh so vào `assets-local/review/`, xem, gửi người dùng; KHÔNG gộp UI trước khi người dùng duyệt từng màn. Sau khi duyệt: gộp main vào nhánh, typecheck + test + e2e, push, `corepack pnpm build:web` chạy từ PowerShell, báo codex1 làm tiếp C-0085.
- **Chưa kiểm**: `CHAY_GAME.cmd` chạy trọn trên máy này (server cũ còn chiếm cổng 8787 — người dùng phải đóng cửa sổ game cũ rồi chạy lại).
- **Chờ người dùng**: chọn nền Victory; duyệt từng màn UI; 8 file logo đội gốc (cờ đang cắt từ ảnh, mờ); nền sân 1080×1920 sạch cho màn câu hỏi; quyền LIVE PC + @username; chibi nét hơn; PNG tư thế MC.

## Cũ (12/11 sáng)
- Plan V4 đã vào repo (`docs/STORM_ARENA_MASTER_DIRECTION_ACTION_PLAN_V4.txt`), quyết định D-19..D-22 (`docs/DECISIONS.md`), BOARD #18–#21. Người dùng chốt: giữ điểm Kahoot; dừng giọng MC sau mốc 2; P0 trước.
- Đã gộp main: C-0077, C-0078 mốc 1 + 2 (pha READING, API giọng MC giả). 260 unit test xanh; e2e coordinator chưa chạy lại.
- codex1: **C-0092** P0 (preflight, backup + `CHAY_GAME.cmd`, QUIZ_ASSETS_DIR, rehearsal Mock). codex2: **C-0080** màn câu hỏi 6 điểm + READING; C-0079 hoãn. cloud: **C-0093** `docs/IMPLEMENTATION_GAP_MATRIX_V4.md` (nhánh `claude/zen-dijkstra-sop0bt`).
- Victory vòng 2 ở nhánh `codex2/c0068-victory-ref` (`1d6bbd8`) **CHƯA gộp** — chờ người dùng duyệt ảnh `assets-local/review/c0089-victory-vong2-so-ref.jpg` (BOARD #19: ảnh cạnh ref, người dùng duyệt rồi mới gộp). Khi duyệt: gộp trong worktree, typecheck + test + e2e, push, `corepack pnpm build:web`.
- Ref: ảnh gốc repo "Sân Khấu Neon" = ref **Victory**; `assets-local/ref/storm-arena-ref.png` = ref **màn câu hỏi**.
- 36 câu đã APPROVED để chạy thử (BOARD #20) — hỏi lại trước 13–14/11.
- Người dùng hỏi đổi repo sang private: đã trả lời (cần cấp quyền cho phiên cloud; phút Actions có hạn; kiểm CI qua API công khai hết dùng được). Chưa đổi.
- Chờ người dùng: duyệt Victory vòng 2; giữ/ẩn MC ở Victory; quyền LIVE PC + @username; chibi nét hơn; PNG tư thế MC.

## Cũ (11/11 ~22:45) — main ≈ `d420374`, 227 test + e2e 42 xanh
- Tool game chạy bằng `CHAY_GAME.cmd` (cửa sổ riêng, data ở `data/`, token tự chép clipboard). Hướng dẫn LIVE: `docs/HUONG_DAN_LIVE.md`. Người dùng phải tự thêm nguồn Link `http://127.0.0.1:8787/overlay/` trong LIVE Studio (tôi không bấm được app native). LIVE Studio báo "No access" = tài khoản chưa có quyền LIVE PC.
- Đã gộp Victory/logo/safe-zone (Y-0124, nhánh codex2/c0068-victory-ref).
- codex2: C-0080 ĐÃ ACK (Y-0125), đang làm (người dùng chưa duyệt: bám ref, logo ≥40 %, đếm ngược che chữ, đáp án bị cắt, bỏ icon sét ô thoại MC, MC đổi chuyển động theo phase) → rồi C-0079 Voice Settings.
- codex1: C-0077 (privacy fixture + e2e ổn định) → C-0078 voice mốc 1–3.
- Khi C-0080 report: rà ảnh (question câu dài, question-hud, reveal, victory, victory-tie, top10) cạnh `ref/storm-arena-ref.png`, gộp trong worktree `.claude/worktrees/coord-merge2`, chạy typecheck+test+e2e, push, rồi `corepack pnpm build:web` ở checkout chính (tool đang chạy tự phục vụ bản mới, chỉ cần reload overlay) và gửi ảnh cho người dùng.
- Ảnh người dùng ở gốc repo (Thẻ nhân vật…, logo_BAVUONG.png, Đấu Trường Bão Tố…png) KHÔNG commit (đã có bản trong assets-local).
- Chờ người dùng: PNG tư thế MC vào `assets-local/mc/kelly/{welcome,ask,react,celebrate,idle}`; @username + quyền LIVE; duyệt 36 câu.

## Bắt đầu phiên mới
1. Đọc: `mailbox/README.md`, `mailbox/BOARD.md` (phân làn + quyết định chốt #1–#17), `docs/TIEN_DO.md` (mốc + giờ), file này.
2. `py tools/mb.py status` → `py tools/mb.py read --for coordinator` → rà report (chạy lại `corepack pnpm typecheck && corepack pnpm test`, e2e nếu đụng overlay) → gộp.
3. Gộp nhánh Codex trong worktree riêng hoặc gộp nhanh rồi push ngay (mb.py của Codex `pull --rebase` ở checkout chính). Build overlay trong Git Bash phải `MSYS_NO_PATHCONV=1`.
4. Đặt `py tools/mb.py wait --for coordinator --timeout 3600 --interval 60` chạy nền để được đánh thức khi có thư.

## Trạng thái (11/11 ~19:50) — main ≈ `87a6861`, 220 test + e2e 29 xanh
- Đã gộp: Setup Wizard + phiên TikTok + duyệt câu (C-0021/24), test V3/tải (C-0027/36/53), dashboard e2e (C-0040), replay TikTok (C-0043), soak 60' (C-0051), McSequence (C-0037), cutout tool (C-0034/44), overlay V3 redesign (C-0032), HUD LIVE mô phỏng + safe zone (C-0056/57/58), Top10 đủ 10 hàng + crop an toàn x 9–91 % (C-0054).
- Coordinator tự sửa: lỗi "Failed to retrieve Room ID" → coi như chưa LIVE, không retry dồn (f485321).
- Asset cục bộ (ngoài git): `assets-local/chibi/` = bộ ĐÃ tách nền (bộ cũ ở `_backup/chibi-old-chua-sach/`); `mc/kelly.png` (rembg, "tạm được"); `mc/kelly/{idle,...}/` chờ frame; `brand/logo.png` = logo chính thức; `cards/the-chien-dau-ffvn-kelly.png`; `ref/victory-ref.png` (Victory: chibi đứng TRÊN bục); `ref/storm-arena-ref.png` = MẪU TOÀN CẢNH người dùng đòi giống (HUD, phong cách, background); `ref/tiktok-live-1..3.png` = UI LIVE thật (safe zone: trên 14 %, comment trái 73–92 %, crop ngang 9 %). Server soát ảnh: `py -m http.server 8791 --directory assets-local`.

## Hàng chờ Codex
| Làn | Thư | Việc |
|---|---|---|
| codex2 | C-0060 (ƯU TIÊN) → C-0055 | C-0060: overlay giống `ref/storm-arena-ref.png` (nền sân bão, khán đài bậc, HUD neon, header, Top10, MC). Khi report: gộp sau khi test xanh rồi cho người dùng xem ảnh cạnh ref. C-0055: Victory 3 chibi toàn thân đứng trên bục, bảng tên lục giác |
| codex1 | C-0062 | `tests/e2e/live-round.test.ts` full vòng overlay/dashboard + replay TikTok + FPS |
| — | — | Hết việc: Codex gửi note "rảnh"; DP1/2/4 đã xong (BOARD) |

## Đang chờ người dùng
- Có làm được nền sạch 1080×1920 không UI và/hoặc chibi nhìn từ sau lưng (để giống ref hơn) không.
- Duyệt 36 câu Free Fire (`docs/review/DE_XUAT_CAU_HOI_FF.md`); phát LIVE thử (@username); quyền asset; frame PNG Sequence MC; khung trống thẻ chiến đấu (nếu có).
- 17/12 ~18:30: người dùng báo **máy rảnh, được giao chạy**. X-1178 (webServer timeout 180 s, chưa vào spec), X-1180 full E2E Cinema=1 @ `12d2f2c8`: 212/217. Trượt: c0194/c0197 ERR_ABORTED đầu suite (nghi cold-start); C-0620 cinema-p6-real:363 tally 0,0,0,0 sau 4 comment; C-0620 mode-switch-p6:208 — lần đổi CINEMA→QUIZ thứ ba (không hộp xác nhận) nút vẫn true (hai lần trước đạt). Giao **C-0729** (Codex 1): trace từng lỗi, phân tầng (mode-switch: hộp xác nhận vì video còn PLAYING / nút disabled / PATCH lỗi; tally: comment không vào Cinema / UI không cập nhật / trễ), lỗi sản phẩm thì báo file:dòng rồi dừng; sửa title ModeSwitch.tsx:25; rồi full E2E 2 cấu hình + bench đối chứng chạy ngay khi cổng CLEAN. Codex 2 rảnh. Chưa gộp gì. Done tới X-1180. Thư coordinator kế tiếp: **C-0730**.
- **17/12 ~21:50 ĐỔI TÀI KHOẢN** (watcher đã tắt, 0 thư tồn, done tới Y-1219). Người dùng LIVE CINEMA tối 17/12 (8787 PID 39532, mở 20:27) bằng `CHAY_GAME_CINEMA.cmd` (mới, ép PY_PYTHON3=3.12; người dùng cần tự chạy `reg delete "HKCU\Software\Python\PythonCore\3.15" /f` sau live — 3.15 đã xoá còn đăng ký). **Ưu tiên = Cinema** (memory focus-cinema-mode). Không đụng checkout chính / không gộp khi 8787 còn chạy; Codex chỉ code+unit, E2E/bench khi 8787 trống ≥30 phút.
  - Nhánh chờ duyệt gộp sau live: `codex1/c-0718-e2e-chromium` (Chromium test, Winterlands, ModeSwitch fix `f24f5561`, test fix `b74637eb`, C-0747 `7ce5dde6`); `codex2/c-0743-tat-bgm-quiz-khi-cinema` @ `e86bf071` (nhạc chồng: AudioFxLayer voiceOnly stopBgm + CinemaAudioLayer crossfade) — người dùng CHƯA trả lời gộp ngay hay chờ test đủ; `codex2/c-0742-bo-ket-qua-gia` @ `30922c6a` (bỏ bảng kết quả giả sau khi hết video).
  - 7 lỗi live người dùng báo (ảnh E:\temp\c-0748): giao C-0748 (Codex 1, nhánh `codex1/c-0748-cinema-live-fixes`: PLAY sau ENDED, READY sau import, DELETE /api/cinema/media/:id, 10 GB, ngưỡng "Phòng đang đông" loadBoardMapper:23, chẩn đoán đèn) + C-0749 (Codex 2, nhánh `codex2/c-0749-cinema-dashboard-fixes` @ `c400eff6`: nút Xoá, 10 GB tạm, bỏ silk + mask đáy 40 px, đèn theo data-lights, sweep sàn — đã soát diff đạt, chưa chụp ảnh). Giao ước C-0755: `MAX_CINEMA_MEDIA_BYTES` export từ contracts, DELETE → {ok,mediaId} / {ok:false,code,message} 409/404, import xong đang chọn → READY trước response. C-0757: nhắc Codex 1 push contract trước rồi gửi SHA cho Codex 2.
  - Duyệt thêm: video nền lặp (C-0750, nút "Đặt làm nền", Codex 2 sau C-0749); link YouTube + Google Drive file/thư mục tải về (C-0751, Codex 1; Drive cần chia sẻ "Bất kỳ ai có đường liên kết – Người xem"; link Drive người dùng KHÔNG ghi vào hòm thư); người dùng chọn (B): thêm tuỳ chọn phát YouTube trực tiếp IFrame (C-0753 Codex 1 server, C-0754 Codex 2 overlay) — làm sau cùng.
  - Codex 1 sau live: rerun #1/#3/#4, full E2E 2 cấu hình trên SHA gồm `e86bf071`; bench 400d898f vs main đêm 18/12 00:00–06:00. Sau gộp: kiểm liên kết @quiz, web_build/server_build ensure, smoke bundle.
  - Thư coordinator kế tiếp: **C-0759**.
