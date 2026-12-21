const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('la tarea de COROS renueva antes del vencimiento y no corta si el token todavía sirve', () => {
  const s = fs.readFileSync(path.join(__dirname, '..', 'api', 'coros-sync.js'), 'utf8');
  assert.match(s, /RENEW_AHEAD_SECONDS = 7 \* 24 \* 3600/);
  assert.match(s, /conn\.expires_at < now \+ RENEW_AHEAD_SECONDS/);
  assert.match(s, /else if \(expired\) \{ errors\+\+; continue; \}/);
});
