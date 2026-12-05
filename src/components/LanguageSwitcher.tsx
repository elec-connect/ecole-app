'use client';

import { useLocale, useTranslations } from 'next-intl';

export default function LanguageSwitcher() {
  const currentLocale = useLocale();
  const t = useTranslations('LanguageSwitcher');

  const changeLanguage = (newLocale: string) => {
    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=31536000`;
    window.location.reload();
  };

  const langs = [
    { code: 'fr', label: 'FR' },
    { code: 'en', label: 'EN' },
    { code: 'ar', label: 'AR' },
  ];

  return (
    <div className="flex gap-2" role="group" aria-label={t('label')}>
      {langs.map(({ code, label }) => (
        <button
          key={code}
          onClick={() => changeLanguage(code)}
          className={
            'px-3 py-1 border rounded hover:bg-gray-100 transition ' +
            (currentLocale === code ? 'bg-gray-100 font-semibold' : '')
          }
          aria-pressed={currentLocale === code}
          title={t(`lang_${code}`)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}