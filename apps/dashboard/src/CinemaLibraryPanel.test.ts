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
  id: 'youtube-1', label: 'Trailer', kind: 'YOUTUBE', usage: 'PLAYBACK', remoteId: 'abc123', fileName: null, mimeType: null, sizeBytes: 0,
  durationMs: null, videoCodec: null, audioCodec: null, warning: null, source: 'LINK',
};

function renderPanel(playingMediaId: string | null, backgroundMediaId: string | null = null, items = media) {
  return renderToStaticMarkup(createElement(CinemaLibraryPanel, {
    token: 'admin-secret', media: items, remoteJobs: [], selectedMediaId: items[0]?.id ?? null, playingMediaId, backgroundMediaId,
    canControl: true, isLive: false, onSelect: vi.fn(), onRefresh: async () => undefined,
    onSetBackground: vi.fn(),
    onToast: vi.fn(), onRequestConfirm: vi.fn(), onActiveJobCount: vi.fn(),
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

  it('shows the coordinated 10 GB file-size limit', () => {
    expect(renderPanel(null)).toContain('tối đa 10 GB');
  });

  it('offers a looping background action and labels the active background', () => {
    expect(renderPanel(null)).toContain('Chỉ video đã có trên máy mới đặt làm nền');
    expect(renderPanel(null)).toContain('khuyến nghị video nền ≤720p');
    expect(renderPanel(null)).toContain('aria-label="Đặt Mở màn làm video nền"');
    expect(renderPanel(null, 'media-1')).toContain('aria-label="Bỏ video nền Mở màn"');
    expect(renderPanel(null, 'media-1')).toContain('>Bỏ nền</button>');
  });

  it('labels remote sources, warns that they need a network, and blocks them as backgrounds', () => {
    const html = renderPanel(null, null, [youtube]);
    expect(html).toContain('YouTube');
    expect(html).toContain('Phát trực tiếp, cần mạng ổn định.');
    expect(html).toContain('Chỉ video local mới dùng làm nền.');
    expect(html).toContain('aria-label="Đặt Trailer làm video nền"');
  });
});
