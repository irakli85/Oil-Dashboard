import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { documents } from '../src/data/documents.js'

test('legacy document URLs redirect to their download API', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))

  for (const { id } of documents) {
    const path = `/docs/${id}.pdf`
    const route = config.routes.find(({ src }) => new RegExp(src).test(path))
    assert.ok(route, `No route for ${path}`)
    assert.equal(route.status, 307)
    assert.equal(route.headers?.Location, `/api/documents?mode=download&id=${id}`)
  }

  assert.equal(config.routes.some(({ src }) => new RegExp(src).test('/docs/unknown.pdf')), false)
})

test('the document function includes the PDF parser worker', async () => {
  const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'))
  assert.equal(config.functions['api/*resource*.js'].includeFiles, 'node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs')
  await readFile(new URL('../node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', import.meta.url))
})
