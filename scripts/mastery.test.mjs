import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer } from 'vite'
import { keyMatchesAccount } from '../server/vaultKeys.mjs'

const store = () => {
  const map = new Map()
  return {
    get length() { return map.size },
    key(i) { return [...map.keys()][i] },
    setItem(key, value) { map.set(key, String(value)) },
    getItem(key) { return map.get(key) ?? null },
    removeItem(key) { map.delete(key) },
  }
}

test('Five subjects survive a clean-device restore alongside old saves, without mixing accounts', async t => {
  const vite = await createServer({ configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  t.after(() => { delete globalThis.window; return vite.close() })
  globalThis.window = { localStorage: store() }
  const { buildAccountSnapshotObject, importAccountSnapshot } = await vite.ssrLoadModule('/src/utils/accountVault.ts')
  const { loadMasteryCertRecord, recordMasteryAttempt } = await vite.ssrLoadModule('/src/utils/antiCheatMasteryEngine.ts')
  const id = '学习_07'
  const progress = 'delta_lexicon_save_v1_' + id
  const gems = 'apex_gem_vault_v22_' + id
  window.localStorage.setItem(progress, '{"level":7}')
  window.localStorage.setItem(gems, '{"total":17}')
  window.localStorage.setItem('apex_account_auth_v1_' + id, 'not game data')
  window.localStorage.setItem('apex_anticheat_v24_学习', '{}')
  const subjects = ['reading', 'listening', 'writing', 'math', 'physics', 'history', 'chinese']
  for (const name of subjects) {
    const attempt = (score, integrityPassed) => recordMasteryAttempt(id, {
      category: name + '_90', score, integrityPassed, authorDefensePassed: name === 'writing' || undefined,
    })
    assert.equal(attempt(89, true).certified90, false)
    assert.equal(attempt(98, false).certified90, false)
    assert.equal(attempt(90, true).certified90, true)
  }
  const snapshot = buildAccountSnapshotObject(id)
  assert.equal(snapshot.keyCount, 3)
  const keys = Object.keys(snapshot.entries).sort()
  for (const key of keys) assert.ok(keyMatchesAccount(key, id))
  const input = ['v1:' + id, ...keys.map(k => k + '=' + snapshot.entries[k])].join('\n')
  assert.equal(snapshot.checksum, createHash('sha256').update(input).digest('hex').slice(0,16))
  window.localStorage = store()
  assert.equal(importAccountSnapshot(JSON.stringify(snapshot), '学习', true).ok, false)
  assert.equal(importAccountSnapshot(JSON.stringify(snapshot), id, true).restoredKeys, 3)
  assert.equal(window.localStorage.getItem(progress), '{"level":7}')
  assert.equal(window.localStorage.getItem(gems), '{"total":17}')
  for (const name of subjects) {
    assert.equal(loadMasteryCertRecord(id)[name + '90Count'], 1)
    assert.equal(loadMasteryCertRecord('学习')[name + '90Count'], 0)
  }
})
