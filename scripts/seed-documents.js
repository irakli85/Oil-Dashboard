import { readFile } from 'node:fs/promises'
import { loadEnv } from 'vite'
import { documents } from '../src/data/documents.js'
import { createDocumentStorage } from '../server/document-storage.js'

for (const [key, value] of Object.entries(loadEnv('development', process.cwd(), ''))) {
  process.env[key] ??= value
}

const storage = createDocumentStorage()
for (const document of documents) {
  const bytes = await readFile(new URL(`../public/docs/${document.id}.pdf`, import.meta.url))
  const created = await storage.seed(document.id, bytes, document.updatedAt)
  console.log(`${document.id}: ${created ? 'imported' : 'already exists'}`)
}
