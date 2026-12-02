export function extractDeclaration(items) {
  const matches = (expression) => items.filter((item) => expression.test(item.text))
  const fieldValue = (headerPattern, findValue) => {
    const headers = matches(headerPattern)
    if (headers.length !== 1) return ''
    const candidates = items.filter((item) => item.page === headers[0].page && findValue(item, headers[0]))
    return candidates.length === 1 ? candidates[0].text.trim() : ''
  }
  const tankHeaders = matches(/^18\s+სატრანსპორტო/i)
  const weightHeaders = matches(/^35\s+ბრუტო/i)
  const identifiers = matches(/^C\s*\d+$/i)
  const tankHeader = tankHeaders.length === 1 ? tankHeaders[0] : null
  const tankCandidates = tankHeader ? items.filter((item) => item.page === tankHeader.page &&
    item.y < tankHeader.y && tankHeader.y - item.y <= 40 &&
    item.x >= tankHeader.x - 5 && item.x <= tankHeader.x + 180 &&
    /რეზერვუარ/i.test(item.text)) : []
  const tankText = tankCandidates.length === 1 ? tankCandidates[0].text : ''
  let tankMatch = tankText.match(/რეზერვუარი\s*[#№]?\s*(\d+)(?!\d)/i)
  if (tankMatch && /^\s*(?:[-–—/,;]|და\s+)\s*\d/.test(tankText.slice(tankMatch.index + tankMatch[0].length))) {
    tankMatch = null
  }

  const weightHeader = weightHeaders.length === 1 ? weightHeaders[0] : null
  const weightCandidates = weightHeader ? items.filter((item) => item.page === weightHeader.page &&
    item.y < weightHeader.y && weightHeader.y - item.y <= 35 &&
    item.x >= weightHeader.x && item.x <= weightHeader.x + 100 &&
    /^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,3})?$/.test(item.text)) : []
  weightCandidates.sort((a, b) => b.y - a.y)

  const identifier = identifiers.length === 1 ? identifiers[0] : null
  const dates = identifier ? items.filter((item) => item.page === identifier.page &&
    Math.abs(item.y - identifier.y) <= 5 && item.x > identifier.x &&
    /^\d{2}\/\d{2}\/\d{4}$/.test(item.text)) : []

  const exporterPrefix = /^Exp?(?:\s*\.\s*:?\s*|\s*:\s*|\s+)/i
  const importerPrefix = /^Imp?(?:\s*\.\s*:?\s*|\s*:\s*|\s+)/i
  const exporter = fieldValue(/^2\s*ექსპორტიორი/i, (item, header) =>
    item.x >= header.x - 3 && item.x < header.x + 220 && item.y < header.y && header.y - item.y <= 20 && exporterPrefix.test(item.text))
    .replace(exporterPrefix, '')
  const importer = fieldValue(/^2\s*ექსპორტიორი/i, (item, header) =>
    item.x >= header.x - 3 && item.x < header.x + 220 && item.y < header.y && header.y - item.y <= 40 && importerPrefix.test(item.text))
    .replace(importerPrefix, '')
  const declarant = fieldValue(/^8\s*იმპორტიორი/i, (item, header) =>
    Math.abs(item.x - header.x) < 5 && header.y - item.y >= 8 && header.y - item.y <= 16)
  const declarantId = fieldValue(/^8\s*იმპორტიორი/i, (item, header) =>
    item.x > header.x + 95 && item.x < header.x + 220 && Math.abs(item.y - header.y) <= 3 && /^\d+$/.test(item.text))
  const warehouse = fieldValue(/^9\s*ფინანსურ/i, (item, header) =>
    Math.abs(item.x - header.x) < 5 && header.y - item.y >= 8 && header.y - item.y <= 16)
  const warehouseId = fieldValue(/^9\s*ფინანსურ/i, (item, header) =>
    item.x > header.x + 95 && item.x < header.x + 230 && Math.abs(item.y - header.y) <= 3 && /^\d+$/.test(item.text))
  const country = fieldValue(/^15\s*გამომგზავნი/i, (item, header) =>
    Math.abs(item.x - header.x) < 5 && header.y - item.y >= 8 && header.y - item.y <= 16)
  const goods = fieldValue(/^31\s*საქონლის/i, (item, header) =>
    item.x >= header.x + 45 && item.x < header.x + 110 && header.y - item.y >= 70 && header.y - item.y <= 80)
  const goodsCode = fieldValue(/^33\s*საქონლის/i, (item, header) =>
    Math.abs(item.x - header.x) < 5 && header.y - item.y >= 8 && header.y - item.y <= 16 && /^\d+$/.test(item.text))
  const storageDays = fieldValue(/^49\s*საწყობის/i, (item, header) =>
    item.x > header.x + 90 && item.x < header.x + 120 && header.y - item.y >= 8 && header.y - item.y <= 20 && /^\d+$/.test(item.text))
  const [day, month, year] = dates.length === 1 ? dates[0].text.split('/') : ['', '', '']
  const weight = weightCandidates.length && !(weightCandidates.length > 1 && weightCandidates[0].y === weightCandidates[1].y)
    ? weightCandidates[0].text.replace(/,/g, '') : ''

  return {
    tankNumber: tankMatch ? tankMatch[1] : '',
    quantity: weight,
    declarationNumber: identifier ? identifier.text.replace(/^C\s*/i, '') : '',
    declarationYear: year,
    registrationDate: year ? `${year}-${month}-${day}` : '',
    exporter, importer, declarant, declarantId, warehouse, warehouseId, country, goods, goodsCode, storageDays,
  }
}
