import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('a future ZIP reproduces, includes the license and rejects tampering', async t => {
  const cwd = await mkdtemp(join(tmpdir(), 'civitai-release-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  for (const name of ['plugins', 'scripts/package.py', 'release.json', 'LICENSE']) {
    await cp(name, join(cwd, name), { recursive: true });
  }
  const run = (...args) => spawnSync(process.platform === 'win32' ? 'python' : 'python3',
    ['-I', '-B', 'scripts/package.py', ...args], { cwd, encoding: 'utf8' });
  const version = '9999.0.0';
  await writeFile(join(cwd, 'package.json'), JSON.stringify({version}));
  const prepared = run('--prepare');
  assert.equal(prepared.status, 0, prepared.stderr);
  assert.match(run('--prepare').stderr, /Bump package/);
  const built = run('--write');
  assert.equal(built.status, 0, built.stderr);
  const zip = await readFile(join(cwd, 'civitai-assistant-' + version + '.zip'));
  assert.equal(createHash('sha256').update(zip).digest('hex'), prepared.stdout.trim());
  assert.ok(zip.includes(await readFile('LICENSE')));
  assert.match(run('--write').stderr, /FileExistsError/);
  await writeFile(join(cwd, 'plugins/civitai-assistant/plugin.json'), '{}');
  assert.match(run().stderr, /Review changed file/);
});
