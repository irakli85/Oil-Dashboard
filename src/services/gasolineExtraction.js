import { gasolineStandards, unitsByType } from './gasolineQuality.js'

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
  const unit = text.toLowerCase().replace(/℃/g, '°c').replace(/°{2,}/g, '°').replace(/\s/g, '').replace(/[()]/g, '').replace(/μ/g, 'µ').replace(/viv/g, 'v/v').replace(/^o\/o/, '%').replace(/[.,]$/, '')
  if (unit === '%v/v' || unit === '%vol' || unit === '%vo1' || unit === '%volume') return '% v/v'
  if (unit === 'vol%' || unit === 'voi%') return '% v/v'
  if (unit === '%m/m' || unit === '%wt' || unit === '%mass') return '% m/m'
  if (unit === 'mass%') return '% m/m'
  if (unit === 'mg/l') return 'mg/l'
  if (unit === 'g/l' || unit === 'g1l' || unit === 'g1') return 'g/l'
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
  if (unit === 'kg/m³' || unit === 'kg/m3' || unit === 'kg/m{') return 'kg/m³'
  if (unit === 'g/ml' || unit === 'g/cm³' || unit === 'g/cm3') return 'g/ml'
  if (unit === '°c' || unit === 'oc' || unit === 'c' || unit === '"c' || unit === "'c") return '°C'
  if (unit === 'rating') return 'რიცხვი'
  return ''
}

function matchesStandardLabel(standard, label) {
  const normalizedLabel = label.replace(/([a-z])A(?=\s|$)/g, '$1').replace(/\$/g, 's').replace(/_/g, '-')
  return standard.pattern.test(normalizedLabel)
}

function normalizeInlineUnit(label) {
  const separator = label.lastIndexOf(',')
  return separator === -1 ? '' : normalizeUnit(label.slice(separator + 1))
}

const paddleMethodMappings = [
  { pattern: /\bASTM\s*D4052\b/i, id: 'density', unit: 'g/ml' },
  { pattern: /\bASTM\s*D5453\b/i, id: 'sulfur', unit: 'mg/kg' },
  { pattern: /\bASTM\s*D86\b/i, id: 'distillation', unit: '°C' },
  { pattern: /\b(?:ASTM\s*D93|EN\s*ISO\s*2719)\b/i, id: 'flash', unit: '°C' },
  { pattern: /\bASTM\s*D6304\b/i, id: 'water', unit: 'mg/kg' },
  { pattern: /\bASTM\s*D4737\b/i },
  { pattern: /\bEN\s*12916\b/i, id: 'polycyclic', unit: '% m/m' },
  { pattern: /\b(?:ASTM\s*D613|ISO\s*5165)\b/i, id: 'cetane', unit: 'რიცხვი' },
]

function extractRightmostResultTable(items, rows, rowTolerance, standards, candidates) {
  const headers = rows.filter((row) =>
    row.some((item) => item.score >= 0.6 && /^results?$/i.test(item.text)) &&
    row.some((item) => item.score >= 0.6 && /^methods?$/i.test(item.text)) &&
    row.some((item) => item.score >= 0.6 && /^(?:units?|unt)$/i.test(item.text)) &&
    row.some((item) => item.score >= 0.6 && /^(?:specs?|specifications?)$/i.test(item.text)))
  if (headers.length !== 1) return false
  const header = headers[0]
  const methodX = header.find((item) => /^methods?$/i.test(item.text)).x
  const unitX = header.find((item) => /^(?:units?|unt)$/i.test(item.text)).x
  const specsX = header.find((item) => /^(?:specs?|specifications?)$/i.test(item.text)).x
  const resultX = header.find((item) => /^results?$/i.test(item.text)).x
  if (!(methodX < unitX && unitX < specsX && specsX < resultX)) return false
  const headerY = Math.max(...header.map((item) => item.y))
  const labels = rowsFromItems(items.filter((item) =>
    item.score >= 0.6 && item.x < methodX - 5 && item.y > headerY && /[a-z]/i.test(item.text)), rowTolerance)
    .map((row) => ({
      y: row.reduce((sum, item) => sum + item.y, 0) / row.length,
      text: row.map((item) => item.text).join(' '),
    }))
  const units = items.filter((item) =>
    item.score >= 0.6 && item.x >= unitX - 5 && item.x < specsX - 5 &&
    item.y > headerY && normalizeUnit(item.text))
  const resultCells = items.filter((item) => item.x >= resultX - 5 && item.y > headerY)
  const results = resultCells.filter((item) => item.score >= 0.6 && parseResult(item.text))

  const medianOffset = (column) => {
    const offsets = results.flatMap((result) => {
      const nearest = column.filter((item) => Math.abs(item.y - result.y) <= rowTolerance * 1.5)
        .sort((a, b) => Math.abs(a.y - result.y) - Math.abs(b.y - result.y))[0]
      return nearest ? [nearest.y - result.y] : []
    }).sort((a, b) => a - b)
    return offsets.length >= 3 ? offsets[Math.floor(offsets.length / 2)] : null
  }
  const labelOffset = medianOffset(labels)
  const unitOffset = medianOffset(units)
  if (labelOffset === null || unitOffset === null) return true
  const aligned = (column, result, offset) => column.filter((item) =>
    Math.abs(item.y - result.y - offset) <= rowTolerance * 0.65)
  for (const resultItem of results) {
    if (aligned(resultCells, resultItem, 0).length !== 1) continue
    const matchingLabels = aligned(labels, resultItem, labelOffset)
    const matchingUnits = aligned(units, resultItem, unitOffset)
    if (matchingLabels.length !== 1 || matchingUnits.length !== 1) continue
    const label = matchingLabels[0]
    const unitItem = matchingUnits[0]
    if (results.filter((item) => Math.abs(label.y - item.y - labelOffset) <= rowTolerance * 0.65).length !== 1 ||
        results.filter((item) => Math.abs(unitItem.y - item.y - unitOffset) <= rowTolerance * 0.65).length !== 1) continue
    const unit = normalizeUnit(unitItem.text)
    for (const standard of standards) {
      if (matchesStandardLabel(standard, label.text) && unitsByType[standard.unit].includes(unit)) {
        candidates[standard.id].push({ ...parseResult(resultItem.text), unit })
      }
    }
  }
  return true
}

function extractPaddleRowsWithMetadata(pages, standards = gasolineStandards) {
  const candidates = Object.fromEntries(standards.map(({ id }) => [id, []]))
  const reviewCandidates = Object.fromEntries(standards.map(({ id }) => [id, []]))
  const methodCandidates = Object.fromEntries(standards.map(({ id }) => [id, []]))
  const methodLayoutIds = new Set()
  const rightmostResultPages = new Set()
  let hasReversedResultTable = false
  for (const [pageIndex, page] of pages.entries()) {
    const items = page.filter((item) => item.poly?.length === 4).map((item) => {
      const xs = item.poly.map((point) => point[0])
      const ys = item.poly.map((point) => point[1])
      return { text: item.text.trim(), score: item.score, x: Math.min(...xs), y: (Math.min(...ys) + Math.max(...ys)) / 2, height: Math.max(...ys) - Math.min(...ys) }
    }).filter((item) => item.text && item.height > 0)
    if (!items.length) continue
    const heights = items.map((item) => item.height).sort((a, b) => a - b)
    const rows = rowsFromItems(items, Math.max(3, heights[Math.floor(heights.length / 2)] * 0.6))
    const rowTolerance = Math.max(3, heights[Math.floor(heights.length / 2)] * 0.6)
    if (extractRightmostResultTable(items, rows, rowTolerance, standards, candidates)) {
      rightmostResultPages.add(pageIndex)
      continue
    }
    const headers = rows.filter((row) => {
      const hasCombinedHeader = row.some((item) => item.score >= 0.6 && /^results?\s+units?$/i.test(item.text))
      return (hasCombinedHeader || row.some((item) => item.score >= 0.6 && /^results?$/i.test(item.text))) &&
        (hasCombinedHeader || row.some((item) => item.score >= 0.6 && /^(?:units?|methods?)$/i.test(item.text)))
    })
    if (headers.length !== 1) continue
    const header = headers[0]
    const combinedResultUnitHeader = header.find((item) => /^results?\s+units?$/i.test(item.text))
    const resultX = (header.find((item) => /^results?$/i.test(item.text)) ?? combinedResultUnitHeader).x
    const unitHeader = header.find((item) => /^units?$/i.test(item.text))
    let unitX = unitHeader?.x
    const initialHeaderY = Math.min(...header.map((item) => item.y))
    const nearbyHeader = (pattern) => header.find((item) => pattern.test(item.text)) ??
      items.filter((item) =>
        item.score >= 0.6 &&
        pattern.test(item.text) &&
        Math.abs(item.y - initialHeaderY) <= rowTolerance * 2)
        .sort((a, b) => Math.abs(a.y - initialHeaderY) - Math.abs(b.y - initialHeaderY))[0]
    const testHeader = nearbyHeader(/^tests?$/i)
    const methodHeader = nearbyHeader(/^methods?$/i)
    const columnEndHeader = nearbyHeader(/^(?:min|max|limit|specification|min\s*[-–]\s*max)$/i)
    const headerY = Math.min(...[...header, testHeader, methodHeader, columnEndHeader].filter(Boolean).map((item) => item.y))
    if (!unitX && combinedResultUnitHeader) {
      const unitPositions = items
        .filter((item) =>
          item.score >= 0.6 &&
          item.x > resultX + 5 &&
          item.x < (columnEndHeader?.x ?? Infinity) - 5 &&
          item.y > headerY &&
          normalizeUnit(item.text))
        .map((item) => item.x)
        .sort((a, b) => a - b)
      unitX = unitPositions.length ? unitPositions[Math.floor(unitPositions.length / 2)] : undefined
    }
    const columnEndX = unitX
      ? columnEndHeader?.x ?? Math.max(unitX, resultX) + Math.abs(unitX - resultX)
      : methodHeader.x
    if (resultX >= columnEndX || (unitX && (unitX >= columnEndX || unitX === resultX))) continue
    const columnBoundaryX = unitX ? (unitX + resultX) / 2 : null
    const unitColumnStartX = unitX
      ? unitX < resultX && methodHeader && methodHeader.x < unitX
        ? (methodHeader.x + unitX) / 2
        : unitX - Math.max(20, rowTolerance * 2)
      : null
    const resultEndX = unitX
      ? (unitX > resultX ? columnBoundaryX : columnEndX)
      : (resultX + columnEndX) / 2
    if (unitX && unitX < resultX && testHeader && methodHeader) {
      hasReversedResultTable = true
      const tableEndY = items
        .filter((item) =>
          item.x < methodHeader.x - 5 &&
          /^(?:comments:?|end of analysis result)$/i.test(item.text) &&
          item.y > headerY)
        .sort((a, b) => a.y - b.y)[0]?.y ?? Infinity
      const resultItems = items.filter((item) =>
        item.score >= 0.6 &&
        item.x >= columnBoundaryX &&
        item.x < columnEndX - 5 &&
        item.y > headerY &&
        item.y < tableEndY &&
        !/^results?$/i.test(item.text))
        .sort((a, b) => a.y - b.y)
      const lastResultY = resultItems[resultItems.length - 1]?.y ?? headerY
      const labels = rowsFromItems(items.filter((item) =>
        item.score >= 0.6 &&
        item.x < methodHeader.x - 5 &&
        item.y > headerY &&
        item.y < tableEndY &&
        item.y <= lastResultY + rowTolerance &&
        !/^tests?$/i.test(item.text)), rowTolerance)
        .map((row) => row.map((item) => item.text).join(' '))
      const unitRows = rowsFromItems(items.filter((item) =>
        item.score >= 0.6 &&
        item.x >= unitColumnStartX &&
        item.x < columnBoundaryX &&
        item.y > headerY &&
        item.y < tableEndY &&
        !/^units?$/i.test(item.text)), rowTolerance)
        .map((row) => ({
          y: row.reduce((sum, item) => sum + item.y, 0) / row.length,
          text: row.map((item) => item.text).join(' '),
          used: false,
        }))
      if (labels.length && labels.length === resultItems.length) {
        const validResults = resultItems
          .map((item, index) => ({ item, index, result: parseResult(item.text) }))
          .filter(({ result }) => result)
        const unitPairs = validResults.length === unitRows.length
          ? validResults.map((entry, index) => ({ ...entry, unitRow: unitRows[index] }))
          : validResults.map((entry) => {
            const unitRow = unitRows
              .filter((row) => !row.used && Math.abs(row.y - entry.item.y) <= rowTolerance)
              .sort((a, b) => Math.abs(a.y - entry.item.y) - Math.abs(b.y - entry.item.y))[0]
            if (unitRow) unitRow.used = true
            return { ...entry, unitRow }
          })
        let matchedCount = 0
        for (const { index, result, unitRow } of unitPairs) {
          const label = labels[index]
          const unit = normalizeUnit(unitRow?.text || '')
          if (!unitRow && standards.some(({ id }) => id === 'ethers') && /\bethers?\b/i.test(label)) {
            reviewCandidates.ethers.push({ ...result, unit: '', reviewReason: 'unread-unit' })
          }
          if (unit === '% m/m' && standards.some(({ id }) => id === 'oxygen') && /^oxygenates?\s+content$/i.test(label)) {
            reviewCandidates.oxygen.push({ ...result, unit, reviewReason: 'oxygenates-label' })
          }
          if (!unit) continue
          for (const standard of standards) {
            if (!matchesStandardLabel(standard, label)) continue
            candidates[standard.id].push({ ...result, unit })
            matchedCount += 1
          }
        }
        if (matchedCount) continue
      }
    }
    if (unitX > resultX && methodHeader && methodHeader.x < resultX) {
      const labelRows = rowsFromItems(items.filter((item) =>
        item.score >= 0.6 &&
        item.x < methodHeader.x - 5 &&
        item.y > headerY), rowTolerance)
        .map((row) => ({
          y: row.reduce((sum, item) => sum + item.y, 0) / row.length,
          text: row.map((item) => item.text).join(' '),
        }))
      const methods = items.filter((item) =>
        item.score >= 0.6 &&
        item.x >= methodHeader.x - 5 &&
        item.x < resultX - 5 &&
        item.y > headerY)
        .map((item) => ({ item, mapping: paddleMethodMappings.find(({ pattern }) => pattern.test(item.text)) }))
        .filter(({ mapping }) => mapping)
      const resultItems = items
        .filter((item) =>
          item.score >= 0.6 &&
          item.x >= resultX - 5 &&
          item.x < columnBoundaryX - 5 &&
          item.y > headerY)
        .map((item) => ({ item, result: parseResult(item.text) }))
        .filter(({ result }) => result)
      const unitEndX = unitX < resultX ? columnBoundaryX : columnEndX
      const unitItems = items.filter((item) =>
        item.score >= 0.3 &&
        item.x >= unitColumnStartX &&
        item.x < unitEndX - 5 &&
        item.y > headerY &&
        normalizeUnit(item.text))
      for (const { item: method, mapping } of methods) {
        const standard = standards.find(({ id }) => id === mapping.id)
        if (!standard) continue
        const labelRow = labelRows
          .filter((row) => Math.abs(row.y - method.y) <= rowTolerance * 2)
          .sort((a, b) => Math.abs(a.y - method.y) - Math.abs(b.y - method.y))[0]
        if (!labelRow || !matchesStandardLabel(standard, labelRow.text)) continue
        const resultEntry = resultItems
          .filter(({ item }) => Math.abs(item.y - method.y) <= rowTolerance * 2)
          .sort((a, b) => Math.abs(a.item.y - method.y) - Math.abs(b.item.y - method.y))[0]
        if (!resultEntry) continue
        const unitEntry = unitItems
          .filter((item) => Math.abs(item.y - method.y) <= rowTolerance * 2)
          .sort((a, b) => Math.abs(a.y - method.y) - Math.abs(b.y - method.y))[0]
        const recognizedUnit = normalizeUnit(unitEntry?.text || '')
        const unit = unitsByType[standard.unit].includes(recognizedUnit) ? recognizedUnit : mapping.unit
        if (!unitsByType[standard.unit].includes(unit)) continue
        methodCandidates[standard.id].push({ ...resultEntry.result, unit })
        methodLayoutIds.add(standard.id)
      }
    }
    if (!unitX) {
      const methods = items.filter((item) =>
        item.score >= 0.6 &&
        item.x >= resultEndX - 5 &&
        item.y > headerY &&
        paddleMethodMappings.some(({ pattern }) => pattern.test(item.text)))
        .map((item) => ({ item, mapping: paddleMethodMappings.find(({ pattern }) => pattern.test(item.text)) }))
        .sort((a, b) => a.item.y - b.item.y)
      const lastMethodY = methods[methods.length - 1]?.item.y
      const results = items.filter((item) =>
        item.score >= 0.6 &&
        item.x >= resultX - 5 &&
        item.x < resultEndX - 5 &&
        item.y > headerY &&
        item.y <= lastMethodY)
        .map((item) => ({ item, result: parseResult(item.text) }))
        .filter(({ result }) => result)
        .sort((a, b) => a.item.y - b.item.y)
      const hasMappedMethod = methods.some(({ mapping }) =>
        mapping.id && standards.some(({ id }) => id === mapping.id))
      if (methods.length && methods.length === results.length && hasMappedMethod) {
        const pageIds = new Set()
        for (let index = 0; index < methods.length; index += 1) {
          const { mapping } = methods[index]
          if (!mapping.id || pageIds.has(mapping.id) || !standards.some(({ id }) => id === mapping.id)) continue
          pageIds.add(mapping.id)
          methodCandidates[mapping.id].push({ ...results[index].result, unit: mapping.unit })
          methodLayoutIds.add(mapping.id)
        }
        continue
      }
    }
    for (const row of rows) {
      const labelEndX = Math.min(resultX, unitX ?? Infinity, methodHeader?.x ?? Infinity)
      const labelItems = row.filter((item) => item.score >= 0.6 && item.x < labelEndX - 5)
      const label = labelItems.map((item) => item.text).join(' ')
      const resultItems = row.filter((item) =>
        item.x >= (unitX && unitX < resultX ? columnBoundaryX : resultX - 5) &&
        item.x < (unitX && unitX < resultX ? columnEndX : resultEndX) - 5)
      const result = resultItems.length === 1 && resultItems[0].score >= 0.6 ? parseResult(resultItems[0].text) : null
      const unitItems = unitX
        ? row.filter((item) =>
          item.x >= (unitX < resultX ? unitColumnStartX : unitX - 5) &&
          item.x < (unitX < resultX ? columnBoundaryX : columnEndX) - 5)
        : []
      const recognizedUnit = unitX
        ? normalizeUnit(unitItems.map((item) => item.text).join(''))
        : normalizeInlineUnit(label)
      const unitIsConfident = unitItems.every((item) => item.score >= 0.6) ||
        (recognizedUnit === '°C' && unitItems.length === 1 && unitItems[0].score >= 0.3)
      const unit = unitIsConfident ? recognizedUnit : ''
      const methodText = row.find((item) => paddleMethodMappings.some(({ pattern }) => pattern.test(item.text)))?.text
      const matchedLabel = methodText ? `${label} ${methodText}` : label
      if (!result) continue
      for (const standard of standards) {
        if (!matchesStandardLabel(standard, matchedLabel)) continue
        if (unit) candidates[standard.id].push({ ...result, unit })
        else if (
          (!unitItems.length || unitItems.every((item) => /^[-–—]$/.test(item.text.trim()))) &&
          standard.unit === 'რიცხვი' &&
          isPlausibleCetaneResult(result)
        ) candidates[standard.id].push({ ...result, unit: standard.unit })
      }
    }
  }
  const results = Object.fromEntries(Object.keys(candidates).flatMap((id) => {
    const values = methodLayoutIds.has(id) ? methodCandidates[id] : candidates[id]
    const uniqueValues = methodLayoutIds.has(id)
      ? [...new Map(values.map((value) => [`${value.value}|${value.unit}|${Boolean(value.marked)}`, value])).values()]
      : values
    return uniqueValues.length === 1 ? [[id, uniqueValues[0]]] : []
  }))
  const suggestions = Object.fromEntries(Object.entries(reviewCandidates)
    .filter(([, values]) => values.length === 1)
    .map(([id, values]) => [id, values[0]]))
  return { results, suggestions, hasReversedResultTable, rightmostResultPages }
}

export function extractPaddleRows(pages, standards = gasolineStandards) {
  return extractPaddleRowsWithMetadata(pages, standards).results
}

function parseResult(text) {
  const match = text.trim().match(/^((?:[<>≤≥]=?)?\s*-?\d+(?:[.,]\d+)?)\s*(\*+)?$/)
  if (!match) return null
  return match[2] ? { value: match[1].trim(), marked: true } : { value: match[1].trim() }
}

function isPlausibleCetaneResult(result) {
  const value = Number(result.value.replace(/^[<>≤≥]=?\s*/, '').replace(',', '.'))
  return Number.isFinite(value) && value >= 0 && value <= 100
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
        if (matchesStandardLabel(standard, label)) candidates[standard.id].push({ ...result, unit })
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
    const headers = [...lines.values()].filter((line) => line.some((item) => /^results?$/i.test(item.text)) && line.some((item) => /^units?$/i.test(item.text)))
    const header = headers.length === 1 ? headers[0] : []
    const resultX = header.find((item) => /^results?$/i.test(item.text))?.x
    const unitX = header.find((item) => /^units?$/i.test(item.text))?.x
    const nextX = header.find((item) => /^(?:min|max|limit|specification)$/i.test(item.text))?.x ?? (unitX + (unitX - resultX))
    for (const line of lines.values()) {
      line.sort((a, b) => a.x - b.x)
      if (resultX < unitX && unitX < nextX) {
        const label = line.filter((item) => item.x < resultX - 5).map((item) => item.text).join(' ')
        const results = line.filter((item) => item.x >= resultX - 5 && item.x < unitX - 5)
        const units = line.filter((item) => item.x >= unitX - 5 && item.x < nextX - 5)
        const result = results.length === 1 && parseResult(results[0].text)
        if (result && !units.length) {
          for (const standard of standards) {
            if (standard.unit === 'რიცხვი' && matchesStandardLabel(standard, label) && isPlausibleCetaneResult(result)) candidates[standard.id].push({ ...result, unit: standard.unit })
          }
        }
      }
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
        if (/\b(?:EN|ISO|ENISO|ASTM|IP)\s*(?:D\s*)?$/i.test(label)) continue
        for (const standard of standards) {
          if (matchesStandardLabel(standard, label)) candidates[standard.id].push({ ...result, unit })
        }
      }
    }
  }
  return Object.fromEntries(Object.entries(candidates).filter(([, values]) => values.length === 1).map(([id, values]) => [id, values[0]]))
}

export async function completeQualityExtraction(textPages, standards, readOcr) {
  const validEntries = (entries) => Object.fromEntries(standards
    .filter((standard) => entries[standard.id]?.value && unitsByType[standard.unit].includes(entries[standard.id].unit))
    .map((standard) => [standard.id, entries[standard.id]]))
  const textResults = validEntries(extractQualityRows(textPages, standards))
  let ocrPages = []
  let paddlePages = []
  let extracted = textResults
  if (Object.keys(textResults).length < standards.length) {
    const ocr = await readOcr()
    ocrPages = ocr.ocrPages
    paddlePages = ocr.paddlePages
    const paddleExtraction = extractPaddleRowsWithMetadata(paddlePages, standards)
    // The proximity fallback cannot distinguish method numbers from results in this layout.
    const ocrResults = validEntries(extractOcrRows(
      ocrPages.filter((_, index) => !paddleExtraction.rightmostResultPages.has(index)),
      standards,
    ))
    const paddleResults = validEntries(paddleExtraction.results)
    const additional = Object.fromEntries([...Object.entries(ocrResults), ...Object.entries(paddleResults)]
      .filter(([id, entry]) => {
        if (id in textResults) return false
        const other = entry === ocrResults[id] ? paddleResults[id] : ocrResults[id]
        const preferredPaddleResult = entry === paddleResults[id] && paddleExtraction.hasReversedResultTable
        return preferredPaddleResult || !other ||
          (entry.value === other.value && entry.unit === other.unit && Boolean(entry.marked) === Boolean(other.marked))
      }))
    extracted = { ...textResults, ...additional }
    for (const [id, suggestion] of Object.entries(paddleExtraction.suggestions)) {
      if (!extracted[id]) extracted[id] = suggestion
    }
  }
  const text = [...textPages, ...ocrPages, ...paddlePages].flat().map((item) => item.text).join(' ')
  if (extracted.cetane && /cetane\s+number/i.test(text) && /(?:informational\s+purposes\s+only|not\s+be\s+considered\s+a\s+direc)/i.test(text)) {
    extracted.cetane.informational = true
  }
  return extracted
}
