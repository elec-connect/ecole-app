'use client';

import { useState, useEffect } from 'react';
import { useTranslations, useFormatter } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';

type Cours = {
  id: string;
  classe: { nom: string };
  matiere: { nom: string };
};

type Devoir = {
  id: string;
  titre: string;
  description?: string | null;
  deadline: string;
  fichierUrl?: string | null;
  cours: Cours;
};

export default function DevoirsPage() {
  const t = useTranslations('ProfDevoirs');
  const format = useFormatter();

  const [cours, setCours] = useState<Cours[]>([]);
  const [devoirs, setDevoirs] = useState<Devoir[]>([]);
  const [coursId, setCoursId] = useState('');
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [fichierUrl, setFichierUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function charger() {
    const [rc, rd] = await Promise.all([fetch('/api/cours'), fetch('/api/devoirs')]);
    setCours(await rc.json());
    setDevoirs(await rd.json());
  }

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function creer(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    const res = await fetch('/api/devoirs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        coursId,
        titre,
        description: description || null,
        deadline,
        fichierUrl: fichierUrl || null,
      }),
    });

    setLoading(false);

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      setMessage(`❌ ${err.erreur ?? t('errorGeneric')}`);
      return;
    }

    setMessage('✅ ' + t('successCreated'));
    setTitre('');
    setDescription('');
    setDeadline('');
    setFichierUrl('');
    setCoursId('');
    charger();
  }

  async function supprimer(id: string) {
    if (!confirm(t('confirmDelete'))) return;
    const res = await fetch(`/api/devoirs/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      alert(t('errorGeneric'));
      return;
    }
    setDevoirs(devoirs.filter((d) => d.id !== id));
  }

  function estEnRetard(d: Devoir) {
    return new Date(d.deadline) < new Date();
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{t('title')}</h1>
        <p className="text-gray-500 mt-1">{t('countCreated', { count: devoirs.length })}</p>
      </div>

      <Card>
        <CardTitle className="mb-4">➕ {t('newHomework')}</CardTitle>
        <form onSubmit={creer} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">{t('course')}</label>
            <select
              value={coursId}
              onChange={(e) => setCoursId(e.target.value)}
              required
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
            >
              <option value="">{t('selectCourse')}</option>
              {cours.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.matiere.nom} — {c.classe.nom}
                </option>
              ))}
            </select>
          </div>

          <Input
            label={t('titleLabel')}
            value={titre}
            onChange={(e) => setTitre(e.target.value)}
            required
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t('descriptionLabel')}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              placeholder={t('descriptionPlaceholder')}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('deadlineLabel')}
              </label>
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                required
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <Input
              label={t('fileUrlLabel')}
              value={fichierUrl}
              onChange={(e) => setFichierUrl(e.target.value)}
              placeholder="https://…"
            />
          </div>

          <div className="flex items-center gap-3">
            <Button type="submit" loading={loading}>
              {t('createButton')}
            </Button>
            {message && <span className="text-sm">{message}</span>}
          </div>
        </form>
      </Card>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-gray-900">📋 {t('myHomeworkList')}</h2>
        {devoirs.length === 0 ? (
          <Card>
            <p className="text-gray-500 text-sm">{t('noHomework')}</p>
          </Card>
        ) : (
          devoirs.map((d) => {
            const enRetard = estEnRetard(d);
            return (
              <Card key={d.id} className={enRetard ? 'border-l-4 border-red-400' : 'border-l-4 border-blue-400'}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="font-semibold text-gray-900">{d.titre}</h3>
                      <Badge color={enRetard ? 'red' : 'blue'}>
                        {enRetard ? t('statusOverdue') : t('statusInProgress')}
                      </Badge>
                    </div>
                    <CardDescription>
                      {d.cours.matiere.nom} · {d.cours.classe.nom}
                    </CardDescription>
                    <p className="text-xs text-gray-500 mt-2">
                      📅 {t('deadlineInfo')} : {format.dateTime(new Date(d.deadline), { dateStyle: 'medium', timeStyle: 'short' })}
                    </p>
                    {d.description && (
                      <p className="text-sm text-gray-700 mt-2">{d.description}</p>
                    )}
                    {d.fichierUrl && (
                      <a
                        href={d.fichierUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline mt-2 inline-block"
                      >
                        📎 {t('fileAttached')}
                      </a>
                    )}
                  </div>
                  <Button variant="danger" size="sm" onClick={() => supprimer(d.id)}>
                    {t('deleteShort')}
                  </Button>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}