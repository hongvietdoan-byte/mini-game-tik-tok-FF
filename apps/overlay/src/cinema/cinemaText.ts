export function normalizeCinemaText(value: string) {
  return value.normalize('NFC');
}

export function calculateCinemaResult(rows: readonly { name: string; votes: number }[], otherVotes: number) {
  const safeVotes = rows.map((row) => Math.max(0, Math.floor(Number.isFinite(row.votes) ? row.votes : 0)));
  const other = Math.max(0, Math.floor(Number.isFinite(otherVotes) ? otherVotes : 0));
  const total = safeVotes.reduce((sum, votes) => sum + votes, other);
  const top = safeVotes[0] ?? 0;
  return {
    total,
    other,
    rows: rows.map((row, index) => {
      const votes = safeVotes[index] ?? 0;
      return { ...row, votes, percent: total > 0 ? Math.round(votes / total * 100) : 0, barPercent: top > 0 ? Math.min(100, votes / top * 100) : 0 };
    }),
    footer: `${total.toLocaleString('vi-VN')} phiếu hợp lệ • Khác: ${other.toLocaleString('vi-VN')} (${total > 0 ? Math.round(other / total * 100) : 0}%)`,
  };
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
  idleSubheading: 'Ngồi vào ghế và bình luận để có tên trên rạp',
  resultKicker: 'FFA AWARDS • KẾT QUẢ GIẢ LẬP',
  resultHeading: 'KẾT QUẢ BÌNH CHỌN',
  resultQuestion: 'Bạn là fan của KOL nào?',
  resultFooter: '1.000 phiếu hợp lệ • Khác: 100 (10%)',
  resultOtherVotes: 100,
  pollHeading: 'CÂU HỎI BÌNH CHỌN',
  pollQuestion: 'Bạn là fan của KOL nào?',
  pollSubheading: 'Bình luận tên KOL bạn yêu thích',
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
