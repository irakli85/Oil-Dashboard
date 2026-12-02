import { test } from 'node:test'
import assert from 'node:assert/strict'
import { exceedsKilograms, formatNumber, formatTonnes, subtractKilograms, sumKilograms, tonnesToKilograms } from './reservoirUnits.js'

test('displays kilograms as tonnes with spaces between thousands', () => {
  assert.equal(formatTonnes('1008539.000'), '1 008.539')
  assert.equal(formatTonnes('1234567890.001'), '1 234 567.890001')
  assert.equal(formatTonnes('999999999999999.999'), '999 999 999 999.999999')
  assert.equal(formatTonnes(sumKilograms(['1000.001', '2000.002'])), '3.000003')
  assert.equal(formatTonnes(subtractKilograms('1000.001', '0.002')), '0.999999')
  assert.equal(formatNumber(12345.678), '12 345.678')
})

test('converts entered tonnes to kilograms without losing gram precision', () => {
  assert.equal(tonnesToKilograms('1.000001', 'რაოდენობა'), '1000.001')
  assert.equal(tonnesToKilograms('0.000001', 'რაოდენობა'), '0.001')
  assert.equal(exceedsKilograms('999999999999999.999', '999999999999999.998'), true)
  assert.throws(() => tonnesToKilograms('0', 'რაოდენობა'), /რაოდენობა/)
  assert.throws(() => tonnesToKilograms('1.0000001', 'რაოდენობა'), /რაოდენობა/)
})

test('rounds displayed percentages to whole numbers', () => {
  assert.equal(formatNumber(8.404, 0), '8')
  assert.equal(formatNumber(8.6, 0), '9')
})
