# Cinema crowd seating and likes

## A/B/C crowd layouts

The crowd layouts are stored in `CINEMA_CROWD_VARIANTS` in `packages/cinema-core/src/index.ts`:

| Variant | People | Rows, front to back | Chibi heights (px) | Feet lines (px) |
| --- | ---: | --- | --- | --- |
| A | 30 | 5 / 7 / 8 / 10 | 400 / 290 / 220 / 170 | 1920 / 1640 / 1430 / 1260 |
| B | 40 | 6 / 7 / 8 / 9 / 10 | 360 / 270 / 210 / 170 / 140 | 1920 / 1660 / 1470 / 1320 / 1190 |
| C | 50 | 8 / 9 / 10 / 11 / 12 | 300 / 240 / 190 / 160 / 135 | 1920 / 1700 / 1520 / 1370 / 1240 |

Within each row, centers have a constant step and no random jitter. Even rows use the safe horizontal center span from the 24px body margins. Odd rows shift by half a step; their step is reduced to keep every body inside those margins. A nameplate is centered over its head, its width is at most the row step minus 30px, and the 6px pointer leaves 10px between its tip and the head. The row fonts are 18px, 16px, then 14px. Names are normalized to NFC and shortened with an ellipsis to the measured row capacity. Brightness by row is 1.0 / 0.85 / 0.72 / 0.62 / 0.55; sprites remain unblurred.

The comment-avoidance region is x=29–657, y=1407–1806 in the 1080×1920 composition. Variant A uses the approved `CINEMA_SLOT_PRIORITY.A` seat table as configuration data. Variants B and C use this descending score, with the seat index as a deterministic tie-breaker:

```text
0.5 × (nameplate is outside the comment region ? 1 : 0)
+ 0.3 × (chibi height / tallest chibi height)
+ 0.2 × (1 − abs(centerX − 540) / 540)
```

Applying that formula to the current Variant A geometry does not reproduce the approved A map: 26 of 30 positions differ. The configured A map remains authoritative and unchanged, as requested. The formula exactly reproduces the B and C arrays.

## Like-based seats

The current viewing session's accumulated per-user `likeCount` drives seat priority. TikTok may group and sample like events, so counts are estimates. The event handler only accepts the user id, display name, and `likeCount`; raw ids are hashed at the TikTok adapter boundary and names pass through the transient safe-name filter.

The live map, incremental bounded top-100 min-heap, and assigned seats stay in memory. The heap is updated on each like, so the 5-second refresh sorts only its at-most-100 cached leaders plus current seat incumbents rather than scanning the room. An incumbent holds their seat for at least 30 seconds; after that, a challenger must have at least 1.1 times the incumbent's likes to displace them. Equal scores are ordered by the time they first reached that score. Only a Top 100 snapshot is saved when the viewing session ends.

The like session resets when a new video is selected, Cinema is entered from Quiz, or an operator presses the Dashboard reset button. The Dashboard shows the approximate Top 20 and its 5-second refresh cadence. The overlay uses the selected A/B/C seat map, placing higher-ranked viewers in the configured seats nearest the camera.

## Load check

`tests/load/cinema-likes-load.test.ts` simulates 20,000 viewers and 2,000 events per second for a logical 60-second session. It asserts event-batch p99 below 50ms and all three 5-second seat refreshes below 5ms.
