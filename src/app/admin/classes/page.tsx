'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

type Niveau = { id: string; code: string; nom: string; ordre: number; actif: boolean };

const NIVEAUX_FALLBACK: Niveau[] = [
  { id: 'fb-1ere_primaire', code: '1ere_primaire', nom: '1ère primaire', ordre: 1, actif: true },
  { id: 'fb-2eme_primaire', code: '2eme_primaire', nom: '2ème primaire', ordre: 2, actif: true },
  { id: 'fb-3eme_primaire', code: '3eme_primaire', nom: '3ème primaire', ordre: 3, actif: true },
  { id: 'fb-4eme_primaire', code: '4eme_primaire', nom: '4ème primaire', ordre: 4, actif: true },
  { id: 'fb-5eme_primaire', code: '5eme_primaire', nom: '5ème primaire', ordre: 5, actif: true },
  { id: 'fb-6eme_primaire', code: '6eme_primaire', nom: '6ème primaire', ordre: 6, actif: true },
  { id: 'fb-7eme', code: '7eme', nom: '7ème', ordre: 7, actif: true },
  { id: 'fb-8eme', code: '8eme', nom: '8ème', ordre: 8, actif: true },
  { id: 'fb-9eme', code: '9eme', nom: '9ème', ordre: 9, actif: true },
  { id: 'fb-1ere', code: '1ere', nom: '1ère', ordre: 10, actif: true },
  { id: 'fb-2eme', code: '2eme', nom: '2ème', ordre: 11, actif: true },
  { id: 'fb-3eme', code: '3eme', nom: '3ème', ordre: 12, actif: true },
  { id: 'fb-4eme', code: '4eme', nom: '4ème', ordre: 13, actif: true },
];

const SUFFIXES = ['A', 'B', 'C', 'D', 'E'];

export default function ClassesPage() {
  const t = useTranslations('Classes');
  const [classes, setClasses] = useState<any[]>([]);
  const [niveaux, setNiveaux] = useState<Niveau[]>([]);
  const [loading, setLoading] = useState(true);

  const [niveau, setNiveau] = useState('');
  const [suffixe, setSuffixe] = useState('');
  const [anneeScolaire, setAnneeScolaire] = useState('2026-2027');
  const [profPrincipalId, setProfPrincipalId] = useState('');

  const [professeurs, setProfesseurs] = useState<any[]>([]);
  const [message, setMessage] = useState('');
  const [generating, setGenerating] = useState(false);
  const [masquerVides, setMasquerVides] = useState(false);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchData() {
    setLoading(true);
    try {
      const [resClasses, resProfs, resNiveaux] = await Promise.all([
        fetch('/api/classes'),
        fetch('/api/utilisateurs?role=PROFESSEUR'),
        fetch('/api/niveaux'),
      ]);

      if (resClasses.ok) setClasses(await resClasses.json());
      if (resProfs.ok) setProfesseurs(await resProfs.json());

      if (resNiveaux.ok) {
        const data: Niveau[] = await resNiveaux.json();
        if (Array.isArray(data) && data.length > 0) {
          setNiveaux([...data].sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0)));
        } else {
          setNiveaux(NIVEAUX_FALLBACK);
        }
      } else {
        console.warn('[classes] API /api/niveaux vide, fallback utilisé');
        setNiveaux(NIVEAUX_FALLBACK);
      }
    } catch (e) {
      console.error(e);
      setNiveaux(NIVEAUX_FALLBACK);
    } finally {
      setLoading(false);
    }
  }

  async function creerClasse(e: React.FormEvent) {
    e.preventDefault();
    if (!niveau || !suffixe) {
      setMessage(`❌ ${t('selectLevelAndSection')}`);
      return;
    }

    const niveauObj = niveaux.find((n) => n.code === niveau);
    const niveauLabel = niveauObj?.nom.split(' ')[0] || niveau;
    const nomComplet = `${niveauLabel} ${suffixe}`;

    const res = await fetch('/api/classes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nom: nomComplet,
        niveau,
        anneeScolaire,
        professeurPrincipalId: profPrincipalId || null,
      }),
    });

    if (res.ok) {
      setMessage(`✅ ${t('classCreated')}`);
      setNiveau('');
      setSuffixe('');
      setProfPrincipalId('');
      fetchData();
    } else {
      const data = await res.json();
      setMessage(`❌ ${data.erreur || t('error')}`);
    }
  }

  async function genererClasses() {
    if (!confirm(t('confirmGenerate'))) {
      return;
    }

    setGenerating(true);
    setMessage('');
    try {
      const res = await fetch('/api/classes/generer', { method: 'POST' });
      const data = await res.json();

      if (res.ok) {
        setMessage(`✅ ${data.message}`);
        fetchData();
      } else {
        setMessage(`❌ ${data.erreur || t('generateError')}`);
      }
    } catch (e) {
      setMessage(`❌ ${t('networkError')}`);
    } finally {
      setGenerating(false);
    }
  }

  async function supprimerClasse(id: string) {
    if (!confirm(t('confirmDeleteClass'))) return;
    const res = await fetch(`/api/classes/${id}`, { method: 'DELETE' });
    if (res.ok) fetchData();
  }

  async function supprimerTout() {
    if (!confirm(t('confirmDeleteAll'))) return;
    if (!confirm(t('confirmDeleteAllSecond'))) return;

    setLoading(true);
    try {
      const res = await fetch('/api/classes?all=true', { method: 'DELETE' });
      if (res.ok) {
        setMessage(`✅ ${t('allDeleted')}`);
        fetchData();
      } else {
        setMessage(`❌ ${t('deleteAllError')}`);
      }
    } catch (e) {
      setMessage(`❌ ${t('networkError')}`);
    } finally {
      setLoading(false);
    }
  }

  const classesFiltrees = masquerVides
    ? classes.filter((c) => (c._count?.inscriptions ?? 0) > 0)
    : classes;

  const nbVides = classes.filter((c) => (c._count?.inscriptions ?? 0) === 0).length;
  const nbNonVides = classes.length - nbVides;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">🏫 {t('title')}</h1>
        <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-medium">
          {classesFiltrees.length} / {classes.length} {t('classesCount')}
        </span>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.startsWith('✅') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          {message}
        </div>
      )}

      {/* Barre d'actions rapides */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex flex-wrap items-center gap-3">
        <button
          onClick={genererClasses}
          disabled={generating || loading}
          className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 disabled:opacity-50 text-sm font-medium"
        >
          {generating ? `⏳ ${t('generating')}` : `⚡ ${t('generateClasses')}`}
        </button>

        <Link
          href="/admin/classes/affectation"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          🔀 {t('changeStudentClass')}
        </Link>

        <button
          onClick={supprimerTout}
          disabled={loading}
          className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 disabled:opacity-50 text-sm font-medium"
        >
          🗑️ {t('deleteAll')}
        </button>

        <div className="ml-auto flex items-center gap-4 text-sm">
          <span className="text-gray-500">
            {t('withStudents', { count: nbNonVides })} · {t('empty', { count: nbVides })}
          </span>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={masquerVides}
              onChange={(e) => setMasquerVides(e.target.checked)}
              className="rounded w-4 h-4"
            />
            <span className="text-gray-700 font-medium">{t('hideEmpty')}</span>
          </label>
        </div>
      </div>

      {/* Formulaire de création manuelle */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h2 className="font-semibold text-lg mb-4">➕ {t('newClass')}</h2>
        <form onSubmit={creerClasse} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('level')}</label>
            <select
              value={niveau}
              onChange={(e) => setNiveau(e.target.value)}
              required
              disabled={niveaux.length === 0}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white disabled:opacity-50"
            >
              <option value="">
                {niveaux.length === 0 ? t('loadingLevels') : t('selectLevel')}
              </option>
              {niveaux.map((n) => (
                <option key={n.id} value={n.code}>{n.nom}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('section')}</label>
            <select
              value={suffixe}
              onChange={(e) => setSuffixe(e.target.value)}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
              disabled={!niveau}
            >
              <option value="">{t('select')}</option>
              {SUFFIXES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('schoolYear')}</label>
            <input
              type="text"
              value={anneeScolaire}
              onChange={(e) => setAnneeScolaire(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('mainTeacher')}</label>
            <select
              value={profPrincipalId}
              onChange={(e) => setProfPrincipalId(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white"
            >
              <option value="">— {t('none')} —</option>
              {professeurs.map((p) => (
                <option key={p.id} value={p.id}>{p.prenom} {p.nom}</option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4 flex justify-end">
            <button
              type="submit"
              disabled={niveaux.length === 0}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-blue-700 transition disabled:opacity-50"
            >
              {t('createClass')}
            </button>
          </div>
        </form>
      </div>

      {/* Tableau des classes */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="p-4 text-left font-semibold text-gray-700">{t('classColumn')}</th>
              <th className="p-4 text-left font-semibold text-gray-700">{t('level')}</th>
              <th className="p-4 text-left font-semibold text-gray-700">{t('yearColumn')}</th>
              <th className="p-4 text-left font-semibold text-gray-700">{t('mainTeacher')}</th>
              <th className="p-4 text-center font-semibold text-gray-700">{t('studentsColumn')}</th>
              <th className="p-4 text-center font-semibold text-gray-700">{t('coursesColumn')}</th>
              <th className="p-4 text-right font-semibold text-gray-700">{t('actionsColumn')}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="p-8 text-center text-gray-500">{t('loading')}</td></tr>
            ) : classesFiltrees.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-gray-500">
                  {masquerVides && classes.length > 0
                    ? t('noClassesWithStudents')
                    : t('noClasses')}
                </td>
              </tr>
            ) : (
              classesFiltrees.map((c) => {
                const nbEleves = c._count?.inscriptions || c.inscriptions?.length || 0;
                const niveauAffichage =
                  niveaux.find((n) => n.code === c.niveau)?.nom || c.niveau;
                return (
                  <tr key={c.id} className="border-b last:border-0 hover:bg-gray-50">
                    <td className="p-4 font-medium text-gray-900">
                      {c.nom}{' '}
                      {nbEleves === 0 && (
                        <span className="ml-2 text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">
                          {t('emptyBadge')}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-gray-600">{niveauAffichage}</td>
                    <td className="p-4 text-gray-600">{c.anneeScolaire}</td>
                    <td className="p-4 text-gray-600">
                      {c.professeurPrincipal ? `${c.professeurPrincipal.prenom} ${c.professeurPrincipal.nom}` : '—'}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-2 py-1 rounded-md text-xs font-medium ${
                        nbEleves > 0 ? 'bg-blue-50 text-blue-700' : 'bg-gray-100 text-gray-400'
                      }`}>
                        {nbEleves}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded-md text-xs font-medium">
                        {c._count?.cours || c.cours?.length || 0}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => supprimerClasse(c.id)}
                        className="text-red-600 hover:text-red-800 hover:bg-red-50 px-3 py-1 rounded-lg transition text-xs font-medium"
                      >
                        {t('delete')}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}