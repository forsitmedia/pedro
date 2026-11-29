import { useEffect, useState } from 'react';
import { addFriend, removeFriend, requestProfile, useLobby, whenConnected } from '../online/lobby';
import { LEAGUES, levelFor, type FriendInfo, type Visibility } from '../online/protocol';
import { Avatar, avatarFor } from './art/Avatar';
import { Icon } from './art/Icon';
import { useProfile } from './profile';
import { getLang, rich, t } from '../i18n';

/** "Lv 7" in the colour of the league. */
export function LevelChip({ level }: { level?: number }) {
  if (!level) return null;
  const league = [...LEAGUES].reverse().find((l) => level >= l.from)!;
  return (
    <span className={`level-chip level-chip--${league.id}`} title={t('{league} league', { league: t(league.name) })}>
      {t('Lv {n}', { n: level })}
    </span>
  );
}

/** Your level and league, with the bar to the next level. */
export function LevelBar({ xp }: { xp: number }) {
  const { level, league, into, need } = levelFor(xp);
  return (
    <div className={`level-bar level-bar--${league.id}`}>
      <div className="level-bar-top">
        <span className="league-badge">{t(league.name)}</span>
        <b>{t('Level {n}', { n: level })}</b>
        <span className="muted small">
          {into}/{need} XP
        </span>
      </div>
      <div className="level-track">
        <span style={{ width: `${Math.min(100, (into / need) * 100)}%` }} />
      </div>
    </div>
  );
}

/** Your own level on the home page (once the lobby knows you). */
export function MyLevel() {
  const { me } = useLobby();
  if (!me) return null;
  return <LevelBar xp={me.total.xp} />;
}

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString(getLang(), { day: 'numeric', month: 'short', year: 'numeric' });

/** Tap a player: their level, stats, how you do against them, and (at the bottom) remove friend. */
export function PlayerSheet({
  id,
  friend,
  onClose,
  onJoin,
  onInvite,
}: {
  id: string;
  /** Set when they are your friend (status, table). */
  friend?: FriendInfo;
  onClose: () => void;
  onJoin?: (code: string, mode: Visibility, key?: string) => void;
  /** Ask them to come and play (when they're online and not mid-game). */
  onInvite?: (id: string) => void;
}) {
  const { profile: loaded, me } = useLobby();
  const [confirm, setConfirm] = useState(false);
  const myAvatar = useProfile().avatar;
  useEffect(() => whenConnected(() => requestProfile(id)), [id]);
  const p = loaded?.id === id ? loaded.profile : undefined;
  const isFriend = !!me?.friends.some((f) => f.id === id);
  const asked = !!me?.sent.some((f) => f.id === id);
  // Online and free: friends from the friend list, anyone else from "online now".
  const status = friend?.status ?? me?.online.find((o) => o.id === id)?.status;
  const canJoin = friend?.status === 'waiting' && !!friend.table && friend.table.visibility !== 'quick' && !!onJoin;
  const canInvite = !!onInvite && (status === 'online' || status === 'waiting') && !canJoin;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal sheet player-sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t('Player')}>
        <button className="icon-btn icon-btn--small sheet-close" onClick={onClose} aria-label={t('Close')}>
          <Icon name="close" size="55%" />
        </button>
        {p === undefined ? (
          <p className="muted">{t('Loading…')}</p>
        ) : p === null ? (
          <p className="muted">{t("This player doesn't exist anymore.")}</p>
        ) : (
          (() => {
            const lv = levelFor(p.xp);
            const tg = p.together;
            const winRate = p.games ? Math.round((p.wins / p.games) * 100) : null;
            return (
              <>
                <div className={`player-hero league--${lv.league.id}`}>
                  <span className="player-ring">
                    <Avatar code={avatarFor(p)} size="100%" />
                  </span>
                  <h2>{p.name}</h2>
                  {status && (
                    <span className={`player-status player-status--${status}`}>
                      {status === 'playing'
                        ? friend?.table?.round
                          ? t('Playing · round {n}', { n: friend.table.round })
                          : t('Playing')
                        : status === 'waiting'
                          ? t('At a table, waiting')
                          : status === 'online'
                            ? t('Online')
                            : t('Offline')}
                    </span>
                  )}
                </div>
                <LevelBar xp={p.xp} />

                {canJoin && friend?.table && onJoin && (
                  <button className="btn btn--primary btn--big" onClick={() => onJoin(friend.table!.code, friend.table!.visibility, friend.table!.key)}>
                    {t("Join {name}'s table", { name: p.name })}
                  </button>
                )}

                {canInvite && me?.id !== p.id && (
                  <button className="btn btn--primary btn--big" onClick={() => onInvite!(p.id)}>
                    {t('Invite {name} to play', { name: p.name })}
                  </button>
                )}

                <div className="stats">
                  <div className="stat">
                    <b>{p.games}</b>
                    <span>{t('Online games')}</span>
                  </div>
                  <div className="stat">
                    <b>{p.wins}</b>
                    <span>{t('Wins')}</span>
                  </div>
                  <div className="stat">
                    <b>{winRate === null ? '—' : `${winRate}%`}</b>
                    <span>{t('Win rate')}</span>
                  </div>
                </div>
                <p className="muted small week-line">
                  {rich('This week: <b>{n} pts</b>', { n: p.week.points })}
                  {p.week.rank ? ` · ${t('#{n} in the ranking', { n: p.week.rank })}` : ''}
                </p>

                {me && me.id !== p.id && (
                  <div className="versus">
                    <h3 className="sheet-sub">{t('You vs {name}', { name: p.name })}</h3>
                    {tg.games === 0 ? (
                      <p className="muted small">{t("You haven't played an online game together yet.")}</p>
                    ) : (
                      <>
                        <div className="versus-score">
                          <span className="versus-side">
                            <Avatar code={myAvatar} size={40} />
                            <b className={tg.myWins >= tg.theirWins ? 'lead' : ''}>{tg.myWins}</b>
                            <small>{t('you')}</small>
                          </span>
                          <span className="versus-dash">–</span>
                          <span className="versus-side">
                            <Avatar code={avatarFor(p)} size={40} />
                            <b className={tg.theirWins > tg.myWins ? 'lead' : ''}>{tg.theirWins}</b>
                            <small>{p.name}</small>
                          </span>
                        </div>
                        <p className="muted small">
                          {tg.games === 1 ? t('1 game together') : t('{n} games together', { n: tg.games })}
                          {' — '}
                          {tg.myWins > tg.theirWins ? t('you lead') : tg.theirWins > tg.myWins ? t('{name} leads', { name: p.name }) : t('all square')}
                        </p>
                      </>
                    )}
                  </div>
                )}

                {p.friendsSince && <p className="muted small">{t('Friends since {date}', { date: fmtDate(p.friendsSince) })}</p>}

                {!isFriend && me && me.id !== p.id && (
                  <button className="btn btn--primary" disabled={asked} onClick={() => addFriend(p.id)}>
                    <Icon name="plus" size={16} /> {asked ? t('Request sent') : t('Add friend')}
                  </button>
                )}

                {isFriend && (
                  <div className="remove-friend">
                    {confirm ? (
                      <>
                        <span className="small">{t('Remove {name} from your friends?', { name: p.name })}</span>
                        <button
                          className="btn btn--small btn--danger"
                          onClick={() => {
                            removeFriend(p.id);
                            onClose();
                          }}
                        >
                          {t('Remove')}
                        </button>
                        <button className="btn btn--small" onClick={() => setConfirm(false)}>
                          {t('Keep')}
                        </button>
                      </>
                    ) : (
                      <button className="link small" onClick={() => setConfirm(true)}>
                        {t('Remove friend')}
                      </button>
                    )}
                  </div>
                )}
              </>
            );
          })()
        )}
      </div>
    </div>
  );
}
