'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

export default function AffectationPage() {
  const t = useTranslations('AdminAffectation');

  const [classes, setClasses] = useState<any[]>([]);
  const [eleves, setEleves] = useState<any[]>([]);
  const [classeSourceId, setClasseSourceId] = useState('');
  const [classeDestinationId, setClasseDestinationId] = useState('');
  const [selection, setSelection] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/classes')
      .then((r) => r.json())
      .then((data) => setClasses(Array.isArray(data) ? data : []));
  }, []);

  useEffect(() => {
    if (!classeSourceId) {
      setEleves([]);
      setSelection([]);
      return;
    }
    setLoading(true);
    fetch(`/api/classes/${classeSourceId}/eleves`)
      .then((r) => r.json())
      .then((data) => {
        setEleves(Array.isArray(data) ? data : []);
        setSelection([]);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [classeSourceId]);

  function toggleEleve(id: string) {
    setSelection((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id]
    );
  }

  function toggleTout() {
    setSelection((s) =>
      s.length === eleves.length ? [] : eleves.map((e) => e.id)
    );
  }

  async function transferer() {
    if (selection.length === 0) {
      setMessage('❌ ' + t('errorSelectStudent'));
      return;
    }
    if (!classeDestinationId) {
      setMessage('❌ ' + t('errorSelectDestination'));
      return;
    }
    if (classeSourceId === classeDestinationId) {
      setMessage('❌ ' + t('errorSameClass'));
      return;
    }

    setLoading(true);
    setMessage('');

    const classeSource = classes.find((c) => c.id === classeSourceId);

    try {
      const res = await fetch('/api/inscriptions/transferer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          etudiantIds: selection,
          classeSourceId,
          classeDestinationId,
          anneeScolaire: classeSource?.anneeScolaire,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setMessage('✅ ' + data.message);
        const r = await fetch(`/api/classes/${classeSourceId}/eleves`);
        if (r.ok) setEleves(await r.json());
        setSelection([]);
      } else {
        setMessage('❌ ' + (data.erreur || t('errorTransfer')));
      }
    } catch (e) {
      setMessage('❌ ' + t('errorNetwork'));
    } finally {
      setLoading(false);
    }
  }

  const classeDestination = classes.find((c) => c.id === classeDestinationId);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <Link href="/admin/classes" className="text-sm text-blue-600 hover:underline">
        ← {t('backToClasses')}
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-gray-900">🔀 {t('title')}</h1>
        <p className="text-gray-500 mt-1">{t('subtitle')}</p>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.startsWith('✅') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          {message}
        </div>
      )}

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {t('sourceClassLabel')}
          </label>
          <select
            value={classeSourceId}
            onChange={(e) => setClasseSourceId(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">{t('select')}</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom} ({t('studentsCount', { count: c._count?.inscriptions || 0 })})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            {t('destinationClassLabel')}
          </label>
          <select
            value={classeDestinationId}
            onChange={(e) => setClasseDestinationId(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">{t('select')}</option>
            {classes
              .filter((c) => c.id !== classeSourceId)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom} ({t('studentsCount', { count: c._count?.inscriptions || 0 })})
                </option>
              ))}
          </select>
        </div>
      </div>

      {classeSourceId && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">
              {t('classStudents', { count: eleves.length })}
            </h2>
            {eleves.length > 0 && (
              <button
                onClick={toggleTout}
                className="text-xs bg-gray-200 text-gray-700 px-3 py-1 rounded hover:bg-gray-300"
              >
                {selection.length === eleves.length ? t('deselectAll') : t('selectAll')}
              </button>
            )}
          </div>

          {loading ? (
            <p className="p-6 text-center text-gray-500">{t('loading')}</p>
          ) : eleves.length === 0 ? (
            <p className="p-6 text-center text-gray-500">{t('noStudents')}</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="p-3 w-10"></th>
                  <th className="p-3 text-left">{t('colStudent')}</th>
                  <th className="p-3 text-left">{t('colEmail')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {eleves.map((e) => (
                  <tr key={e.id} className={selection.includes(e.id) ? 'bg-blue-50' : 'hover:bg-gray-50'}>
                    <td className="p-3 text-center">
                      <input
                        type="checkbox"
                        checked={selection.includes(e.id)}
                        onChange={() => toggleEleve(e.id)}
                        className="rounded w-4 h-4"
                      />
                    </td>
                    <td className="p-3 font-medium">{e.prenom} {e.nom}</td>
                    <td className="p-3 text-gray-500">{e.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {classeSourceId && eleves.length > 0 && (
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            {t('selectionInfo', { count: selection.length })}
            {classeDestination && (
              <> → {t('toDestination', { name: classeDestination.nom })}</>
            )}
          </div>
          <button
            onClick={transferer}
            disabled={loading || selection.length === 0 || !classeDestinationId}
            className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
          >
            {loading ? t('transferring') : '🔀 ' + t('transferButton')}
          </button>
        </div>
      )}
    </div>
  );
}