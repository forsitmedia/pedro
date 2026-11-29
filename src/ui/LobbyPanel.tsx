import { useState } from 'react';
import { findQuickMatch, useLobby } from '../online/lobby';
import { MAX_SEATS, QUICK_SEATS, type TableListing, type Visibility } from '../online/protocol';
import { Avatar, avatarFor } from './art/Avatar';
import { Icon } from './art/Icon';
import { VisibilityPicker } from './VisibilityPicker';
import { t, tServer } from '../i18n';

interface Props {
  /** Open a table: `create` = sit down straight away. */
  onOpen: (code: string, mode: Visibility) => void;
  onCreate: (mode: 'open' | 'private') => void;
  /** False until the player has a name (then the avatar maker opens instead). */
  ready: boolean;
  onNeedName: () => void;
}

/** "Play online": who's around, quick match, open and private tables. */
export function LobbyPanel({ onOpen, onCreate, ready, onNeedName }: Props) {
  const { lobby } = useLobby();
  const [mode, setMode] = useState<'open' | 'private'>('open');
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');

  const guard = (fn: () => void) => () => (ready ? fn() : onNeedName());

  const quick = guard(async () => {
    setFinding(true);
    setError('');
    try {
      onOpen(await findQuickMatch(), 'quick');
    } catch (e) {
      setError(e instanceof Error ? tServer(e.message) : t('Something went wrong — try again.'));
    } finally {
      setFinding(false);
    }
  });

  const tables = lobby?.tables ?? [];

  return (
    <section className="panel online-panel">
      <div className="online-head">
        <h2>{t('Play online')}</h2>
        <span className={`live ${lobby ? 'is-on' : ''}`}>
          <span className="live-dot" />
          {lobby ? t('{n} online', { n: lobby.online }) : t('connecting…')}
          {lobby && lobby.playing > 0 && <span className="muted"> · {t('{n} at tables', { n: lobby.playing })}</span>}
        </span>
      </div>

      <div className="online-actions">
        <div className="action-card action-card--quick">
          <div className="action-card-head">
            <span className="action-icon">
              <Icon name="fire" size={26} />
            </span>
            <div>
              <h3>{t('Quick match')}</h3>
              <p className="muted small">{t('Play with whoever is waiting. Nobody there in 20 seconds? You play the computer.')}</p>
            </div>
          </div>
          <button className="btn btn--primary btn--big" disabled={finding} onClick={quick}>
            {finding ? t('Finding a table…') : t('Find a game')}
          </button>
        </div>
        <div className="action-card">
          <div className="action-card-head">
            <span className="action-icon action-icon--blue">
              <Icon name="users" size={26} />
            </span>
            <div>
              <h3>{t('Your own table')}</h3>
              <p className="muted small">{t('Pick the rules and who can join.')}</p>
            </div>
          </div>
          <VisibilityPicker value={mode} onChange={setMode} />
          <button className="btn btn--online btn--big" onClick={guard(() => onCreate(mode))}>
            {t('Create the table')}
          </button>
        </div>
      </div>
      {error && <p className="error small">{error}</p>}

      <h3 className="tables-title">{t('Tables right now')}</h3>
      {tables.length === 0 ? (
        <p className="muted small tables-empty">
          {lobby ? t('Nobody is playing right now. Open a table — people who come by will see it here.') : t('Looking for tables…')}
        </p>
      ) : (
        <ul className="table-list">
          {tables.map((tb) => (
            <TableRow key={tb.code} t={tb} onJoin={guard(() => onOpen(tb.code, tb.visibility))} />
          ))}
        </ul>
      )}
    </section>
  );
}

function TableRow({ t: tb, onJoin }: { t: TableListing; onJoin: () => void }) {
  const max = tb.visibility === 'quick' ? QUICK_SEATS : MAX_SEATS;
  const seated = tb.players.length + tb.bots;
  const full = seated >= max;
  const names = tb.players.map((p) => p.name);
  const who = names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(' & ');

  let status: string;
  if (tb.started) status = tb.round ? t('Playing · round {n}', { n: tb.round }) : t('Playing');
  else if (tb.visibility === 'quick') status = t('Quick match · starting soon');
  else status = t('Waiting · {n}', { n: `${seated}/${max}` });

  let action: JSX.Element;
  if (tb.started) action = <span className="table-tag">{t('In game')}</span>;
  else if (full) action = <span className="table-tag">{t('Full')}</span>;
  else if (tb.visibility === 'private')
    action = (
      <button className="btn btn--small" onClick={onJoin}>
        {t('Ask to join')}
      </button>
    );
  else
    action = (
      <button className="btn btn--small btn--primary" onClick={onJoin}>
        {t('Join')}
      </button>
    );

  return (
    <li className={`table-row ${tb.started ? 'is-playing' : ''}`}>
      <div className="table-avatars">
        {tb.players.slice(0, 4).map((p, i) => (
          <Avatar key={i} code={avatarFor(p)} size={34} />
        ))}
        {tb.bots > 0 && (
          <span className="table-bots" title={tb.bots > 1 ? t('{n} computer players', { n: tb.bots }) : t('1 computer player')}>
            <Icon name="robot" size={18} />
            {tb.bots > 1 && tb.bots}
          </span>
        )}
      </div>
      <div className="table-info">
        <b>{who}</b>
        <span className="muted small">
          {tb.visibility === 'private' && (
            <>
              <Icon name="lock" size={13} /> {t('Friends only')} ·{' '}
            </>
          )}
          {status}
        </span>
      </div>
      {action}
    </li>
  );
}
