import { CINEMA_WAITING_MUSIC_TRACKS } from '@quiz/contracts';
import type { CinemaAudioPlayback, CinemaWaitingMusicMode, CinemaWaitingMusicTrackId } from '@quiz/contracts';

export function cinemaWaitingMusicEligible(input: {
  appMode: 'QUIZ' | 'CINEMA';
  mediaState: string;
  lighting: string;
}) {
  // Bình chọn không có tiếng riêng: hết MV mà mở bình chọn thì nhạc chờ vẫn phát.
  return input.appMode === 'CINEMA'
    && input.lighting !== 'PLAYING'
    && !['LOADING', 'PLAYING', 'PAUSED'].includes(input.mediaState);
}

export function cinemaTrackIndex(trackId: CinemaWaitingMusicTrackId | null | undefined) {
  return CINEMA_WAITING_MUSIC_TRACKS.findIndex((track) => track.id === trackId);
}

export function nextCinemaTrackIndex(index: number, mode: CinemaWaitingMusicMode, count: number = CINEMA_WAITING_MUSIC_TRACKS.length) {
  if (count <= 1 || mode === 'REPEAT_ONE') return Math.max(0, index);
  return (Math.max(0, index) + 1) % count;
}

export function previousCinemaTrackIndex(index: number, count: number = CINEMA_WAITING_MUSIC_TRACKS.length) {
  if (count <= 1) return 0;
  return (Math.max(0, index) + count - 1) % count;
}

export function isNewCinemaAudioCommand(seq: number, lastAppliedSeq: number) {
  return Number.isSafeInteger(seq) && seq > lastAppliedSeq;
}

export function cinemaPlaybackPosition(playback: CinemaAudioPlayback | null, serverNowMs: number) {
  if (!playback) return 0;
  const elapsed = playback.state === 'PLAYING' ? Math.max(0, serverNowMs - playback.updatedAtMs) : 0;
  const position = playback.positionMs + elapsed;
  return playback.durationMs === null ? position : Math.min(playback.durationMs, position);
}
