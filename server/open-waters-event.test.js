import test from 'node:test'
import assert from 'node:assert/strict'
import { toAisEvent } from './open-waters-event.js'

const now = Date.parse('2026-12-26T08:00:00Z')
const event = {
  type: 'event', source: 'aishub', mmsi: 213363000,
  msg_type: 'PositionReport', time: '2026-12-26T07:59:00Z',
  lat: 41.65, lon: 41.66, message: { Sog: 0 },
}

test('adapts position reports and keeps source and observation time', () => {
  assert.deepEqual(toAisEvent(event, now), {
    MessageType: 'PositionReport',
    MetaData: { MMSI: 213363000, Latitude: 41.65, Longitude: 41.66 },
    Message: { PositionReport: { Sog: 0 } },
    observedAt: '2026-12-26T07:59:00.000Z',
    source: 'aishub',
  })
})

test('does not interpret static messages as position updates', () => {
  const result = toAisEvent({ ...event, msg_type: 'ShipStaticData', time: '2026-12-25T07:00:00Z', message: { Name: 'SHIP' } }, now)
  assert.deepEqual(result.MetaData, { MMSI: 213363000 })
  assert.equal(result.Message.ShipStaticData.Name, 'SHIP')
})

test('rejects stale, invalid and unapproved-source events', () => {
  assert.equal(toAisEvent({ ...event, source: 'aisstream' }, now), null)
  assert.equal(toAisEvent({ ...event, lat: null }, now), null)
  assert.equal(toAisEvent({ ...event, time: '2026-12-26T07:00:00Z' }, now), null)
})
