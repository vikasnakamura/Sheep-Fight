import type { PowerKind, SimulationState, Team } from '../game/types.ts';

export type EmoteId = 'baa' | 'nice' | 'watch' | 'rush' | 'gg';

export interface EmoteOption {
  id: EmoteId;
  label: string;
}

export const EMOTE_LIST: EmoteOption[] = [
  { id: 'baa', label: 'Baa!' },
  { id: 'nice', label: 'Nice!' },
  { id: 'watch', label: 'Watch out!' },
  { id: 'rush', label: 'Rush!' },
  { id: 'gg', label: 'GG!' },
];

export type RoomStatus = 'WAITING' | 'COUNTDOWN' | 'PLAYING' | 'FINISHED';

export interface RoomPlayerInfo {
  team: Team;
  name: string;
  connected: boolean;
}

export type ClientMessage =
  | { type: 'quick_match'; playerName: string }
  | { type: 'cancel_queue' }
  | { type: 'create_room'; playerName: string }
  | { type: 'join_room'; roomCode: string; playerName: string }
  | { type: 'reconnect_room'; roomCode: string; playerToken: string }
  | { type: 'leave_room' }
  | { type: 'spawn_sheep'; lane: number }
  | { type: 'cast_power'; kind: PowerKind }
  | { type: 'swap_queue' }
  | { type: 'trigger_stampede' }
  | { type: 'send_emote'; emoteId: EmoteId }
  | { type: 'request_rematch' }
  | { type: 'ping' };

export type ServerMessage =
  | { type: 'welcome'; onlineCount: number; activeMatches: number; queueCount: number }
  | { type: 'stats'; onlineCount: number; activeMatches: number; queueCount: number }
  | { type: 'queue_joined'; position: number }
  | { type: 'queue_cancelled' }
  | {
      type: 'room_created';
      roomCode: string;
      team: Team;
      playerToken: string;
      players: RoomPlayerInfo[];
    }
  | {
      type: 'room_joined';
      roomCode: string;
      team: Team;
      playerToken: string;
      players: RoomPlayerInfo[];
      status: RoomStatus;
    }
  | {
      type: 'match_countdown';
      roomCode: string;
      secondsLeft: number;
      players: RoomPlayerInfo[];
    }
  | {
      type: 'state_sync';
      roomCode: string;
      sim: SimulationState;
      players: RoomPlayerInfo[];
      status: RoomStatus;
      rematchVotes: Team[];
    }
  | {
      type: 'emote';
      team: Team;
      playerName: string;
      emoteId: EmoteId;
      label: string;
    }
  | {
      type: 'opponent_status';
      connected: boolean;
      message: string;
    }
  | { type: 'error'; message: string }
  | { type: 'pong' };
