import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { keyMatchesAccount } from './vaultKeys.mjs';

const id = '小星_07';
const passcode = randomBytes(16).toString('hex');
const next = randomBytes(16).toString('hex');
function snapshot(value, key = 'delta_lexicon_save_v1_' + id) {
  const checksum = createHash('sha256').update('v1:' + id + '\n' + key + '=' + value).digest('hex').slice(0, 16);
  return { format: 'apex-account-vault', version: 1, accountId: id, exportedAt: Date.now(),
    entries: { [key]: value }, keyCount: 1, checksum };
}

test('Same-prefix accounts, locally stored credentials and drafts are isolated', () => {
  assert.equal(keyMatchesAccount('apex_unit_mission_draft_v1_小星_07_U2', id), true);
  assert.equal(keyMatchesAccount('apex_unit_mission_draft_v1_小星_07_U2', '小星'), false);
  assert.equal(keyMatchesAccount('apex_gem_vault_v22_小星_07', '小星'), false);
  assert.equal(keyMatchesAccount('apex_anticheat_v24_' + id, id), true);
  assert.equal(keyMatchesAccount('apex_anticheat_v24_' + id, '小星'), false);
  assert.equal(keyMatchesAccount('apex_account_auth_v1_' + id, id), false);
});

test('ECS registration, cloud saves, sessions and restart', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'ccgame-test-'));
  let server, base;
  async function start() {
    server = spawn(process.execPath, ['index.mjs'], { cwd: import.meta.dirname,
      env: { ...process.env, DATA_DIR: dir, HOST: '127.0.0.1', PORT: '0' } });
    const [message] = await once(server.stdout, 'data');
    base = String(message).match(/http:\/\/127\.0\.0\.1:\d+/)[0] + '/api';
  }
  async function stop() {
    if (server?.exitCode === null && !server.killed) {
      server.kill();
      await once(server, 'exit');
    }
  }
  t.after(async () => { await stop(); rmSync(dir, { recursive: true, force: true }); });
  await start();
  let origin = 'https://ccgame.bykong.top';
  const disallowed = await fetch(base + '/health', { headers: { Origin: 'https://zhuamax.com' } });
  assert.equal(disallowed.status, 403);
  assert.equal(disallowed.headers.get('access-control-allow-origin'), null);
  async function api(route, status, body, token) {
    const response = await fetch(base + route, {
      method: route.endsWith('/push') ? 'PUT' : body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', Origin: origin,
        ...(token && { Authorization: 'Bearer ' + token }) },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status, route);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    return response.json();
  }
  const credentials = { accountId: id, passcode };
  const valid = { ...credentials, snapshot: snapshot('first') };
  await api('/auth/register', 400, { ...valid, accountId: 'demo@example.org' });
  await api('/auth/register', 400, { ...valid, accountId: '13000000000' });
  await api('/auth/register', 400, { ...valid, email: 'demo@example.org' });
  await api('/auth/register', 400, { ...valid, snapshot: snapshot('wrong', 'delta_lexicon_save_v1_小星') });
  const one = await api('/auth/register', 201, valid);
  await api('/auth/register', 409, valid);
  await api('/auth/login', 401, { ...credentials, passcode: next });
  await api('/auth/parent-reset-password', 404, {});
  await api('/vault/pull', 401);
  // A pre-migration account can sign in and read its existing save on the new host.
  origin = 'https://ccgame.zhuamax.com';
  const two = await api('/auth/login', 200, credentials);
  assert.deepEqual((await api('/vault/pull', 200, undefined, two.token)).snapshot, valid.snapshot);
  const update = { snapshot: snapshot('second'), baseRevision: 1 };
  assert.equal((await api('/vault/push', 200, update, one.token)).revision, 2);
  assert.equal((await api('/vault/push', 200, update, one.token)).revision, 2);
  await api('/vault/push', 409, { ...update, snapshot: snapshot('outdated') }, two.token);
  await api('/auth/change-password', 403, { currentPasscode: next, newPasscode: next }, one.token);
  await api('/auth/change-password', 200, { currentPasscode: passcode, newPasscode: next }, one.token);
  await api('/vault/pull', 401, undefined, two.token);
  await api('/auth/logout', 200, {}, one.token);
  await api('/vault/pull', 401, undefined, one.token);
  await stop();
  await start();
  await api('/auth/login', 401, credentials);
  origin = 'https://kongmac.github.io';
  const again = await api('/auth/login', 200, { accountId: id, passcode: next });
  assert.deepEqual((await api('/vault/pull', 200, undefined, again.token)).snapshot, update.snapshot);
});
