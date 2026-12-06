'use client';

import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import LanguageSwitcher from '@/components/LanguageSwitcher';

interface Props {
  nomUtilisateur?: string;
  role?: string;
  homeHref?: string;
  homeLabel?: string;
  logoutLabel?: string;
}

export function Header({ nomUtilisateur, role, homeHref, homeLabel, logoutLabel }: Props) {
  const t = useTranslations('Header');
  const router = useRouter();
  const pathname = usePathname();

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  const showBack = homeHref && pathname !== homeHref;

  return (
    <header className="h-16 bg-white border-b border-gray-100 flex items-center justify-between px-6">
      <div className="flex items-center gap-3">
        {showBack && (
          <Link
            href={homeHref}
            className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition"
          >
            <span>←</span>
            <span>{homeLabel ?? t('back')}</span>
          </Link>
        )}
      </div>

      <div className="flex items-center gap-4">
        {/* ⭐ Sélecteur de langue */}
        <LanguageSwitcher />

        <div className="text-right">
          <p className="text-sm font-medium text-gray-900">{nomUtilisateur ?? t('userFallback')}</p>
          <p className="text-xs text-gray-500">{role}</p>
        </div>

        <button
          onClick={logout}
          className="px-3 py-1.5 text-sm bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition"
        >
          {logoutLabel ?? t('logout')}
        </button>
      </div>
    </header>
  );
}