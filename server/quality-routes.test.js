import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { dieselStandards, gasolineStandards } from '../src/services/gasolineQuality.js'
import { createQualityRoutes } from './quality-routes.js'
import resourceRoutes from '../api/[resource].js'

test('shared Vercel function routes quality and protects reservoirs', async () => {
  const call = async (url, method, body) => {
    const response = {
      status(code) { this.code = code; return this },
      json(payload) { this.payload = payload; return this },
      setHeader() {},
      end(payload) { this.payload = JSON.parse(payload) },
    }
    await resourceRoutes({ url, method, body, headers: {}, query: { resource: 'quality' } }, response)
    return response
  }
  assert.equal((await call('/api/quality?resource=reservoirs', 'POST', {})).code, 400)
  assert.equal((await call('/api/quality/', 'PUT')).code, 405)
  assert.equal((await call('/api/reservoirs?resource=quality', 'GET')).code, 401)
  assert.equal((await call('/docs/other.pdf', 'GET')).code, 400)
  assert.equal((await call('/api/unknown', 'GET')).code, 404)
})

test('stores reviewed results but not PDFs and rejects invalid units', async () => {
  const db = new PGlite()
  const route = createQualityRoutes(() => db)
  const call = async (method, body) => {
    const response = { status(code) { this.code = code; return this }, json(payload) { this.payload = payload; return this } }
    await route({ method, body }, response)
    return response
  }
  try {
    const measurements = Object.fromEntries(gasolineStandards.map(({ id, unit }) => [id, { value: '', unit }]))
    measurements.sulfur.value = '5.3'
    measurements.lead = { value: '<2.5', unit: 'mg/l', marked: true }
    const created = await call('POST', { product: 'ბენზინი', measurements, pdf: 'must not be stored' })
    assert.equal(created.code, 201)
    assert.equal(created.payload.report.measurements.sulfur.value, '5.3')
    assert.equal(created.payload.report.pdf, undefined)
    const listed = await call('GET')
    assert.equal(listed.payload.reports.length, 1)
    assert.equal(listed.payload.reports[0].product, 'ბენზინი')
    assert.deepEqual(listed.payload.reports[0].measurements.lead, { value: '<2.5', unit: 'mg/l', marked: true })
    const diesel = Object.fromEntries(dieselStandards.map(({ id, unit }) => [id, { value: '', unit }]))
    diesel.cetane = { value: '54', unit: 'რიცხვი', informational: true }
    const createdDiesel = await call('POST', { product: 'დიზელი', fuelType: 'diesel', measurements: diesel })
    assert.equal(createdDiesel.code, 201)
    assert.equal(createdDiesel.payload.report.fuel_type, 'diesel')
    const both = await call('GET')
    assert.equal(both.payload.reports.length, 2)
    assert.deepEqual(both.payload.reports.find((report) => report.fuel_type === 'diesel').measurements.cetane, diesel.cetane)
    assert.equal(both.payload.reports.find((report) => report.fuel_type === 'gasoline').measurements.sulfur.value, '5.3')
    assert.equal((await call('POST', { product: 'დიზელი', fuelType: 'invalid', measurements: diesel })).code, 400)
    measurements.sulfur.unit = '% v/v'
    assert.equal((await call('POST', { product: 'ბენზინი', measurements })).code, 400)
  } finally {
    await db.close()
  }
})
