import type { Database } from './worker';

export type MailEnv = { RESEND_API_KEY?: string; WELCOME_EMAIL_FROM?: string };
const GAME_URL = 'https://chessmahal.edorukalganturk.chatgpt.site/';
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const copy = {
  en: [
    'Welcome to ChessMahal',
    'Your opening journey starts here.',
    'Choose any opening and learn its first variation for free. Complete Master to earn Mahal Seals and unlock more variations.',
    'Open ChessMahal',
    'Your progress follows your Google account across devices.',
  ],
  tr: [
    'ChessMahal’e hoş geldin',
    'Açılış yolculuğun burada başlıyor.',
    'İstediğin açılışı seç ve ilk varyantını ücretsiz öğren. Master aşamasını tamamlayarak Mahal Mührü kazan, yeni varyantlar aç.',
    'ChessMahal’i aç',
    'İlerlemen Google hesabına kaydolur; farklı cihazdan devam edebilirsin.',
  ],
  de: [
    'Willkommen bei ChessMahal',
    'Deine Eröffnungsreise beginnt hier.',
    'Wähle eine Eröffnung und lerne die erste Variante kostenlos. Schließe Master ab, verdiene Mahal-Siegel und schalte weitere Varianten frei.',
    'ChessMahal öffnen',
    'Dein Fortschritt folgt deinem Google-Konto auf andere Geräte.',
  ],
  es: [
    'Te damos la bienvenida a ChessMahal',
    'Tu viaje por las aperturas empieza aquí.',
    'Elige una apertura y aprende gratis su primera variante. Completa Master para ganar Sellos Mahal y desbloquear más variantes.',
    'Abrir ChessMahal',
    'Tu progreso se guarda en tu cuenta de Google y te acompaña en otros dispositivos.',
  ],
  fr: [
    'Bienvenue sur ChessMahal',
    'Ton voyage dans les ouvertures commence ici.',
    'Choisis une ouverture et apprends gratuitement sa première variante. Termine Master pour gagner des sceaux Mahal et débloquer d’autres variantes.',
    'Ouvrir ChessMahal',
    'Ta progression suit ton compte Google sur tes autres appareils.',
  ],
} as const;
export function welcomeMessage(language: string) {
  const c = copy[language as keyof typeof copy] ?? copy.en;
  return {
    subject: c[0],
    text: `${c[0]}\n\n${c[1]}\n${c[2]}\n\n${c[4]}\n\n${c[3]}: ${GAME_URL}`,
    html: `<div style="background:#f7f0df;padding:28px;font-family:Arial,sans-serif;color:#352617;max-width:600px;margin:auto;border:1px solid #b48a49"><div style="background:#174c3c;padding:20px;color:#fff0cf;font-size:28px;font-family:Georgia,serif">ChessMahal</div><h1 style="font-family:Georgia,serif;font-size:26px">${escape(c[0])}</h1><h2 style="font-size:19px">${escape(c[1])}</h2><p style="font-size:16px;line-height:1.6">${escape(c[2])}</p><p style="font-size:16px;line-height:1.6">${escape(c[4])}</p><a href="${GAME_URL}" style="display:inline-block;padding:14px 20px;background:#174c3c;color:#fff0cf;text-decoration:none;border-radius:6px;font-weight:bold">${escape(c[3])}</a></div>`,
  };
}

/** Recipient comes exclusively from a verified Firebase identity, never from request JSON. */
export async function sendWelcome(
  db: Database,
  identity: { uid: string; email?: string },
  language: string,
  env: MailEnv,
  now: number,
) {
  if (!identity.email) return { status: 'unavailable' };
  const content = welcomeMessage(language);
  await db
    .prepare(
      "INSERT OR IGNORE INTO account_welcome(uid,email,content_json,status,created_at) VALUES(?,?,?,'pending',?)",
    )
    .bind(identity.uid, identity.email, JSON.stringify(content), now)
    .run();
  const row = await db
    .prepare('SELECT status,email,content_json,started_at FROM account_welcome WHERE uid=?')
    .bind(identity.uid)
    .first<{ status: string; email: string; content_json: string; started_at: number | null }>();
  if (!row || row.status === 'sent') return { status: row?.status ?? 'unavailable' };
  if (!env.RESEND_API_KEY || !env.WELCOME_EMAIL_FROM) return { status: 'awaiting_setup' };
  // Do not retry an uncertain delivery beyond the provider's 24-hour idempotency window.
  if (row.started_at && now - row.started_at >= 23 * 3600000) return { status: 'needs_review' };
  const claim = await db
    .prepare(
      `UPDATE account_welcome SET status='sending',lease_until=?,started_at=COALESCE(started_at,?)
    WHERE uid=? AND status!='sent' AND (lease_until IS NULL OR lease_until<?)`,
    )
    .bind(now + 600000, now, identity.uid, now)
    .run();
  if (!claim.meta.changes) return { status: 'processing' };
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + env.RESEND_API_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'chessmahal-welcome/' + identity.uid,
      },
      body: JSON.stringify({
        from: env.WELCOME_EMAIL_FROM,
        to: [row.email],
        ...JSON.parse(row.content_json),
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return { status: 'retry_later' };
    const result = (await response.json()) as { id?: string };
    if (!result.id) return { status: 'retry_later' };
    await db
      .prepare("UPDATE account_welcome SET status='sent',sent_at=?,provider_id=? WHERE uid=?")
      .bind(now, result.id, identity.uid)
      .run();
    return { status: 'sent' };
  } catch {
    return { status: 'retry_later' };
  }
}
