import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { completeQualityExtraction, extractPaddleRows, tsvItems } from './gasolineExtraction'

GlobalWorkerOptions.workerSrc = workerUrl

async function deskewCanvas(canvas, page, viewport) {
  const sample = window.document.createElement('canvas')
  const scale = Math.min(1, 700 / Math.max(canvas.width, canvas.height))
  sample.width = Math.ceil(canvas.width * scale)
  sample.height = Math.ceil(canvas.height * scale)
  const context = sample.getContext('2d', { willReadFrequently: true })
  context.fillStyle = '#fff'
  context.fillRect(0, 0, sample.width, sample.height)
  context.drawImage(canvas, 0, 0, sample.width, sample.height)
  const pixels = context.getImageData(0, 0, sample.width, sample.height).data
  const points = []
  for (let y = 0; y < sample.height; y += 1) {
    for (let x = 0; x < sample.width; x += 2) {
      const offset = (y * sample.width + x) * 4
      if (pixels[offset] < 100 && pixels[offset + 1] < 100 && pixels[offset + 2] < 100) points.push([x, y])
    }
  }
  if (!points.length) return canvas
  let bestSlope = 0
  let bestScore = 0
  let straightScore = 0
  for (let step = -16; step <= 16; step += 1) {
    const slope = step * 0.005
    const bins = new Uint32Array(sample.height + 100)
    for (const [x, y] of points) {
      const index = Math.round(y - slope * (x - sample.width / 2)) + 50
      if (index >= 0 && index < bins.length) bins[index] += 1
    }
    const score = Array.from(bins).sort((a, b) => b - a).slice(0, 20).reduce((sum, count) => sum + count * count, 0)
    if (step === 0) straightScore = score
    if (score > bestScore) { bestScore = score; bestSlope = slope }
  }
  if (Math.abs(bestSlope) < 0.01 || bestScore < straightScore * 1.4) return canvas
  const angle = -Math.atan(bestSlope)
  const rotated = window.document.createElement('canvas')
  rotated.width = Math.ceil(canvas.width * Math.cos(angle) + canvas.height * Math.abs(Math.sin(angle)))
  rotated.height = Math.ceil(canvas.height * Math.cos(angle) + canvas.width * Math.abs(Math.sin(angle)))
  if (rotated.width > 8192 || rotated.height > 8192 || rotated.width * rotated.height > 20_000_000) return canvas
  const rotatedContext = rotated.getContext('2d')
  rotatedContext.translate(rotated.width / 2, rotated.height / 2)
  rotatedContext.rotate(angle)
  rotatedContext.translate(-viewport.width / 2, -viewport.height / 2)
  await page.render({ canvasContext: rotatedContext, viewport }).promise
  return rotated
}

export async function readGasolinePdf(file, onProgress, standards) {
  if (!file.name.toLowerCase().endsWith('.pdf')) throw new Error('აირჩიეთ PDF ფაილი')
  if (file.size > 10 * 1024 * 1024) throw new Error('PDF არ უნდა აღემატებოდეს 10 მბ-ს')
  const document = await getDocument({ data: await file.arrayBuffer() }).promise
  let ocrWorker
  let paddle
  try {
    if (document.numPages > 10) throw new Error('PDF არ უნდა აღემატებოდეს 10 გვერდს')
    const textPages = []
    const getOcrWorker = async () => {
      if (ocrWorker) return ocrWorker
      const { createWorker } = await import('tesseract.js')
      const base = `${window.location.origin}${import.meta.env.BASE_URL}ocr`
      ocrWorker = await createWorker('eng', 1, {
        workerPath: `${base}/worker.min.js`, corePath: base, langPath: base, cacheMethod: 'none',
        logger: (progress) => onProgress?.(progress.status),
      })
      return ocrWorker
    }
    const getPaddle = async () => {
      if (paddle) return paddle
      onProgress?.('OCR მოდელის ჩატვირთვა')
      const { PaddleOCR } = await import('@paddleocr/paddleocr-js')
      const base = `${window.location.origin}${import.meta.env.BASE_URL}ocr`
      paddle = await PaddleOCR.create({
        textDetectionModelName: 'PP-OCRv5_mobile_det',
        textDetectionModelAsset: { url: `${base}/pp-ocrv5-det.tar` },
        textRecognitionModelName: 'PP-OCRv5_mobile_rec',
        textRecognitionModelAsset: { url: `${base}/pp-ocrv5-rec.tar` },
        ortOptions: { backend: 'wasm', wasmPaths: `${base}/`, numThreads: 1 },
      })
      return paddle
    }
    for (let index = 1; index <= document.numPages; index += 1) {
      onProgress?.(`${index} / ${document.numPages}`)
      const page = await document.getPage(index)
      const content = await page.getTextContent()
      textPages.push(content.items.filter((item) => item.str?.trim()).map((item) => ({
        text: item.str.trim(), x: item.transform[4], y: -item.transform[5],
      })))
    }
    return await completeQualityExtraction(textPages, standards, async () => {
      const ocrPages = []
      const paddlePages = []
      for (let index = 1; index <= document.numPages; index += 1) {
        const page = await document.getPage(index)
        const engine = await getPaddle()
        const viewport = page.getViewport({ scale: 2.5 })
        if (viewport.width > 8192 || viewport.height > 8192 || viewport.width * viewport.height > 20_000_000) {
          throw new Error('PDF გვერდი OCR-ისთვის ზედმეტად დიდია')
        }
        const canvas = window.document.createElement('canvas')
        canvas.width = viewport.width
        canvas.height = viewport.height
        await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
        const image = await deskewCanvas(canvas, page, viewport)
        onProgress?.(`OCR ${index} / ${document.numPages}`)
        const [result] = await engine.predict(image, { textDetLimitSideLen: 2304, textDetLimitType: 'max', textRecScoreThresh: 0.3 })
        paddlePages.push(result.items)
        if (Object.keys(extractPaddleRows([result.items], standards)).length < standards.length) {
          onProgress?.('დამატებითი OCR')
          const worker = await getOcrWorker()
          const fallback = await worker.recognize(canvas, {}, { tsv: true })
          ocrPages.push(tsvItems(fallback.data.tsv))
        } else ocrPages.push([])
        if (image !== canvas) { image.width = 0; image.height = 0 }
        canvas.width = 0
        canvas.height = 0
      }
      return { ocrPages, paddlePages }
    })
  } finally {
    if (ocrWorker) await ocrWorker.terminate()
    if (paddle) await paddle.dispose()
    await document.destroy()
  }
}
