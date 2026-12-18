// api/_lib/withdrawal.js
//
// Piezas puras del "Botón de arrepentimiento" y del "Botón de baja de servicio" (Disposición 954/2025): el código del pedido, la validación del
// correo y los mails (6 idiomas). El endpoint es api/withdrawal.js.

const crypto = require('crypto');

const LANGS = ['es', 'en', 'pt', 'fr', 'it', 'de'];
const KINDS = ['arrepentimiento', 'baja'];
const PLATFORMS = ['android', 'ios', 'web'];
const pickLang = l => (LANGS.includes(l) ? l : 'es');
const pickPlatform = p => (PLATFORMS.includes(p) ? p : 'web');

const PLAY_URL = 'https://play.google.com/store/account/subscriptions?package=org.zancada.app';
const APPLE_SUBS_URL = 'https://apps.apple.com/account/subscriptions';
const PLAY_ORDERS_URL = 'https://play.google.com/store/account/orderhistory';
const APPLE_REFUND_URL = 'https://reportaproblem.apple.com';

// Sin letras que se confunden (0/O, 1/I): el código se lee o se dicta por teléfono.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeCode(kind, now) {
  const year = (now || new Date()).getUTCFullYear();
  let tail = '';
  for (let i = 0; i < 6; i++) tail += ALPHABET[crypto.randomInt(0, ALPHABET.length)];
  return (kind === 'baja' ? 'BAJA' : 'ARR') + '-' + year + '-' + tail;
}

function normalizeEmail(v) {
  const e = String(v == null ? '' : v).trim().toLowerCase();
  if (e.length < 5 || e.length > 254) return '';
  return /^[^\s@<>()"',;:]+@[^\s@<>()"',;:]+\.[^\s@<>()"',;:]{2,}$/.test(e) ? e : '';
}

const T = {
  es: {
    subj: { arrepentimiento: 'Tu pedido de arrepentimiento en Zancada: {code}', baja: 'Tu pedido de baja en Zancada: {code}' },
    hi: { arrepentimiento: 'Recibimos tu pedido de arrepentimiento.', baja: 'Recibimos tu pedido de baja del servicio.' },
    code: 'Código del pedido', date: 'Fecha',
    next: 'Qué pasa ahora',
    arrAndroid: 'Si pagaste con Google Play, el reembolso lo gestiona Google: pídelo en {orders} indicando este código.',
    arrIos: 'Si pagaste con la App Store, el reembolso lo procesa Apple: pídelo en {refund} indicando este código.',
    bajaAndroid: 'Cancela la renovación en Google Play (Pagos y suscripciones → Suscripciones → Zancada → Cancelar) o desde este enlace: {play}. Conservas el acceso hasta el final del período ya pagado.',
    bajaIos: 'Cancela la renovación en tu iPhone (Ajustes → tu nombre → Suscripciones → Zancada → Cancelar) o desde este enlace: {apple}. Conservas el acceso hasta el final del período ya pagado.',
    foot: 'Guarda este código. Atención al usuario: lunes a viernes de 9 a 17 (hora de Argentina), respondiendo este correo o en info@zancada.org.',
    ownerLine: 'Nuevo pedido'
  },
  en: {
    subj: { arrepentimiento: 'Your withdrawal request at Zancada: {code}', baja: 'Your cancellation request at Zancada: {code}' },
    hi: { arrepentimiento: 'We received your withdrawal request.', baja: 'We received your request to cancel the service.' },
    code: 'Request code', date: 'Date',
    next: 'What happens now',
    arrAndroid: 'If you paid with Google Play, Google handles the refund: request it at {orders} quoting this code.',
    arrIos: 'If you paid with the App Store, Apple processes the refund: request it at {refund} quoting this code.',
    bajaAndroid: 'Cancel the renewal in Google Play (Payments & subscriptions → Subscriptions → Zancada → Cancel) or from this link: {play}. You keep access until the end of the period already paid.',
    bajaIos: 'Cancel the renewal on your iPhone (Settings → your name → Subscriptions → Zancada → Cancel) or from this link: {apple}. You keep access until the end of the period already paid.',
    foot: 'Keep this code. User support: Monday to Friday, 9:00 to 17:00 (Argentina time), by replying to this email or at info@zancada.org.',
    ownerLine: 'New request'
  },
  pt: {
    subj: { arrepentimiento: 'Seu pedido de arrependimento no Zancada: {code}', baja: 'Seu pedido de cancelamento no Zancada: {code}' },
    hi: { arrepentimiento: 'Recebemos seu pedido de arrependimento.', baja: 'Recebemos seu pedido de cancelamento do serviço.' },
    code: 'Código do pedido', date: 'Data',
    next: 'O que acontece agora',
    arrAndroid: 'Se você pagou pelo Google Play, o reembolso é tratado pelo Google: peça em {orders} informando este código.',
    arrIos: 'Se você pagou pela App Store, o reembolso é processado pela Apple: peça em {refund} informando este código.',
    bajaAndroid: 'Cancele a renovação no Google Play (Pagamentos e assinaturas → Assinaturas → Zancada → Cancelar) ou por este link: {play}. Você mantém o acesso até o fim do período já pago.',
    bajaIos: 'Cancele a renovação no seu iPhone (Ajustes → seu nome → Assinaturas → Zancada → Cancelar) ou por este link: {apple}. Você mantém o acesso até o fim do período já pago.',
    foot: 'Guarde este código. Atendimento ao usuário: de segunda a sexta, das 9h às 17h (horário da Argentina), respondendo este e-mail ou em info@zancada.org.',
    ownerLine: 'Novo pedido'
  },
  fr: {
    subj: { arrepentimiento: 'Votre demande de rétractation chez Zancada : {code}', baja: 'Votre demande de résiliation chez Zancada : {code}' },
    hi: { arrepentimiento: 'Nous avons reçu votre demande de rétractation.', baja: 'Nous avons reçu votre demande de résiliation du service.' },
    code: 'Code de la demande', date: 'Date',
    next: 'Et maintenant',
    arrAndroid: 'Si vous avez payé via Google Play, le remboursement est géré par Google : demandez-le sur {orders} en indiquant ce code.',
    arrIos: 'Si vous avez payé via l’App Store, c’est Apple qui traite le remboursement : demandez-le sur {refund} en indiquant ce code.',
    bajaAndroid: 'Annulez le renouvellement dans Google Play (Paiements et abonnements → Abonnements → Zancada → Annuler) ou via ce lien : {play}. Vous gardez l’accès jusqu’à la fin de la période déjà payée.',
    bajaIos: 'Annulez le renouvellement sur votre iPhone (Réglages → votre nom → Abonnements → Zancada → Annuler) ou via ce lien : {apple}. Vous gardez l’accès jusqu’à la fin de la période déjà payée.',
    foot: 'Conservez ce code. Assistance : du lundi au vendredi, de 9 h à 17 h (heure d’Argentine), en répondant à ce courriel ou à info@zancada.org.',
    ownerLine: 'Nouvelle demande'
  },
  it: {
    subj: { arrepentimiento: 'La tua richiesta di recesso su Zancada: {code}', baja: 'La tua richiesta di disdetta su Zancada: {code}' },
    hi: { arrepentimiento: 'Abbiamo ricevuto la tua richiesta di recesso.', baja: 'Abbiamo ricevuto la tua richiesta di disdetta del servizio.' },
    code: 'Codice della richiesta', date: 'Data',
    next: 'Cosa succede ora',
    arrAndroid: 'Se hai pagato con Google Play, il rimborso lo gestisce Google: richiedilo su {orders} indicando questo codice.',
    arrIos: 'Se hai pagato con l’App Store, il rimborso lo elabora Apple: richiedilo su {refund} indicando questo codice.',
    bajaAndroid: 'Annulla il rinnovo su Google Play (Pagamenti e abbonamenti → Abbonamenti → Zancada → Annulla) o da questo link: {play}. Mantieni l’accesso fino alla fine del periodo già pagato.',
    bajaIos: 'Annulla il rinnovo sul tuo iPhone (Impostazioni → il tuo nome → Abbonamenti → Zancada → Annulla) o da questo link: {apple}. Mantieni l’accesso fino alla fine del periodo già pagato.',
    foot: 'Conserva questo codice. Assistenza: dal lunedì al venerdì, dalle 9 alle 17 (ora argentina), rispondendo a questa e-mail o a info@zancada.org.',
    ownerLine: 'Nuova richiesta'
  },
  de: {
    subj: { arrepentimiento: 'Dein Widerrufsantrag bei Zancada: {code}', baja: 'Deine Kündigung bei Zancada: {code}' },
    hi: { arrepentimiento: 'Wir haben deinen Widerrufsantrag erhalten.', baja: 'Wir haben deine Kündigung des Dienstes erhalten.' },
    code: 'Antragscode', date: 'Datum',
    next: 'Wie es weitergeht',
    arrAndroid: 'Wenn du über Google Play bezahlt hast, wickelt Google die Erstattung ab: Beantrage sie unter {orders} unter Angabe dieses Codes.',
    arrIos: 'Wenn du über den App Store bezahlt hast, bearbeitet Apple die Erstattung: Beantrage sie unter {refund} und nenne diesen Code.',
    bajaAndroid: 'Beende die Verlängerung in Google Play (Zahlungen und Abos → Abos → Zancada → Kündigen) oder über diesen Link: {play}. Du behältst den Zugang bis zum Ende des bereits bezahlten Zeitraums.',
    bajaIos: 'Beende die Verlängerung auf deinem iPhone (Einstellungen → dein Name → Abonnements → Zancada → Kündigen) oder über diesen Link: {apple}. Du behältst den Zugang bis zum Ende des bereits bezahlten Zeitraums.',
    foot: 'Bewahre diesen Code auf. Support: Montag bis Freitag, 9 bis 17 Uhr (argentinische Zeit), durch Antwort auf diese E-Mail oder unter info@zancada.org.',
    ownerLine: 'Neue Anfrage'
  }
};

// Mail para la persona. Devuelve { subject, text }.
function userMail(o) {
  const m = T[pickLang(o.lang)];
  const kind = o.kind === 'baja' ? 'baja' : 'arrepentimiento';
  const platform = pickPlatform(o.platform);
  const fill = s => s.replace('{play}', PLAY_URL).replace('{apple}', APPLE_SUBS_URL).replace('{refund}', APPLE_REFUND_URL).replace('{orders}', PLAY_ORDERS_URL);
  const steps = [];
  if (kind === 'arrepentimiento') {
    if (platform !== 'ios') steps.push(fill(m.arrAndroid));
    if (platform !== 'android') steps.push(fill(m.arrIos));
    // el arrepentimiento también corta la renovación: se le da el enlace de cada tienda
    if (platform !== 'ios') steps.push(fill(m.bajaAndroid));
    if (platform !== 'android') steps.push(fill(m.bajaIos));
  } else {
    if (platform !== 'ios') steps.push(fill(m.bajaAndroid));
    if (platform !== 'android') steps.push(fill(m.bajaIos));
  }
  const text = [
    m.hi[kind], '',
    m.code + ': ' + o.code,
    m.date + ': ' + (o.when || new Date()).toISOString().slice(0, 16).replace('T', ' ') + ' UTC', '',
    m.next + ':', ...steps.map(s => '- ' + s), '',
    m.foot
  ].join('\n');
  return { subject: m.subj[kind].replace('{code}', o.code), text };
}

// Aviso para quien atiende (info@zancada.org).
function ownerMail(o) {
  const kind = o.kind === 'baja' ? 'baja' : 'arrepentimiento';
  return {
    subject: '[Zancada] ' + (kind === 'baja' ? 'Baja' : 'Arrepentimiento') + ' ' + o.code + ' (' + pickPlatform(o.platform) + ')',
    text: [
      'Nuevo pedido de ' + (kind === 'baja' ? 'baja de la suscripción' : 'arrepentimiento') + '.', '',
      'Código: ' + o.code,
      'Correo: ' + o.email,
      'Cuenta: ' + (o.accountId || 'sin cuenta (formulario web)'),
      'Plataforma: ' + pickPlatform(o.platform),
      'Idioma: ' + pickLang(o.lang), '',
      'Plazo de respuesta: el código ya se informó (en pantalla y por correo). El cobro lo frena la persona en su tienda; esto es la constancia del pedido.',
      pickPlatform(o.platform) === 'ios'
        ? 'Apple: no hay nada que hacer desde acá; la persona cancela la renovación y pide el reembolso en su tienda (ya tiene las instrucciones). Solo responder si escribe.'
        : 'Google Play: no hay nada que hacer desde acá; la persona cancela la renovación y pide el reembolso a Google en su historial de pedidos (ya tiene las instrucciones). Solo responder si escribe.',
      '',
      'Cuando esté atendido, en Supabase: update public.withdrawal_requests set status = \'resuelto\', handled_at = now() where code = \'' + o.code + '\';'
    ].join('\n')
  };
}


const esc = v => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const PAGE = {
  es: { ok: 'Pedido registrado', code: 'Tu código', sent: 'Lo enviamos a tu correo.', notSent: 'No pudimos enviar el correo: guarda este código.', next: 'Atendemos tu pedido en un máximo de 5 días hábiles y te lo confirmamos por correo.', err: 'No pudimos registrar el pedido. Revisa tu correo e inténtalo de nuevo, o escribe a info@zancada.org.', limit: 'Ya registraste varios pedidos hoy. Escribe a info@zancada.org.', back: 'Volver' },
  en: { ok: 'Request registered', code: 'Your code', sent: 'We sent it to your email.', notSent: 'We could not send the email: keep this code.', next: 'We handle your request within 5 business days and confirm by email.', err: 'We could not register the request. Check your email and try again, or write to info@zancada.org.', limit: 'You already registered several requests today. Write to info@zancada.org.', back: 'Back' },
  pt: { ok: 'Pedido registrado', code: 'Seu código', sent: 'Enviamos para o seu e-mail.', notSent: 'Não conseguimos enviar o e-mail: guarde este código.', next: 'Atendemos seu pedido em até 5 dias úteis e confirmamos por e-mail.', err: 'Não conseguimos registrar o pedido. Confira seu e-mail e tente de novo, ou escreva para info@zancada.org.', limit: 'Você já registrou vários pedidos hoje. Escreva para info@zancada.org.', back: 'Voltar' },
  fr: { ok: 'Demande enregistrée', code: 'Votre code', sent: 'Nous l’avons envoyé à votre e-mail.', notSent: 'Nous n’avons pas pu envoyer l’e-mail : conservez ce code.', next: 'Nous traitons votre demande sous 5 jours ouvrés et vous le confirmons par e-mail.', err: 'Nous n’avons pas pu enregistrer la demande. Vérifiez votre e-mail et réessayez, ou écrivez à info@zancada.org.', limit: 'Vous avez déjà enregistré plusieurs demandes aujourd’hui. Écrivez à info@zancada.org.', back: 'Retour' },
  it: { ok: 'Richiesta registrata', code: 'Il tuo codice', sent: 'L’abbiamo inviato alla tua e-mail.', notSent: 'Non siamo riusciti a inviare l’e-mail: conserva questo codice.', next: 'Gestiamo la tua richiesta entro 5 giorni lavorativi e te lo confermiamo via e-mail.', err: 'Non siamo riusciti a registrare la richiesta. Controlla la tua e-mail e riprova, oppure scrivi a info@zancada.org.', limit: 'Hai già registrato diverse richieste oggi. Scrivi a info@zancada.org.', back: 'Indietro' },
  de: { ok: 'Antrag registriert', code: 'Dein Code', sent: 'Wir haben ihn an deine E-Mail gesendet.', notSent: 'Die E-Mail konnte nicht gesendet werden: Bewahre diesen Code auf.', next: 'Wir bearbeiten deinen Antrag innerhalb von 5 Werktagen und bestätigen per E-Mail.', err: 'Der Antrag konnte nicht registriert werden. Prüfe deine E-Mail und versuche es erneut, oder schreibe an info@zancada.org.', limit: 'Du hast heute schon mehrere Anträge registriert. Schreibe an info@zancada.org.', back: 'Zurück' }
};
// Página de respuesta del formulario de la web (zancada.org/arrepentimiento), que no lleva scripts. o: { lang, state: 'ok'|'err'|'limit', code, emailed }
function resultPage(o) {
  const lang = pickLang(o.lang), p = PAGE[lang];
  let body;
  if (o.state === 'ok') {
    body = '<h1>' + esc(p.ok) + '</h1><p>' + esc(p.code) + '</p><p class="code">' + esc(o.code) + '</p><p>' + esc(o.emailed ? p.sent : p.notSent) + '</p><p>' + esc(p.next) + '</p>';
  } else {
    body = '<h1>' + esc(o.state === 'limit' ? p.limit : p.err) + '</h1>';
  }
  return '<!DOCTYPE html><html lang="' + lang + '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Zancada</title>'
    + '<style>:root{color-scheme:light dark}body{font-family:Georgia,serif;max-width:560px;margin:56px auto;padding:0 24px;line-height:1.6}h1{font-size:24px}.code{font-size:32px;letter-spacing:.06em;font-weight:700;user-select:all}a{color:inherit}</style></head><body>'
    + body + '<p><a href="/arrepentimiento.html#' + lang + '">' + esc(p.back) + '</a></p></body></html>';
}

module.exports = { resultPage, esc, makeCode, normalizeEmail, userMail, ownerMail, pickLang, pickPlatform, LANGS, KINDS, PLATFORMS, PLAY_URL, APPLE_SUBS_URL, APPLE_REFUND_URL };
