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
const PLAY_ORDERS_URL = 'https://support.google.com/googleplay/answer/15574897';   // guía oficial de Google para pedir un reembolso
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
    arrAndroid: 'Si pagaste con Google Play: dentro de las 48 horas de la compra, pide el reembolso a Google (Play Store → Pagos y suscripciones → Presupuesto e historial de pedidos → Informar de un problema; guía: {orders}). Pasado ese plazo Google lo deriva al desarrollador: escríbenos a info@zancada.org indicando este código.',
    arrIos: 'Si pagaste con la App Store, el reembolso lo procesa Apple: pídelo en {refund} indicando este código.',
    bajaAndroid: 'Cancela la renovación en Google Play (Pagos y suscripciones → Suscripciones → Zancada → Cancelar) o desde este enlace: {play}. Conservas el acceso hasta el final del período ya pagado.',
    bajaIos: 'Cancela la renovación en tu iPhone (Ajustes → tu nombre → Suscripciones → Zancada → Cancelar) o desde este enlace: {apple}. Conservas el acceso hasta el final del período ya pagado. Si estás en la prueba gratis, cancela al menos 24 horas antes de que termine.',
    foot: 'Guarda este código. Área de Atención al usuario: lunes a viernes de 9 a 17 (hora de Argentina), respondiendo este correo o en info@zancada.org.',
    ownerLine: 'Nuevo pedido'
  },
  en: {
    subj: { arrepentimiento: 'Your withdrawal request at Zancada: {code}', baja: 'Your cancellation request at Zancada: {code}' },
    hi: { arrepentimiento: 'We received your withdrawal request.', baja: 'We received your request to cancel the service.' },
    code: 'Request code', date: 'Date',
    next: 'What happens now',
    arrAndroid: 'If you paid with Google Play: within 48 hours of the purchase, request the refund from Google (Play Store → Payments & subscriptions → Budget & order history → Report a problem; guide: {orders}). After that, Google refers it to the developer: write to us at info@zancada.org quoting this code.',
    arrIos: 'If you paid with the App Store, Apple processes the refund: request it at {refund} quoting this code.',
    bajaAndroid: 'Cancel the renewal in Google Play (Payments & subscriptions → Subscriptions → Zancada → Cancel) or from this link: {play}. You keep access until the end of the period already paid.',
    bajaIos: 'Cancel the renewal on your iPhone (Settings → your name → Subscriptions → Zancada → Cancel) or from this link: {apple}. You keep access until the end of the period already paid. If you are on the free trial, cancel at least 24 hours before it ends.',
    foot: 'Keep this code. User support: Monday to Friday, 9:00 to 17:00 (Argentina time), by replying to this email or at info@zancada.org.',
    ownerLine: 'New request'
  },
  pt: {
    subj: { arrepentimiento: 'Seu pedido de arrependimento no Zancada: {code}', baja: 'Seu pedido de cancelamento no Zancada: {code}' },
    hi: { arrepentimiento: 'Recebemos seu pedido de arrependimento.', baja: 'Recebemos seu pedido de cancelamento do serviço.' },
    code: 'Código do pedido', date: 'Data',
    next: 'O que acontece agora',
    arrAndroid: 'Se você pagou pelo Google Play: dentro de 48 horas da compra, peça o reembolso ao Google (Play Store → Pagamentos e assinaturas → Orçamento e histórico de pedidos → Informar um problema; guia: {orders}). Depois desse prazo o Google encaminha ao desenvolvedor: escreva para info@zancada.org informando este código.',
    arrIos: 'Se você pagou pela App Store, o reembolso é processado pela Apple: peça em {refund} informando este código.',
    bajaAndroid: 'Cancele a renovação no Google Play (Pagamentos e assinaturas → Assinaturas → Zancada → Cancelar) ou por este link: {play}. Você mantém o acesso até o fim do período já pago.',
    bajaIos: 'Cancele a renovação no seu iPhone (Ajustes → seu nome → Assinaturas → Zancada → Cancelar) ou por este link: {apple}. Você mantém o acesso até o fim do período já pago. Se estiver na avaliação gratuita, cancele pelo menos 24 horas antes de ela terminar.',
    foot: 'Guarde este código. Atendimento ao usuário: de segunda a sexta, das 9h às 17h (horário da Argentina), respondendo este e-mail ou em info@zancada.org.',
    ownerLine: 'Novo pedido'
  },
  fr: {
    subj: { arrepentimiento: 'Votre demande de rétractation chez Zancada : {code}', baja: 'Votre demande de résiliation chez Zancada : {code}' },
    hi: { arrepentimiento: 'Nous avons reçu votre demande de rétractation.', baja: 'Nous avons reçu votre demande de résiliation du service.' },
    code: 'Code de la demande', date: 'Date',
    next: 'Et maintenant',
    arrAndroid: 'Si vous avez payé via Google Play : dans les 48 heures suivant l’achat, demandez le remboursement à Google (Play Store → Paiements et abonnements → Budget et historique des commandes → Signaler un problème ; guide : {orders}). Passé ce délai, Google le renvoie au développeur : écrivez-nous à info@zancada.org en indiquant ce code.',
    arrIos: 'Si vous avez payé via l’App Store, c’est Apple qui traite le remboursement : demandez-le sur {refund} en indiquant ce code.',
    bajaAndroid: 'Annulez le renouvellement dans Google Play (Paiements et abonnements → Abonnements → Zancada → Annuler) ou via ce lien : {play}. Vous gardez l’accès jusqu’à la fin de la période déjà payée.',
    bajaIos: 'Annulez le renouvellement sur votre iPhone (Réglages → votre nom → Abonnements → Zancada → Annuler) ou via ce lien : {apple}. Vous gardez l’accès jusqu’à la fin de la période déjà payée. Si vous êtes en essai gratuit, annulez au moins 24 heures avant sa fin.',
    foot: 'Conservez ce code. Assistance : du lundi au vendredi, de 9 h à 17 h (heure d’Argentine), en répondant à ce courriel ou à info@zancada.org.',
    ownerLine: 'Nouvelle demande'
  },
  it: {
    subj: { arrepentimiento: 'La tua richiesta di recesso su Zancada: {code}', baja: 'La tua richiesta di disdetta su Zancada: {code}' },
    hi: { arrepentimiento: 'Abbiamo ricevuto la tua richiesta di recesso.', baja: 'Abbiamo ricevuto la tua richiesta di disdetta del servizio.' },
    code: 'Codice della richiesta', date: 'Data',
    next: 'Cosa succede ora',
    arrAndroid: 'Se hai pagato con Google Play: entro 48 ore dall’acquisto, chiedi il rimborso a Google (Play Store → Pagamenti e abbonamenti → Budget e cronologia ordini → Segnala un problema; guida: {orders}). Dopo questo termine Google lo inoltra allo sviluppatore: scrivici a info@zancada.org indicando questo codice.',
    arrIos: 'Se hai pagato con l’App Store, il rimborso lo elabora Apple: richiedilo su {refund} indicando questo codice.',
    bajaAndroid: 'Annulla il rinnovo su Google Play (Pagamenti e abbonamenti → Abbonamenti → Zancada → Annulla) o da questo link: {play}. Mantieni l’accesso fino alla fine del periodo già pagato.',
    bajaIos: 'Annulla il rinnovo sul tuo iPhone (Impostazioni → il tuo nome → Abbonamenti → Zancada → Annulla) o da questo link: {apple}. Mantieni l’accesso fino alla fine del periodo già pagato. Se sei nella prova gratuita, annulla almeno 24 ore prima che finisca.',
    foot: 'Conserva questo codice. Assistenza: dal lunedì al venerdì, dalle 9 alle 17 (ora argentina), rispondendo a questa e-mail o a info@zancada.org.',
    ownerLine: 'Nuova richiesta'
  },
  de: {
    subj: { arrepentimiento: 'Dein Widerrufsantrag bei Zancada: {code}', baja: 'Deine Kündigung bei Zancada: {code}' },
    hi: { arrepentimiento: 'Wir haben deinen Widerrufsantrag erhalten.', baja: 'Wir haben deine Kündigung des Dienstes erhalten.' },
    code: 'Antragscode', date: 'Datum',
    next: 'Wie es weitergeht',
    arrAndroid: 'Wenn du über Google Play bezahlt hast: Beantrage die Erstattung innerhalb von 48 Stunden nach dem Kauf bei Google (Play Store → Zahlungen und Abos → Budget und Bestellverlauf → Problem melden; Anleitung: {orders}). Danach leitet Google sie an den Entwickler weiter: Schreibe uns an info@zancada.org unter Angabe dieses Codes.',
    arrIos: 'Wenn du über den App Store bezahlt hast, bearbeitet Apple die Erstattung: Beantrage sie unter {refund} und nenne diesen Code.',
    bajaAndroid: 'Beende die Verlängerung in Google Play (Zahlungen und Abos → Abos → Zancada → Kündigen) oder über diesen Link: {play}. Du behältst den Zugang bis zum Ende des bereits bezahlten Zeitraums.',
    bajaIos: 'Beende die Verlängerung auf deinem iPhone (Einstellungen → dein Name → Abonnements → Zancada → Kündigen) oder über diesen Link: {apple}. Du behältst den Zugang bis zum Ende des bereits bezahlten Zeitraums. Wenn du im kostenlosen Testzeitraum bist, kündige mindestens 24 Stunden vor dessen Ende.',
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
