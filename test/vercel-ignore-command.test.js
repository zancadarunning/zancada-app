// El ignoreCommand de vercel.json salta la compilacion cuando un commit solo toca
// archivos que no se publican (tests, docs, mobile...). Estas pruebas evitan que alguien
// lo amplie y deje de compilar cosas que SI se publican.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'vercel.json'), 'utf8'));
const script = fs.readFileSync(path.join(__dirname, '..', 'scripts', 'vercel-ignore.sh'), 'utf8');
const excluded = [...script.matchAll(/':\(exclude\)([^']+)'/g)].map((m) => m[1]);

test('ignoreCommand existe y usa git diff contra el commit anterior', () => {
  assert.strictEqual(cfg.ignoreCommand, 'sh scripts/vercel-ignore.sh');
  assert.ok(cfg.ignoreCommand.length <= 256, 'Vercel rechaza ignoreCommand de mas de 256 caracteres');
  assert.match(script, /git diff --quiet HEAD\^ HEAD -- \./);
  assert.ok(excluded.length >= 5);
});

test('ignoreCommand no excluye nada que se publique o que participe en la compilacion', () => {
  for (const mustBuild of ['api', 'locales', 'scripts', 'vendor', 'index.html', 'app.js', 'package.json', 'vercel.json', '.vercelignore']) {
    assert.ok(!excluded.includes(mustBuild), mustBuild + ' no puede estar excluido');
  }
});

test('todo lo que excluye esta en .vercelignore o es documentacion', () => {
  const ignore = fs.readFileSync(path.join(__dirname, '..', '.vercelignore'), 'utf8').split('\n').map((l) => l.trim());
  for (const e of excluded) {
    if (e === '*.md') continue;
    assert.ok(ignore.includes(e), e + ' deberia estar tambien en .vercelignore');
  }
});

test('ignoreCommand salta toda rama que no sea main (sin builds de preview)', () => {
  assert.match(script, /\[ "\$VERCEL_GIT_COMMIT_REF" != "main" \] && exit 0/);
  const { spawnSync } = require('node:child_process');
  const run = (ref) => spawnSync('sh', ['-c', cfg.ignoreCommand], { cwd: path.join(__dirname, '..'), env: { ...process.env, VERCEL_GIT_COMMIT_REF: ref } }).status;
  assert.strictEqual(run('mejora/cualquier-cosa'), 0, 'una rama distinta de main se salta (exit 0)');
  assert.strictEqual(run('dependabot/npm_and_yarn/x'), 0);
});
