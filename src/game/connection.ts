import type { Action, GameState } from '../engine/types';
import type { ChatLine, Friendship, MeInfo, Reaction } from '../online/protocol';

/** What the game table needs, whether the game runs in this browser or on the server. */
export interface GameConnection {
  /** Which player you are. */
  readonly meId: string;
  readonly showLog: boolean;
  readonly online: boolean;
  getState(): GameState;
  subscribe(fn: () => void): () => void;
  /** Returns an error message right away (local), or null and reports errors later via `onError` (online). */
  dispatch(action: Action): string | null;
  onError?(fn: (message: string) => void): () => void;
  /** When the current human turn will be played automatically, if there is a turn timer. */
  getTurnDeadline(): number | null;
  /** Online: is this player disconnected right now? */
  isAway?(playerId: string): boolean;
  /** Online: who this player is to you (null: yourself, a bot, or someone without a profile). */
  friendship?(playerId: string, me: MeInfo | null): Friendship | null;
  befriend?(playerId: string): void;
  /** Show a reaction (laugh, cry…) on your avatar, for everyone at the table. */
  react?(r: Reaction): void;
  onReact?(fn: (playerId: string, r: Reaction) => void): () => void;
  /** Online: the table chat. */
  say?(text: string): void;
  getChat?(): ChatLine[];
  /** Called with each new line (already in getChat()). */
  onChat?(fn: (line: ChatLine) => void): () => void;
  /** Online: good news for you ("Friend request sent"). */
  onInfo?(fn: (message: string) => void): () => void;
}
