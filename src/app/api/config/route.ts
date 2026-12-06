import { NextResponse } from 'next/server';
import { getConfig, setConfig, AppConfig, invaliderCacheConfig } from '@/lib/config';
import { withAdmin } from '@/lib/api-helpers';

// Valeur sentinelle unique utilisée partout pour "champ masqué / non modifié".
const MASK = '********';

export const GET = withAdmin(async () => {
  const config = await getConfig();
  return NextResponse.json({
    databaseUrl: masquerUrl(config.databaseUrl),
    jwtSecret: config.jwtSecret ? MASK : '',
    appName: config.appName,
    anneeScolaireCourante: config.anneeScolaireCourante,
    logoUrl: config.logoUrl ?? '',
    cronSecret: config.cronSecret ? MASK : '',
    configPassword: config.configPassword ? MASK : '',
    resendApiKey: config.resendApiKey ? MASK : '',
    emailFrom: config.emailFrom ?? '',
    devise: (config as any).devise ?? 'DT',  // ⭐ NOUVEAU
  });
});

export const PUT = withAdmin(async (req, session) => {
  const body = await req.json();
  const current = await getConfig();

  // Champs non sensibles : toujours acceptés (même vides si explicitement envoyés)
  const SAFE_FIELDS = ['appName', 'anneeScolaireCourante', 'logoUrl', 'emailFrom', 'devise'];

  const updated: AppConfig = { ...current } as AppConfig;

  // Champs sensibles : on ne remplace que si la valeur est fournie et non masquée
  for (const [key, value] of Object.entries(body)) {
    if (value === '' || value === undefined || value === MASK) continue;
    if (SAFE_FIELDS.includes(key)) {
      (updated as any)[key] = value;
    } else {
      // Champs sensibles acceptés uniquement avec une vraie valeur
      (updated as any)[key] = value;
    }
  }

  // Cas particulier : les champs safe peuvent être envoyés vides pour être "vidés"
  // (ex: logoUrl = '', emailFrom = '')
  for (const key of SAFE_FIELDS) {
    if (key in body) {
      (updated as any)[key] = body[key];
    }
  }

  await setConfig(updated, session.id);
  invaliderCacheConfig();
  return NextResponse.json({ ok: true });
});

function masquerUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.password) u.password = MASK;
    return u.toString();
  } catch {
    return MASK;
  }
}