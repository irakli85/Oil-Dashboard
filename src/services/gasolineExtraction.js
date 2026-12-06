import { gasolineStandards } from './gasolineQuality.js'

function rowsFromItems(items, tolerance) {
  const rows = []
  for (const item of [...items].sort((a, b) => a.y - b.y || a.x - b.x)) {
    let row = rows.find((candidate) => Math.abs(candidate.y - item.y) <= tolerance)
    if (!row) {
      row = { y: item.y, items: [] }
      rows.push(row)
    }
    row.items.push(item)
  }
  return rows.map((row) => row.items.sort((a, b) => a.x - b.x))
}

function normalizeUnit(text) {
  const unit = text.toLowerCase().replace(/\s/g, '').replace(/[()]/g, '').replace(/μ/g, 'µ').replace(/viv/g, 'v/v').replace(/^o\/o/, '%').replace(/[.,]$/, '')
  if (unit === '%v/v' || unit === '%vol' || unit === '%volume') return '% v/v'
  if (unit === '%m/m' || unit === '%wt' || unit === '%mass') return '% m/m'
  if (unit === 'mg/l') return 'mg/l'
  if (unit === 'g/l') return 'g/l'
  if (unit === 'µg/l' || unit === 'ug/l') return 'µg/l'
  if (unit === 'mg/kg') return 'mg/kg'
  if (unit === 'g/kg') return 'g/kg'
  if (unit === 'µg/kg' || unit === 'ug/kg') return 'µg/kg'
  if (unit === 'ppmm/m') return 'ppm (m/m)'
  if (unit === 'kpa') return 'kPa'
  if (unit === 'bar') return 'bar'
  if (unit === 'mbar') return 'mbar'
  if (unit === 'psi') return 'psi'
  if (unit === 'kg/l') return 'kg/l'
  if (unit === 'kg/m³' || unit === 'kg/m3') return 'kg/m³'
  if (unit === 'g/ml') return 'g/ml'
  if (unit === '°c' || unit === '"c' || unit === "'c") return '°C'
  if (unit === 'rating') return 'რიცხვი'
  return ''
}

function parseResult(text) {
  const match = text.trim().match(/^((?:[<>≤≥]=?)?\s*-?\d+(?:[.,]\d+)?)\s*(\*+)?$/)
  if (!match) return null
  return match[2] ? { value: match[1].trim(), marked: true } : { value: match[1].trim() }
}

export function extractQualityRows(pages, standards = gasolineStandards) {
  const candidates = Object.fromEntries(standards.map(({ id }) => [id, []]))
  for (const items of pages) {
    const rows = rowsFromItems(items.filter((item) => item.text !== 'A'), standards === gasolineStandards ? 3 : 6)
    const header = rows.find((row) => row.some((item) => /^result[s]?$/i.test(item.text)) && row.some((item) => /^units?$/i.test(item.text)))
    if (!header) continue
    const resultX = header.find((item) => /^result[s]?$/i.test(item.text)).x
    const unitX = header.find((item) => /^units?$/i.test(item.text)).x
    const nextX = header.find((item) => /^(?:min|max|limit|specification)$/i.test(item.text))?.x ?? unitX + (unitX - resultX)
    if (resultX >= unitX || unitX >= nextX) continue
    for (const row of rows) {
      const label = row.filter((item) => item.x < resultX - 5).map((item) => item.text).join(' ')
      const result = parseResult(row.filter((item) => item.x >= resultX - 5 && item.x < unitX - 5).map((item) => item.text).join(''))
      const unit = normalizeUnit(row.filter((item) => item.x >= unitX - 5 && item.x < nextX - 5).map((item) => item.text).join('')) ||
        normalizeUnit(items.filter((item) => item.x >= unitX - 5 && item.x < nextX - 5 && Math.abs(item.y - row[0].y) <= 5).sort((a, b) => a.x - b.x).map((item) => item.text).join(''))
      if (!result || !unit) continue
      for (const standard of standards) {
        if (standard.pattern.test(label)) candidates[standard.id].push({ ...result, unit })
      }
    }
  }
  return Object.fromEntries(Object.entries(candidates).filter(([, values]) => values.length === 1).map(([id, values]) => [id, values[0]]))
}
export function tsvItems(tsv) {
  return tsv.split('\n').slice(1).map((line) => {
    const fields = line.split('\t')
    return {
      x: Number(fields[6]), width: Number(fields[8]), height: Number(fields[9]),
      line: fields.slice(1, 5).join(':'), text: (fields[11] || '').trim(),
    }
  }).filter((item) => item.text && Number.isFinite(item.x) && item.height > 0)
}

export function extractOcrRows(pages, standards = gasolineStandards) {
  const candidates = Object.fromEntries(standards.map(({ id }) => [id, []]))
  for (const items of pages) {
    const lines = new Map()
    for (const item of items) {
      if (!lines.has(item.line)) lines.set(item.line, [])
      lines.get(item.line).push(item)
    }
    for (const line of lines.values()) {
      line.sort((a, b) => a.x - b.x)
      for (let i = 1; i < line.length; i += 1) {
        const unit = normalizeUnit(line[i].text) || normalizeUnit(`${line[i].text}${line[i + 1]?.text || ''}`)
        const separateMarker = /^\*+$/.test(line[i - 1].text)
        const resultIndex = i - (separateMarker ? 2 : 1)
        const previous = line[resultIndex]
        if (!unit || !previous) continue
        const result = parseResult(previous.text + (separateMarker ? line[i - 1].text : ''))
        if (!result) continue
        if (line[i].x - previous.x - previous.width > Math.max(previous.height, line[i].height) * 7) continue
        const label = line.slice(0, resultIndex).map((item) => item.text).join(' ')
        for (const standard of standards) {
          if (standard.pattern.test(label)) candidates[standard.id].push({ ...result, unit })
        }
      }
    }
  }
  return Object.fromEntries(Object.entries(candidates).filter(([, values]) => values.length === 1).map(([id, values]) => [id, values[0]]))
}
