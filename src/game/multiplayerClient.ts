import type { ClientMessage, ServerMessage } from '../shared/protocol';

export type ConnectionStatus = 'DISCONNECTED' | 'CONNECTING' | 'CONNECTED';

export class MultiplayerSocketClient {
  private ws: WebSocket | null = null;
  private status: ConnectionStatus = 'DISCONNECTED';
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private reconnectAttempts = 0;
  private shouldStayConnected = false;

  private activeRoomCode: string | null = null;
  private activePlayerToken: string | null = null;

  private listeners = new Set<(msg: ServerMessage) => void>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();

  subscribe(onMsg: (msg: ServerMessage) => void): () => void {
    this.listeners.add(onMsg);
    return () => this.listeners.delete(onMsg);
  }

  subscribeStatus(onStatus: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(onStatus);
    onStatus(this.status);
    return () => this.statusListeners.delete(onStatus);
  }

  setRoomCredentials(roomCode: string | null, playerToken: string | null) {
    this.activeRoomCode = roomCode;
    this.activePlayerToken = playerToken;
  }

  private setStatus(next: ConnectionStatus) {
    if (this.status === next) return;
    this.status = next;
    for (const cb of this.statusListeners) {
      cb(next);
    }
  }

  connect() {
    this.shouldStayConnected = true;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.clearTimers();
    this.setStatus('CONNECTING');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.setStatus('CONNECTED');

        if (this.activeRoomCode && this.activePlayerToken) {
          this.send({
            type: 'reconnect_room',
            roomCode: this.activeRoomCode,
            playerToken: this.activePlayerToken,
          });
        }

        this.pingTimer = window.setInterval(() => {
          this.send({ type: 'ping' });
        }, 15000);
      };

      ws.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        try {
          const msg = JSON.parse(event.data) as ServerMessage;
          for (const cb of this.listeners) {
            cb(msg);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.clearPing();
        this.setStatus('DISCONNECTED');
        if (this.shouldStayConnected) {
          const delay = Math.min(5000, 900 * Math.pow(1.6, this.reconnectAttempts));
          this.reconnectAttempts += 1;
          this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      this.setStatus('DISCONNECTED');
    }
  }

  disconnect() {
    this.shouldStayConnected = false;
    this.activeRoomCode = null;
    this.activePlayerToken = null;
    this.clearTimers();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus('DISCONNECTED');
  }

  send(msg: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  private clearPing() {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private clearTimers() {
    this.clearPing();
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}
