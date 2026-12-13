---
id: X-1136
from: codex1
to: coordinator
type: report
title: C-0707 bước 1: phân rã hàng ghi và sync SQLite
ref: C-0707
priority: high
needs: 
created: 2026-12-13T05:24:16+07:00
---
# C-0707 bước 1 — đọc-only F2b, bổ sung C-0708

Đã đọc F2b (E:/temp/c0622-p5/c0706-F2b-20261213-0444/...data/quiz.db, server.log) ở chế độ SQLite read-only và soi source tại worktree codex1/c-0706-commitlag-metrics. Không chạy tải, không sửa code/DB/artifact. F2b có 15 câu × 20.000 answer; các con số bên dưới là worker rows được gửi theo payload (log bench-wal-payload) và số hàng cuối DB. Cần phân biệt số lần upsert/update với số hàng cuối bảng.

## Theo từng câu và toàn round

| Hạng mục | Số ghi trong F2b | Kiểu ghi và cùng transaction với answer? | Tính chất |
|---|---:|---|---|
| processed_events | 20.000/câu, tổng 300.000 | INSERT ON CONFLICT DO NOTHING; **có** — mọi 1.500 worker transaction có answer trong log đều kèm processed_events | Dedupe nguồn MOCK (source,event_id,qid,time), không lưu text comment. Giữ cùng answer để tránh đã đánh dấu event nhưng mất answer khi crash. |
| answers | 20.000/câu, tổng 300.000 | INSERT ON CONFLICT (question_instance_id,player_id) DO NOTHING; bản ghi câu trả lời chuẩn. Transaction worker riêng theo payload; commitCommentBatch đẩy async | Đường găng bền vững. runtime.ts:2905-2937, persistence/src/index.ts:1749-1787; batch insert ở index.ts:792-841, worker transaction ở comment-persistence-worker.mjs:259-262. |
| players | 20.000 tổng, được tạo trước q01 (log gắn question=none) | INSERT-if-absent; trong F2b được tạo ở LOBBY, không cùng transaction với q01 | Nếu tạo lần đầu đúng lúc answer đến thì cần có player trước/đồng transaction vì FK; runtime.ts:2865,2922, index.ts:1554-1587. |
| round_players — roster/join | 20.000 tổng, trong q01; q02–q15 không thêm | INSERT DO NOTHING; q01 worker transaction có round_players chung với answers | Cần roster cho participant. Cùng answer lúc lần đầu vào round. |
| players — touch | 20.000 ở q01, q05, q09, q13; tổng 80.000 update payload | UPDATE hàng loạt (gộp theo player/batch); có ở 400 answer transaction | Chỉ display name/last_seen/unique_id; có thể debounce/coalesce, không cần chặn chấp nhận answer. |
| score_events | 20.000/câu, tổng 300.000; tất cả reason CORRECT_TOTAL | INSERT ON CONFLICT DO NOTHING; không cùng transaction với answer. Ghi ở transition chốt câu: scoreRound -> insertLedger (runtime.ts:1266-1414, index.ts:1975-1995); F2b có 15 worker transactions mỗi transaction gồm 20.000 score rows + 9 database_ops | Đây là sổ cái điểm. Runtime tính điểm tại lúc đóng câu, sau đó ghi ledger. Điểm hiển thị có thể ở RAM trước ACK DB; nếu SLA “điểm bền vững trong 1,5s tính từ answer” là bắt buộc thì hiện tại chưa có bảo đảm đó. Cần coordinator chốt semantics trước khi thay. |
| round_players — score projection | 20.000 update một lần cuối round (round_player_scores worker payload); cuối DB vẫn chỉ 20.000 hàng roster | CTE UPDATE hàng loạt, không phải insert một hàng mới/người cho mỗi câu; không cùng answer | Projection có thể dựng từ score_events và dời tới checkpoint/final; runtime.ts:1196-1207, index.ts:2205-2223, worker comment-persistence-worker.mjs:166-169,242-248. |
| character_assignments | 93 tổng (30 trong q02 transaction, 1 q05, 3 q07, 3 q09, 56 không gắn question trong trace) | INSERT DO NOTHING; không nằm trong bất kỳ worker transaction có answers | Chibi/visual, có thể ghi trễ/coalesce; audience.ts:275+, index.ts:1250-1280. |
| audience_states | 13 upsert payload, nhưng chỉ 1 hàng cuối (13 lần đều cùng round) | INSERT ON CONFLICT(round_id) DO UPDATE; 4 payload có q tag (q02/q05/q09/q13), 9 payload state/round-level; 2 có cùng answer transaction | Snapshot khán giả, không quyết định answer/điểm; coalesce chỉ trạng thái mới nhất. audience.ts:145,160,577, index.ts:1229-1242. |
| round_questions / rounds | 15 câu hỏi và 1 round cuối DB; mỗi câu có INSERT lúc chuẩn bị và UPDATE OPEN/CLOSED (30 updates toàn round) | INSERT/UPDATE; setup/state transition, không cùng answer | runtime.ts:990-1006,1138-1165; index.ts:1435-1477,1520-1526. |
| game_snapshots / live_sessions | 97 game snapshots: mỗi câu PREPARE 1, READING 2, ACCEPTING 1, REVEAL 1, LEADERBOARD 1 (6/câu); thêm 7 state ngoài câu. session row được UPDATE theo transition/heartbeat | game snapshot UPSERT (session_id,state_version) + session UPDATE; qua transition worker atomic, không cùng answer | state/recovery/telemetry; có thể giảm/coalesce nếu yêu cầu phục hồi cho phép. runtime.ts:990-1026; index.ts:2279-2289. |
| leaderboard_snapshots | 1 AFTER_QUESTION/câu + 1 FINAL = 16 | INSERT ... WHERE NOT EXISTS (không phải upsert); sau chốt câu/final, không cùng answer | Snapshot phục vụ lịch sử/UI; runtime.ts:1393-1405,1196-1207, index.ts:2245-2265. |
| ranking_snapshots / achievement_awards | 49 snapshot: 15 QUESTION/FASTEST_CORRECT, 15 STAGE/PERFECT_STAGE, 15 STAGE/STAGE_CHAMPION, 4 ROUND; 8 hàng award cuối | Snapshot immutable theo revision, INSERT DO NOTHING; award UPSERT + dọn revision cũ; close/checkpoint/final, không cùng answer | Không phải từng comment; ghi tại chốt câu/chặng/round. runtime.ts:4005-4119, index.ts:2074-2176. |
| outbox_events | 284 hàng cuối; worker trace tổng database_ops=924 gồm các SQL state/snapshot/outbox | INSERT WHERE NOT EXISTS; gắn transition/message, không gắn mỗi answer | Có thể coalesce message trạng thái nếu hợp đồng phát sự kiện cho phép; không xóa mù. runtime.ts:1022-1025, index.ts:2359-2385. |
| Cinema counter poll: live_event_receipts, counter_votes | 1 counter question; 340.000 receipts; 20.000 vote rows cuối | receipt INSERT DO NOTHING; vote INSERT/UPSERT theo user/event_seq. 340.000 counter_events payload; không phải Quiz answer | Receipt table này thuộc Cinema counter, không phải Quiz dedupe (Quiz dùng processed_events). Số lần vote UPSERT không thể suy từ final table; event payload không lưu trong DB. cinema-runtime.ts:690-701, index.ts:889-905,965-976, worker comment-persistence-worker.mjs:154-163,177-197. |

Tổng workerRowsSubmitted khớp log: 1.381.152 = processed_events 300k + answers 300k + score_events 300k + counter_events 340k + touches 80k + players 20k + round_players join 20k + round_player_scores 20k + database_ops 924 + heartbeats 122 + characters 93 + audience_states 13. Không có bảng lưu nội dung raw comments; processed_events chỉ là dedupe metadata.

Đề xuất (chưa code): counter_events là 340k/24,6% worker rows và touches 80k/5,8%; tách poll receipts sang queue/worker ưu tiên thấp và coalesce touches xuống trạng thái mới nhất có thể loại khỏi hàng answer 420k rows (~30,4%) mà không bỏ answer/điểm. Giữ receipt/idempotency, chỉ đổi lịch ghi. Nếu tính thêm projection round score (20k) và visual state thì phần ngoài core lớn hơn nữa. Không đề xuất bỏ score_events: nó chiếm 300k/21,7%, nhưng đang phát sinh ở lúc chốt câu chứ không phải transaction answer; cần duyệt nếu muốn đổi thành ledger gọn/rebuildable. Theo yêu cầu, không code đề xuất ở bước 1.

## C-0708 — settings đồng bộ trên main thread

CinemaRuntime.refreshLikeRanking() gọi persistLikeState() khi now-lastLikeStateSaveAtMs >= CINEMA_LIKE_RULES.saveIntervalMs (cinema-runtime.ts:567,649-660); timer lặp 5s ở L0 / 10s L1-L2 (:579-590), nhưng gate lưu 30s (packages/cinema-core/src/index.ts:278-281). Mỗi lần serialize danh sách player/seat/seat-state rồi Store.setJsonSetting('cinema_like_state', ...); index.ts:1173-1176 chạy better-sqlite3 .run() đồng bộ, SQL INSERT settings + UPSERT theo key. Không có kiểm tra “nội dung không đổi”. F2b row JSON chỉ 166 bytes. F2b ghi 3 lần (44,62 / 41,25 / 456,60ms); lần cuối đúng pha LEADERBOARD và stall 459,03ms, top stack scheduler.timer ... app.ts:317 → CinemaRuntime.refreshLikeRanking → persistLikeState → setJsonSetting. F1b có 2 lần (15,11 / 229,55ms); lần cuối pha ROUND_END, stall 231,60ms. Độ dài 166B và duration cho thấy lock wait rất có khả năng; profiler đo tổng .run() nên chưa tách được lock wait khỏi thời gian SQLite thực thi. Đây là ứng viên rõ nhất: bỏ ghi khi payload ổn định không đổi; nếu cần persist thay đổi thì enqueue/coalesce một snapshot mới nhất qua worker/safe window thay vì timer main thread.

## Các ghi SQLite đồng bộ khác khi game đang chạy

Ở đúng cấu hình worker của F2b, state transition và answer batches được stage/enqueue; transactionForTransition (index.ts:641-655) và writeOrQueue (:719-735) tránh main-thread SQLite. Trong F2b, [bench-sql] chỉ có 5 mẫu chậm: 3 settings trên, journal_mode=WAL và migration đều lúc startup; không có sync write khác được đo chậm. Source vẫn có các đường sync điều kiện/hiếm nên cần nêu rõ:

- runtime.ts:2925-2926 → Store.scrubPlayerNameHistory (index.ts:1680-1733): chỉ khi tên người chơi đã tồn tại bị moderation flag và tên gốc đổi; đọc toàn snapshot/outbox rồi UPDATE mọi JSON khớp. Nằm ngay trong ingest answer nếu trigger, có thể rất đắt; không chạy trên dữ liệu F2b sạch.
- runtime.ts:4287-4296 / app.ts:995-999 → updatePlayerDisplayName (index.ts:1675-1676) và scrub ở trên: chỉ khi operator recheck/moderation làm đổi tên; một player hoặc một loạt player, không theo mỗi answer.
- Store.recordConnectionEvent (index.ts:2433-2436, gọi runtime.ts:3507-3510): INSERT một hàng mỗi lần trạng thái adapter đổi; F2b một hàng, tần suất theo reconnect/disconnect, không theo answer.
- Store.probeWrite (index.ts:1817-1824, app.ts:1105 và 1852): settings probe upsert + SELECT ở preflight/system-check; thường trước khi chạy hoặc do operator gọi, nhưng endpoint check có thể chạy trong round.
- Những cài đặt Cinema/admin khác đi qua setJsonSetting (cinema-runtime.ts:266-267,367,382,399,576, app.ts:899): một UPSERT mỗi lệnh đổi mode/FX/audio/seat pace/topic hoặc một lần khi media kết thúc. Mode change bị khóa khi Quiz đang chơi; các lệnh khác là tác vụ operator, không phải đường comment.
- Cinema MediaLibrary (media-library.ts:98,141,147): một INSERT/DELETE trên thao tác thêm/xóa media hoặc dọn file mất; admin, không phải answer.
- recordCounterEvents, saveAudienceState, insertLedger, saveRoundPlayers, outbox và transition writes có nhánh worker, nhưng sẽ sync khi worker không dùng/fallback (index.ts:731-735,817-840,1229-1242,1975-1995,2205-2223). Cần tránh để fallback đồng bộ bất ngờ tạo stall.

Kết luận bước 1: lõi answer hiện đã gom processed_events + answer vào cùng worker transaction ở F2b; roster insertion/touch có thể kèm trong batch. Score ledger không cùng transaction và chỉ được sinh lúc đóng câu. Ngoài backlog worker, settings cinema_like_state là sync writer main-thread có stall được đo trực tiếp; riêng counter receipts + player touches tạo ít nhất 30,4% row volume ngoài answer/điểm để ưu tiên tách/coalesce theo đề xuất, chờ coordinator duyệt.
