import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { CinemaMediaRecord } from '@quiz/contracts';
import { CinemaLibraryPanel } from './CinemaLibraryPanel';

const media: CinemaMediaRecord[] = [{
  id: 'media-1', label: 'Mở màn', kind: 'LOCAL', usage: 'PLAYBACK', remoteId: null, fileName: 'mo-man.mp4', mimeType: 'video/mp4', sizeBytes: 1_024,
  durationMs: 5_000, videoCodec: 'H.264', audioCodec: 'AAC', warning: null, source: 'FILE',
}];
const youtube: CinemaMediaRecord = {
  id: 'youtube-1', label: 'Trailer', kind: 'YOUTUBE', usage: 'PLAYBACK', remoteId: 'abc123', isLive: false, fileName: null, mimeType: null, sizeBytes: 0,
  durationMs: null, videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
};
const background: CinemaMediaRecord = {
  id: 'background-1', label: 'Phòng chờ', kind: 'LOCAL', usage: 'BACKGROUND', remoteId: null, fileName: 'cho.mp4', mimeType: 'video/mp4', sizeBytes: 2_048,
  durationMs: 8_000, videoCodec: 'H.264', audioCodec: null, warning: null, source: 'FILE',
};

function renderPanel(playingMediaId: string | null, backgroundMediaId: string | null = null, items = media, videoProbeStatuses: Record<string, 'playable' | 'unplayable' | 'unknown' | 'checking'> = {}) {
  return renderToStaticMarkup(createElement(CinemaLibraryPanel, {
    token: 'admin-secret', media: items, remoteJobs: [], selectedMediaId: items[0]?.id ?? null, playingMediaId, backgroundMediaId,
    canControl: true, isLive: false, onSelect: vi.fn(), onRefresh: async () => undefined,
    onSetBackground: vi.fn(),
    onToast: vi.fn(), onRequestConfirm: vi.fn(), onActiveJobCount: vi.fn(), videoProbeStatuses,
  }));
}

describe('CinemaLibraryPanel', () => {
  it('offers a delete action for library videos and locks the currently playing item', () => {
    const locked = renderPanel('media-1');
    expect(locked).toContain('aria-label="Xoá video Mở màn"');
    expect(locked).toContain('title="Không thể xoá video đang phát."');
    expect(locked).toContain('disabled=""');
    expect(renderPanel(null)).toContain('aria-label="Xoá video Mở màn"');
  });

  it('uses disk space for local file limits and keeps 10 GB guidance for downloaded links', () => {
    const html = renderPanel(null);
    expect(html).toContain('MP4 / WebM · tối đa theo dung lượng ổ trống.');
    expect(html).toContain('Link .mp4 / .webm được tải về máy trước khi phát · tối đa 10 GB.');
    const playback = html.split('data-testid="cinema-playback-library"')[1]?.split('</section>')[0] ?? '';
    const localUpload = playback.split('class="cinema-p3-file-row">')[1]?.split('</div>')[0] ?? '';
    expect(localUpload).toContain('MP4 / WebM · tối đa theo dung lượng ổ trống.');
    expect(localUpload).not.toContain('10 GB');
  });

  it('separates playback and background rows and only counts playback media', () => {
    const html = renderPanel(null, null, [...media, background]);
    const playback = html.split('data-testid="cinema-playback-library"')[1]?.split('</section>')[0] ?? '';
    const backgroundLibrary = html.split('data-testid="cinema-background-library"')[1]?.split('</section>')[0] ?? '';

    expect(html).toContain('>1 VIDEO</span>');
    expect(html).toContain('<span class="eyebrow">THƯ VIỆN</span><h2 class="cinema-p3-library-title">Video phát</h2>');
    expect(playback).not.toContain('Video phát</h3>');
    expect(playback).toContain('data-usage="PLAYBACK"');
    expect(playback).not.toContain('Mở làm video nền');
    expect(playback).not.toContain('Dùng làm nền');
    expect(backgroundLibrary).toContain('<h3 class="cinema-p3-library-title">Video nền</h3>');
    expect(backgroundLibrary).toContain('data-usage="BACKGROUND"');
    expect(backgroundLibrary).not.toContain('Chưa có video nền');
    expect(backgroundLibrary).toContain('aria-label="Dùng Phòng chờ làm video nền"');
    expect(backgroundLibrary).toContain('>Dùng làm nền</button>');
  });

  it('shows the image fallback when no background media exists', () => {
    expect(renderPanel(null)).toContain('Chưa có video nền · màn chiếu dùng ảnh sảnh');
  });

  it('labels the selected background and offers removing it', () => {
    const html = renderPanel(null, 'background-1', [...media, background]);
    const backgroundLibrary = html.split('data-testid="cinema-background-library"')[1]?.split('</section>')[0] ?? '';

    expect(backgroundLibrary).toContain('ĐANG DÙNG');
    expect(backgroundLibrary).toContain('aria-label="Bỏ video nền Phòng chờ"');
    expect(backgroundLibrary).toContain('>Bỏ nền</button>');
    expect(backgroundLibrary).toContain('aria-label="Xoá video nền Phòng chờ"');
  });

  it('shows a failed playback warning in the video row and keeps main playback controls available', () => {
    const html = renderPanel(null, null, media, { 'media-1': 'unplayable' });

    expect(html).toContain('data-video-probe-status="unplayable"');
    expect(html).toContain('Trình duyệt không phát được video này. Hãy xuất lại H.264.');
    expect(html).toContain('>Đang chọn</button>');
  });

  it('shows the unknown result without disabling local video actions', () => {
    const html = renderPanel(null, null, media, { 'media-1': 'unknown' });

    expect(html).toContain('Chưa rõ khả năng phát video này. Bạn vẫn có thể tiếp tục.');
    expect(html).toContain('>Đang chọn</button>');
  });

  it('marks a failed current background red but keeps the remove-background button enabled', () => {
    const html = renderPanel(null, 'background-1', [...media, background], { 'background-1': 'unplayable' });
    const backgroundLibrary = html.split('data-testid="cinema-background-library"')[1]?.split('</section>')[0] ?? '';

    expect(backgroundLibrary).toContain('KHÔNG PHÁT ĐƯỢC');
    expect(backgroundLibrary).toContain('Video nền không phát được');
    expect(backgroundLibrary).toContain('>Bỏ nền</button>');
    expect(backgroundLibrary).not.toContain('disabled=""');
  });

  it('labels remote sources, warns that they need a network, and blocks them as backgrounds', () => {
    const html = renderPanel(null, null, [youtube]);
    expect(html).toContain('YouTube');
    expect(html).toContain('Phát trực tiếp, cần mạng ổn định.');
    const playback = html.split('data-testid="cinema-playback-library"')[1]?.split('</section>')[0] ?? '';
    expect(playback).toContain('data-usage="PLAYBACK"');
    expect(playback).not.toContain('Dùng làm nền');
  });
});
