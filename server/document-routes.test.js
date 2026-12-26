import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { loginAdmin } from './admin-auth.js'
import { createDocumentRoutes } from './document-routes.js'

const execFileAsync = promisify(execFile)

function response() {
  return {
    headers: {},
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.code = code; return this },
    json(payload) { this.payload = payload; return this },
    redirect(code, url) { this.code = code; this.location = url; return this },
  }
}

test('only authenticated users can publish valid PDFs and publication replaces the active object', async () => {
  const previous = {
    ADMIN_USERNAME: process.env.ADMIN_USERNAME,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    ADMIN_SESSION_SECRET: process.env.ADMIN_SESSION_SECRET,
  }
  Object.assign(process.env, {
    ADMIN_USERNAME: 'test-document-user',
    ADMIN_PASSWORD: 'test-document-password',
    ADMIN_SESSION_SECRET: 'test-secret-with-at-least-thirty-two-bytes',
  })

  const validPdf = await readFile(new URL('../public/docs/124.pdf', import.meta.url))
  const uploadId = 'c16a1ff7-8131-4efb-893a-120016ef4642'
  const stages = new Map()
  const active = new Map()
  let removed = 0
  const storage = {
    metadata: async (id) => ({ id, updatedAt: active.get(id)?.updatedAt || '2023-11-29' }),
    downloadUrl: async (id) => `https://example.test/${id}.pdf`,
    cleanStaleStages: async () => {},
    begin: async (id) => ({ uploadId, url: 'https://example.test', fields: { key: `staging/${id}/${uploadId}.pdf` } }),
    readStage: async (id, key) => stages.get(`${id}/${key}`),
    publish: async (id, bytes, updatedAt) => { active.set(id, { bytes, updatedAt }) },
    removeStage: async (id, key) => { stages.delete(`${id}/${key}`); removed += 1 },
  }
  const route = createDocumentRoutes(() => storage)
  async function call(method, url, body, token) {
    const res = response()
    await route({ method, url, body, headers: token ? { authorization: `Bearer ${token}` } : {} }, res)
    return res
  }
  try {
    const login = response()
    await loginAdmin({ body: { username: 'test-document-user', password: 'test-document-password' }, headers: {}, socket: {} }, login)
    const token = login.payload.token
    assert.ok(token)
    assert.equal((await call('POST', '/api/documents', { action: 'begin', id: '124' })).code, 401)
    assert.equal((await call('POST', '/api/documents', { action: 'begin', id: '../124' }, token)).code, 400)
    assert.equal((await call('GET', '/api/documents')).payload.documents.length, 10)
    assert.equal((await call('GET', '/api/documents?mode=download&id=124')).location, 'https://example.test/124.pdf')
    assert.equal((await call('GET', '/docs/124.pdf')).location, 'https://example.test/124.pdf')
    assert.equal((await call('GET', '/docs/other.pdf')).code, 400)
    assert.equal((await call('POST', '/api/documents', { action: 'begin', id: '124' }, token)).payload.uploadId, uploadId)

    stages.set(`124/${uploadId}`, Buffer.from('%PDF-not-a-valid-document'))
    assert.equal((await call('POST', '/api/documents', { action: 'complete', id: '124', uploadId }, token)).code, 400)
    assert.equal(active.size, 0)
    assert.equal(removed, 1)

    stages.set(`124/${uploadId}`, validPdf)
    const completed = await call('POST', '/api/documents', { action: 'complete', id: '124', uploadId }, token)
    assert.equal(completed.code, 200)
    assert.deepEqual(active.get('124').bytes, validPdf)
    assert.equal(completed.payload.document.updatedAt, active.get('124').updatedAt)
    assert.equal(removed, 2)

    stages.set(`124/${uploadId}`, validPdf)
    storage.publish = async () => { throw new Error('storage unavailable') }
    const failed = await call('POST', '/api/documents', { action: 'complete', id: '124', uploadId }, token)
    assert.equal(failed.code, 503)
    assert.equal(active.get('124').updatedAt, completed.payload.document.updatedAt)
    assert.equal(removed, 3)
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})

test('a missing PDF worker is not classified as an invalid PDF', async () => {
  const script = `
    import { GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
    import { readFile } from 'node:fs/promises'
    import { validatePdf } from './server/document-routes.js'
    GlobalWorkerOptions.workerSrc = './missing-pdf-worker.mjs'
    try {
      await validatePdf(await readFile('./public/docs/kodex.pdf'))
      process.exitCode = 1
    } catch (error) {
      if (!error.message.includes('Setting up fake worker failed')) throw error
    }
  `
  await execFileAsync(process.execPath, ['--input-type=module', '-e', script])
})
