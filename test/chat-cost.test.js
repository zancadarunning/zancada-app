const test = require('node:test');
const assert = require('node:assert/strict');
const { estimateCostUsd, tokensFromUsage, costRow, recordChatCost } = require('../api/_lib/chat-cost');

test('costo de una respuesta típica de Zonda en Haiku 5.5', () => {
  // 5.000 de entrada a 0,10 USD/M + 300 de salida a 0,50 USD/M = 0,0005 + 0,00015
  assert.equal(estimateCostUsd('claude-haiku-5-5', { input_tokens: 5000, output_tokens: 300 }), 0.00065);
});

test('Haiku 5.5 cobra la tarifa larga cuando el pedido pasa de 100.000 tokens contando la caché', () => {
  const usage = { input_tokens: 60000, cache_read_input_tokens: 50000, output_tokens: 1000 };
  // 60.000 × 0,50 + 50.000 × 0,05 + 1.000 × 2,50, todo por millón
  assert.equal(estimateCostUsd('claude-haiku-5-5', usage), 0.035);
});

test('la escritura en caché separa 5 minutos y 1 hora cuando viene el detalle', () => {
  const usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 3000,
    cache_creation: { ephemeral_5m_input_tokens: 1000, ephemeral_1h_input_tokens: 2000 } };
  assert.deepEqual(tokensFromUsage(usage), { input: 0, output: 0, cacheRead: 0, cacheWrite5m: 1000, cacheWrite1h: 2000 });
  // 1.000 × 0,125 + 2.000 × 0,20 por millón
  assert.equal(estimateCostUsd('claude-haiku-5-5', usage), 0.000525);
});

test('sin detalle, toda la escritura en caché cuenta como la de 5 minutos', () => {
  assert.equal(tokensFromUsage({ cache_creation_input_tokens: 800 }).cacheWrite5m, 800);
});

test('modelo desconocido: guarda los tokens y deja el costo vacío', () => {
  const row = costRow('claude-nuevo-9', 'coach', { input_tokens: 10, output_tokens: 5 });
  assert.equal(row.cost_usd, null);
  assert.equal(row.kind, 'chat');
  assert.equal(row.input_tokens, 10);
});

test('el traductor se anota aparte y la fila no lleva datos de la persona', () => {
  const row = costRow('claude-haiku-5-5', 'translate', { input_tokens: 1, output_tokens: 1 });
  assert.equal(row.kind, 'translate');
  assert.deepEqual(Object.keys(row).sort(), ['cache_read_tokens', 'cache_write_tokens', 'cost_usd', 'input_tokens', 'kind', 'model', 'output_tokens']);
});

test('valores raros en usage cuentan como cero', () => {
  assert.deepEqual(tokensFromUsage({ input_tokens: -5, output_tokens: 'x' }), { input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 });
  assert.deepEqual(tokensFromUsage(null), { input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0 });
});

test('recordChatCost manda la fila a zonda_costs', async () => {
  let call;
  const ok = await recordChatCost({ base: 'https://x.supabase.co', key: 'k', model: 'claude-haiku-5-5', kind: 'coach',
    usage: { input_tokens: 1000, output_tokens: 100 }, fetchImpl: async (url, opts, ms) => { call = { url, opts, ms }; return { ok: true }; } });
  assert.equal(ok, true);
  assert.equal(call.url, 'https://x.supabase.co/rest/v1/zonda_costs');
  assert.equal(call.opts.method, 'POST');
  assert.equal(call.ms, 3000);
  assert.equal(JSON.parse(call.opts.body).cost_usd, 0.00015);
});

test('recordChatCost nunca tira: si Supabase falla, el chat sigue', async () => {
  const quiet = console.error; console.error = () => {};
  try {
    assert.equal(await recordChatCost({ base: 'b', key: 'k', model: 'm', usage: {}, fetchImpl: async () => { throw new Error('caído'); } }), false);
    assert.equal(await recordChatCost({ base: 'b', key: 'k', model: 'm', usage: {}, fetchImpl: async () => ({ ok: false, status: 404 }) }), false);
    assert.equal(await recordChatCost({ base: '', key: 'k', model: 'm', usage: {} }), false);
  } finally { console.error = quiet; }
});
