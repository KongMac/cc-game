import { createServer } from 'vite'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

test('Free mini-program uses the Beijing audio origin and local progress', () => {
  let app
  runInNewContext(read('miniprogram/app.js'), { App(value) { app = value } })
  const player = { exports: {} }
  runInNewContext(read('miniprogram/utils/audioPlayer.js'), { module: player })
  const url = 'https://ccgame.bykong.top/audio/listening/'
  assert.equal(app.globalData.audioCdnBaseUrl, url)
  assert.equal(player.exports.DEFAULT_CDN_BASE, url)
  assert.equal(app.globalData.reviewSafeFreeMode, true)
  assert.equal(app.globalData.allowSandboxFallback, false)
  assert.equal(app.globalData.payCreateOrderUrl, '')
  const tracks = Object.values(JSON.parse(read('public/audio/listening/manifest.json')))
  assert.ok(tracks.length)
  for (const track of tracks) {
    assert.match(track.url, /^audio\/listening\/[\w.-]+\.mp3$/)
    assert.ok(readFileSync(new URL('../public/' + track.url, import.meta.url)).length > 0)
  }
})

test('Web login and registration go directly to the Hong Kong site on every public origin', async t => {
  const vite = await createServer({ configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  const originalFetch = globalThis.fetch
  const calls = []
  t.after(async () => {
    globalThis.fetch = originalFetch
    delete globalThis.window
    delete globalThis.location
    await vite.close()
  })
  globalThis.window = { setTimeout, clearTimeout }
  globalThis.fetch = async (url, options) => {
    calls.push([url, options.redirect])
    return { ok: false, status: 400, json: async () => ({ ok: false }) }
  }
  const primary = 'https://ccgame.zhuamax.com'
  for (const origin of [primary, 'https://ccgame.bykong.top', 'https://kongmac.github.io', 'http://localhost:5173']) {
    globalThis.location = new URL(origin + '/?api=https://unrelated.example')
    const api = await vite.ssrLoadModule('/src/utils/cloudVaultSync.ts?site=' + location.hostname.replaceAll('.', '_'))
    await api.authenticate('Example', 'temporary')
    await api.authenticate('Example', 'temporary', {})
    const target = location.hostname === 'localhost' ? origin : primary
    assert.deepEqual(calls.splice(0), [
      [target + '/api/auth/login', 'error'],
      [target + '/api/auth/register', 'error'],
    ])
  }
})
