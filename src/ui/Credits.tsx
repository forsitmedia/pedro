import { t } from '../i18n';

const SITE = 'https://forsitmedia.com/?utm_source=pedro&utm_medium=game&utm_campaign=credits';

/** ForSit Media's social profiles, shown as icons under the credit line. Leave a link out to hide its icon. */
const SOCIALS: { name: string; url: string; icon: JSX.Element }[] = [
  // Filled in once we have the profile links, e.g.
  // { name: 'Instagram', url: 'https://www.instagram.com/…', icon: INSTAGRAM },
];

/** "Made by ForSit Media" at the bottom of the home screen. */
export function Credits() {
  return (
    <footer className="credits">
      <p>
        {t('Made with ♥ by')}{' '}
        <a href={SITE} target="_blank" rel="noopener">
          ForSit Media
        </a>{' '}
        · {t('creative company')}
      </p>
      {SOCIALS.length > 0 && (
        <nav className="credits-social" aria-label="ForSit Media">
          {SOCIALS.map((s) => (
            <a key={s.name} href={s.url} target="_blank" rel="noopener" aria-label={s.name} title={s.name}>
              {s.icon}
            </a>
          ))}
        </nav>
      )}
    </footer>
  );
}
