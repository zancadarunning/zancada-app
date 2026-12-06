// Pulido 13: chevrones de la cabecera del Plan en una columna, errores del formulario bajo el campo que falló y casillero alineado.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadApp } = require('./support/load-app');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').split(String.fromCharCode(13)).join('');
const APP = read('app.js');
const HTML = read('index.html');

test('Plan: el ⓘ de la fase va a la izquierda del texto y el chevron queda en la misma columna que los de los avisos', () => {
  assert.match(HTML, /\.plan-head\.has-content #plan-phase-row \.info-btn\{order:-1;/);
  assert.match(HTML, /\.plan-head\.has-content #plan-phase-note\.plan-fold::after\{right:0;\}/);
});

test('formularios: el error del email sale bajo el email (y el de la contraseña bajo la contraseña), con el campo en rojo', () => {
  assert.ok(APP.includes('function showFieldError(errEl, inputId, text){'));
  assert.ok(APP.includes("showFieldError(err, 'login-email', t('login_err'))"));
  assert.ok(APP.includes("showFieldError(err, 'signup-email', t('login_err'))"));
  assert.ok(APP.includes("showFieldError(err, 'login-password', t('login_err_password'))"));
  assert.ok(APP.includes("showFieldError(err, 'signup-password', t('login_err_password_weak'))"));
  assert.equal((APP.match(/showFieldError\(err, 'login-email', t\('login_err'\)\)/g) || []).length, 2, 'inicio de sesión y recuperar contraseña');
  assert.match(HTML, /input\[aria-invalid="true"\]\{border-color:var\(--danger\) !important;\}/);
  assert.match(HTML, /\.legal-checkbox-row input\[type="checkbox"\]\{margin-left:0; margin-right:0;\}/);
});

test('showFieldError mueve el mensaje al campo, lo muestra y marca el campo', () => {
  const app = loadApp();
  const field = { children: [], appendChild(el){ el.parentNode = field; } };
  const input = { attrs: {}, closest(){ return field; }, setAttribute(k, v){ this.attrs[k] = v; }, focus(){ this.focused = true; } };
  const err = { parentNode: null, style: {}, textContent: '' };
  app.document.getElementById = id => (id === 'login-email' ? input : null);
  app.showFieldError(err, 'login-email', 'Ingresa un email válido.');
  assert.equal(err.parentNode, field);
  assert.equal(err.textContent, 'Ingresa un email válido.');
  assert.equal(err.style.display, 'block');
  assert.equal(input.attrs['aria-invalid'], 'true');
  assert.equal(input.focused, true);
});
