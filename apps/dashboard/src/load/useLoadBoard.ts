import { useMemo } from 'react';
import type { AdminSnapshot } from '@quiz/contracts';
import { p3LoadScenario } from '../mock/p3Fixtures';
import type { LoadBoardView } from './loadTypes';

type SnapshotWithLoad = AdminSnapshot & { loadBoard?: LoadBoardView; systemLoad?: LoadBoardView };

export function useLoadBoard(snapshot: AdminSnapshot | null, fallback: LoadBoardView | null = null): LoadBoardView | null {
  return useMemo(() => {
    const params = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
    if (params.get('mock') === '1' && params.get('p3') === '5') return p3LoadScenario('bad');
    const source = snapshot as SnapshotWithLoad | null;
    return source?.loadBoard ?? source?.systemLoad ?? fallback;
  }, [fallback, snapshot]);
}
