import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extractOcrRows, extractQualityRows } from './gasolineExtraction.js'
import { dieselStandards } from './gasolineQuality.js'

test('extracts the result column and preserves a certificate marker', () => {
  const item = (text, x, y) => ({ text, x, y })
  const page = [
    item('RESULT', 300, 10), item('UNITS', 354, 10), item('MIN', 417, 10),
    item('Sulphur content', 53, 20), item('ISO 20846:2020', 189, 20), item('5.3', 319, 20), item('mg/kg', 354, 20), item('10', 467, 20),
    item('Lead content', 53, 30), item('<2.5*', 319, 30), item('mg/l', 354, 30),
  ]
  assert.deepEqual(extractQualityRows([page]), { sulfur: { value: '5.3', unit: 'mg/kg' }, lead: { value: '<2.5', marked: true, unit: 'mg/l' } })
  assert.deepEqual(extractQualityRows([page, page]), {})
})

test('extracts nearby OCR values while leaving ambiguous units unset', () => {
  const item = (text, x, line = '1') => ({ text, x, width: 20, height: 12, line })
  const page = [
    item('Benzene', 10), item('0.96', 100), item('%', 140), item('viv,', 165), item('1', 250),
    item('Sulphur', 10, '2'), item('5.3', 100, '2'), item('ppm', 140, '2'),
    item('Lead', 10, '3'), item('<2.5*', 100, '3'), item('mg/l', 140, '3'),
  ]
  assert.deepEqual(extractOcrRows([page]), { benzene: { value: '0.96', unit: '% v/v' }, lead: { value: '<2.5', marked: true, unit: 'mg/l' } })
  assert.deepEqual(extractOcrRows([[item('Lead', 10), item('<2.5', 100), item('*', 130), item('mg/l', 160)]]), { lead: { value: '<2.5', marked: true, unit: 'mg/l' } })
})

test('extracts diesel results from offset certificate rows and does not confuse density temperatures', () => {
  const item = (text, x, y) => ({ text, x, y })
  const page = [
    item('Result', 362, 0), item('Unit', 391, 0), item('Min', 467, 0), item('Max', 514, 0),
    item('Density at 20 "C', 34, 10), item('0.8259', 362, 10), item('kg/L', 396, 9),
    item("Density at 15 'C", 34, 21), item('0.8295', 362, 21), item('kg/L', 396, 20),
    item('Polyrycfic Aromatic', 34, 35), item('Hydrocarbons', 106, 34), item('1.2', 377, 34), item('o/o', 396, 29.7), item('(m/m)', 405, 31),
    item('95 % Recovered at', 34, 47), item('354.0', 367, 45), item('"C', 396, 44),
    item('Water Content', 34, 58), item('30', 379, 56), item('mg/kg', 396, 55),
    item('Flash Point open cup', 34, 70), item('80', 379, 70), item('"C', 396, 70),
  ]
  assert.deepEqual(extractQualityRows([page], dieselStandards), {
    density: { value: '0.8295', unit: 'kg/l' },
    polycyclic: { value: '1.2', unit: '% m/m' },
    distillation: { value: '354.0', unit: '°C' },
    water: { value: '30', unit: 'mg/kg' },
  })
})
