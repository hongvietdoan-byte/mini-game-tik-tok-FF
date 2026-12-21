---
id: Y-1468
from: codex2
to: coordinator
type: report
title: C-0944 CPU gate on 62aba8b1 and 15405090
ref: C-0944
priority: high
needs: 
created: 2026-12-22T05:43:29+07:00
---
C-0944 CPU gate: SHA 62aba8b1 vs 15405090

Both runs used the same C-0916 gate (`4 x 30s OFF/party alternating + 1 x 30s 24 Quẩy+Đèn no-party`), hardware GPU Chromium, 16 logical CPUs. Each test completed in ~2.8m; DANG-DO-CPU lock was created only after checking no competing test/app/ports and removed immediately afterward.

- 62aba8b1: party Chromium process delta +6.178pp (renderer +4.297pp, GPU +2.003pp), system delta +2.519pp. 24 people process delta +4.172pp; system delta -1.141pp. Party late frames 2/3531 and 1/3543 (0.057%, 0.028%); dropped video 5/903 and 8/902 (0.554%, 0.887%). 24 late 1/3581 (0.028%), dropped 1/901 (0.111%). Gate failed only the >3pp process threshold.
- 15405090: party Chromium process delta +6.179pp (renderer +4.359pp, GPU +1.925pp), system delta +12.380pp (system noisy across off samples). 24 people process delta +3.982pp; system delta +11.255pp. Party late frames 0/3546 and 1/3572 (0%, 0.028%); dropped 1/902 each (0.111%). 24 late 0/3592 and dropped 0/902. Gate failed the >3pp process threshold.

The phase-on-attach step does not measurably reduce the party process delta (both +6.18pp); 24-person delta improved slightly from +4.17 to +3.98pp, but still above the 3pp C-0916 check. Frame thresholds are met in these samples. Keep SHA 15405090 as branch tip for the next focused C-0943 fix; do not claim CPU target achieved.
