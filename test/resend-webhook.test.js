'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { verifySignature, summarize } = require('../api/_lib/resend-event');

const key = crypto.randomBytes(24);
const secret = 'whsec_' + key.toString('base64');
const sign = (id, ts, body) => 'v1,' + crypto.createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64');

test('firma válida se acepta; cuerpo cambiado, clave mala, vieja o sin secreto se rechazan', () => {
  const body = '{"type":"email.bounced"}', id = 'msg_1', ts = 1000000;
  const h = { 'svix-id': id, 'svix-timestamp': String(ts), 'svix-signature': sign(id, ts, body) };
  assert.equal(verifySignature(body, h, secret, ts), true);
  assert.equal(verifySignature(body + ' ', h, secret, ts), false);
  assert.equal(verifySignature(body, h, 'whsec_' + crypto.randomBytes(24).toString('base64'), ts), false);
  assert.equal(verifySignature(body, h, secret, ts + 301), false, 'más de 5 minutos');
  assert.equal(verifySignature(body, h, '', ts), false);
  assert.equal(verifySignature(body, {}, secret, ts), false);
  const two = Object.assign({}, h, { 'svix-signature': 'v1,AAAA ' + h['svix-signature'] });
  assert.equal(verifySignature(body, two, secret, ts), true, 'varias firmas: sirve cualquiera');
});

test('solo rebote, spam, falla y supresión generan alerta, y sin datos personales', () => {
  assert.equal(summarize({ type: 'email.delivered' }), null);
  assert.equal(summarize({ type: 'email.opened' }), null);
  const s = summarize({ type: 'email.bounced', data: { to: ['alguien@ejemplo.com'], bounce: { type: 'Permanent', subType: 'General' } } });
  assert.deepEqual(s, { type: 'email.bounced', reason: 'Permanent/General' });
  assert.ok(!JSON.stringify(s).includes('@'));
});
