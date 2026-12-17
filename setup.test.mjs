import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

test('preview, install, refresh, preserve edits and remove', t => {
  const home = mkdtempSync(join(tmpdir(), 'config-test-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const file = join(home, 'AGENTS.md');
  const run = (...args) => spawnSync(process.execPath,
    [fileURLToPath(new URL('./setup.mjs', import.meta.url)), ...args],
    { encoding: 'utf8', env: { ...process.env, CODEX_HOME: home } });
  const preview = run();
  assert.equal(preview.status, 0);
  assert.equal(preview.stdout.match(/^#{1,2} /gm).length, 4);
  assert.equal(existsSync(file), false);
  for (let i = 0; i < 2; i++) {
    assert.equal(run('--install').status, 0);
    assert.equal(readFileSync(file, 'utf8'), preview.stdout);
  }
  assert.equal(run('--remove').status, 0);
  assert.equal(existsSync(file), false);
  for (const text of ['existing', preview.stdout + 'local edit']) {
    writeFileSync(file, text);
    for (const arg of ['--install', '--remove']) {
      assert.equal(run(arg).status, 1);
      assert.equal(readFileSync(file, 'utf8'), text);
    }
  }
});
