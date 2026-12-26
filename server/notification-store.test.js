import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { createNotificationStore } from './notification-store.js'

test('arrival, departure, read and clear remain consistent across clients', async () => {
  const db = new PGlite()
  const query = async (text, params) => {
    const result = await db.query(text, params)
    return { ...result, rowCount: result.affectedRows ?? result.rows.length }
  }
  const pool = {
    query,
    connect: async () => ({ query, release() {} }),
  }
  const store = createNotificationStore(() => pool)
  const firstClient = '00000000-0000-4000-8000-000000000001'
  const secondClient = '00000000-0000-4000-8000-000000000002'
  const vessel = {
    mmsi: '111111111', shipName: 'SHIP', source: 'aishub', distanceKm: 1,
    lastSeen: new Date().toISOString(),
  }
  try {
    const arrival = await store.updateVesselProximity(vessel)
    assert.equal(arrival.eventType, 'arrival')
    assert.equal(arrival.source, 'aishub')
    assert.equal(await store.updateVesselProximity(vessel), null)
    assert.equal((await store.getNotifications(firstClient)).length, 1)
    assert.equal(await store.markNotificationSeen(firstClient, arrival.id), true)
    assert.equal((await store.getNotifications(firstClient)).length, 0)
    assert.equal((await store.getNotifications(secondClient)).length, 1)

    await store.clearNotifications(secondClient)
    const departure = await store.updateVesselProximity({
      ...vessel, distanceKm: 3, lastSeen: new Date(Date.now() + 1000).toISOString(),
    })
    assert.equal(departure.eventType, 'departure')
    assert.deepEqual((await store.getNotifications(firstClient)).map((item) => item.id), [departure.id])
    assert.deepEqual((await store.getNotifications(secondClient)).map((item) => item.id), [departure.id])
  } finally {
    await db.close()
  }
})
