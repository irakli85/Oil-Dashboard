import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { extractOcrRows, extractQualityRows, tsvItems } from './gasolineExtraction'

GlobalWorkerOptions.workerSrc = workerUrl

export async function readGasolinePdf(file, useOcr, onProgress, standards) {
  if (!file.name.toLowerCase().endsWith('.pdf')) throw new Error('აირჩიეთ PDF ფაილი')
  if (file.size > 10 * 1024 * 1024) throw new Error('PDF არ უნდა აღემატებოდეს 10 მბ-ს')
  const document = await getDocument({ data: await file.arrayBuffer() }).promise
  let ocrWorker
  try {
    if (document.numPages > 10) throw new Error('PDF არ უნდა აღემატებოდეს 10 გვერდს')
    const pages = []
    if (useOcr) {
      const { createWorker } = await import('tesseract.js')
      const base = `${window.location.origin}${import.meta.env.BASE_URL}ocr`
      ocrWorker = await createWorker('eng', 1, {
        workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, cacheMethod: 'none',
        logger: (progress) => onProgress?.(progress.status),
      })
    }
    for (let index = 1; index <= document.numPages; index += 1) {
      onProgress?.(`${index} / ${document.numPages}`)
      const page = await document.getPage(index)
      if (ocrWorker) {
        const viewport = page.getViewport({ scale: 2.5 })
        if (viewport.width > 8192 || viewport.height > 8192 || viewport.width * viewport.height > 20_000_000) {
          throw new Error('PDF გვერდი OCR-ისთვის ზედმეტად დიდია')
        }
        const canvas = window.document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
        const result = await ocrWorker.recognize(canvas, {}, { tsv: true })
        pages.push(tsvItems(result.data.tsv))
        canvas.width = 0
        canvas.height = 0
      } else {
        const content = await page.getTextContent()
        pages.push(content.items.filter((item) => item.str?.trim()).map((item) => ({
          text: item.str.trim(), x: item.transform[4], y: -item.transform[5],
        })))
      }
    }
    const extracted = ocrWorker ? extractOcrRows(pages, standards) : extractQualityRows(pages, standards)
    const text = pages.flat().map((item) => item.text).join(' ')
    if (extracted.cetane && /cetane\s+number/i.test(text) && /(?:informational\s+purposes\s+only|not\s+be\s+considered\s+a\s+direc)/i.test(text)) {
      extracted.cetane.informational = true
    }
    return extracted
  } finally {
    if (ocrWorker) await ocrWorker.terminate()
    await document.destroy()
  }
}
