export function formatNumber(value, maximumFractionDigits = 3) {
  return Number(value).toLocaleString('en-US', { maximumFractionDigits }).replace(/,/g, ' ')
}

export function formatTonnes(kilograms) {
  const [whole, fraction] = kilogramsToTonnes(kilograms).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  const decimals = fraction.replace(/0+$/, '')
  return decimals ? `${grouped}.${decimals}` : grouped
}

export function tonnesToKilograms(value, label = 'ტევადობა') {
  const match = String(value).trim().match(/^(\d{1,12})(?:\.(\d{1,6}))?$/)
  if (!match) throw new Error(`შეიყვანეთ სწორი ${label} ტონებში (არაუმეტეს 6 ათწილადი).`)
  const grams = BigInt(match[1]) * 1000000n + BigInt((match[2] || '').padEnd(6, '0'))
  if (grams <= 0n) throw new Error(`${label} ნულზე მეტი უნდა იყოს.`)
  return `${grams / 1000n}.${String(grams % 1000n).padStart(3, '0')}`
}

export function kilogramsToTonnes(value) {
  const grams = kilogramsToGrams(value)
  return `${grams / 1000000n}.${String(grams % 1000000n).padStart(6, '0')}`
}

function kilogramsToGrams(value) {
  const [whole, fraction = ''] = String(value).split('.')
  return BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'))
}

function gramsToKilograms(grams) {
  return `${grams / 1000n}.${String(grams % 1000n).padStart(3, '0')}`
}

export function sumKilograms(values) {
  return gramsToKilograms(values.reduce((total, value) => total + kilogramsToGrams(value), 0n))
}

export function subtractKilograms(left, right) {
  return gramsToKilograms(kilogramsToGrams(left) - kilogramsToGrams(right))
}

export function exceedsKilograms(left, right) {
  return kilogramsToGrams(left) > kilogramsToGrams(right)
}
