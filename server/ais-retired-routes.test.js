import test from 'node:test'
import assert from 'node:assert/strict'
import batumi from '../api/ais/batumi.js'
import vesselName from '../api/ais/vessel-name.js'

test('retired serverless AIS routes never return provider data', () => {
  for (const handler of [batumi, vesselName]) {
    const res = {
      status(code) { this.code = code; return this },
      json(body) { this.body = body; return this },
    }
    handler({ method: 'GET' }, res)
    assert.equal(res.code, 410)
    assert.ok(res.body.error)
  }
})
