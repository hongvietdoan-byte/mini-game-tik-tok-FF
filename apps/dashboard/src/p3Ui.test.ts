import { describe, expect, it } from 'vitest';
import { p3LoadScenario } from './mock/p3Fixtures';
import { buildPollOpenInput, cinemaPageStatus, formatBytes, formatPollTime, pollLeadOptionIndexes, pollRemainingMs, remoteCinemaMediaKind, validateCinemaMediaUrl, validateDirectVideoUrl, validatePollDraft } from './p3Ui';

describe('P3 dashboard helpers', () => {
  it('formats bytes with Vietnamese decimal punctuation and one digit', () => {
    expect(formatBytes(1_200_000_000)).toBe('1,2 GB');
    expect(formatBytes(412_000_000)).toBe('412,0 MB');
  });

  it('counts down using the server offset and stops at zero', () => {
    const closesAtMs = 70_000;
    const serverOffsetMs = 15_000;
    expect(formatPollTime(pollRemainingMs(closesAtMs, 45_000, serverOffsetMs))).toBe('00:10');
    expect(formatPollTime(pollRemainingMs(closesAtMs, 60_000, serverOffsetMs))).toBe('00:00');
  });

  it('rejects empty, short, overlong, and accent-insensitive duplicate options', () => {
    expect(validatePollDraft({ title: '', options: ['A', 'B'] }).title).toBeTruthy();
    expect(validatePollDraft({ title: 'Câu hỏi', options: ['A'] }).form).toBe('Cần ít nhất 2 lựa chọn.');
    expect(validatePollDraft({ title: 'Câu hỏi', options: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] }).form).toBe('Tối đa 6 lựa chọn.');
    expect(validatePollDraft({ title: 'Câu hỏi', options: ['Bác Gấu', 'bac gau'] }).options[1]).toBe('Lựa chọn bị trùng sau khi chuẩn hoá.');
  });

  it('accepts direct MP4/WebM links and rejects YouTube pages', () => {
    expect(validateDirectVideoUrl('https://media.example/live.mp4?token=abc')).toBeNull();
    expect(validateDirectVideoUrl('https://media.example/live.webm')).toBeNull();
    expect(validateDirectVideoUrl('https://youtu.be/example')).toContain('chưa hỗ trợ');
    expect(validateDirectVideoUrl('https://media.example/watch?id=1')).toContain('trỏ thẳng');
  });

  it('recognizes supported remote providers while keeping direct file validation', () => {
    expect(remoteCinemaMediaKind('https://www.youtube.com/watch?v=abc123')).toBe('YOUTUBE');
    expect(remoteCinemaMediaKind('https://youtu.be/abc123')).toBe('YOUTUBE');
    expect(remoteCinemaMediaKind('https://drive.google.com/file/d/drive123/view')).toBe('DRIVE');
    expect(validateCinemaMediaUrl('https://youtube.com/shorts/abc123')).toBeNull();
    expect(validateCinemaMediaUrl('https://drive.google.com/open?id=drive123')).toBeNull();
    expect(validateCinemaMediaUrl('https://media.example/live.mp4')).toBeNull();
    expect(validateCinemaMediaUrl('https://tiktok.com/video/123')).toContain('chưa hỗ trợ');
  });

  it('includes allowChange in the open-poll request input', () => {
    expect(buildPollOpenInput({ title: ' Câu hỏi ', subtitle: '', options: [' A ', 'B'], durationSec: 60, allowChange: true, display: 'FULL' }))
      .toEqual({ title: 'Câu hỏi', subtitle: null, options: ['A', 'B'], durationSec: 60, allowChange: true, display: 'FULL' });
  });

  it('marks only nonzero options tied for the maximum across options and Khác', () => {
    const options = (counts: number[]) => counts.map((votes, index) => ({ index: index + 1, votes }));
    expect([...pollLeadOptionIndexes(options([1, 2, 3, 4, 5, 9]), 2)]).toEqual([6]);
    expect([...pollLeadOptionIndexes(options([9, 4, 9, 1]), 2)]).toEqual([1, 3]);
    expect([...pollLeadOptionIndexes(options([0, 0, 0, 0]), 0)]).toEqual([]);
    expect([...pollLeadOptionIndexes(options([4, 5, 2]), 8)]).toEqual([]);
  });

  it('does not report loading before an empty media state is available', () => {
    expect(cinemaPageStatus(undefined, false)).toBe('CHƯA CHỌN VIDEO');
    expect(cinemaPageStatus('LOADING', false)).toBe('ĐANG TẢI');
    expect(cinemaPageStatus('READY', false)).toBe('CHƯA CHỌN VIDEO');
  });

  it('keeps Quiz load mode automatic while showing the applied L1 level in the warning pill', () => {
    expect(p3LoadScenario('bad')).toMatchObject({ level: 'bad', activeLevel: 'AUTO', appliedLevel: 'L1' });
  });
});
