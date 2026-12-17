import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { CinemaMediaRecord } from '@quiz/contracts';
import { CinemaLibraryPanel } from './CinemaLibraryPanel';

const media: CinemaMediaRecord[] = [{
  id: 'media-1', label: 'Mở màn', fileName: 'mo-man.mp4', mimeType: 'video/mp4', sizeBytes: 1_024,
  durationMs: 5_000, videoCodec: 'H.264', audioCodec: 'AAC', warning: null, source: 'FILE',
}];

function renderPanel(playingMediaId: string | null) {
  return renderToStaticMarkup(createElement(CinemaLibraryPanel, {
    token: 'admin-secret', media, remoteJobs: [], selectedMediaId: 'media-1', playingMediaId,
    canControl: true, isLive: false, onSelect: vi.fn(), onRefresh: async () => undefined,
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
});
