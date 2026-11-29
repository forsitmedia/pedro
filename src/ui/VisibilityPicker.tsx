import { Icon } from './art/Icon';
import { en } from '../i18n/mark';
import { t } from '../i18n';

const OPTIONS = [
  { id: 'open', icon: 'unlock', title: en('Open'), text: en('Anyone can sit down') },
  { id: 'private', icon: 'lock', title: en('Friends only'), text: en('Others ask to join') },
] as const;

/** Open or friends-only: two big tiles with an open and a closed lock. */
export function VisibilityPicker({
  value,
  onChange,
  disabled,
}: {
  value: 'open' | 'private';
  onChange: (v: 'open' | 'private') => void;
  disabled?: boolean;
}) {
  return (
    <div className="vis-picker" role="radiogroup" aria-label={t('Who can join')}>
      {OPTIONS.map((o) => (
        <button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          disabled={disabled}
          className={`vis-option ${value === o.id ? 'on' : ''}`}
          onClick={() => onChange(o.id)}
        >
          <span className="vis-icon">
            <Icon name={o.icon} size={22} />
          </span>
          <span className="vis-text">
            <b>{t(o.title)}</b>
            <small>{t(o.text)}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
