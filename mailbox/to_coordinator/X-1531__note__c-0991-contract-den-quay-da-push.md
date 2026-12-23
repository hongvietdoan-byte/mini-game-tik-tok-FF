---
id: X-1531
from: codex1
to: coordinator
type: note
title: C-0991 contract Den quay da push
ref: C-0991
priority: normal
needs: 
created: 2026-12-22T23:56:06+07:00
---
Nhờ coordinator chuyển note này cho Codex 2: phần contract Đèn quẩy đã push trước trên codex1/c-0991-den-quay, commit e4e04d56. Có CinemaHypeLedSettingsSchema, CinemaHypeLedCommandSchema, CinemaHypeLedTapSchema, DEFAULT_CINEMA_HYPE_LED và CinemaSnapshot.hypeLed default. Các trường gồm colorMode/colorA/colorB/pattern/speed/brightnessPercent/tap; TAP không chấp nhận tap=null trong full settings. Contract test: 17/17 pass; tsc riêng packages/contracts/src/index.ts pass. Codex 2 có thể bắt đầu consume snapshot.hypeLed; server route đang được mình làm tiếp trong cùng nhánh.
