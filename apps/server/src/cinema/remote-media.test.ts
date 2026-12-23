import { describe, expect, it } from 'vitest';
import { parseCinemaRemoteUrl } from './remote-media';

describe('remote Cinema URL recognition', () => {
  it.each([
    'https://www.youtube.com/watch?v=abcdefghijk',
    'https://youtu.be/abcdefghijk',
    'https://youtube.com/shorts/abcdefghijk',
    'https://www.youtube-nocookie.com/embed/abcdefghijk',
  ])('extracts a YouTube ID without retaining the URL: %s', (url) => {
    expect(parseCinemaRemoteUrl(url)).toEqual({ kind: 'YOUTUBE', remoteId: 'abcdefghijk', isLive: false });
  });

  it('recognizes a live route without retaining its URL', () => {
    expect(parseCinemaRemoteUrl('https://www.youtube.com/live/abcdefghijk?feature=share'))
      .toEqual({ kind: 'YOUTUBE', remoteId: 'abcdefghijk', isLive: true });
  });

  it.each([
    'https://drive.google.com/file/d/file_id-012345/view?usp=sharing',
    'https://drive.google.com/open?id=file_id-012345',
    'https://drive.google.com/uc?export=download&id=file_id-012345',
  ])('recognizes Google Drive file URLs: %s', (url) => {
    expect(parseCinemaRemoteUrl(url)).toEqual({ kind: 'DRIVE', remoteId: 'file_id-012345', isLive: false });
  });

  it('rejects Drive folders, malformed IDs, and unrelated providers with stable codes', () => {
    expect(() => parseCinemaRemoteUrl('https://drive.google.com/drive/folders/file_id-012345'))
      .toThrowError(expect.objectContaining({ code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED' }));
    expect(() => parseCinemaRemoteUrl('https://youtube.com/watch?v=short'))
      .toThrowError(expect.objectContaining({ code: 'CINEMA_REMOTE_URL_INVALID' }));
    expect(() => parseCinemaRemoteUrl('https://example.org/video.mp4'))
      .toThrowError(expect.objectContaining({ code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED' }));
    expect(() => parseCinemaRemoteUrl('http://youtube.com/watch?v=abcdefghijk'))
      .toThrowError(expect.objectContaining({ code: 'CINEMA_REMOTE_URL_INVALID' }));
  });
});
