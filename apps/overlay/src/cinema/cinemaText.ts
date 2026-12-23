import type { CinemaPoll } from '@quiz/contracts';

export function normalizeCinemaText(value: string) {
  return value.normalize('NFC');
}

export function calculateCinemaResult(rows: readonly { name: string; votes: number }[], otherVotes: number) {
  const safeVotes = rows.map((row) => Math.max(0, Math.floor(Number.isFinite(row.votes) ? row.votes : 0)));
  const other = Math.max(0, Math.floor(Number.isFinite(otherVotes) ? otherVotes : 0));
  const total = safeVotes.reduce((sum, votes) => sum + votes, other);
  const top = Math.max(0, ...safeVotes);
  return {
    total,
    other,
    rows: rows.map((row, index) => {
      const votes = safeVotes[index] ?? 0;
      return { ...row, votes, percent: total > 0 ? Math.round(votes / total * 100) : 0, barPercent: top > 0 ? votes / top * 100 : 0 };
    }).sort((left, right) => right.votes - left.votes),
    footer: `${total.toLocaleString('vi-VN')} người bình chọn · Khác ${other.toLocaleString('vi-VN')} (${total > 0 ? Math.round(other / total * 100) : 0}%)`,
  };
}

/** Thanh gọn trên MV: đang mở giữ số thứ tự để người xem gõ; đã đóng thì xếp hạng theo phiếu. */
export function compactCinemaPollOptions(poll: CinemaPoll) {
  if (poll.state === 'IDLE') return [];
  const rows = poll.state === 'OPEN'
    ? poll.options.map((option) => {
      const tally = poll.tally?.options.find((item) => item.index === option.index);
      return { index: option.index, label: option.label, votes: tally?.votes ?? 0, percent: tally?.percent ?? 0 };
    })
    : [...poll.options].sort((left, right) => right.votes - left.votes);
  const top = Math.max(0, ...rows.map((row) => row.votes));
  return rows.map((row, position) => ({
    index: row.index, label: row.label, votes: row.votes, percent: row.percent, badge: position + 1, lead: top > 0 && row.votes === top,
  }));
}

export function normalizeCinemaThemeStrings<T extends {
  cinemaTokens?: Record<string, string>;
  cinemaAssets?: Record<string, string>;
}>(theme: T): T {
  return {
    ...theme,
    ...(theme.cinemaTokens ? { cinemaTokens: Object.fromEntries(Object.entries(theme.cinemaTokens).map(([key, value]) => [key, normalizeCinemaText(value)])) } : {}),
    ...(theme.cinemaAssets ? { cinemaAssets: Object.fromEntries(Object.entries(theme.cinemaAssets).map(([key, value]) => [key, normalizeCinemaText(value)])) } : {}),
  };
}

export const CINEMA_COPY = Object.freeze({
  audienceLabel: 'Khán giả giả lập',
  videoLabel: 'Video đang chiếu',
  audioUnlock: 'Bật âm thanh màn chiếu',
  waitingRetry: 'ĐANG CHUẨN BỊ LẠI MÀN CHIẾU',
  scheduled: 'SẮP BẮT ĐẦU',
  waiting: 'SÂN KHẤU ĐANG CHỜ',
  idleHeading: 'CHƯƠNG TRÌNH SẮP BẮT ĐẦU',
  idleSubheading: 'Thả tim để có ghế và hiện tên trên rạp',
  resultKicker: 'FFA AWARDS • KẾT QUẢ GIẢ LẬP',
  resultHeading: 'KẾT QUẢ BÌNH CHỌN',
  resultQuestion: 'Bạn là fan của KOL nào?',
  resultFooter: '1.000 người bình chọn · Khác 100 (10%)',
  resultOtherVotes: 100,
  pollHeading: 'CÂU HỎI BÌNH CHỌN',
  pollQuestion: 'Bạn là fan của KOL nào?',
  pollSubheading: 'Bình luận số thứ tự hoặc tên',
  pollTimer: '01:00',
  endedKicker: 'FFA AWARDS',
  endedHeading: 'BUỔI CHIẾU KHÉP LẠI',
  endedThanks: 'CẢM ƠN BẠN ĐÃ ĐỒNG HÀNH',
  resultRows: [
    { name: 'AS Mobile', votes: 400, percent: 40 },
    { name: 'Bác Gấu', votes: 250, percent: 25 },
    { name: 'Cô Ngân', votes: 150, percent: 15 },
    { name: 'Gao Bạc', votes: 100, percent: 10 },
  ],
  rankLabel: 'HẠNG',
});
