import test from 'node:test'
import assert from 'node:assert/strict'
import authRoutes from '../api/auth/[action].js'

function response() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value },
    end(body) { this.body = JSON.parse(body) },
  }
}

test('auth routes preserve login and session behavior', async () => {
  const previous = {
    ADMIN_USERNAME: process.env.ADMIN_USERNAME,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
  }
  process.env.ADMIN_USERNAME = 'test-admin'
  process.env.ADMIN_PASSWORD = 'test-password'
  process.env.ADMIN_SESSION_SECRET = 'test-secret-with-at-least-32-bytes'

  try {
    const login = response()
    await authRoutes({
      url: '/api/auth/login?source=test',
      headers: {},
      body: { username: 'test-admin', password: 'test-password' },
    }, login)
    assert.equal(login.statusCode, 200)
    assert.ok(login.body.token)

    const session = response()
    await authRoutes({
      url: '/api/auth/session',
      headers: { authorization: `Bearer ${login.body.token}` },
    }, session)
    assert.equal(session.statusCode, 200)
    assert.equal(session.body.username, 'test-admin')

    const unauthorized = response()
    await authRoutes({ url: '/api/auth/session', headers: {} }, unauthorized)
    assert.equal(unauthorized.statusCode, 401)

    const missing = response()
    await authRoutes({ url: '/api/auth/other', headers: {} }, missing)
    assert.equal(missing.statusCode, 404)
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
