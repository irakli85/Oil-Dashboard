import test from 'node:test'
import assert from 'node:assert/strict'
import { createOpenWatersStore } from './openWaters.js'

const now = Date.parse('2026-12-26T08:00:00Z')
const event = (overrides = {}) => ({
  type: 'event',
  source: 'aishub',
  mmsi: 213363000,
  msg_type: 'PositionReport',
  time: '2026-12-26T07:59:00Z',
  lat: 41.65,
  lon: 41.66,
  message: { Sog: 0, Cog: 100 },
  ...overrides,
})

test('preserves newest position when snapshots and static data arrive out of order', () => {
  const store = createOpenWatersStore(20)
  store.update(event(), now)
  store.update(event({
    msg_type: 'ShipStaticData',
    time: '2026-12-26T07:59:30Z',
    lat: 41.8,
    message: { Name: 'SHIP', ImoNumber: 1234567, Type: 80 },
  }), now)
  store.update(event({ time: '2026-12-26T07:58:00Z', lat: 41.8 }), now)
  assert.deepEqual(store.vessels(now), [{
    mmsi: 213363000,
    imo: 1234567,
    shipName: 'SHIP',
    shipType: 80,
    latitude: 41.65,
    longitude: 41.66,
    sog: 0,
    cog: 100,
    distanceKm: 0.08,
    lastSeen: '2026-12-26T07:59:00.000Z',
    source: 'aishub',
  }])
})

test('filters other sources, invalid, old and out-of-radius positions', () => {
  const store = createOpenWatersStore(20)
  store.update(event({ source: 'aisstream' }), now)
  store.update(event({ lat: null }), now)
  store.update(event({ time: '2026-12-26T07:00:00Z' }), now)
  assert.deepEqual(store.vessels(now), [])
  store.update(event({ lat: 42 }), now)
  assert.deepEqual(store.vessels(now), [])
  store.update(event({ time: '2026-12-26T08:00:00Z' }), now)
  assert.equal(store.vessels(now).length, 1)
  assert.deepEqual(store.vessels(now + 31 * 60_000), [])
})

test('accepts old static metadata without treating it as a fresh position', () => {
  const store = createOpenWatersStore(20)
  store.update(event({ msg_type: 'ShipStaticData', time: '2026-12-25T07:00:00Z', message: { Name: 'SHIP' } }), now)
  assert.deepEqual(store.vessels(now), [])
  store.update(event(), now)
  assert.equal(store.vessels(now)[0].shipName, 'SHIP')
  assert.deepEqual(store.vessels(now + 30 * 60_000), [])
})

test('keeps recently received static data when an older position expires', () => {
  const store = createOpenWatersStore(20)
  store.update(event({ time: '2026-12-26T07:31:00Z' }), now)
  store.update(event({ msg_type: 'ShipStaticData', message: { Name: 'SHIP' } }), now)
  assert.deepEqual(store.vessels(now + 2 * 60_000), [])
  store.update(event({ time: '2026-12-26T08:01:00Z' }), now + 2 * 60_000)
  assert.equal(store.vessels(now + 2 * 60_000)[0].shipName, 'SHIP')
})
