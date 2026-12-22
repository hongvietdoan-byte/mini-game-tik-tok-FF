---
id: Y-1522
from: codex2
to: coordinator
type: report
title: Mẫu B đã sửa vạch, thẻ +1 và HEY giữa
ref: C-0984
priority: normal
needs: 
created: 2026-12-22T15:28:37+07:00
---
# C-0974/B and C-0982–C-0984 — updated sample report

## Files
- MP4: E:\temp\c-0974-hey\hey-b-dau-hai-ben.mp4
- Metadata: E:\temp\c-0974-hey\hey-b-dau-hai-ben.ffprobe.json
- Opening / fight / win checks: B-01s-start.png, B-05s-right-hail.png, B-06s-left-hail.png, B-09s-right-hail.png, B-12s-win.png; each has a -360.png companion.
- Motion pair: B-05s-plus-250ms.png and B-05s-plus-250ms-360.png.
- Vote simulation: B-vote-simulation.json; lighting and motion measurements: B-light-measurement.json, B-motion-geometry.json; layout details: B-layout-c0983-c0984.json.

## Applied changes
- Kept both team headings visible throughout the match. At 5s the right team calls; at 6s the left team calls. HEY! stays centered in the score row, colored by the calling team. Calling team title and score use full opacity and 1.06 scale; the other team remains at 72% opacity.
- Corrected the marker to 0.5 + 4 * (left - right) / (left + right), clamped to 0.12–0.88. At the requested final 128–141, it is at 0.3067: blue occupies the left 30.7%, orange the right 69.3%. The two color segments meet cleanly at the marker; transition is 300ms.
- Replaced the small dim +1 cards with 150×38px cards, 23px text, full opacity through the 0.9s flight, and a 120ms fade on score arrival. Each side has continuous representative cards from 2–10s; the score pulses on arrival. The older faint edge-card trail was cleaned inside the narrow side rails before compositing.
- The win frame hides both headings, scores, and instruction; it displays “BÊN PHẢI THẮNG!” and “128 - 141” over the unchanged rope.
- Used the approved moving stage clip in the MV window. No application source was changed.

## Checks
- 1080×1920, H.264, 30fps, 450 frames, exactly 15.000s; AAC stereo 48kHz, exactly 15.000s.
- ffprobe -v error -count_frames -show_entries format=duration:stream=index,codec_name,codec_type,width,height,avg_frame_rate,nb_read_frames,sample_rate,channels,channel_layout,duration -of json hey-b-dau-hai-ben.mp4 — H.264 1080×1920 30fps/450 frames + AAC 48kHz stereo; both 15.000s.
- ffmpeg -hide_banner -v error -i hey-b-dau-hai-ben.mp4 -f null NUL — DECODE PASS.
- Reviewed the 360px screenshots for both sides: both headings, point numbers, instruction, and centered team-colored HEY remain visible.
- Motion measurement is unchanged from the base capture: head, nameplate, and stick moved 15.0px against a 130px head over 250ms (11.5%).
- Lighting measurement is unchanged: stick core 249.6, person 49.9, chair 37.8; core/person ratio 5.0. Audio remains -19.73 LUFS integrated, -4.93 dBTP true peak.
- The 270-person model and 20 seated supporters per team remain. The final requested score is 128–141 (269 active points at the displayed finish).

## Render command
A temporary Chromium canvas script generated 450 transparent overlay frames; it was removed after use. Final compositing command:

ffmpeg -hide_banner -loglevel warning -y -framerate 30 -start_number 0 -i E:\temp\c-0974-hey\overlay_frames\overlay-%04d.png -i E:\temp\c-0974-hey\hey-b-dau-hai-ben.mp4 -filter_complex "[1:v]delogo=x=5:y=180:w=130:h=540:show=0:enable='between(t,2,10)',delogo=x=945:y=180:w=130:h=540:show=0:enable='between(t,2,10)'[base];[base][0:v]overlay=0:0:format=auto:shortest=1,format=yuv420p[v]" -map [v] -map 1:a:0 -t 15 -c:v libx264 -preset medium -crf 17 -profile:v high -level:v 4.1 -r 30 -c:a copy -movflags +faststart E:\temp\c-0974-hey\hey-b-dau-hai-ben.mp4

No source commit or merge was created. The only task-side mailbox commit is the ACK for C-0982/C-0983/C-0984.
