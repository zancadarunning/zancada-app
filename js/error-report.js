// Aviso de errores de la app: cuando algo falla sin que nadie lo atrape, se manda al servidor (api/client-error) para verlo en Sentry.
// Se carga antes que app.js para ver también los fallos del arranque. Solo sale con sesión iniciada; antes de eso queda en espera.
// Privacidad: viajan el texto del error ya limpio, archivo y línea, la pantalla, la versión y la plataforma. Nada de la persona ni de sus carreras.
// El mismo archivo lo usa el servidor para volver a limpiar lo que llega (no se confía en el teléfono).
(function () {
  var MAX_PER_SESSION = 5;
  // Cortes de red y avisos del navegador: pasan en el uso normal y no son fallos de la app.
  var NOISE = /^script error\.?$|failed to fetch|networkerror|network request failed|load failed|aborterror|resizeobserver loop/i;

  function clean(text) {
    return String(text == null ? '' : text)
      .slice(0, 2000)
      .replace(/(https?:\/\/[^\s?#'")]+)[?#][^\s'")]*/g, '$1')
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '[correo]')
      .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[clave]')
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
      .replace(/-?\d{1,3}\.\d{3,}/g, '[numero]')
      .replace(/\d{6,}/g, '[numero]')
      .replace(/[A-Za-z0-9_-]{32,}/g, '[clave]')
      // Entre comillas solo se conservan nombres cortos del programa (por ejemplo, la propiedad que faltaba); cualquier otro contenido se borra.
      .replace(/(["'`])((?:(?!\1)[^\n])*)\1/g, function (all, quote, inner) { return /^[A-Za-z_$][\w$.-]{0,39}$/.test(inner) ? all : quote + '…' + quote; })
      .slice(0, 300);
  }

  function ownFrames(stack) {
    var re = /(?:^|[\/(\s@])(app\.js|(?:js|locales|vendor)\/[\w.-]+\.js)(?:\?[^:\s)]*)?:(\d+):(\d+)/g;
    var out = [], m;
    while (out.length < 8 && (m = re.exec(String(stack || '')))) out.push(m[1] + ':' + m[2] + ':' + m[3]);
    return out;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { clean: clean, ownFrames: ownFrames };
  if (typeof window === 'undefined') return;

  var queue = [], seen = {}, count = 0, sender = null, busy = false;

  function screen() {
    var view = document.querySelector('.view.active');
    return view ? view.id : '';
  }

  function add(message, stack) {
    try {
      if (count >= MAX_PER_SESSION || !message || NOISE.test(message)) return;
      var frames = ownFrames(stack);
      if (!frames.length) return;   // extensiones y código ajeno
      var text = clean(message);
      if (seen[text]) return;
      seen[text] = true;
      count++;
      var cap = window.Capacitor;
      queue.push({
        message: text,
        stack: frames,
        screen: screen(),
        version: typeof APP_VERSION === 'string' ? APP_VERSION : '',
        platform: cap && cap.getPlatform ? cap.getPlatform() : 'web'
      });
      flush();
    } catch (e) { /* el aviso nunca puede romper la app */ }
  }

  function flush() {
    if (busy || !sender || !queue.length) return;
    busy = true;
    var done = function (sent) {
      busy = false;
      if (sent === false) return;   // sin sesión todavía: queda en espera
      queue.shift();
      flush();
    };
    try {
      Promise.resolve(sender(queue[0])).then(done, function () { done(true); });
    } catch (e) { done(true); }
  }

  window.addEventListener('error', function (e) {
    if (!e || !e.message) return;   // imágenes o archivos que no cargan no traen mensaje
    add(e.message, (e.error && e.error.stack) || (e.filename + ':' + e.lineno + ':' + e.colno));
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    if (r && r.stack) add((r.name || 'Error') + ': ' + r.message, r.stack);
  });

  window.zancadaErrors = {
    connect: function (fn) { sender = fn; flush(); },
    flush: flush
  };
})();
