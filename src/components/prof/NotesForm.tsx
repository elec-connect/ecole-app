'use client';

import { useState } from 'react';
import { useTranslations, useFormatter } from 'next-intl';

type TypeNote = 'CONTROLE' | 'EXAMEN' | 'DEVOIR';

type Etudiant = { id: string; nom: string; prenom: string; email: string };

type Note = {
  id: string;
  etudiantId: string;
  type: TypeNote;
  valeur: number;
  coefficient: number;
  date: string;
  commentaire?: string | null;
};

const TYPE_STYLES: Record<TypeNote, string> = {
  CONTROLE: 'bg-blue-100 text-blue-700',
  EXAMEN: 'bg-orange-100 text-orange-700',
  DEVOIR: 'bg-yellow-100 text-yellow-700',
};

const TYPE_VALUES: TypeNote[] = ['CONTROLE', 'EXAMEN', 'DEVOIR'];

interface Props {
  coursId: string;
  matiereId: string;
  etudiants: Etudiant[];
  notesInitiales: Note[];
}

export function NotesForm({ coursId, matiereId, etudiants, notesInitiales }: Props) {
  const t = useTranslations('NotesForm');
  const format = useFormatter();

  const [notes, setNotes] = useState<Note[]>(notesInitiales);
  const [etudiantId, setEtudiantId] = useState('');
  const [type, setType] = useState<TypeNote>('CONTROLE');
  const [valeur, setValeur] = useState('');
  const [coefficient, setCoefficient] = useState('1');
  const [commentaire, setCommentaire] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  function formatDate(date: string): string {
    return format.dateTime(new Date(date), { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  async function ajouterNote(e: React.FormEvent) {
    e.preventDefault();
    setMessage('');

    const v = parseFloat(valeur);
    if (isNaN(v) || v < 0 || v > 20) {
      setMessage('❌ ' + t('errorInvalidNote'));
      return;
    }
    if (!etudiantId) {
      setMessage('❌ ' + t('errorSelectStudent'));
      return;
    }

    setLoading(true);
    const res = await fetch('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        etudiantId,
        matiereId,
        type,
        valeur: v,
        coefficient: parseInt(coefficient) || 1,
        commentaire: commentaire || null,
      }),
    });
    setLoading(false);

    if (!res.ok) {
      setMessage('❌ ' + t('errorGeneric'));
      return;
    }

    const nouvelle: Note = await res.json();
    setNotes([nouvelle, ...notes]);
    setMessage('✅ ' + t('successAdded'));
    setValeur('');
    setCommentaire('');
  }

  async function supprimerNote(id: string) {
    if (!confirm(t('confirmDelete'))) return;
    const res = await fetch('/api/notes/' + id, { method: 'DELETE' });
    if (res.ok) setNotes(notes.filter((n) => n.id !== id));
  }

  return (
    <div className="space-y-6">
      <form onSubmit={ajouterNote} className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 space-y-4">
        <h2 className="font-semibold text-gray-900">➕ {t('addTitle')}</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('studentLabel')}</label>
            <select
              value={etudiantId}
              onChange={(e) => setEtudiantId(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="">{t('selectStudent')}</option>
              {etudiants.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.prenom} {e.nom}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('typeLabel')}</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as TypeNote)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              {TYPE_VALUES.map((tv) => (
                <option key={tv} value={tv}>
                  {t(`type_${tv}`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('noteLabel')}</label>
            <input
              type="number"
              step="0.25"
              min="0"
              max="20"
              value={valeur}
              onChange={(e) => setValeur(e.target.value)}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('coefficientLabel')}</label>
            <input
              type="number"
              min="1"
              max="10"
              value={coefficient}
              onChange={(e) => setCoefficient(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('commentLabel')}</label>
            <input
              value={commentaire}
              onChange={(e) => setCommentaire(e.target.value)}
              placeholder={t('commentPlaceholder')}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? t('adding') : t('addButton')}
          </button>
          {message && <span className="text-sm">{message}</span>}
        </div>
      </form>

      <div>
        <h2 className="font-semibold text-gray-900 mb-3">📋 {t('listTitle', { count: notes.length })}</h2>
        <div className="overflow-x-auto rounded-xl border border-gray-100">
          <table className="w-full bg-white">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colStudent')}</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colType')}</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colNote')}</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colCoef')}</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colDate')}</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-gray-600 uppercase">{t('colActions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {notes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-gray-400 text-sm">{t('noNotes')}</td>
                </tr>
              ) : (
                notes.map((n) => {
                  const etu = etudiants.find((e) => e.id === n.etudiantId);
                  return (
                    <tr key={n.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium">
                        {etu ? etu.prenom + ' ' + etu.nom : '—'}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className={'px-2 py-0.5 rounded-full text-xs ' + TYPE_STYLES[n.type]}>
                          {t(`type_${n.type}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className={'font-semibold ' + (n.valeur >= 10 ? 'text-green-600' : 'text-red-600')}>
                          {n.valeur.toFixed(2)}/20
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">{n.coefficient}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{formatDate(n.date)}</td>
                      <td className="px-4 py-3 text-sm">
                        <button
                          onClick={() => supprimerNote(n.id)}
                          className="px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700"
                        >
                          {t('deleteShort')}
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
    </div>
  );
}