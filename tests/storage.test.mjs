import assert from 'node:assert/strict'
import { test } from 'node:test'
import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { openDB } from 'idb'
import { openPielScanDB } from '../src/storage.ts'

const oldEmail = 'cuidador@example.invalid'
const oldOtherEmail = 'otro@example.invalid'
const oldVerifier = 'verificador-anterior-de-prueba'
const profile = {
  caregiver: { name: 'Cuidadora', relationship: '' },
  olderAdult: { id: 'persona-1', name: 'Persona a su cuidado', age: '71', gender: '', photo: 'data:image/jpeg;base64,AA==' },
  health: { conditions: 'Dato sintético', medications: '' },
  priorities: ['piel'],
  access: { largeText: true, readAloud: true },
}
const inactive = { olderAdult: { id: 'persona-2', name: 'Segundo perfil' }, health: { conditions: '', medications: '' }, priorities: [] }

test('la migración conserva el cuidado y elimina credenciales, cuentas y sesiones anteriores', async () => {
  globalThis.indexedDB = new IDBFactory()
  const legacy = await openDB('pielscan', 3, {
    upgrade(db) {
      db.createObjectStore('accounts', { keyPath: 'email' })
      db.createObjectStore('session')
      db.createObjectStore('observations', { keyPath: 'id' }).createIndex('by-profile', 'owner')
      db.createObjectStore('reminders', { keyPath: 'id' }).createIndex('by-profile', 'owner')
      db.createObjectStore('community', { keyPath: ['owner', 'id'] }).createIndex('by-owner', 'owner')
    },
  })
  await legacy.put('accounts', { email: oldEmail, profile, step: 4, completed: true, inactivePeople: [inactive], salt: 'anterior', verifier: oldVerifier, termsAcceptedAt: 180, password: 'registro de prueba antiguo' })
  await legacy.put('accounts', { email: oldOtherEmail, profile, step: 1, completed: false })
  await legacy.put('accounts', { email: 'demostracion', profile: { ...profile, olderAdult: { ...profile.olderAdult, photo: undefined } }, step: 4, completed: true, demo: true })
  await legacy.put('session', oldEmail, 'active')
  await legacy.put('observations', { id: 'obs', owner: [oldEmail, 'persona-2'], photo: 'imagen', note: 'nota' })
  await legacy.put('observations', { id: 'otra-obs', owner: [oldOtherEmail, 'persona-1'] })
  await legacy.put('reminders', { id: 'rec', owner: [oldEmail, 'persona-1'], activity: 'Actividad de prueba' })
  await legacy.put('community', { owner: oldEmail, id: 'entrada', title: 'Conversación' })
  legacy.close()

  const db = await openPielScanDB()
  assert.deepEqual(Array.from(db.objectStoreNames), ['community', 'observations', 'profiles', 'reminders', 'selection'])
  const id = await db.get('selection', 'current')
  const local = await db.get('profiles', id)
  assert.deepEqual(local.profile, profile)
  assert.deepEqual(local.inactivePeople, [inactive])
  assert.match(id, /^[0-9a-f-]{36}$/)
  assert.notEqual(id, oldEmail)
  assert.deepEqual((await db.get('observations', 'obs')).owner, [id, 'persona-2'])
  assert.notEqual((await db.get('observations', 'otra-obs')).owner[0], id)
  assert.equal((await db.get('reminders', 'rec')).owner[0], id)
  assert.equal(await db.get('community', [oldEmail, 'entrada']), undefined)
  assert.equal((await db.get('community', [id, 'entrada'])).title, 'Conversación')
  assert.equal((await db.get('profiles', 'ejemplo')).profile.olderAdult.photo, '/elena.jpg')
  const serialized = JSON.stringify(await Promise.all(Array.from(db.objectStoreNames, store => db.getAll(store))))
  for (const removed of [oldEmail, oldOtherEmail, oldVerifier, '"salt"', '"password"', '"termsAcceptedAt"']) {
    assert.equal(serialized.includes(removed), false)
  }
  db.close()
})

test('una instalación nueva crea únicamente almacenes locales', async () => {
  globalThis.indexedDB = new IDBFactory()
  const db = await openPielScanDB()
  assert.deepEqual(Array.from(db.objectStoreNames), ['community', 'observations', 'profiles', 'reminders', 'selection'])
  assert.deepEqual(await db.getAll('profiles'), [])
  db.close()
})
