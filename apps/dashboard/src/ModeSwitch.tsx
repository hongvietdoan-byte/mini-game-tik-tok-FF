import { useEffect, useState } from 'react';
import type { AppMode } from '@quiz/contracts';
import { cinemaApi, type CinemaStateResponse } from './cinemaApi';

export function ModeSwitch({ token, enabled = true, onChanged }: { token: string; enabled?: boolean; onChanged?: (mode: AppMode) => void }) {
  const [state, setState] = useState<CinemaStateResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!enabled) {
      setState(null);
      return;
    }
    let active = true;
    const load = () => { void cinemaApi.getState().then((next) => { if (active) setState(next); }).catch(() => undefined); };
    load();
    const timer = window.setInterval(load, 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [enabled]);

  const target: AppMode = state?.appMode === 'CINEMA' ? 'QUIZ' : 'CINEMA';
  const disabledReason = state?.modeSwitchDisabledReason ?? (!token ? 'Kết nối mã quản trị để đổi chế độ.' : 'Đang tải trạng thái chế độ…');
  async function toggle() {
    if (!state || !token || state.modeSwitchDisabledReason || busy) return;
    setBusy(true);
    setMessage('');
    try {
      if (target === 'CINEMA') {
        const [poll, mc] = await Promise.all([
          cinemaApi.clearPoll(token),
          cinemaApi.setMcVisibility(token, 'MANUAL_HIDE'),
        ]);
        if (!poll.ok || !mc.ok) throw new Error(poll.message ?? mc.message ?? 'Không thể đặt lại trạng thái Cinema.');
      }
      const ack = await cinemaApi.changeMode(token, target, state.modeEpoch);
      setState((previous) => previous ? { ...previous, appMode: ack.appMode, modeEpoch: ack.modeEpoch, revision: ack.revision } : previous);
      setMessage('Đã đổi chế độ.');
      onChanged?.(ack.appMode);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể đổi chế độ.');
    } finally { setBusy(false); }
  }

  return <div className="cinema-mode-switch-wrap">
    <button
      className={`cinema-mode-switch ${state?.appMode === 'CINEMA' ? 'is-cinema' : ''}`}
      type="button" role="switch" aria-checked={state?.appMode === 'CINEMA'} aria-label="Đổi giữa Quiz và Cinema"
      title={state?.modeSwitchDisabledReason ?? disabledReason}
      disabled={!state || !token || Boolean(state.modeSwitchDisabledReason) || busy}
      onClick={() => void toggle()}
    >
      <span>QUIZ</span><i aria-hidden="true"/><span>CINEMA</span>
    </button>
    {state?.modeSwitchDisabledReason && <span className="cinema-mode-lock" role="status">{state.modeSwitchDisabledReason}</span>}
    {message && <span className="sr-only" role="status">{message}</span>}
  </div>;
}
