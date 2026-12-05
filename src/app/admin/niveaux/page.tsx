'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';

type Niveau = {
  id: string;
  nom: string;
  code: string;
  ordre: number;
  actif: boolean;
  _count?: { classes: number };
};

export default function AdminNiveauxPage() {
  const t = useTranslations('AdminNiveaux');

  const [niveaux, setNiveaux] = useState<Niveau[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ nom: '', code: '', ordre: 0 });
  const [edition, setEdition] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  async function charger() {
    setLoading(true);
    const res = await fetch('/api/niveaux');
    if (res.ok) setNiveaux(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');

    const url = edition ? `/api/niveaux/${edition}` : '/api/niveaux';
    const method = edition ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });

    const data = await res.json();
    if (res.ok) {
      setMessage(edition ? '✅ ' + t('successUpdated') : '✅ ' + t('successCreated'));
      setForm({ nom: '', code: '', ordre: 0 });
      setEdition(null);
      charger();
    } else {
      setMessage('❌ ' + (data.erreur || t('errorGeneric')));
    }
  }

  async function supprimer(id: string) {
    if (!confirm(t('confirmDelete'))) return;
    const res = await fetch(`/api/niveaux/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok) charger();
    else alert(data.erreur || t('errorGeneric'));
  }

  function editer(n: Niveau) {
    setForm({ nom: n.nom, code: n.code, ordre: n.ordre });
    setEdition(n.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function annuler() {
    setForm({ nom: '', code: '', ordre: 0 });
    setEdition(null);
    setMessage('');
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">🎓 {t('title')}</h1>
        <p className="text-gray-500 mt-1">
          {t('subtitle', { count: niveaux.length })}
        </p>
      </div>

      {message && (
        <div className={`p-3 rounded-lg text-sm ${message.startsWith('✅') ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
          {message}
        </div>
      )}

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100">
        <h2 className="font-semibold mb-4">
          {edition ? '✏️ ' + t('editLevel') : '➕ ' + t('newLevel')}
        </h2>
        <form onSubmit={enregistrer} className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('nameLabel')}</label>
            <input
              value={form.nom}
              onChange={(e) => setForm({ ...form, nom: e.target.value })}
              placeholder={t('namePlaceholder')}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('codeLabel')}</label>
            <input
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toLowerCase().replace(/\s/g, '_') })}
              placeholder={t('codePlaceholder')}
              required
              disabled={!!edition}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono disabled:bg-gray-100"
            />
            {edition && <p className="text-xs text-gray-400 mt-1">{t('codeCannotChange')}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('orderLabel')}</label>
            <input
              type="number"
              value={form.ordre}
              onChange={(e) => setForm({ ...form, ordre: parseInt(e.target.value) || 0 })}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="md:col-span-3 flex gap-3">
            <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 text-sm font-medium">
              {edition ? t('saveButton') : t('createButton')}
            </button>
            {edition && (
              <button type="button" onClick={annuler} className="bg-gray-200 text-gray-900 px-4 py-2 rounded-lg text-sm">
                {t('cancel')}
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="p-3 text-left">{t('colOrder')}</th>
              <th className="p-3 text-left">{t('colName')}</th>
              <th className="p-3 text-left">{t('colCode')}</th>
              <th className="p-3 text-center">{t('colClasses')}</th>
              <th className="p-3 text-center">{t('colActive')}</th>
              <th className="p-3 text-right">{t('colActions')}</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="p-6 text-center text-gray-500">{t('loading')}</td></tr>
            ) : niveaux.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-gray-500">{t('noLevels')}</td></tr>
            ) : (
              niveaux.map((n) => (
                <tr key={n.id} className="border-b last:border-0 hover:bg-gray-50">
                  <td className="p-3 text-gray-500">{n.ordre}</td>
                  <td className="p-3 font-medium">{n.nom}</td>
                  <td className="p-3 font-mono text-xs text-gray-500">{n.code}</td>
                  <td className="p-3 text-center">
                    <span className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded text-xs">
                      {n._count?.classes ?? 0}
                    </span>
                  </td>
                  <td className="p-3 text-center">
                    <span className={`px-2 py-0.5 rounded text-xs ${n.actif ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {n.actif ? t('yes') : t('no')}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex gap-2 justify-end">
                      <button onClick={() => editer(n)} className="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded text-xs">
                        {t('edit')}
                      </button>
                      <button onClick={() => supprimer(n.id)} className="text-red-600 hover:bg-red-50 px-2 py-1 rounded text-xs">
                        {t('deleteShort')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}