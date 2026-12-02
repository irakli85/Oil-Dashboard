import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import reservoirRoutes from './reservoir-routes.js'

const secret = 'test-secret-with-more-than-32-bytes'
process.env.ADMIN_SESSION_SECRET = secret

function token() {
  const payload = Buffer.from(JSON.stringify({ role: 'admin', sub: 'test', exp: Math.floor(Date.now() / 1000) + 60 })).toString('base64url')
  const signature = createHmac('sha256', secret).update(payload).digest('base64url')
  return `${payload}.${signature}`
}

async function call(body, authorization = '') {
  const response = {
    status(code) { this.code = code; return this },
    json(payload) { this.payload = payload; return this },
  }
  await reservoirRoutes({ method: 'POST', headers: { authorization }, body }, response)
  return response
}

test('requires administrator authorization for reservoir reads and mutations', async () => {
  const response = await call({ action: 'create', number: '1', section: 'A', capacity: '100' })
  assert.equal(response.code, 401)
  const upload = await call({ action: 'import', declarations: [] })
  assert.equal(upload.code, 401)
  const removal = await call({ action: 'deleteDeclaration', id: 1 })
  assert.equal(removal.code, 401)
  const responseForDeclarations = {
    status(code) { this.code = code; return this },
    json(payload) { this.payload = payload; return this },
  }
  await reservoirRoutes({ method: 'GET', query: { action: 'declarations' }, headers: {} }, responseForDeclarations)
  assert.equal(responseForDeclarations.code, 401)
  const responseForReservoirs = {
    status(code) { this.code = code; return this },
    json(payload) { this.payload = payload; return this },
  }
  await reservoirRoutes({ method: 'GET', query: {}, headers: {} }, responseForReservoirs)
  assert.equal(responseForReservoirs.code, 401)
})

test('rejects invalid quantities before accessing the database', async () => {
  const authorization = `Bearer ${token()}`
  const create = await call({ action: 'create', number: '1', section: 'A', capacity: '0' }, authorization)
  const movement = await call({ action: 'movement', id: 1, direction: 'add', quantity: '-1' }, authorization)
  const upload = await call({ action: 'import', declarations: [] }, authorization)
  const removal = await call({ action: 'deleteDeclaration', id: 0 }, authorization)
  assert.equal(create.code, 400)
  assert.equal(movement.code, 400)
  assert.equal(upload.code, 400)
  assert.equal(removal.code, 400)
})
