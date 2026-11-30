export function normalizeCinemaText(value: string) {
  return value.normalize('NFC');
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
  resultKicker: 'FFA AWARDS • KẾT QUẢ GIẢ LẬP',
  resultHeading: 'KẾT QUẢ BÌNH CHỌN',
  resultQuestion: 'Bạn yêu thích phần trình diễn nào?',
  resultFooter: '1.000 phiếu hợp lệ · Khác 10%',
  endedKicker: 'FFA AWARDS',
  endedHeading: 'BUỔI CHIẾU KHÉP LẠI',
  endedThanks: 'CẢM ƠN BẠN ĐÃ ĐỒNG HÀNH',
  resultRows: [
    { name: 'Sao Băng', votes: 400, percent: 40 },
    { name: 'Mây Lạc', votes: 250, percent: 25 },
    { name: 'Gió Neon', votes: 150, percent: 15 },
    { name: 'Lửa Tím', votes: 100, percent: 10 },
  ],
  rankLabel: 'HẠNG',
});
