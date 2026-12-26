import test from 'node:test'
import assert from 'node:assert/strict'
import { dismissBatumiVessel, subscribeToBatumiVessels } from './ais.js'

test('filters server exclusions and locally dismissed ships from direct provider updates', async (t) => {
  const originalWebSocket = globalThis.WebSocket
  const originalFetch = globalThis.fetch
  let socket
  const requests = []
  class FakeSocket {
    static OPEN = 1
    readyState = 1
    constructor(url) {
      assert.equal(url, 'wss://ais.openwaters.io/v1/stream')
      socket = this
    }
    send() {}
    close() { this.readyState = 3 }
    event(data) { this.onmessage({ data: JSON.stringify(data) }) }
  }
  globalThis.WebSocket = FakeSocket
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return { ok: true, json: async () => ({ identifiers: ['mmsi:222222222'] }) }
  }
  let subscription
  t.after(() => {
    subscription?.close()
    globalThis.WebSocket = originalWebSocket
    globalThis.fetch = originalFetch
  })

  const updates = []
  const errors = []
  subscription = subscribeToBatumiVessels(20, (vessels) => updates.push(vessels), (error) => errors.push(error))
  const event = (mmsi) => ({
    type: 'event', source: 'aishub', mmsi, msg_type: 'PositionReport',
    time: new Date().toISOString(), lat: 41.65, lon: 41.66, message: {},
  })
  socket.event(event(111111111))
  socket.event(event(222222222))
  await new Promise((resolve) => setTimeout(resolve, 250))
  assert.deepEqual(updates.at(-1).map((vessel) => vessel.mmsi), [111111111])

  await dismissBatumiVessel({ mmsi: 111111111, shipName: 'SHIP', latitude: 41.65 })
  socket.event({ ...event(111111111), time: new Date(Date.now() + 1).toISOString() })
  await new Promise((resolve) => setTimeout(resolve, 250))
  assert.deepEqual(updates.at(-1), [])
  assert.deepEqual(JSON.parse(requests.at(-1).options.body), { mmsi: 111111111, shipName: 'SHIP' })
  assert.deepEqual(errors, [])
})

test('reports exclusion failures rather than publishing unfiltered positions', async (t) => {
  const originalWebSocket = globalThis.WebSocket
  const originalFetch = globalThis.fetch
  let socket
  class FakeSocket {
    static OPEN = 1
    readyState = 1
    constructor() { socket = this }
    close() {}
  }
  globalThis.WebSocket = FakeSocket
  globalThis.fetch = async () => ({ ok: false })
  const updates = []
  const errors = []
  const subscription = subscribeToBatumiVessels(20, (vessels) => updates.push(vessels), (error) => errors.push(error))
  t.after(() => {
    subscription.close()
    globalThis.WebSocket = originalWebSocket
    globalThis.fetch = originalFetch
  })
  socket.onmessage({ data: JSON.stringify({
    type: 'event', source: 'aishub', mmsi: 333333333, msg_type: 'PositionReport',
    time: new Date().toISOString(), lat: 41.65, lon: 41.66, message: {},
  }) })
  await new Promise((resolve) => setTimeout(resolve, 250))
  assert.equal(errors.length, 1)
  assert.deepEqual(updates, [])
})
