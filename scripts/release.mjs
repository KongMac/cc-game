// Executed by npm after a successful Vite build. Only the static files are shipped.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const name = 'ccgame-release.json'
const source = process.env.GITHUB_SHA || execFileSync('git', ['rev-parse', 'HEAD'], {encoding:'utf8'}).trim()
if (!/^[a-f0-9]{40}$/.test(source)) throw Error('Missing source commit')
const files = {}
let code = ''
for (const path of readdirSync('dist', { recursive: true }).sort()) {
  if (path === name || path === '.nojekyll') continue
  const file = 'dist/' + path
  const stat = lstatSync(file)
  if (stat.isDirectory()) continue
  if (!stat.isFile() || !/^(?:index\.html|[\w-]+\.svg|(?:assets|audio|models|textures)\/(?:[\w.-]+\/)*[\w.-]+\.(?:js|css|json|glb|gltf|bin|mp3|ogg|wav|webp|avif|jpe?g|png|svg|woff2?))$/.test(path)) {
    throw Error('Unexpected web asset ' + path)
  }
  const bytes = readFileSync(file)
  files[path] = createHash('sha256').update(bytes).digest('hex')
  if (path.endsWith('.js')) code += bytes.toString()
}
for (const marker of ['/auth/register', '/auth/login', '/auth/logout', '/vault/push', '/vault/pull', 'ccgame.zhuamax.com', 'ccgame.bykong.top', 'current-password', 'new-password']) {
  if (!code.includes(marker)) throw Error('Missing account integration ' + marker)
}
if (/\/auth\/(?:reset|forgot|recover|parent-reset)/.test(code)) throw Error('Password recovery is disabled')
writeFileSync('dist/' + name, JSON.stringify({ format: 1, source, files }) + '\n')
console.log('Verified', Object.keys(files).length, 'static files for', source)
