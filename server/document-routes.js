import { getDocument, InvalidPDFException } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { documents } from '../src/data/documents.js'
import { requireAdmin } from './admin-auth.js'
import { createDocumentStorage } from './document-storage.js'

const ids = new Set(documents.map((document) => document.id))
const uploadIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function validatePdf(bytes) {
  if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') return false
  const task = getDocument({ data: new Uint8Array(bytes), disableFontFace: true, useSystemFonts: false })
  try {
    const pdf = await task.promise
    return pdf.numPages > 0
  } catch (error) {
    if (error instanceof InvalidPDFException || error.name === 'PasswordException') return false
    throw error
  } finally {
    await task.destroy()
  }
}

export function createDocumentRoutes(getStorage = createDocumentStorage, validate = validatePdf) {
  return async function documentRoutes(req, res) {
    res.setHeader('Cache-Control', 'no-store')
    const url = new URL(req.originalUrl || req.url, 'http://localhost')
    const legacyId = url.pathname.match(/^\/docs\/([^/]+)\.pdf$/)?.[1]
    const mode = legacyId ? 'download' : url.searchParams.get('mode')
    const id = req.method === 'GET' ? (legacyId || url.searchParams.get('id')) : req.body?.id
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'მეთოდი დაუშვებელია' })
    if (req.method === 'POST' && !requireAdmin(req, res)) return
    if ((mode === 'download' || req.method === 'POST') && !ids.has(id)) return res.status(400).json({ error: 'დოკუმენტი არასწორია' })
    try {
      const storage = getStorage()
      if (req.method === 'GET' && !mode) {
        const items = await Promise.all(documents.map(({ id: documentId }) => storage.metadata(documentId)))
        return res.status(200).json({ documents: items })
      }
      if (req.method === 'GET' && mode === 'download') {
        await storage.metadata(id)
        const url = await storage.downloadUrl(id)
        return res.redirect(302, url)
      }
      if (req.method === 'POST' && req.body?.action === 'begin') {
        await storage.cleanStaleStages()
        return res.status(200).json(await storage.begin(id))
      }
      if (req.method === 'POST' && req.body?.action === 'complete' && uploadIdPattern.test(req.body.uploadId || '')) {
        const { uploadId } = req.body
        let updatedAt
        let cleanupFailed = false
        try {
          const bytes = await storage.readStage(id, uploadId)
          if (!await validate(bytes)) return res.status(400).json({ error: 'ფაილი არ არის ვალიდური PDF' })
          updatedAt = new Date().toISOString()
          await storage.publish(id, bytes, updatedAt)
        } finally {
          try {
            await storage.removeStage(id, uploadId)
          } catch (error) {
            cleanupFailed = true
            console.error('[documents staging cleanup]', error)
          }
        }
        return res.status(200).json({ document: { id, updatedAt }, ...(cleanupFailed ? { warning: 'დოკუმენტი განახლდა, მაგრამ დროებითი ასლის წაშლა ვერ მოხერხდა.' } : {}) })
      }
      return res.status(400).json({ error: 'მოთხოვნა არასწორია' })
    } catch (error) {
      if (error.code === 'INVALID_INPUT') return res.status(400).json({ error: error.message })
      if (error.code === 'STORAGE_NOT_CONFIGURED') return res.status(503).json({ error: error.message })
      console.error('[documents api]', error)
      return res.status(503).json({ error: 'დოკუმენტების დამუშავება ვერ მოხერხდა' })
    }
  }
}

export default createDocumentRoutes()
