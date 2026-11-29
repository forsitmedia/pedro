import { useEffect, useState } from 'react';
import { en } from '../i18n/mark';
import { REACTIONS, type Reaction } from '../online/protocol';
import { Avatar, ReactionFace } from './art/Avatar';
import { t } from '../i18n';

export const REACTION_LABEL: Record<Reaction, string> = {
  laugh: en('HAHAHA'),
  cry: en('nooo…'),
  angry: en('GRRR'),
  aura: en('+1000 AURA'),
};

const NAMES: Record<Reaction, string> = { laugh: en('Laugh'), cry: en('Cry'), angry: en('Angry'), aura: en('Aura') };

/** How long a reaction stays on someone's face. */
export const REACTION_MS = 2600;
const COOLDOWN_MS = 1600;

/** The four reaction buttons on the left side of the table. */
export function ReactionBar({ onReact }: { onReact: (r: Reaction) => void }) {
  const [cooling, setCooling] = useState(false);
  // On a phone the faces hide behind one button so they never cover the cards.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!cooling) return;
    const t = setTimeout(() => setCooling(false), COOLDOWN_MS);
    return () => clearTimeout(t);
  }, [cooling]);
  return (
    <div className={`reaction-bar ${cooling ? 'is-cooling' : ''} ${open ? 'is-open' : ''}`} role="group" aria-label={t('Reactions')}>
      <button className="reaction-toggle" aria-label={open ? t('Close reactions') : t('Reactions')} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? '×' : <ReactionFace mood="laugh" size="100%" />}
      </button>
      {REACTIONS.map((r) => (
        <button
          key={r}
          className={`reaction-btn reaction-btn--${r}`}
          disabled={cooling}
          title={t(NAMES[r])}
          aria-label={t(NAMES[r])}
          onClick={() => {
            onReact(r);
            setCooling(true);
            setOpen(false);
          }}
        >
          <ReactionFace mood={r} size="100%" />
        </button>
      ))}
    </div>
  );
}

/** Big version of someone's avatar making the face, popping up over their seat. */
export function ReactionPop({ code, mood, bot }: { code: string; mood: Reaction; bot?: boolean }) {
  return (
    <div className={`reaction-pop reaction-pop--${mood}`} aria-hidden>
      <span className="reaction-pop-glow" />
      <Avatar code={code} size="100%" mood={mood} bot={bot} />
      <span className="reaction-pop-label">{t(REACTION_LABEL[mood])}</span>
    </div>
  );
}
