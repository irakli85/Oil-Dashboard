import { test } from 'node:test'
import assert from 'node:assert/strict'
import vessels from './sanctioned.js'

test('matches the December 2026 active vessel list', () => {
  const byImo = new Map(vessels.map((vessel) => [vessel.imo, vessel]))
  assert.equal(vessels.length, 735)
  assert.equal(byImo.size, 735)
  assert.deepEqual(byImo.get('9332315'), { name: 'MISHELL', imo: '9332315', date: '18.12.2026' })
  assert.deepEqual(byImo.get('9241102'), { name: 'NJORD', imo: '9241102', date: '18.12.2026' })
  assert.deepEqual(byImo.get('9291250'), { name: 'STILGAR', imo: '9291250', date: '17.12.2024' })
  assert.deepEqual(byImo.get('9265756'), { name: 'ALTIS', imo: '9265756', date: '17.12.2024' })
  for (const imo of ['9394935', '9263203', '9286023', '9310707', '9299874', '9308132', '9248796', '9306562', '9263186', '9687992', '8984848']) {
    assert.equal(byImo.has(imo), false, `${imo} should not be active`)
  }
})
