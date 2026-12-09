/** Revision guard for WebSocket updates. HTTP polling is an explicit fallback
 * and must not share this guard because the server process can restart at 0. */
export class CinemaPushRevisionGate {
  private latestRevision = -1;
  private hasConnectionState = false;
  private socketConnected = false;

  updateSocketConnection(connected: boolean): boolean {
    const reconnected = this.hasConnectionState && !this.socketConnected && connected;
    if (reconnected) this.latestRevision = -1;
    this.socketConnected = connected;
    this.hasConnectionState = true;
    return reconnected;
  }

  reset(): void {
    this.latestRevision = -1;
    this.hasConnectionState = false;
    this.socketConnected = false;
  }

  acceptPush(revision: number): boolean {
    if (!Number.isSafeInteger(revision) || revision < this.latestRevision) return false;
    this.latestRevision = revision;
    return true;
  }
}

export function shouldAcceptCinemaHttpPoll(active: boolean, revision: number): boolean {
  return active && Number.isSafeInteger(revision);
}
