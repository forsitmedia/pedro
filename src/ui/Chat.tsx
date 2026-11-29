import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { GameConnection } from '../game/connection';
import { CHAT_MAX_CHARS, type ChatLine } from '../online/protocol';
import { getLang, t } from '../i18n';
import { Icon } from './art/Icon';

/** How long a new line stays as a bubble over the sender's seat. */
export const BUBBLE_MS = 4500;

const NONE: ChatLine[] = [];

/** The chat lines of an online table, kept up to date for React. */
export function useChat(game: GameConnection): ChatLine[] {
  return useSyncExternalStore(
    (fn) => game.onChat?.(fn) ?? (() => {}),
    () => game.getChat?.() ?? NONE,
  );
}

/** Messages and the box to write one. */
/** "Mateo, Valentina and Camila" in the player's language. */
const listNames = (names: string[]) => {
  try {
    return new Intl.ListFormat(getLang(), { type: 'conjunction' }).format(names);
  } catch {
    return names.join(', ');
  }
};

/**
 * Messages and the box to write one.
 * `bots`: names of the computer players at the table — a note at the top says they don't read the chat.
 * `onlyBots`: nobody else at the table is a person, so no "say hi" invitation.
 */
export function ChatPanel({ game, meId, autoFocus, bots = [], onlyBots = false }: { game: GameConnection; meId: string; autoFocus?: boolean; bots?: string[]; onlyBots?: boolean }) {
  const lines = useChat(game);
  const [text, setText] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Newest at the bottom, like any chat: follow it unless you scrolled up to read.
  const stick = useRef(true);
  useEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lines.length]);
  useEffect(() => {
    if (autoFocus) input.current?.focus();
  }, [autoFocus]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    game.say?.(t);
    setText('');
    stick.current = true;
  };

  return (
    <div className="chat">
      <ol
        className="chat-lines"
        ref={list}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
        }}
      >
        {bots.length > 0 && (
          <li className="chat-bots">
            <Icon name="robot" size={16} />
            <span>
              {bots.length === 1
                ? t("{name} is a computer player and doesn't read the chat.", { name: bots[0] })
                : t("{names} are computer players and don't read the chat.", { names: listNames(bots) })}
            </span>
          </li>
        )}
        {lines.length === 0 && !onlyBots && <li className="chat-empty muted small">{t('Say hi to the table! Keep it friendly — insults get starred out.')}</li>}
        {lines.map((l) => (
          <li key={l.id} className={l.seatId === meId ? 'is-me' : ''}>
            <b>{l.seatId === meId ? t('You') : l.name}</b> {l.text}
          </li>
        ))}
      </ol>
      <form
        className="chat-form"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          ref={input}
          value={text}
          maxLength={CHAT_MAX_CHARS}
          placeholder={t('Write a message…')}
          aria-label={t('Chat message')}
          enterKeyHint="send"
          autoComplete="off"
          onChange={(e) => setText(e.target.value)}
          // Typing must never trigger table shortcuts.
          onKeyDown={(e) => e.stopPropagation()}
        />
        <button className="btn btn--small btn--primary" type="submit" disabled={!text.trim()}>
          {t('Send')}
        </button>
      </form>
    </div>
  );
}

/** A speech bubble over someone's seat with what they just wrote. */
export function ChatBubble({ text }: { text: string }) {
  return (
    <div className="chat-bubble" aria-hidden>
      {text}
    </div>
  );
}
