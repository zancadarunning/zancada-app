// La barra de estado (hora, batería) sigue al tema de la app: en iPhone no hay ZancadaDisplay y se usa el control propio de Capacitor.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadApp } = require('./support/load-app');

function enIphone(tema) {
  const app = loadApp();
  const pedidos = [];
  app.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { SystemBars: { setStyle: o => { pedidos.push(o.style); return Promise.resolve(); } } } };
  app.document.documentElement.getAttribute = () => tema;   // lo que deja puesto el interruptor de tema
  app.syncSystemBars();
  return pedidos.join(',');
}

test('iPhone en tema claro: pide íconos oscuros', () => { assert.equal(enIphone('light'), 'LIGHT'); });
test('iPhone en tema oscuro: pide íconos claros', () => { assert.equal(enIphone('dark'), 'DARK'); });
