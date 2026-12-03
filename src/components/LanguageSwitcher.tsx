'use client';

export default function LanguageSwitcher() {
  const changeLanguage = (newLocale: string) => {
    // On écrit le cookie pour 1 an
    document.cookie = `NEXT_LOCALE=${newLocale}; path=/; max-age=31536000`;
    window.location.reload();
  };

  return (
    <div className="flex gap-2">
      <button onClick={() => changeLanguage('fr')} className="px-3 py-1 border rounded hover:bg-gray-100">FR</button>
      <button onClick={() => changeLanguage('en')} className="px-3 py-1 border rounded hover:bg-gray-100">EN</button>
      <button onClick={() => changeLanguage('ar')} className="px-3 py-1 border rounded hover:bg-gray-100">AR</button>
    </div>
  );
}