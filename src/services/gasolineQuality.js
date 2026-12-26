export const gasolineStandards = [
  { id: 'lead', label: 'ტყვიის შემცველობა', unit: 'mg/l', limit: 5, direction: 'max', pattern: /\blead\b/i },
  { id: 'sulfur', label: 'გოგირდის შემცველობა', unit: 'mg/kg', limit: 10, direction: 'max', pattern: /\bsul(?:ph|f)ur\b/i },
  { id: 'vapor', label: 'ნაჯერი ორთქლის წნევა', unit: 'kPa', limit: 80, direction: 'max', pattern: /\bvapou?r pressure\b/i },
  { id: 'e100', label: '100°C-ზე აორთქლებული მოცულობითი წილი', unit: '% v/v', limit: 46, direction: 'min', pattern: /(?:evaporat.*100\s*°?\s*c|100\s*°?\s*c\s*evaporated|e\s*100\b)/i },
  { id: 'e150', label: '150°C-ზე აორთქლებული მოცულობითი წილი', unit: '% v/v', limit: 75, direction: 'min', pattern: /(?:evaporat.*150\s*°?\s*c|150\s*°?\s*c\s*evaporated|e\s*150\b)/i },
  { id: 'olefins', label: 'ოლეფინების მოცულობითი წილი', unit: '% v/v', limit: 18, direction: 'max', pattern: /\bolefins?\b/i },
  { id: 'aromatics', label: 'არომატული ნახშირწყალბადების მოცულობითი წილი', unit: '% v/v', limit: 35, direction: 'max', pattern: /\baromatics?\b/i },
  { id: 'benzene', label: 'ბენზოლის მოცულობითი წილი', unit: '% v/v', limit: 1, direction: 'max', pattern: /\bbenzene\b/i },
  { id: 'oxygen', label: 'ჟანგბადის შემცველობის მასური წილი', unit: '% m/m', limit: 3.7, direction: 'max', pattern: /\boxygen content\b/i },
  { id: 'methanol', label: 'მეთანოლის მოცულობითი წილი', unit: '% v/v', limit: 3, direction: 'max', pattern: /\bmethanol\b/i },
  { id: 'ethanol', label: 'ეთანოლის მოცულობითი წილი', unit: '% v/v', limit: 5, direction: 'max', pattern: /\bethanol\b/i },
  { id: 'isopropyl', label: 'იზოპროპილის სპირტის მოცულობითი წილი', unit: '% v/v', limit: 10, direction: 'max', pattern: /\biso[\s-]*prop(?:yl|anol)\b/i },
  { id: 'isobutyl', label: 'მეთილპროპილის (იზობუტილის) სპირტის მოცულობითი წილი', unit: '% v/v', limit: 10, direction: 'max', pattern: /\b(?:iso[\s-]*but(?:yl|anol)|methyl[\s-]*propyl\s+alcohol)\b/i },
  { id: 'tertbutyl', label: 'მესამეული ბუტილის სპირტის მოცულობითი წილი', unit: '% v/v', limit: 7, direction: 'max', pattern: /\btert[\s-]*but(?:yl|anol)\b/i },
  { id: 'ethers', label: 'ეთერების მოცულობითი წილი (5 ან მეტი C ატომით)', unit: '% v/v', limit: 15, direction: 'max', pattern: /\bethers?\b/i },
  { id: 'other', label: 'სხვა ოქსიგენატების მოცულობითი წილი', unit: '% v/v', limit: 10, direction: 'max', pattern: /\bother[s]?\s+oxygenates?\b/i },
]

export const dieselStandards = [
  { id: 'cetane', label: 'ცეტანის რიცხვი', unit: 'რიცხვი', limit: 51, direction: 'min', pattern: /\bcetane\s+number\b/i },
  { id: 'sulfur', label: 'გოგირდის შემცველობა', unit: 'mg/kg', limit: 10, direction: 'max', pattern: /\bsul(?:ph|f)ur\b/i },
  { id: 'density', label: 'სიმკვრივე 15°C-ზე', unit: 'kg/m³', limit: 845, direction: 'max', pattern: /\bdensity\s+at\s*15(?:\s*(?:°|deg)?\s*c)?\b/i },
  { id: 'polycyclic', label: 'პოლიციკლური არომატული ნახშირწყალბადების მასური წილი', unit: '% m/m', limit: 11, direction: 'max', pattern: /\bpoly\s*(?:cyclic|rycfic)\s+aromatic\s+hydrocarbons\b/i },
  { id: 'distillation', label: 'დისტილაცია: 95%-ის გამოხდის ტემპერატურა', unit: '°C', limit: 360, direction: 'max', pattern: /\b95\s*%\s*(?:\(?\s*v\s*\/\s*v\s*\)?\s*)?(?:recovered|evaporated|distilled)\b/i },
  { id: 'flash', label: 'აფეთქების ტემპერატურა (დახურულ ტიგელში)', unit: '°C', limit: 55, direction: 'min', exclusive: true, pattern: /^(?=.*\bflash\s+point\b)(?=.*\b(?:pmcc|closed|pensky|d\s*93|2719)\b)/i },
  { id: 'water', label: 'წყლის შემცველობა', unit: 'mg/kg', limit: 200, direction: 'max', pattern: /\bwater\s+content(?:\b|A\b)/i },
]

export const unitsByType = {
  'mg/l': ['mg/l', 'g/l', 'µg/l'],
  'mg/kg': ['mg/kg', 'g/kg', 'µg/kg', 'ppm (m/m)', '% m/m'],
  kPa: ['kPa', 'bar', 'mbar', 'psi'],
  '% v/v': ['% v/v'],
  '% m/m': ['% m/m', 'mg/kg', 'ppm (m/m)'],
  'kg/m³': ['kg/m³', 'kg/l', 'g/ml'],
  '°C': ['°C'],
  'რიცხვი': ['რიცხვი'],
}

const factors = {
  'mg/l': { 'mg/l': 1, 'g/l': 1000, 'µg/l': 0.001 },
  'mg/kg': { 'mg/kg': 1, 'g/kg': 1000, 'µg/kg': 0.001, 'ppm (m/m)': 1, '% m/m': 10000 },
  kPa: { kPa: 1, bar: 100, mbar: 0.1, psi: 6.894757293168 },
  '% v/v': { '% v/v': 1 },
  '% m/m': { '% m/m': 1, 'mg/kg': 0.0001, 'ppm (m/m)': 0.0001 },
  'kg/m³': { 'kg/m³': 1, 'kg/l': 1000, 'g/ml': 1000 },
  '°C': { '°C': 1 },
  'რიცხვი': { 'რიცხვი': 1 },
}

export function evaluateMeasurement(standard, entry) {
  const match = String(entry?.value ?? '').trim().match(/^(<=|>=|<|>|≤|≥)?\s*(-?\d+(?:[.,]\d+)?)$/)
  const factor = factors[standard.unit]?.[entry?.unit]
  if (!match || factor === undefined || entry?.informational) return { status: 'unknown' }
  const value = Number(match[2].replace(',', '.')) * factor
  if (!Number.isFinite(value)) return { status: 'unknown' }
  const operator = match[1] || '='
  const lower = operator === '>' || operator === '>=' || operator === '≥'
  const upper = operator === '<' || operator === '<=' || operator === '≤'
  if (standard.direction === 'max') {
    if (upper && value <= standard.limit) return { status: 'pass', value }
    if (lower && (value > standard.limit || (value === standard.limit && operator === '>'))) return { status: 'fail', value }
    if (lower || upper) return { status: 'unknown', value }
    return { status: value <= standard.limit ? 'pass' : 'fail', value }
  }
  if (lower && (value > standard.limit || (value === standard.limit && (!standard.exclusive || operator === '>')))) return { status: 'pass', value }
  if (upper && (value < standard.limit || (value === standard.limit && (standard.exclusive || operator === '<')))) return { status: 'fail', value }
  if (lower || upper) return { status: 'unknown', value }
  return { status: (standard.exclusive ? value > standard.limit : value >= standard.limit) ? 'pass' : 'fail', value }
}
