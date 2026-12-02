import { test } from 'node:test'
import assert from 'node:assert/strict'
import { filterDeclarations } from './declarationFilters.js'

const rows = [
  {
    id: 1, exporter: 'Export One', importer: 'Import One', declaration_number: '123',
    registration_date: '2026-01-15', declarant: 'Declarant One', declarant_id: '001',
    warehouse: 'Warehouse One', warehouse_id: '002', country: 'Georgia',
    tank_number: 'Tank One', goods: 'Diesel', goods_code: '0100',
    quantity: '1000.001', storage_days: 180,
  },
  {
    id: 2, exporter: 'Export Two', importer: 'Import Two', declaration_number: '456',
    registration_date: '2026-02-15', declarant: 'Declarant Two', declarant_id: '003',
    warehouse: 'Warehouse Two', warehouse_id: '004', country: 'Turkey',
    tank_number: 'Tank Two', goods: 'Petrol', goods_code: '0200',
    quantity: '2000.000', storage_days: 90,
  },
]
const defaults = { search: '', from: '', to: '', fields: {}, weightMin: '', weightMax: '', daysMin: '', daysMax: '' }
const filter = (criteria) => filterDeclarations(rows, { ...defaults, ...criteria })

test('filters each text field independently and combines filters', () => {
  const queries = {
    exporter: 'export one', importer: 'import one', declaration_number: 'C123',
    declarant: 'declarant one', declarant_id: '001', warehouse: 'warehouse one',
    warehouse_id: '002', country: 'GEORGIA', tank_number: 'tank one',
    goods: 'diesel', goods_code: '0100',
  }
  for (const [key, value] of Object.entries(queries)) {
    assert.deepEqual(filter({ fields: { [key]: value } }).results.map((row) => row.id), [1], key)
  }
  assert.deepEqual(filter({ search: 'diesel', from: '2026-01-01', to: '2026-01-31', fields: { warehouse: 'one' }, daysMin: '180' }).results.map((row) => row.id), [1])
  assert.deepEqual(filter({ search: 'diesel', fields: { country: 'turkey' } }).results, [])
})

test('filters exact tonne and day ranges, including zero and fractional thresholds', () => {
  assert.deepEqual(filter({ weightMin: '1.000001', weightMax: '1.000001', daysMin: '180', daysMax: '180' }).results.map((row) => row.id), [1])
  assert.deepEqual(filter({ weightMin: '0', weightMax: '1' }).results, [])
  assert.deepEqual(filter({ weightMin: '2', daysMax: '90' }).results.map((row) => row.id), [2])
  const large = [{ ...rows[0], quantity: '999999999999999.999' }]
  assert.equal(filterDeclarations(large, { ...defaults, weightMin: '999999999999.999999' }).results.length, 1)
  assert.equal(filterDeclarations(large, { ...defaults, weightMax: '999999999999.999998' }).results.length, 0)
})

test('reports invalid ranges instead of silently ignoring them', () => {
  for (const criteria of [
    { weightMin: '1.0000001' }, { daysMin: '-1' },
    { weightMin: '2', weightMax: '1' }, { daysMin: '2', daysMax: '1' },
    { from: '2026-02-01', to: '2026-01-01' },
  ]) {
    assert.notEqual(filter(criteria).error, '')
    assert.deepEqual(filter(criteria).results, [])
  }
})
