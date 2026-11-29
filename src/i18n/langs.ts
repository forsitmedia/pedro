/** The languages the game speaks. */
export type Lang = 'en' | 'es' | 'pt' | 'it' | 'de' | 'fr';

export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'es', label: 'Español' },
  { id: 'pt', label: 'Português' },
  { id: 'it', label: 'Italiano' },
  { id: 'de', label: 'Deutsch' },
  { id: 'fr', label: 'Français' },
];

/** The first time: the language of the phone or computer, if we speak it. */
export function browserLang(): Lang {
  const wanted = typeof navigator !== 'undefined' ? (navigator.languages ?? [navigator.language]) : [];
  for (const l of wanted) {
    const code = l?.slice(0, 2).toLowerCase();
    if (LANGS.some((x) => x.id === code)) return code as Lang;
  }
  return 'en';
}
