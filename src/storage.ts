import { openDB, type DBSchema, type IDBPTransaction, type StoreNames } from 'idb'
import type { LocalProfile } from './data'
import type { Post } from './community-data'
import type { Observation } from './observations'
import type { Reminder } from './reminders'

interface PielScanDB extends DBSchema {
  profiles: { key: string; value: LocalProfile }
  selection: { key: string; value: string }
  observations: { key: string; value: Observation; indexes: { 'by-profile': [string, string] } }
  reminders: { key: string; value: Reminder; indexes: { 'by-profile': [string, string] } }
  community: { key: [string, string]; value: Post & { owner: string }; indexes: { 'by-owner': string } }
}

// The old stores are available only during the version-change transaction.
interface LegacyDB extends PielScanDB {
  accounts: {
    key: string
    value: Pick<LocalProfile, 'profile' | 'step' | 'completed' | 'inactivePeople'> & { demo?: boolean }
  }
  session: { key: string; value: string }
}

type LegacyTransaction = IDBPTransaction<LegacyDB, StoreNames<LegacyDB>[], 'versionchange'>

async function migrateProfiles(tx: LegacyTransaction) {
  const ids = new Map<string, string>()
  const accounts = tx.objectStore('accounts')
  for (let cursor = await accounts.openCursor(); cursor; cursor = await cursor.continue()) {
    const { profile, step, completed, demo, inactivePeople } = cursor.value
    const id = demo ? 'ejemplo' : crypto.randomUUID()
    ids.set(cursor.primaryKey, id)
    const migratedProfile = demo && !inactivePeople && !profile.olderAdult.photo
      ? { ...profile, olderAdult: { ...profile.olderAdult, photo: '/elena.jpg' } }
      : profile
    // Construct the new data explicitly. Never copy fields from the old login.
    await tx.objectStore('profiles').add({ id, profile: migratedProfile, step, completed, example: demo, inactivePeople: inactivePeople ?? [] })
  }
  for (const name of ['observations', 'reminders'] as const) {
    const store = tx.objectStore(name)
    for (let cursor = await store.openCursor(); cursor; cursor = await cursor.continue()) {
      const record = cursor.value
      const id = ids.get(record.owner[0])
      if (id) await cursor.update({ ...record, owner: [id, record.owner[1]] })
      else await cursor.delete()
    }
  }
  const community = tx.objectStore('community')
  for (const key of await community.getAllKeys()) {
    const post = await community.get(key)
    const id = ids.get(key[0])
    if (post && id) await community.put({ ...post, owner: id })
    await community.delete(key)
  }
  const previousSelection = await tx.objectStore('session').get('active')
  const selected = previousSelection && ids.get(previousSelection)
  if (selected) await tx.objectStore('selection').put(selected, 'current')
  tx.db.deleteObjectStore('session')
  tx.db.deleteObjectStore('accounts')
}

export function openPielScanDB(blocked?: () => void) {
  return openDB<PielScanDB>('pielscan', 4, {
    upgrade(db, previousVersion, _version, transaction) {
      db.createObjectStore('profiles', { keyPath: 'id' })
      db.createObjectStore('selection')
      if (previousVersion < 2) db.createObjectStore('observations', { keyPath: 'id' }).createIndex('by-profile', 'owner')
      if (previousVersion < 3) {
        db.createObjectStore('reminders', { keyPath: 'id' }).createIndex('by-profile', 'owner')
        db.createObjectStore('community', { keyPath: ['owner', 'id'] }).createIndex('by-owner', 'owner')
      }
      if (previousVersion > 0) {
        void migrateProfiles(transaction as unknown as LegacyTransaction)
          .catch(() => transaction.abort())
      }
    },
    blocked,
    blocking(_currentVersion, _newVersion, event) {
      (event.target as IDBDatabase).close()
    },
  })
}
