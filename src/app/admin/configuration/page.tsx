'use client';

import { useEffect, useState, useRef } from 'react';
import { useTranslations } from 'next-intl';

type ConfigForm = {
  databaseUrl: string;
  jwtSecret: string;
  appName: string;
  anneeScolaireCourante: string;
  logoUrl: string;
  cronSecret: string;
  configPassword: string;
  resendApiKey: string;
  emailFrom: string;
  devise: string;
};

const initial: ConfigForm = {
  databaseUrl: '',
  jwtSecret: '',
  appName: 'ÉcoleApp',
  anneeScolaireCourante: '2025-2026',
  logoUrl: '',
  cronSecret: '',
  configPassword: '',
  resendApiKey: '',
  emailFrom: '',
  devise: 'DT',
};

// Raccourcis visuels (l'utilisateur peut aussi taper librement)
const DEVISES_COURANTES = ['DT', '€', '$', '£', 'SAR', 'AED', 'MAD', 'CHF', '₹', 'د.ت'];

export default function ConfigurationPage() {
  const t = useTranslations('AdminConfiguration');

  const [form, setForm] = useState<ConfigForm>(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [configured, setConfigured] = useState({
    databaseUrl: false,
    jwtSecret: false,
    cronSecret: false,
    configPassword: false,
    resendApiKey: false,
  });

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((data) => {
        setConfigured({
          databaseUrl: Boolean(data.databaseUrl && data.databaseUrl !== '********'),
          jwtSecret: Boolean(data.jwtSecret),
          cronSecret: Boolean(data.cronSecret),
          configPassword: Boolean(data.configPassword),
          resendApiKey: Boolean(data.resendApiKey),
        });

        setForm({
          ...initial,
          appName: data.appName ?? initial.appName,
          anneeScolaireCourante: data.anneeScolaireCourante ?? initial.anneeScolaireCourante,
          logoUrl: data.logoUrl ?? '',
          emailFrom: data.emailFrom ?? '',
          devise: data.devise ?? initial.devise,
          databaseUrl: '',
          jwtSecret: '',
          cronSecret: '',
          configPassword: '',
          resendApiKey: '',
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  function update<K extends keyof ConfigForm>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    // Sécurité : on limite la devise à 10 caractères
    const devisePropre = form.devise.trim().slice(0, 10) || 'DT';

    const payload: Record<string, string> = {
      appName: form.appName,
      anneeScolaireCourante: form.anneeScolaireCourante,
      logoUrl: form.logoUrl,
      emailFrom: form.emailFrom,
      devise: devisePropre,
    };
    if (form.databaseUrl.trim()) payload.databaseUrl = form.databaseUrl.trim();
    if (form.jwtSecret.trim()) payload.jwtSecret = form.jwtSecret.trim();
    if (form.cronSecret.trim()) payload.cronSecret = form.cronSecret.trim();
    if (form.configPassword.trim()) payload.configPassword = form.configPassword.trim();
    if (form.resendApiKey.trim()) payload.resendApiKey = form.resendApiKey.trim();

    const res = await fetch('/api/config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    setSaving(false);
    if (res.ok) {
      setMessage('✅ ' + t('saved'));
      setForm((f) => ({
        ...f,
        devise: devisePropre,
        databaseUrl: '',
        jwtSecret: '',
        cronSecret: '',
        configPassword: '',
        resendApiKey: '',
      }));
      setConfigured((c) => ({
        databaseUrl: c.databaseUrl || Boolean(payload.databaseUrl),
        jwtSecret: c.jwtSecret || Boolean(payload.jwtSecret),
        cronSecret: c.cronSecret || Boolean(payload.cronSecret),
        configPassword: c.configPassword || Boolean(payload.configPassword),
        resendApiKey: c.resendApiKey || Boolean(payload.resendApiKey),
      }));
    } else {
      setMessage('❌ ' + t('saveError'));
    }
  }

  async function uploaderLogo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setMessage('');

    const formData = new FormData();
    formData.append('logo', file);

    try {
      const res = await fetch('/api/config/logo', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (res.ok) {
        setForm((f) => ({ ...f, logoUrl: data.logoUrl }));
        setMessage('✅ ' + t('logoUpdated'));
      } else {
        setMessage('❌ ' + (data.erreur ?? t('errorGeneric')));
      }
    } catch (err: any) {
      setMessage('❌ ' + err.message);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }

  async function supprimerLogo() {
    if (!confirm(t('confirmDeleteLogo'))) return;
    setMessage('');

    const res = await fetch('/api/config/logo', { method: 'DELETE' });
    if (res.ok) {
      setForm((f) => ({ ...f, logoUrl: '' }));
      setMessage('✅ ' + t('logoDeleted'));
    } else {
      setMessage('❌ ' + t('errorGeneric'));
    }
  }

  async function genererCronSecret() {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    const secret = Array.from(array).map((b) => b.toString(16).padStart(2, '0')).join('');
    setForm((f) => ({ ...f, cronSecret: secret }));
  }

  async function verrouiller() {
    const res = await fetch('/api/config/lock', { method: 'POST' });
    if (res.ok) {
      window.location.href = '/admin/dashboard';
    }
  }

  if (loading) return <div className="p-8 text-gray-500">{t('loading')}</div>;

  const BadgeConfigure = () => (
    <span className="inline-block ml-2 text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
      ✅ {t('alreadyConfigured')}
    </span>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">⚙️ {t('title')}</h1>
          <p className="text-sm text-gray-500 mt-1">{t('subtitle')}</p>
        </div>
        <button
          type="button"
          onClick={verrouiller}
          className="bg-gray-800 text-white px-4 py-2 rounded-lg hover:bg-gray-900 text-sm font-medium whitespace-nowrap"
          title={t('lockTooltip')}
        >
          🔒 {t('lock')}
        </button>
      </div>

      <form onSubmit={enregistrer} className="space-y-6">
        {/* LOGO */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-3">
          <h2 className="font-semibold text-lg">🖼️ {t('logoSection')}</h2>
          <p className="text-xs text-gray-500">{t('logoHint')}</p>

          <div className="flex items-center gap-4">
            {form.logoUrl ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.logoUrl}
                  alt="Logo"
                  className="w-24 h-24 object-contain rounded-lg border border-gray-200 bg-white p-2"
                />
              </div>
            ) : (
              <div className="w-24 h-24 rounded-lg border-2 border-dashed border-gray-300 flex items-center justify-center text-gray-400 text-xs text-center">
                {t('noLogoLine1')}<br />{t('noLogoLine2')}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp,image/svg+xml"
                onChange={uploaderLogo}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 text-sm"
              >
                {uploading
                  ? t('uploading')
                  : form.logoUrl
                  ? '🔄 ' + t('changeLogo')
                  : '📤 ' + t('uploadLogo')}
              </button>
              {form.logoUrl && (
                <button
                  type="button"
                  onClick={supprimerLogo}
                  className="text-sm text-red-600 hover:text-red-800"
                >
                  🗑️ {t('deleteLogo')}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Général (avec devise libre) */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-3">
          <h2 className="font-semibold text-lg">🏫 {t('generalSection')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm text-gray-600 mb-1">{t('appNameLabel')}</label>
              <input
                value={form.appName}
                onChange={(e) => update('appName', e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm text-gray-600 mb-1">{t('schoolYearLabel')}</label>
              <input
                value={form.anneeScolaireCourante}
                onChange={(e) => update('anneeScolaireCourante', e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            </div>
            {/* ⭐ Devise libre */}
            <div>
              <label className="block text-sm text-gray-600 mb-1">{t('currencyLabel')}</label>
              <input
                type="text"
                value={form.devise}
                onChange={(e) => update('devise', e.target.value)}
                placeholder={t('currencyPlaceholder')}
                maxLength={10}
                className="w-full border border-gray-300 rounded px-3 py-2 font-medium"
              />
              <p className="text-xs text-gray-500 mt-1">{t('currencyHint')}</p>
              {/* Raccourcis visuels (facultatifs) */}
              <div className="flex flex-wrap gap-1 mt-2">
                {DEVISES_COURANTES.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => update('devise', sym)}
                    className={
                      'px-2 py-0.5 text-xs rounded border transition ' +
                      (form.devise === sym
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100')
                    }
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Base de données */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-3">
          <h2 className="font-semibold text-lg">
            🗄️ {t('databaseSection')}
            {configured.databaseUrl && <BadgeConfigure />}
          </h2>
          <input
            type="text"
            value={form.databaseUrl}
            onChange={(e) => update('databaseUrl', e.target.value)}
            placeholder="postgresql://..."
            className="w-full border border-gray-300 rounded px-3 py-2 font-mono text-xs"
          />
          <p className="text-xs text-gray-500">
            {t('leaveEmptyHint')}{' '}
            {configured.databaseUrl && (
              <span className="text-green-700">{t('alreadyConfiguredHint')}</span>
            )}
          </p>
          <a
            href="https://neon.tech"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            🔗 {t('neonLink')} →
          </a>
        </div>

        {/* Authentification */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-3">
          <h2 className="font-semibold text-lg">
            🔐 {t('jwtSection')}
            {configured.jwtSecret && <BadgeConfigure />}
          </h2>
          <input
            type="password"
            value={form.jwtSecret}
            onChange={(e) => update('jwtSecret', e.target.value)}
            placeholder={t('leaveEmptyPlaceholder')}
            className="w-full border border-gray-300 rounded px-3 py-2 font-mono text-xs"
          />
          <p className="text-xs text-gray-500">{t('jwtWarning')}</p>
          <a
            href="https://jwt.io/introduction"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            🔗 {t('jwtLink')} →
          </a>
        </div>

        {/* Mot de passe de configuration */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-3">
          <h2 className="font-semibold text-lg">
            🔒 {t('configPasswordSection')}
            {configured.configPassword && <BadgeConfigure />}
          </h2>
          <p className="text-xs text-gray-500">{t('configPasswordHint')}</p>
          <div>
            <label className="block text-sm text-gray-600 mb-1">
              {t('newPasswordLabel')}
            </label>
            <input
              type="password"
              value={form.configPassword}
              onChange={(e) => update('configPassword', e.target.value)}
              placeholder={t('leaveEmptyPlaceholder')}
              className="w-full border border-gray-300 rounded px-3 py-2 font-mono text-xs"
            />
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
            <p className="font-medium">⚠️ {t('important')}</p>
            <ul className="list-disc list-inside space-y-0.5">
              <li>{t('configPasswordBullet1')}</li>
              <li>{t('configPasswordBullet2')}</li>
              <li>{t('configPasswordBullet3')}</li>
              <li>{t('configPasswordBullet4')}</li>
            </ul>
          </div>
        </div>

        {/* Resend */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-3">
          <h2 className="font-semibold text-lg">
            📧 {t('resendSection')}
            {configured.resendApiKey && <BadgeConfigure />}
          </h2>
          <p className="text-xs text-gray-500">
            {t('resendHint')}{' '}
            <a
              href="https://resend.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-600 hover:underline"
            >
              {t('resendLink')} →
            </a>
          </p>

          <div>
            <label className="block text-sm text-gray-600 mb-1">{t('resendApiKeyLabel')}</label>
            <input
              type="password"
              value={form.resendApiKey}
              onChange={(e) => update('resendApiKey', e.target.value)}
              placeholder="re_xxxxxxxxxxxxxxxxxxxxx"
              className="w-full border border-gray-300 rounded px-3 py-2 font-mono text-xs"
            />
            <p className="text-xs text-gray-500 mt-1">{t('resendApiKeyHint')}</p>
          </div>

          <div>
            <label className="block text-sm text-gray-600 mb-1">{t('emailFromLabel')}</label>
            <input
              value={form.emailFrom}
              onChange={(e) => update('emailFrom', e.target.value)}
              placeholder="ÉcoleApp <noreply@votre-domaine.com>"
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
            />
            <p className="text-xs text-gray-500 mt-1">{t('emailFromHint')}</p>
          </div>

          <a
            href="https://resend.com/docs"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            🔗 {t('resendDocsLink')} →
          </a>
        </div>

        {/* Cron Secret */}
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 space-y-3">
          <h2 className="font-semibold text-lg">
            ⏰ {t('cronSection')}
            {configured.cronSecret && <BadgeConfigure />}
          </h2>
          <p className="text-xs text-gray-500">{t('cronHint')}</p>
          <div>
            <label className="block text-sm text-gray-600 mb-1">{t('cronSecretLabel')}</label>
            <input
              type="password"
              value={form.cronSecret}
              onChange={(e) => update('cronSecret', e.target.value)}
              placeholder={t('leaveEmptyPlaceholder')}
              className="w-full border border-gray-300 rounded px-3 py-2 font-mono text-xs"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={genererCronSecret}
              className="text-xs bg-gray-800 text-white px-3 py-1.5 rounded hover:bg-gray-900"
            >
              🎲 {t('generateSecret')}
            </button>
            {form.cronSecret && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(form.cronSecret);
                  setMessage('✅ ' + t('secretCopied'));
                }}
                className="text-xs bg-blue-600 text-white px-3 py-1.5 rounded hover:bg-blue-700"
              >
                📋 {t('copy')}
              </button>
            )}
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 space-y-1">
            <p className="font-medium">⚠️ {t('important')}</p>
            <ul className="list-disc list-inside space-y-0.5">
              <li>{t('cronBullet1')}</li>
              <li>{t('cronBullet2')}</li>
              <li>{t('cronBullet3')}</li>
            </ul>
          </div>
          <a
            href="https://vercel.com/docs/cron-jobs"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            🔗 {t('vercelCronLink')} →
          </a>
        </div>

        {message && (
          <div
            className={
              'p-3 rounded ' +
              (message.startsWith('✅') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700')
            }
          >
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? t('saving') : t('saveButton')}
        </button>
      </form>
    </div>
  );
}