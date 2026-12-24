import type { CinemaMediaBeatStatus, CinemaMediaBeatsResponse } from '@quiz/contracts';

const PREVIEW_BEAT_MS = 600;

export function cinemaBeatStatusMessage(status: CinemaMediaBeatStatus | undefined): string | null {
  if (status === 'ANALYZING') return 'Đang đọc nhạc của MV…';
  if (status === 'READY') return 'MV đã sẵn sàng để đèn theo nhạc';
  if (status === 'LOW_CONFIDENCE' || status === 'FAILED') return 'MV này khó bắt nhịp, đèn chạy tốc độ Vừa';
  if (status === 'UNSUPPORTED') return 'Chỉ dùng được với video tải lên';
  return null;
}

/** Maps the selected media's analyzed beat timeline onto the regular LED preview clock. */
export function cinemaMusicPreviewClockMs(input: {
  beatStatus: CinemaMediaBeatStatus | undefined;
  isPlaying: boolean;
  playbackPositionMs: number;
  beats: CinemaMediaBeatsResponse | null;
}): number | null {
  if (input.beatStatus !== 'READY' || !input.isPlaying || !input.beats
    || !Number.isFinite(input.playbackPositionMs) || input.beats.beatsMs.length === 0) return null;

  const beatTimes = [...new Set(input.beats.beatsMs.filter(Number.isFinite))].sort((left, right) => left - right);
  if (beatTimes.length === 0 || input.playbackPositionMs < beatTimes[0]!) return null;

  let beatIndex = 0;
  while (beatIndex + 1 < beatTimes.length && beatTimes[beatIndex + 1]! <= input.playbackPositionMs) beatIndex += 1;
  const beatAtMs = beatTimes[beatIndex]!;
  const intervals = beatTimes.slice(1).map((beatTime, index) => beatTime - beatTimes[index]!);
  const sortedIntervals = intervals.filter((interval) => interval > 0).sort((left, right) => left - right);
  const middle = Math.floor(sortedIntervals.length / 2);
  const medianPeriodMs = sortedIntervals.length === 0 ? null
    : sortedIntervals.length % 2 === 0 ? (sortedIntervals[middle - 1]! + sortedIntervals[middle]!) / 2 : sortedIntervals[middle]!;
  const inferredPeriodMs = input.beats.bpm ? 60_000 / input.beats.bpm : medianPeriodMs;
  const nextBeatAtMs = beatTimes[beatIndex + 1];
  const periodMs = nextBeatAtMs === undefined ? inferredPeriodMs : nextBeatAtMs - beatAtMs;
  if (!periodMs || !Number.isFinite(periodMs) || periodMs <= 0) return beatIndex * PREVIEW_BEAT_MS;

  const phase = Math.max(0, Math.min(1, (input.playbackPositionMs - beatAtMs) / periodMs));
  return (beatIndex + phase) * PREVIEW_BEAT_MS;
}
