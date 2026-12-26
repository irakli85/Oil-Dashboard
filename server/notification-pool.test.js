import test from 'node:test'
import assert from 'node:assert/strict'
import { Pool as PgPool } from 'pg'
import { Pool as NeonPool } from '@neondatabase/serverless'
import { createNotificationPool } from './notification-store.js'

test('uses WebSockets for Neon and preserves TCP for other Postgres hosts', async () => {
  const neon = createNotificationPool('postgresql://user:password@project.neon.tech/db')
  const postgres = createNotificationPool('postgresql://user:password@localhost/db')
  try {
    assert.ok(neon instanceof NeonPool)
    assert.ok(postgres instanceof PgPool)
  } finally {
    await neon.end()
    await postgres.end()
  }
})
