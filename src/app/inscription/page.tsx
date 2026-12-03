'use client';

import { useState, useEffect, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

const NIVEAUX_FALLBACK = [
  { id: 'fb-1ere_primaire', code: '1ere_primaire', nom: '1ère année primaire', ordre: 1 },
  { id: 'fb-2eme_primaire', code: '2eme_primaire', nom: '2ème année primaire', ordre: 2 },
  { id: 'fb-3eme_primaire', code: '3eme_primaire', nom: '3ème année primaire', ordre: 3 },
  { id: 'fb-4eme_primaire', code: '4eme_primaire', nom: '4ème année primaire', ordre: 4 },
  { id: 'fb-5eme_primaire', code: '5eme_primaire', nom: '5ème année primaire', ordre: 5 },
  { id: 'fb-6eme_primaire', code: '6eme_primaire', nom: '6ème année primaire', ordre: 6 },
  { id: 'fb-7eme', code: '7eme', nom: '7ème année', ordre: 7 },
  { id: 'fb-8eme', code: '8eme', nom: '8ème année', ordre: 8 },
  { id: 'fb-9eme', code: '9eme', nom: '9ème année', ordre: 9 },
  { id: 'fb-1ere', code: '1ere', nom: '1ère année sec.', ordre: 10 },
  { id: 'fb-2eme', code: '2eme', nom: '2ème année sec.', ordre: 11 },
  { id: 'fb-3eme', code: '3eme', nom: '3ème année sec.', ordre: 12 },
  { id: 'fb-4eme', code: '4eme', nom: '4ème année sec.', ordre: 13 },
];

type Niveau = { id: string; code: string; nom: string; ordre: number };

export default function InscriptionPage() {
  const t = useTranslations('Inscription');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [niveaux, setNiveaux] = useState<Niveau[]>([]);

  useEffect(() => {
    fetch('/api/niveaux')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('API error'))))
      .then((data: Niveau[]) => {
        if (Array.isArray(data) && data.length > 0) {
          setNiveaux([...data].sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0)));
        } else {
          setNiveaux(NIVEAUX_FALLBACK);
        }
      })
      .catch(() => {
        console.warn('[inscription] API /api/niveaux échouée, fallback utilisé');
        setNiveaux(NIVEAUX_FALLBACK);
      });
  }, []);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError('');

    const formData = new FormData(event.currentTarget);
    const data = {
      nom: String(formData.get('nom') ?? '').trim(),
      prenom: String(formData.get('prenom') ?? '').trim(),
      emailEleve: String(formData.get('emailEleve') ?? '').trim(),
      emailParent: String(formData.get('emailParent') ?? '').trim(),
      nomParent: String(formData.get('nomParent') ?? '').trim(),
      prenomParent: String(formData.get('prenomParent') ?? '').trim(),
      telephone: String(formData.get('telephone') ?? '').trim(),
      niveauDemande: String(formData.get('niveauDemande') ?? '').trim(),
    };

    const nextErrors: Record<string, string> = {};
    if (!data.nom) nextErrors.nom = t('errorNom');
    if (!data.prenom) nextErrors.prenom = t('errorPrenom');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.emailEleve)) {
      nextErrors.emailEleve = t('errorEmailEleve');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.emailParent)) {
      nextErrors.emailParent = t('errorEmailParent');
    }
    if (!data.nomParent) nextErrors.nomParent = t('errorNomParent');
    if (!data.prenomParent) nextErrors.prenomParent = t('errorPrenomParent');
    if (!data.niveauDemande) nextErrors.niveauDemande = t('errorNiveau');

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);

    try {
      const res = await fetch('/api/demandes-inscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await res.json();

      if (!res.ok) {
        setServerError(result.erreur ?? t('errorServer'));
        return;
      }

      setSuccess(true);
    } catch {
      setServerError(t('errorNetwork'));
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
        <div className="bg-white p-8 rounded-2xl shadow-md max-w-md w-full text-center space-y-4">
          <div className="text-4xl">✅</div>
          <h1 className="text-2xl font-bold text-gray-900">{t('successTitle')}</h1>
          <p className="text-gray-600">{t('successMessage')}</p>
          <Link href="/login" className="inline-block text-blue-600 hover:underline text-sm">
            {t('backToLogin')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="bg-white p-8 rounded-2xl shadow-md w-full max-w-lg space-y-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">📝 {t('title')}</h1>
          <p className="text-sm text-gray-500 mt-1">{t('subtitle')}</p>
        </div>

        {serverError && (
          <div className="bg-red-50 text-red-700 text-sm p-3 rounded-lg border border-red-200">
            {serverError}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div className="border-b pb-2">
            <h2 className="text-sm font-semibold text-gray-700 mb-2">👦 {t('studentSection')}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('lastName')}</label>
                <input
                  name="nom"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ben Ali"
                />
                {errors.nom && <p className="text-xs text-red-500 mt-1" role="alert">{errors.nom}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('firstName')}</label>
                <input
                  name="prenom"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ahmed"
                />
                {errors.prenom && <p className="text-xs text-red-500 mt-1" role="alert">{errors.prenom}</p>}
              </div>
            </div>
            <div className="mt-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('studentEmail')}</label>
              <input
                name="emailEleve"
                type="email"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="eleve@email.com"
              />
              {errors.emailEleve && <p className="text-xs text-red-500 mt-1" role="alert">{errors.emailEleve}</p>}
            </div>
          </div>

          <div className="border-b pb-2">
            <h2 className="text-sm font-semibold text-gray-700 mb-2">👨‍👩‍👦 {t('parentSection')}</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('parentLastName')}</label>
                <input
                  name="nomParent"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Ben Ali"
                />
                {errors.nomParent && <p className="text-xs text-red-500 mt-1" role="alert">{errors.nomParent}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{t('parentFirstName')}</label>
                <input
                  name="prenomParent"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Mohamed"
                />
                {errors.prenomParent && <p className="text-xs text-red-500 mt-1" role="alert">{errors.prenomParent}</p>}
              </div>
            </div>
            <div className="mt-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('parentEmail')}</label>
              <input
                name="emailParent"
                type="email"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="parent@email.com"
              />
              {errors.emailParent && <p className="text-xs text-red-500 mt-1" role="alert">{errors.emailParent}</p>}
            </div>
            <div className="mt-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">{t('phone')}</label>
              <input
                name="telephone"
                type="tel"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="+216 XX XXX XXX"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('level')}</label>
            <select
              name="niveauDemande"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              defaultValue=""
              disabled={niveaux.length === 0}
            >
              <option value="" disabled>
                {niveaux.length === 0 ? t('loadingLevels') : t('selectLevel')}
              </option>
              {niveaux.map((n) => (
                <option key={n.id} value={n.code}>{n.nom}</option>
              ))}
            </select>
            {errors.niveauDemande && <p className="text-xs text-red-500 mt-1" role="alert">{errors.niveauDemande}</p>}
          </div>

          <button
            type="submit"
            disabled={loading || niveaux.length === 0}
            className="w-full bg-blue-600 text-white py-2.5 rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 transition"
          >
            {loading ? t('submitting') : t('submit')}
          </button>
        </form>

        <p className="text-center text-xs text-gray-500">
          {t('alreadyRegistered')}{' '}
          <Link href="/login" className="text-blue-600 hover:underline">{t('login')}</Link>
        </p>
      </div>
    </div>
  );
}