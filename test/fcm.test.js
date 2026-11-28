// Avisos a la app nativa (api/_lib/fcm.js) con la librería firebase-admin REAL: solo se reemplaza el último paso (Messaging.send, que sale a la red).
// Al subir a firebase-admin 14 desapareció la API vieja (admin.apps / admin.credential / admin.messaging) y todos los envíos fallaban; las demás pruebas
// reemplazan fcm.js entero y no lo veían.
const test = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync } = require('node:crypto');
const { getApps } = require('firebase-admin/app');
const { Messaging, FirebaseMessagingError } = require('firebase-admin/messaging');

const privateKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ type: 'pkcs8', format: 'pem' });
process.env.FIREBASE_SERVICE_ACCOUNT_JSON = JSON.stringify({ project_id: 'prueba-local', client_email: 'a@prueba-local.iam.gserviceaccount.com', private_key: privateKey });

const sent = [];
let failWith = null;
Messaging.prototype.send = async function (message) { if (failWith) throw failWith; sent.push(message); return 'id'; };
const { sendFcmPush } = require('../api/_lib/fcm');

test('manda el aviso con la librería instalada, con y sin etiqueta, usando una sola app', async () => {
  assert.equal(await sendFcmPush('tok-1', 'Zancada', 'Hola'), false);
  assert.equal(await sendFcmPush('tok-2', 'Zancada', 'Carrera cargada', { tag: 'run' }), false);
  assert.deepEqual(sent[0], { token: 'tok-1', notification: { title: 'Zancada', body: 'Hola' } });
  assert.equal(sent[1].android.notification.tag, 'run');
  assert.equal(sent[1].apns.headers['apns-collapse-id'], 'run');
  assert.equal(getApps().length, 1);
});

test('token muerto -> true (se borra); otros errores se relanzan', async () => {
  failWith = FirebaseMessagingError.fromServerError('UNREGISTERED');
  assert.equal(await sendFcmPush('tok-viejo', 'a', 'b'), true);
  failWith = FirebaseMessagingError.fromServerError('UNAVAILABLE');
  await assert.rejects(sendFcmPush('tok-1', 'a', 'b'), e => e === failWith);
  failWith = null;
});
