import { describe, expect, it } from 'vitest';
import { splitLoadProducerRanges } from '../../tools/mock_round_check';

describe('splitLoadProducerRanges', () => {
  it.each([10_000, 20_000])('chia %i người chơi thành 4 producer liên tục, không chồng lặp', (totalPlayers) => {
    const ranges = splitLoadProducerRanges(totalPlayers);
    expect(ranges).toHaveLength(4);
    expect(ranges.reduce((sum, range) => sum + range.players, 0)).toBe(totalPlayers);
    expect(ranges.map(({ playerOffset }) => playerOffset)).toEqual([
      0, totalPlayers / 4, totalPlayers / 2, totalPlayers * 3 / 4,
    ]);
    expect(ranges.every((range) => range.players === totalPlayers / 4)).toBe(true);
  });

  it('chỉ dùng 2 producer ở tải 5k và 1 ở tải nhỏ', () => {
    expect(splitLoadProducerRanges(5_000)).toHaveLength(2);
    expect(splitLoadProducerRanges(4_999)).toHaveLength(1);
  });
});
