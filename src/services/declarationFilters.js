import { formatTonnes, kilogramsToTonnes } from './reservoirUnits.js'

export const declarationColumns = [
  ['exporter', 'Exp'], ['importer', 'Imp'], ['declaration_number', 'C ნომერი'],
  ['registration_date', 'რეგისტრაციის თარიღი'], ['declarant', 'დეკლარანტი'],
  ['declarant_id', 'დეკლარანტის ID'], ['warehouse', 'საბაჟო საწყობი'],
  ['warehouse_id', 'საწყობის ID'], ['country', 'გამომგზავნი ქვეყანა'],
  ['tank_number', 'რეზერვუარი'], ['goods', 'საქონელი'], ['goods_code', 'საქონლის კოდი'],
  ['quantity', 'წონა, ტონა'], ['storage_days', 'დასაწყობების დღეები'],
]

export const declarationTextFields = declarationColumns.filter(([key]) =>
  !['registration_date', 'quantity', 'storage_days'].includes(key))

export function declarationDisplayValue(entry, key) {
  if (key === 'quantity') return formatTonnes(entry[key])
  if (key === 'declaration_number') return `C${entry[key]}`
  return String(entry[key] ?? '')
}

function tonnesToGrams(value) {
  const match = value.match(/^(\d{1,12})(?:\.(\d{1,6}))?$/)
  return match ? BigInt(match[1]) * 1000000n + BigInt((match[2] || '').padEnd(6, '0')) : null
}

export function filterDeclarations(declarations, { search, from, to, fields, weightMin, weightMax, daysMin, daysMax }) {
  const minWeight = weightMin ? tonnesToGrams(weightMin.trim()) : null
  const maxWeight = weightMax ? tonnesToGrams(weightMax.trim()) : null
  const validDays = (value) => !value || /^\d{1,9}$/.test(value.trim())

  if ((weightMin && minWeight === null) || (weightMax && maxWeight === null)) {
    return { results: [], error: 'წონა მიუთითეთ ტონებში, არაუმეტეს 6 ათწილადით.' }
  }
  if (!validDays(daysMin) || !validDays(daysMax)) {
    return { results: [], error: 'დასაწყობების დღეები მიუთითეთ არაუარყოფითი მთელი რიცხვით.' }
  }
  if ((from && to && from > to) || (minWeight !== null && maxWeight !== null && minWeight > maxWeight) ||
    (daysMin && daysMax && Number(daysMin) > Number(daysMax))) {
    return { results: [], error: 'შუალედის საწყისი მნიშვნელობა საბოლოოზე მეტი არ უნდა იყოს.' }
  }

  const term = search.trim().toLocaleLowerCase()
  const activeFields = Object.entries(fields).map(([key, value]) => [key, value.trim().toLocaleLowerCase()])
    .filter(([, value]) => value)
  const results = declarations.filter((entry) => {
    const date = String(entry.registration_date).slice(0, 10)
    if ((from && date < from) || (to && date > to)) return false
    if (term && !declarationColumns.some(([key]) => declarationDisplayValue(entry, key).toLocaleLowerCase().includes(term))) return false
    if (!activeFields.every(([key, value]) => declarationDisplayValue(entry, key).toLocaleLowerCase().includes(value))) return false
    if (minWeight !== null || maxWeight !== null) {
      const weight = tonnesToGrams(kilogramsToTonnes(entry.quantity))
      if ((minWeight !== null && weight < minWeight) || (maxWeight !== null && weight > maxWeight)) return false
    }
    return (!daysMin || Number(entry.storage_days) >= Number(daysMin)) &&
      (!daysMax || Number(entry.storage_days) <= Number(daysMax))
  })
  return { results, error: '' }
}
