import { describe, expect, it } from 'vitest';
import { cinemaBeatStatusMessage, cinemaMusicPreviewClockMs } from './cinemaMusicPreview';

const beats = { bpm: 120, confidence: 0.9, beatsMs: [200, 700, 1_200, 1_700], sections: [] };

describe('cinemaMusicPreviewClockMs', () => {
  it('follows analyzed beats and interpolates the current beat phase', () => {
    expect(cinemaMusicPreviewClockMs({ beatStatus: 'READY', isPlaying: true, playbackPositionMs: 950, beats })).toBe(900);
    expect(cinemaMusicPreviewClockMs({ beatStatus: 'READY', isPlaying: true, playbackPositionMs: 1_700, beats })).toBe(1_800);
    expect(cinemaMusicPreviewClockMs({ beatStatus: 'READY', isPlaying: true, playbackPositionMs: 1_950, beats })).toBe(2_100);
  });

  it('returns null so the caller can use normal speed unless READY and playing', () => {
    expect(cinemaMusicPreviewClockMs({ beatStatus: 'ANALYZING', isPlaying: true, playbackPositionMs: 1_450, beats })).toBeNull();
    expect(cinemaMusicPreviewClockMs({ beatStatus: 'READY', isPlaying: false, playbackPositionMs: 1_450, beats })).toBeNull();
    expect(cinemaMusicPreviewClockMs({ beatStatus: 'READY', isPlaying: true, playbackPositionMs: 1_450, beats: null })).toBeNull();
  });
});

describe('cinemaBeatStatusMessage', () => {
  it('shows the requested status text and leaves NONE/legacy media quiet', () => {
    expect(cinemaBeatStatusMessage('ANALYZING')).toBe('Đang đọc nhạc của MV…');
    expect(cinemaBeatStatusMessage('READY')).toBe('MV đã sẵn sàng để đèn theo nhạc');
    expect(cinemaBeatStatusMessage('LOW_CONFIDENCE')).toBe('MV này khó bắt nhịp, đèn chạy tốc độ Vừa');
    expect(cinemaBeatStatusMessage('FAILED')).toBe('MV này khó bắt nhịp, đèn chạy tốc độ Vừa');
    expect(cinemaBeatStatusMessage('UNSUPPORTED')).toBe('Chỉ dùng được với video tải lên');
    expect(cinemaBeatStatusMessage('NONE')).toBeNull();
    expect(cinemaBeatStatusMessage(undefined)).toBeNull();
  });
});
