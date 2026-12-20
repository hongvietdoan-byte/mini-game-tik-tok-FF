import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CinemaPoll } from '@quiz/contracts';
import { CinemaPollPanel } from './CinemaPollPanel';

describe('CinemaPollPanel', () => {
  it('shows result option numbers from one and keeps Khác as a dash', () => {
    const poll: CinemaPoll = {
      state: 'RESULT', questionId: 'c-0857-numbering', title: 'Câu hỏi',
      options: [
        { index: 0, label: 'Đỏ', votes: 12, percent: 60 },
        { index: 1, label: 'Xanh', votes: 8, percent: 40 },
      ],
      validVotes: 20, otherCount: 1, otherPercent: 5, closedAtMs: 1,
    };
    const html = renderToStaticMarkup(createElement(CinemaPollPanel, {
      token: '', poll, serverTimeMs: 1, loadView: null,
      canControl: false, onRefresh: async () => undefined, onRequestConfirm: () => undefined,
    }));
    expect(html).toContain('<span>1</span>');
    expect(html).toContain('<span>2</span>');
    expect(html).toContain('<span>–</span>');
  });
});
