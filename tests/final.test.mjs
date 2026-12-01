import { strict as assert } from 'node:assert'
import { readFile, readdir } from 'node:fs/promises'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { nextReminder, occurrence, occurrenceKey } from '../src/reminders.ts'
import { profileSex, toggleHealthOption } from '../src/health-profile.ts'
import { guides } from '../src/care-guides.ts'

const dist = new URL('../dist/', import.meta.url)
const fromDist = (path, encoding) => readFile(new URL(path, dist), encoding)
const origin = 'https://pielscan.example'

test('la compilación incluye el manifiesto, los iconos y el worker en la raíz', async () => {
  const manifest = JSON.parse(await fromDist('manifest.webmanifest', 'utf8'))
  assert.equal(manifest.start_url, '/')
  assert.equal(manifest.scope, '/')
  assert.equal(manifest.display, 'standalone')
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'))
  for (const icon of [...manifest.icons, { src: '/icon-apple-180.png', sizes: '180x180' }]) {
    const bytes = await fromDist(icon.src.slice(1))
    assert.equal(bytes.subarray(12, 16).toString(), 'IHDR')
    const [width, height] = icon.sizes.split('x').map(Number)
    assert.equal(bytes.readUInt32BE(16), width)
    assert.equal(bytes.readUInt32BE(20), height)
  }
  const html = await fromDist('index.html', 'utf8')
  assert.match(html, /apple-touch-icon.*\/icon-apple-180\.png/)
  assert.match(html, /rel="manifest".*\/manifest\.webmanifest/)
  const asset = html.match(/src="\/(assets\/[^"]+\.js)"/)?.[1]
  assert.ok(asset)
  assert.ok(/serviceWorker\.register\([\x22\x27\x60]\/sw\.js[\x22\x27\x60]\)/.test(await fromDist(asset, 'utf8')))
  assert.ok(!(await readdir(dist, { recursive: true })).some(path => /(^|[\\/])\.env|\.map$/i.test(path)))
})

test('el worker usa solo recursos estáticos del mismo origen, incluso sin red', async () => {
  const listeners = new Map()
  const saved = new Map()
  const deleted = []
  let claimed = false
  runInNewContext(await fromDist('sw.js', 'utf8'), {
    self: {
      addEventListener: (type, callback) => listeners.set(type, callback),
      location: { origin },
      clients: { claim: async () => { claimed = true } },
    },
    caches: {
      open: async () => ({
        addAll: async requests => {
          for (const { url } of requests) saved.set(url, await fromDist(url.slice(1), 'utf8'))
        },
        match: async url => saved.get(url),
      }),
      keys: async () => ['pielscan-static-anterior', 'otro-proyecto'],
      delete: async key => { deleted.push(key) },
    },
    Request: class { constructor(path) { this.url = path } },
    URL,
    fetch: () => { throw new Error('Red no disponible') },
  })
  const lifetime = async type => {
    let work
    listeners.get(type)({ waitUntil: task => { work = task } })
    await work
  }
  const request = (url, options = {}) => {
    let response
    listeners.get('fetch')({
      request: { url, method: 'GET', mode: 'cors', ...options },
      respondWith: value => { response = value },
    })
    return response
  }
  await lifetime('install')
  await lifetime('activate')
  assert.ok(claimed)
  assert.deepEqual(deleted, ['pielscan-static-anterior'])
  assert.match(await request(origin + '/', { mode: 'navigate' }), /PielScan/)
  assert.ok(saved.has('/muestra-talon.jpg') && saved.has('/manifest.webmanifest') && !saved.has('/sw.js'))
  assert.equal(request('https://externo.example/icon-192.png'), undefined)
  assert.equal(request(origin + '/datos-privados'), undefined)
  assert.equal(request(origin + '/index.html', { method: 'POST' }), undefined)
})

test('pausar y completar recordatorios conserva su frecuencia', () => {
  const task = { activity: 'Revisión', start: '2026-12-01', time: '10:30', id: 't', active: true, done: {} }
  for (const [frequency, expected] of [['once', undefined], ['daily', '2026-12-02'], ['weekly', '2026-12-08']]) {
    const reminder = { ...task, frequency }
    const current = occurrence(reminder, task.start)
    reminder.done = { [occurrenceKey(current)]: current }
    assert.equal(nextReminder(reminder, task.start)?.date, expected)
    assert.equal(nextReminder({ ...reminder, active: false }, task.start), undefined)
  }
})

test('los antecedentes admiten selección múltiple y conservan los datos personales anteriores', () => {
  assert.deepEqual(toggleHealthOption(['mobility'], 'diabetes'), ['mobility', 'diabetes'])
  assert.deepEqual(toggleHealthOption(['mobility', 'diabetes'], 'none'), ['none'])
  assert.deepEqual(toggleHealthOption(['none'], 'other'), ['other'])
  assert.deepEqual(toggleHealthOption(['none'], 'none'), [])
  assert.equal(profileSex({ gender: 'Mujer' }), 'Femenino')
  assert.equal(profileSex({ gender: 'No binario' }), 'No binario')
  assert.equal(profileSex({ gender: 'Mujer', sex: '' }), '')
})

test('la Biblioteca solo autoriza el reproductor de YouTube con privacidad mejorada', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
  const policy = config.headers[0].headers.find(header => header.key === 'Content-Security-Policy').value
  assert.ok(policy.includes('connect-src \'self\';'))
  assert.ok(policy.includes('frame-src https://www.youtube-nocookie.com;'))
  const videos = guides.flatMap(guide => guide.video ?? [])
  assert.equal(videos.length, 7)
  assert.equal(new Set(videos.map(video => video.id)).size, videos.length)
  assert.ok(videos.every(video => /^[\w-]{11}$/.test(video.id) && video.page.startsWith('https://')))
})
