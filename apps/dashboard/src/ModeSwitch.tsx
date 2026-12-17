import { useEffect, useState } from 'react';
import type { AppMode } from '@quiz/contracts';
import { cinemaApi, type CinemaStateResponse } from './cinemaApi';
import { CinemaConfirmDialog } from './CinemaConfirmDialog';

export function ModeSwitch({ token, enabled = true, onChanged }: { token: string; enabled?: boolean; onChanged?: (mode: AppMode) => void }) {
  const [state, setState] = useState<CinemaStateResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [confirmTarget, setConfirmTarget] = useState<AppMode | null>(null);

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
  async function changeMode(nextMode: AppMode) {
    if (!state || !token || state.modeSwitchDisabledReason || busy) return;
    setBusy(true);
    setMessage('');
    try {
      if (nextMode === 'CINEMA') {
        const [poll, mc] = await Promise.all([
          cinemaApi.clearPoll(token),
          cinemaApi.setMcVisibility(token, 'MANUAL_HIDE'),
        ]);
        if (!poll.ok || !mc.ok) throw new Error(poll.message ?? mc.message ?? 'Không thể đặt lại trạng thái Cinema.');
      }
      const ack = await cinemaApi.changeMode(token, nextMode, state.modeEpoch);
      try {
        setState(await cinemaApi.getState());
      } catch {
        setState((previous) => previous ? { ...previous, appMode: ack.appMode, modeEpoch: ack.modeEpoch, revision: ack.revision } : previous);
      }
      setMessage('Đã đổi chế độ.');
      onChanged?.(ack.appMode);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể đổi chế độ.');
    } finally { setBusy(false); }
  }

  function toggle() {
    if (!state || !token || state.modeSwitchDisabledReason || busy) return;
    const liveContent = state.cinema.media.state === 'PLAYING' || state.cinema.poll.state === 'OPEN';
    if (liveContent) { setConfirmTarget(target); return; }
    void changeMode(target);
  }

  return <div className="cinema-mode-switch-wrap">
    <button
      className={`cinema-mode-switch ${state?.appMode === 'CINEMA' ? 'is-cinema' : ''}`}
      type="button" role="switch" aria-checked={state?.appMode === 'CINEMA'} aria-label="Đổi giữa Quiz và Cinema"
      title={state ? state.modeSwitchDisabledReason ?? 'Đổi giữa Quiz và Cinema' : disabledReason}
      disabled={!state || !token || Boolean(state.modeSwitchDisabledReason) || busy}
      onClick={toggle}
    >
      <span>QUIZ</span><i aria-hidden="true"/><span>CINEMA</span>
    </button>
    {state?.modeSwitchDisabledReason && <span className="cinema-mode-lock" role="status">{state.modeSwitchDisabledReason}</span>}
    {message && <span className="sr-only" role="status">{message}</span>}
    {confirmTarget && <CinemaConfirmDialog
      body="Đổi chế độ sẽ đóng bình chọn và tạm dừng video."
      onCancel={() => setConfirmTarget(null)}
      onContinue={() => { const nextMode = confirmTarget; setConfirmTarget(null); void changeMode(nextMode); }}
    />}
  </div>;
}
