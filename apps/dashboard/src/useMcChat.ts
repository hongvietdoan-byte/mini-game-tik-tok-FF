import { useCallback, useEffect, useState } from 'react';
import type { AdminSnapshot, McChatPreset, McChatQueueItem } from '@quiz/contracts';
import { ApiError, type DashboardClient } from './api/client';

export const MC_CHAT_STATUS_TEXT: Record<McChatQueueItem['status'], string> = {
  GENERATING: 'Đang tạo giọng…',
  QUEUED: 'Chờ MC rảnh',
  PLAYING: 'Đang phát',
  DONE: 'Xong',
  ERROR: 'Lỗi giọng',
  CANCELLED: 'Đã huỷ',
};

export function useMcChat(client: DashboardClient, token: string, snapshot: AdminSnapshot, initialText?: string) {
  const sessionId = snapshot.public.sessionId;
  const [text, setText] = useState(initialText ?? '');
  const [speak, setSpeak] = useState(true);
  const [presets, setPresets] = useState<McChatPreset[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    void client.getMcChatPresets(token).then(({ presets: next }) => {
      if (active) setPresets(next);
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Không tải được câu mẫu.');
    });
    return () => { active = false; };
  }, [client, token]);

  const send = useCallback(async (message = text) => {
    const value = message.trim();
    if (!value || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await client.sendMcChat(token, sessionId, { text: value, speak });
      if (message === text) setText('');
      setNotice('Đã thêm câu vào hàng chờ MC.');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : cause instanceof Error ? cause.message : 'Không gửi được câu MC.');
    } finally { setBusy(false); }
  }, [busy, client, sessionId, speak, text, token]);

  const savePreset = useCallback(async () => {
    const value = text.trim();
    if (!value || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await client.addMcChatPreset(token, value);
      setPresets(result.presets); setNotice('Đã lưu câu mẫu trên máy chủ.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lưu được câu mẫu.');
    } finally { setBusy(false); }
  }, [busy, client, text, token]);

  const removePreset = useCallback(async (preset: McChatPreset) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await client.deleteMcChatPreset(token, preset.id);
      setPresets(result.presets); setNotice('Đã xoá câu mẫu.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không xoá được câu mẫu.');
    } finally { setBusy(false); }
  }, [client, token]);

  const updateQueueItem = useCallback(async (item: McChatQueueItem, action: 'fallback' | 'cancel') => {
    setBusy(true); setError(''); setNotice('');
    try {
      if (action === 'fallback') await client.useMcChatTextFallback(token, sessionId, item.id);
      else await client.cancelMcChat(token, sessionId, item.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không cập nhật được câu MC.');
    } finally { setBusy(false); }
  }, [client, sessionId, token]);

  return { text, setText, speak, setSpeak, presets, busy, error, setError, notice, queue: snapshot.mcChatQueue ?? [], send, savePreset, removePreset, updateQueueItem };
}
