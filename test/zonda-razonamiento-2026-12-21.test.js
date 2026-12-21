const test = require('node:test');
const assert = require('node:assert/strict');
const { scrubModelOutput, sanitizeChatRequest, SYSTEM_PREFIXES } = require('../api/_lib/chat-guard');

test('lo que responde el modelo se puede devolver en la vuelta de herramientas sin que el servidor lo rechace', () => {
  const out = scrubModelOutput([
    { type: 'thinking', thinking: '', signature: 'x' },
    { type: 'tool_use', id: 'toolu_1', name: 'cancelar_sesion', input: {} }
  ]);
  const checked = sanitizeChatRequest({ system: SYSTEM_PREFIXES.coach, messages: [
    { role: 'user', content: 'cancela la de hoy' },
    { role: 'assistant', content: out },
    { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'toolu_1', content: 'ok' }] }
  ] });
  assert.equal(checked.ok, true, checked.reason);
});
