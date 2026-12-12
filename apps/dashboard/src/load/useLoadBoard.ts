import { useEffect, useMemo, useState } from 'react';
import type { AdminSnapshot, LoadBoardSnapshot } from '@quiz/contracts';
import { apiClient } from '../api/client';
import { p3LoadScenario } from '../mock/p3Fixtures';
import { mapLoadBoardSnapshot } from './loadBoardMapper';
import type { LoadBoardView } from './loadTypes';

export function useLoadBoard(snapshot: AdminSnapshot | null, fallback: LoadBoardView | null = null): LoadBoardView | null {
  const [liveSnapshot, setLiveSnapshot] = useState<LoadBoardSnapshot | null>(null);
  useEffect(() => apiClient.subscribeLoadBoard?.(({ payload }) => setLiveSnapshot(payload)), []);

  return useMemo(() => {
    const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
    if (params.get('mock') === '1' && params.get('p3') === '5') return p3LoadScenario('bad');
    return liveSnapshot ? mapLoadBoardSnapshot(liveSnapshot) : fallback;
  }, [fallback, liveSnapshot, snapshot]);
}
