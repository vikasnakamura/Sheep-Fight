import crypto from 'node:crypto';
import type { WebSocket } from 'ws';
import {
  castPower,
  createSimulation,
  LANE_COUNT,
  POWER_ORDER,
  spawnSheep,
  stepSimulation,
  swapSheepQueue,
  triggerStampede,
} from '../src/game/engine.ts';
import type { PowerKind, SimulationState, Team } from '../src/game/types.ts';
import {
  EMOTE_LIST,
  type ClientMessage,
  type EmoteId,
  type RoomPlayerInfo,
  type RoomStatus,
  type ServerMessage,
} from '../src/shared/protocol.ts';

interface ClientSession {
  id: string;
  ws: WebSocket;
  name: string;
  roomCode: string | null;
  team: Team | null;
  token: string;
  msgCount: number;
  msgWindowStart: number;
}

interface RoomSlot {
  token: string;
  name: string;
  team: Team;
  sessionId: string | null;
  connected: boolean;
  disconnectedAt: number | null;
}

interface GameRoom {
  code: string;
  status: RoomStatus;
  sim: SimulationState;
  p1: RoomSlot;
  p2: RoomSlot | null;
  countdownRemaining: number;
  rematchVotes: Set<Team>;
  createdAt: number;
  lastActivityAt: number;
}

const MAX_ROOMS = 250;
const TICK_INTERVAL_MS = 50; // 20Hz authoritative simulation tick
const RECONNECT_GRACE_MS = 18000;
const IDLE_ROOM_TTL_MS = 10 * 60 * 1000;
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function sanitizeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Shepherd';
  const cleaned = raw
    .replace(/[<>&"'`\\/\x00-\x1F\x7F]/g, '')
    .trim()
    .slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'Shepherd';
}

function sanitizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 4 || cleaned.length > 8) return null;
  return cleaned;
}

function isValidPower(kind: unknown): kind is PowerKind {
  return typeof kind === 'string' && (POWER_ORDER as string[]).includes(kind);
}

function isValidEmote(id: unknown): id is EmoteId {
  return typeof id === 'string' && EMOTE_LIST.some((e) => e.id === id);
}

function generateCode(existing: Map<string, GameRoom>): string {
  for (let attempt = 0; attempt < 24; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_ALPHABET[crypto.randomInt(ROOM_ALPHABET.length)];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function tokensEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export class MultiplayerRoomManager {
  private sessions = new Map<string, ClientSession>();
  private rooms = new Map<string, GameRoom>();
  private quickQueue: string[] = [];
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private statsTimer: ReturnType<typeof setInterval> | null = null;
  private lastTickMs = Date.now();

  start() {
    if (this.tickTimer) return;
    this.lastTickMs = Date.now();
    this.tickTimer = setInterval(() => this.tickRooms(), TICK_INTERVAL_MS);
    this.statsTimer = setInterval(() => this.broadcastStats(), 4000);
  }

  stop() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.statsTimer) {
      clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
  }

  getPublicStats() {
    let activeMatches = 0;
    for (const room of this.rooms.values()) {
      if (room.status === 'PLAYING' || room.status === 'COUNTDOWN') {
        activeMatches += 1;
      }
    }
    return {
      onlineCount: this.sessions.size,
      activeMatches,
      queueCount: this.quickQueue.length,
    };
  }

  handleConnection(ws: WebSocket) {
    const id = crypto.randomBytes(12).toString('hex');
    const session: ClientSession = {
      id,
      ws,
      name: 'Shepherd',
      roomCode: null,
      team: null,
      token: crypto.randomBytes(16).toString('hex'),
      msgCount: 0,
      msgWindowStart: Date.now(),
    };
    this.sessions.set(id, session);

    const stats = this.getPublicStats();
    this.send(ws, { type: 'welcome', ...stats });
    this.broadcastStats();

    ws.on('message', (raw) => {
      const now = Date.now();
      if (now - session.msgWindowStart > 1000) {
        session.msgWindowStart = now;
        session.msgCount = 0;
      }
      session.msgCount += 1;
      if (session.msgCount > 40) {
        this.send(ws, { type: 'error', message: 'Too many actions. Slow down slightly.' });
        return;
      }

      let parsed: ClientMessage;
      try {
        const text = typeof raw === 'string' ? raw : raw.toString('utf8');
        if (text.length > 4096) return;
        parsed = JSON.parse(text) as ClientMessage;
      } catch {
        return;
      }

      if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
        return;
      }
      this.handleMessage(session, parsed);
    });

    ws.on('close', () => {
      this.handleDisconnect(session);
    });

    ws.on('error', () => {
      this.handleDisconnect(session);
    });
  }

  private send(ws: WebSocket, msg: ServerMessage) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
    }
  }

  private broadcastStats() {
    const stats = this.getPublicStats();
    const payload = JSON.stringify({ type: 'stats', ...stats } satisfies ServerMessage);
    for (const s of this.sessions.values()) {
      if (s.ws.readyState === 1) {
        s.ws.send(payload);
      }
    }
  }

  private getRoomPlayers(room: GameRoom): RoomPlayerInfo[] {
    const list: RoomPlayerInfo[] = [
      { team: 'P1', name: room.p1.name, connected: room.p1.connected },
    ];
    if (room.p2) {
      list.push({ team: 'P2', name: room.p2.name, connected: room.p2.connected });
    }
    return list;
  }

  private broadcastToRoom(room: GameRoom, msg: ServerMessage) {
    const payload = JSON.stringify(msg);
    const slots = [room.p1, room.p2];
    for (const slot of slots) {
      if (!slot?.sessionId) continue;
      const sess = this.sessions.get(slot.sessionId);
      if (sess && sess.ws.readyState === 1) {
        sess.ws.send(payload);
      }
    }
  }

  private removeFromQueue(sessionId: string) {
    const idx = this.quickQueue.indexOf(sessionId);
    if (idx !== -1) {
      this.quickQueue.splice(idx, 1);
    }
  }

  private handleMessage(session: ClientSession, msg: ClientMessage) {
    switch (msg.type) {
      case 'ping': {
        this.send(session.ws, { type: 'pong' });
        break;
      }

      case 'quick_match': {
        session.name = sanitizeName(msg.playerName);
        this.leaveCurrentRoom(session, true);
        this.removeFromQueue(session.id);

        // Try pairing with waiting player
        while (this.quickQueue.length > 0) {
          const waitingId = this.quickQueue.shift()!;
          const peer = this.sessions.get(waitingId);
          if (!peer || peer.ws.readyState !== 1 || peer.roomCode !== null || peer.id === session.id) {
            continue;
          }
          this.createAndStartMatchedRoom(peer, session);
          this.broadcastStats();
          return;
        }

        this.quickQueue.push(session.id);
        this.send(session.ws, { type: 'queue_joined', position: this.quickQueue.length });
        this.broadcastStats();
        break;
      }

      case 'cancel_queue': {
        this.removeFromQueue(session.id);
        this.send(session.ws, { type: 'queue_cancelled' });
        this.broadcastStats();
        break;
      }

      case 'create_room': {
        if (this.rooms.size >= MAX_ROOMS) {
          this.send(session.ws, { type: 'error', message: 'Server rooms are full. Try again shortly.' });
          return;
        }
        session.name = sanitizeName(msg.playerName);
        this.leaveCurrentRoom(session, true);
        this.removeFromQueue(session.id);

        const code = generateCode(this.rooms);
        const token = crypto.randomBytes(16).toString('hex');
        session.token = token;
        session.roomCode = code;
        session.team = 'P1';

        const room: GameRoom = {
          code,
          status: 'WAITING',
          sim: createSimulation('ONLINE', 'NORMAL'),
          p1: {
            token,
            name: session.name,
            team: 'P1',
            sessionId: session.id,
            connected: true,
            disconnectedAt: null,
          },
          p2: null,
          countdownRemaining: 3,
          rematchVotes: new Set(),
          createdAt: Date.now(),
          lastActivityAt: Date.now(),
        };
        this.rooms.set(code, room);

        this.send(session.ws, {
          type: 'room_created',
          roomCode: code,
          team: 'P1',
          playerToken: token,
          players: this.getRoomPlayers(room),
        });
        this.broadcastStats();
        break;
      }

      case 'join_room': {
        const code = sanitizeRoomCode(msg.roomCode);
        if (!code) {
          this.send(session.ws, { type: 'error', message: 'Enter a valid 6-character room code.' });
          return;
        }
        const room = this.rooms.get(code);
        if (!room) {
          this.send(session.ws, { type: 'error', message: `Room ${code} was not found.` });
          return;
        }
        if (room.p2 !== null) {
          this.send(session.ws, { type: 'error', message: `Room ${code} already has 2 players.` });
          return;
        }

        session.name = sanitizeName(msg.playerName);
        this.leaveCurrentRoom(session, true);
        this.removeFromQueue(session.id);

        const token = crypto.randomBytes(16).toString('hex');
        session.token = token;
        session.roomCode = code;
        session.team = 'P2';

        room.p2 = {
          token,
          name: session.name,
          team: 'P2',
          sessionId: session.id,
          connected: true,
          disconnectedAt: null,
        };
        room.sim = createSimulation('ONLINE', 'NORMAL');
        room.status = 'COUNTDOWN';
        room.countdownRemaining = 3;
        room.rematchVotes.clear();
        room.lastActivityAt = Date.now();

        const players = this.getRoomPlayers(room);
        this.send(session.ws, {
          type: 'room_joined',
          roomCode: code,
          team: 'P2',
          playerToken: token,
          players,
          status: room.status,
        });

        this.broadcastToRoom(room, {
          type: 'match_countdown',
          roomCode: code,
          secondsLeft: 3,
          players,
        });
        this.broadcastStats();
        break;
      }

      case 'reconnect_room': {
        const code = sanitizeRoomCode(msg.roomCode);
        if (!code || typeof msg.playerToken !== 'string') return;
        const room = this.rooms.get(code);
        if (!room) {
          this.send(session.ws, { type: 'error', message: 'Match room expired.' });
          return;
        }
        const slot =
          tokensEqual(room.p1.token, msg.playerToken)
            ? room.p1
            : room.p2 && tokensEqual(room.p2.token, msg.playerToken)
              ? room.p2
              : null;
        if (!slot) {
          this.send(session.ws, { type: 'error', message: 'Invalid reconnect token.' });
          return;
        }

        if (session.roomCode && session.roomCode !== code) {
          this.leaveCurrentRoom(session, true);
        }

        slot.sessionId = session.id;
        slot.connected = true;
        slot.disconnectedAt = null;
        session.roomCode = code;
        session.team = slot.team;
        session.token = slot.token;
        session.name = slot.name;
        room.lastActivityAt = Date.now();

        const players = this.getRoomPlayers(room);
        this.send(session.ws, {
          type: 'room_joined',
          roomCode: code,
          team: slot.team,
          playerToken: slot.token,
          players,
          status: room.status,
        });
        this.send(session.ws, {
          type: 'state_sync',
          roomCode: code,
          sim: room.sim,
          players,
          status: room.status,
          rematchVotes: Array.from(room.rematchVotes),
        });
        this.broadcastToRoom(room, {
          type: 'opponent_status',
          connected: true,
          message: `${slot.name} reconnected!`,
        });
        break;
      }

      case 'leave_room': {
        this.removeFromQueue(session.id);
        this.leaveCurrentRoom(session, true);
        this.broadcastStats();
        break;
      }

      case 'spawn_sheep': {
        if (!session.roomCode || !session.team) return;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.status !== 'PLAYING') return;
        if (typeof msg.lane !== 'number' || !Number.isInteger(msg.lane)) return;
        if (msg.lane < 0 || msg.lane >= LANE_COUNT) return;
        room.lastActivityAt = Date.now();
        spawnSheep(room.sim, session.team, msg.lane);
        break;
      }

      case 'cast_power': {
        if (!session.roomCode || !session.team) return;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.status !== 'PLAYING') return;
        if (!isValidPower(msg.kind)) return;
        room.lastActivityAt = Date.now();
        castPower(room.sim, session.team, msg.kind);
        break;
      }

      case 'swap_queue': {
        if (!session.roomCode || !session.team) return;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.status !== 'PLAYING') return;
        room.lastActivityAt = Date.now();
        swapSheepQueue(room.sim, session.team);
        break;
      }

      case 'trigger_stampede': {
        if (!session.roomCode || !session.team) return;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.status !== 'PLAYING') return;
        room.lastActivityAt = Date.now();
        triggerStampede(room.sim, session.team);
        break;
      }

      case 'send_emote': {
        if (!session.roomCode || !session.team) return;
        const room = this.rooms.get(session.roomCode);
        if (!room) return;
        if (!isValidEmote(msg.emoteId)) return;
        const emote = EMOTE_LIST.find((e) => e.id === msg.emoteId);
        if (!emote) return;
        room.lastActivityAt = Date.now();
        this.broadcastToRoom(room, {
          type: 'emote',
          team: session.team,
          playerName: session.name,
          emoteId: emote.id,
          label: emote.label,
        });
        break;
      }

      case 'request_rematch': {
        if (!session.roomCode || !session.team) return;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.status !== 'FINISHED' || !room.p2) return;
        room.lastActivityAt = Date.now();
        room.rematchVotes.add(session.team);

        if (room.rematchVotes.has('P1') && room.rematchVotes.has('P2')) {
          room.sim = createSimulation('ONLINE', 'NORMAL');
          room.status = 'COUNTDOWN';
          room.countdownRemaining = 3;
          room.rematchVotes.clear();
          this.broadcastToRoom(room, {
            type: 'match_countdown',
            roomCode: room.code,
            secondsLeft: 3,
            players: this.getRoomPlayers(room),
          });
        } else {
          this.broadcastToRoom(room, {
            type: 'state_sync',
            roomCode: room.code,
            sim: room.sim,
            players: this.getRoomPlayers(room),
            status: room.status,
            rematchVotes: Array.from(room.rematchVotes),
          });
        }
        break;
      }
    }
  }

  private createAndStartMatchedRoom(p1Sess: ClientSession, p2Sess: ClientSession) {
    const code = generateCode(this.rooms);
    const p1Token = crypto.randomBytes(16).toString('hex');
    const p2Token = crypto.randomBytes(16).toString('hex');

    p1Sess.roomCode = code;
    p1Sess.team = 'P1';
    p1Sess.token = p1Token;

    p2Sess.roomCode = code;
    p2Sess.team = 'P2';
    p2Sess.token = p2Token;

    const room: GameRoom = {
      code,
      status: 'COUNTDOWN',
      sim: createSimulation('ONLINE', 'NORMAL'),
      p1: {
        token: p1Token,
        name: p1Sess.name,
        team: 'P1',
        sessionId: p1Sess.id,
        connected: true,
        disconnectedAt: null,
      },
      p2: {
        token: p2Token,
        name: p2Sess.name,
        team: 'P2',
        sessionId: p2Sess.id,
        connected: true,
        disconnectedAt: null,
      },
      countdownRemaining: 3,
      rematchVotes: new Set(),
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
    };
    this.rooms.set(code, room);

    const players = this.getRoomPlayers(room);
    this.send(p1Sess.ws, {
      type: 'room_joined',
      roomCode: code,
      team: 'P1',
      playerToken: p1Token,
      players,
      status: room.status,
    });
    this.send(p2Sess.ws, {
      type: 'room_joined',
      roomCode: code,
      team: 'P2',
      playerToken: p2Token,
      players,
      status: room.status,
    });
    this.broadcastToRoom(room, {
      type: 'match_countdown',
      roomCode: code,
      secondsLeft: 3,
      players,
    });
  }

  private leaveCurrentRoom(session: ClientSession, explicitLeave: boolean) {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    const prevTeam = session.team;
    session.roomCode = null;
    session.team = null;
    if (!room) return;

    const slot = prevTeam === 'P1' ? room.p1 : room.p2;
    if (slot && slot.sessionId === session.id) {
      slot.sessionId = null;
      slot.connected = false;
      slot.disconnectedAt = Date.now();
    }

    if (explicitLeave) {
      if (room.status === 'WAITING') {
        this.rooms.delete(room.code);
        return;
      }
      if (room.status === 'COUNTDOWN' || room.status === 'PLAYING') {
        const winnerTeam: Team = prevTeam === 'P1' ? 'P2' : 'P1';
        room.sim.winner = winnerTeam;
        room.status = 'FINISHED';
        this.broadcastToRoom(room, {
          type: 'opponent_status',
          connected: false,
          message: 'Opponent left the match. You win!',
        });
        this.broadcastToRoom(room, {
          type: 'state_sync',
          roomCode: room.code,
          sim: room.sim,
          players: this.getRoomPlayers(room),
          status: room.status,
          rematchVotes: Array.from(room.rematchVotes),
        });
        return;
      }
      if (room.status === 'FINISHED') {
        if (prevTeam) room.rematchVotes.delete(prevTeam);
        const bothDisconnected = !room.p1.connected && (!room.p2 || !room.p2.connected);
        if (bothDisconnected) {
          this.rooms.delete(room.code);
        } else {
          this.broadcastToRoom(room, {
            type: 'opponent_status',
            connected: false,
            message: 'Opponent left the match.',
          });
        }
        return;
      }
    }

    const bothGone = !room.p1.connected && (!room.p2 || !room.p2.connected);
    if (bothGone && room.status === 'WAITING') {
      this.rooms.delete(room.code);
    } else {
      this.broadcastToRoom(room, {
        type: 'opponent_status',
        connected: false,
        message: 'Opponent disconnected. Waiting for reconnect...',
      });
    }
  }

  private handleDisconnect(session: ClientSession) {
    if (!this.sessions.has(session.id)) return;
    this.sessions.delete(session.id);
    this.removeFromQueue(session.id);
    this.leaveCurrentRoom(session, false);
    this.broadcastStats();
  }

  private tickRooms() {
    const now = Date.now();
    const dt = Math.min((now - this.lastTickMs) / 1000, 0.1);
    this.lastTickMs = now;
    const nowSec = now / 1000;

    for (const [code, room] of this.rooms.entries()) {
      // Clean up expired or abandoned rooms
      const p1TimedOut =
        !room.p1.connected && room.p1.disconnectedAt && now - room.p1.disconnectedAt > RECONNECT_GRACE_MS;
      const p2TimedOut =
        room.p2 &&
        !room.p2.connected &&
        room.p2.disconnectedAt &&
        now - room.p2.disconnectedAt > RECONNECT_GRACE_MS;

      if (room.status === 'WAITING' && !room.p1.connected && p1TimedOut) {
        this.rooms.delete(code);
        continue;
      }

      if (now - room.lastActivityAt > IDLE_ROOM_TTL_MS) {
        this.rooms.delete(code);
        continue;
      }

      if ((room.status === 'PLAYING' || room.status === 'COUNTDOWN') && (p1TimedOut || p2TimedOut)) {
        const winnerTeam: Team = p1TimedOut ? 'P2' : 'P1';
        room.sim.winner = winnerTeam;
        room.status = 'FINISHED';
        this.broadcastToRoom(room, {
          type: 'opponent_status',
          connected: false,
          message: 'Opponent timed out. Victory by forfeit!',
        });
        this.broadcastToRoom(room, {
          type: 'state_sync',
          roomCode: code,
          sim: room.sim,
          players: this.getRoomPlayers(room),
          status: room.status,
          rematchVotes: Array.from(room.rematchVotes),
        });
        continue;
      }

      if (room.status === 'COUNTDOWN') {
        const prevSec = Math.ceil(room.countdownRemaining);
        room.countdownRemaining -= dt;
        const nextSec = Math.ceil(room.countdownRemaining);
        if (room.countdownRemaining <= 0) {
          room.status = 'PLAYING';
          room.sim.p1.cooldown = 0;
          room.sim.p2.cooldown = 0;
          this.broadcastToRoom(room, {
            type: 'state_sync',
            roomCode: code,
            sim: room.sim,
            players: this.getRoomPlayers(room),
            status: room.status,
            rematchVotes: [],
          });
        } else if (nextSec !== prevSec && nextSec > 0) {
          this.broadcastToRoom(room, {
            type: 'match_countdown',
            roomCode: code,
            secondsLeft: nextSec,
            players: this.getRoomPlayers(room),
          });
        }
        continue;
      }

      if (room.status === 'PLAYING') {
        stepSimulation(room.sim, dt, nowSec);
        if (room.sim.winner !== null) {
          room.status = 'FINISHED';
        }
        this.broadcastToRoom(room, {
          type: 'state_sync',
          roomCode: code,
          sim: room.sim,
          players: this.getRoomPlayers(room),
          status: room.status,
          rematchVotes: Array.from(room.rematchVotes),
        });
      }
    }
  }
}
