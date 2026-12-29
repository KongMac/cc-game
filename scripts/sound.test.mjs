import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'
import { createServer } from 'vite'

test('Fast changes discard canceled English, delayed translations and stale callbacks', async t => {
  const vite = await createServer({ configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } })
  t.after(() => vite.close())
  const spoken = []
  const synth = {
    speaking: false, pending: false, getVoices: () => [],
    cancel() { this.speaking = false },
    speak(u) { spoken.push(u); this.speaking = true; u.onstart?.() },
    finish() { this.speaking = false; spoken.at(-1).onend?.() },
  }
  globalThis.window = { speechSynthesis: synth, setTimeout, clearTimeout, addEventListener() {} }
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text } }
  t.after(() => { delete globalThis.window; delete globalThis.SpeechSynthesisUtterance })
  const sound = await vite.ssrLoadModule('/src/utils/sound.ts')
  t.after(() => sound.stopSpeech())
  let finishes = 0
  const say = (en, zh) => sound.speakWordEnZh(en, zh, { onEnd: () => finishes++ })
  say('red', '红色')
  say('green', '绿色')
  say('blue', '蓝色')
  assert.equal(spoken.length, 1)
  spoken[0].onend()
  await wait(100)
  assert.equal(spoken.at(-1).text, 'blue')
  synth.finish()
  say('sun', '太阳')
  synth.finish()
  await wait(130)
  assert.deepEqual(spoken.map(u => u.text), ['red', 'blue', 'sun', '太阳'])
  const stale = spoken.at(-1)
  say('tree', '树')
  stale.onend()
  await wait(110)
  assert.equal(spoken.at(-1).text, 'tree')
  synth.finish()
  await wait(120)
  assert.equal(spoken.at(-1).text, '树')
  synth.finish()
  assert.equal(finishes, 1)
  say('book', '书')
  synth.finish()
  sound.stopSpeech()
  await wait(110)
  assert.equal(spoken.at(-1).text, 'book')
  assert.equal(finishes, 1)
  sound.unlockMobileAudio()
  const prior = spoken.length
  sound.speakWordEnZh('past', '过去', { afterShot: true })
  sound.speakWordEnZh('present', '现在', { afterShot: true })
  assert.equal(spoken.length, prior)
  await wait(230)
  assert.deepEqual(spoken.slice(prior).map(u => u.text), ['present'])
  sound.stopSpeech()
})
