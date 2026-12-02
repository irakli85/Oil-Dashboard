import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { extractDeclaration } from './declarationFields'

GlobalWorkerOptions.workerSrc = workerUrl

export async function readDeclarationPdf(file) {
  if (file.size > 10 * 1024 * 1024) throw new Error('PDF ფაილი 10 მბ-ზე დიდი არ უნდა იყოს')
  const document = await getDocument({ data: await file.arrayBuffer() }).promise
  try {
    if (document.numPages > 10) throw new Error('PDF ფაილი 10 გვერდზე მეტს არ უნდა შეიცავდეს')
    const items = []
    for (let index = 1; index <= document.numPages; index += 1) {
      const page = await document.getPage(index)
      const content = await page.getTextContent()
      items.push(...content.items.filter((item) => typeof item.str === 'string').map((item) => ({
        text: item.str.trim(),
        x: item.transform[4],
        y: item.transform[5],
        page: index,
      })).filter((item) => item.text))
    }

    return extractDeclaration(items)
  } finally {
    await document.destroy()
  }
}
