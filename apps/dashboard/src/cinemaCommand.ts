export type RevisionAck = { ok: boolean; code?: string; message?: string };

/** Retry one rejected media command after refreshing a stale shared revision. */
export async function sendWithSingleStaleRevisionRetry<
  Ack extends RevisionAck,
  State extends { revision: number },
>(
  initialRevision: number,
  send: (revision: number) => Promise<Ack>,
  refresh: () => Promise<State>,
  applyFreshState: (state: State) => void,
  isStaleError: (error: unknown) => boolean,
): Promise<Ack> {
  let revision = initialRevision;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    let ack: Ack;
    try {
      ack = await send(revision);
    } catch (error) {
      if (attempt === 0 && isStaleError(error)) {
        const fresh = await refresh();
        applyFreshState(fresh);
        revision = fresh.revision;
        continue;
      }
      throw error;
    }

    if (ack.code === 'STALE_REVISION') {
      if (attempt === 1) {
        throw new Error(ack.message ?? 'Trạng thái Cinema vừa thay đổi. Hãy thử lại.');
      }
      const fresh = await refresh();
      applyFreshState(fresh);
      revision = fresh.revision;
      continue;
    }
    return ack;
  }

  throw new Error('Không thể gửi lệnh Cinema.');
}
