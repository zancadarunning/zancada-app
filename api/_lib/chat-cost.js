// api/_lib/chat-cost.js
//
// Cuánto cuesta cada respuesta de Zonda (y del traductor), para poder seguir el saldo de Claude sin entrar a la consola de Anthropic.
//
// La API de Anthropic devuelve en cada respuesta cuántos tokens usó (`usage`): entrada sin caché, entrada escrita en caché, entrada leída de
// caché y salida. Acá se multiplican por el precio del modelo y se guarda una fila por respuesta en la tabla zonda_costs (sql/zonda_costs.sql).
// La tabla NO guarda quién habló ni qué dijo: solo fecha, modelo, tokens y costo. Así sirve para sumar el gasto sin sumar datos de personas.
//
// Precios en USD por millón de tokens, leídos en https://platform.claude.com/docs/en/about-claude/pricing el 2026-12-17.
// Si Anthropic cambia un precio, se actualiza esta tabla (el costo guardado es una estimación: la factura real está en la consola).
// Un modelo que no esté acá se guarda igual con sus tokens y costo vacío, para no perder el dato.

const PRICES = {
  // Haiku 5.5 tiene dos tarifas según el largo del pedido: hasta 100.000 tokens de entrada (contando caché) y más de eso.
  'claude-haiku-5-5': { input: 0.10, cacheWrite5m: 0.125, cacheWrite1h: 0.20, cacheRead: 0.01, output: 0.50,
    long: { threshold: 100000, input: 0.50, cacheWrite5m: 0.625, cacheWrite1h: 1.00, cacheRead: 0.05, output: 2.50 } },
  'claude-haiku-4-5': { input: 1.00, cacheWrite5m: 1.25, cacheWrite1h: 2.00, cacheRead: 0.10, output: 5.00 },
  'claude-sonnet-5-5': { input: 2.00, cacheWrite5m: 2.50, cacheWrite1h: 4.00, cacheRead: 0.10, output: 10.00 },
  'claude-sonnet-5': { input: 2.00, cacheWrite5m: 2.50, cacheWrite1h: 4.00, cacheRead: 0.20, output: 10.00 },
  'claude-sonnet-4-6': { input: 3.00, cacheWrite5m: 3.75, cacheWrite1h: 6.00, cacheRead: 0.30, output: 15.00 },
  'claude-opus-5-5': { input: 4.00, cacheWrite5m: 5.00, cacheWrite1h: 8.00, cacheRead: 0.20, output: 20.00 }
};

const int = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

// usage: el objeto `usage` de la respuesta de Anthropic. Devuelve los tokens ya separados por tipo.
function tokensFromUsage(usage) {
  const u = usage && typeof usage === 'object' ? usage : {};
  const cacheWrite = int(u.cache_creation_input_tokens);
  // Si viene el detalle por duración de caché se usa; si no, toda la escritura cuenta como la de 5 minutos (la más común).
  const detail = u.cache_creation && typeof u.cache_creation === 'object' ? u.cache_creation : null;
  const write1h = detail ? int(detail.ephemeral_1h_input_tokens) : 0;
  const write5m = detail ? int(detail.ephemeral_5m_input_tokens) : cacheWrite;
  return {
    input: int(u.input_tokens),
    output: int(u.output_tokens),
    cacheRead: int(u.cache_read_input_tokens),
    cacheWrite5m: write5m,
    cacheWrite1h: write1h
  };
}

// Costo estimado en USD de una respuesta, o null si el modelo no está en la tabla de precios.
function estimateCostUsd(model, usage) {
  const base = PRICES[model];
  if (!base) return null;
  const t = tokensFromUsage(usage);
  const promptTokens = t.input + t.cacheRead + t.cacheWrite5m + t.cacheWrite1h;
  const p = base.long && promptTokens > base.long.threshold ? base.long : base;
  const usd = (t.input * p.input + t.cacheWrite5m * p.cacheWrite5m + t.cacheWrite1h * p.cacheWrite1h + t.cacheRead * p.cacheRead + t.output * p.output) / 1e6;
  return Math.round(usd * 1e8) / 1e8;   // 8 decimales: alcanza para respuestas de fracciones de centavo
}

// La fila que se guarda en zonda_costs. kind: 'chat' (Zonda) o 'translate' (traductor de sesiones).
function costRow(model, kind, usage) {
  const t = tokensFromUsage(usage);
  return {
    model: typeof model === 'string' ? model.slice(0, 80) : 'desconocido',
    kind: kind === 'translate' ? 'translate' : 'chat',
    input_tokens: t.input,
    output_tokens: t.output,
    cache_read_tokens: t.cacheRead,
    cache_write_tokens: t.cacheWrite5m + t.cacheWrite1h,
    cost_usd: estimateCostUsd(model, usage)
  };
}

// Guarda la fila en Supabase. Nunca tira: si falla (tabla todavía no creada, Supabase caído), lo deja en el log y el chat sigue igual.
// Se espera con un tope corto (3 s) antes de responder, porque en Vercel lo que queda corriendo después de responder se puede cortar.
async function recordChatCost({ base, key, model, kind, usage, fetchImpl }) {
  if (!base || !key || !usage) return false;
  const doFetch = fetchImpl || require('./fetch-with-timeout').fetchWithTimeout;
  try {
    const r = await doFetch(`${base}/rest/v1/zonda_costs`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(costRow(model, kind, usage))
    }, 3000);
    if (!r.ok) { console.error('chat: no se pudo guardar el costo', r.status); return false; }
    return true;
  } catch (e) {
    console.error('chat: no se pudo guardar el costo —', (e && e.message) || e);
    return false;
  }
}

module.exports = { PRICES, tokensFromUsage, estimateCostUsd, costRow, recordChatCost };
