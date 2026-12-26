import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('Open Waters snapshots preserve old tables and replace only their own positions', async () => {
  const source = await readFile(new URL('./vessel-registry.js', import.meta.url), 'utf8')
  const create = source.match(/(CREATE TABLE IF NOT EXISTS open_waters_vessel_positions \([\s\S]*?\s+\))/)?.[1]
  const save = source.match(/(WITH incoming AS \([\s\S]*?updated_at = NOW\(\)\s+)`/)?.[1]
  assert.ok(create && save, 'snapshot SQL must be present')
  const db = new PGlite()
  try {
    await db.query('CREATE TABLE latest_vessel_positions (mmsi TEXT PRIMARY KEY)')
    await db.query("INSERT INTO latest_vessel_positions VALUES ('old')")
    await db.query(create)
    const position = (mmsi) => ({
      mmsi, latitude: 41.65, longitude: 41.66, distance_km: 1,
      last_seen: '2026-12-26T08:00:00Z', source: 'aishub',
    })
    await db.query(save, [JSON.stringify([position('1'), position('2')])])
    await db.query(save, [JSON.stringify([position('2')])])
    const current = await db.query('SELECT mmsi, source FROM open_waters_vessel_positions')
    assert.deepEqual(current.rows, [{ mmsi: '2', source: 'aishub' }])
    await db.query(save, ['[]'])
    assert.equal((await db.query('SELECT mmsi FROM open_waters_vessel_positions')).rows.length, 0)
    assert.deepEqual((await db.query('SELECT mmsi FROM latest_vessel_positions')).rows, [{ mmsi: 'old' }])
  } finally {
    await db.close()
  }
})

test('an older static snapshot cannot overwrite newer stored metadata', async () => {
  const source = await readFile(new URL('./vessel-registry.js', import.meta.url), 'utf8')
  const create = source.match(/(CREATE TABLE IF NOT EXISTS open_waters_vessel_registry \([\s\S]*?\s+\))/)?.[1]
  const save = source.match(/`(INSERT INTO open_waters_vessel_registry[\s\S]*?EXCLUDED\.static_observed_at >= open_waters_vessel_registry\.static_observed_at)`/)?.[1]
  assert.ok(create && save, 'registry SQL must be present')
  const db = new PGlite()
  try {
    await db.query(create)
    await db.query(save, ['1', null, null, 'NEW', 'aishub', '2026-12-26T08:00:00Z'])
    await db.query(save, ['1', null, null, 'OLD', 'aishub', '2026-12-25T08:00:00Z'])
    const result = await db.query('SELECT ship_name, source FROM open_waters_vessel_registry')
    assert.deepEqual(result.rows, [{ ship_name: 'NEW', source: 'aishub' }])
  } finally {
    await db.close()
  }
})
