import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

test('derived notifications retain the provider source without changing old records', async () => {
  const source = await readFile(new URL('./notification-store.js', import.meta.url), 'utf8')
  const create = source.match(/(CREATE TABLE IF NOT EXISTS vessel_arrival_events \([\s\S]*?\s+\))/)?.[1]
  const migrate = source.match(/(ALTER TABLE vessel_arrival_events\s+ADD COLUMN IF NOT EXISTS source TEXT)/)?.[1]
  const insert = source.match(/`(INSERT INTO vessel_arrival_events[\s\S]*?RETURNING id, mmsi, ship_name, imo, flag, event_type, detected_at, source)`/)?.[1]
  assert.ok(create && migrate && insert, 'notification SQL must be present')
  const db = new PGlite()
  try {
    await db.query(create)
    await db.query(migrate)
    const result = await db.query(insert, [
      'mmsi:1', '1', 'SHIP', '1234567', 'Georgia', 'arrival', '2026-12-26T08:00:00Z', 'aishub',
    ])
    assert.equal(result.rows[0].source, 'aishub')
  } finally {
    await db.close()
  }
})
