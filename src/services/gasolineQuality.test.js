import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { dieselStandards, evaluateMeasurement, gasolineStandards } from './gasolineQuality.js'

const byId = (id) => gasolineStandards.find((item) => item.id === id)

test('converts compatible units and compares the inclusive limits', () => {
  assert.equal(evaluateMeasurement(byId('lead'), { value: '0.005', unit: 'g/l' }).status, 'pass')
  assert.equal(evaluateMeasurement(byId('lead'), { value: '0.006', unit: 'g/l' }).status, 'fail')
  assert.equal(evaluateMeasurement(byId('e100'), { value: '46', unit: '% v/v' }).status, 'pass')
  assert.equal(evaluateMeasurement(byId('e100'), { value: '45.9', unit: '% v/v' }).status, 'fail')
  assert.equal(evaluateMeasurement(byId('oxygen'), { value: '3.7', unit: '% v/v' }).status, 'unknown')
})

test('does not infer compliance from an inconclusive detection limit', () => {
  assert.equal(evaluateMeasurement(byId('sulfur'), { value: '<5', unit: 'mg/kg' }).status, 'pass')
  assert.equal(evaluateMeasurement(byId('sulfur'), { value: '<12', unit: 'mg/kg' }).status, 'unknown')
  assert.equal(evaluateMeasurement(byId('sulfur'), { value: '>10', unit: 'mg/kg' }).status, 'fail')
  assert.equal(evaluateMeasurement(byId('e100'), { value: '<46', unit: '% v/v' }).status, 'fail')
})

test('compares vapor pressure with the summer limit throughout the year', () => {
  assert.equal(evaluateMeasurement(byId('vapor'), { value: '65.1', unit: 'kPa' }).status, 'pass')
  assert.equal(evaluateMeasurement(byId('vapor'), { value: '80', unit: 'kPa' }).status, 'pass')
  assert.equal(evaluateMeasurement(byId('vapor'), { value: '81', unit: 'kPa' }).status, 'fail')
  assert.equal(evaluateMeasurement(byId('vapor'), { value: '', unit: 'kPa' }).status, 'unknown')
})

test('applies diesel boundaries, conversions and informational-only results', () => {
  const diesel = (id) => dieselStandards.find((item) => item.id === id)
  assert.equal(evaluateMeasurement(diesel('density'), { value: '0.845', unit: 'kg/l' }).status, 'pass')
  assert.equal(evaluateMeasurement(diesel('density'), { value: '0.846', unit: 'kg/l' }).status, 'fail')
  assert.equal(evaluateMeasurement(diesel('flash'), { value: '55', unit: '°C' }).status, 'fail')
  assert.equal(evaluateMeasurement(diesel('flash'), { value: '>55', unit: '°C' }).status, 'pass')
  assert.equal(evaluateMeasurement(diesel('flash'), { value: '>=55', unit: '°C' }).status, 'unknown')
  assert.equal(evaluateMeasurement(diesel('flash'), { value: '<=55', unit: '°C' }).status, 'fail')
  assert.equal(evaluateMeasurement(diesel('cetane'), { value: '54', unit: 'რიცხვი', informational: true }).status, 'unknown')
  assert.equal(evaluateMeasurement(diesel('cetane'), { value: '51', unit: 'რიცხვი' }).status, 'pass')
  for (const [id, atLimit, outside] of [
    ['sulfur', '10', '10.1'], ['polycyclic', '11', '11.1'],
    ['distillation', '360', '361'], ['water', '200', '201'], ['cetane', '51', '50'],
  ]) {
    const standard = diesel(id)
    assert.equal(evaluateMeasurement(standard, { value: atLimit, unit: standard.unit }).status, 'pass', id)
    assert.equal(evaluateMeasurement(standard, { value: outside, unit: standard.unit }).status, 'fail', id)
  }
})
