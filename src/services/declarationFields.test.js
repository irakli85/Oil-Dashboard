import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extractDeclaration } from './declarationFields.js'

const item = (text, x, y, page = 1) => ({ text, x, y, page })
const fields = [
  item('18 სატრანსპორტო საშუალება დანიშნულების ადგილზე', 75, 600),
  item('რეზერვუარი #123', 77, 585),
  item('35 ბრუტო (კგ)', 440, 480),
  item('12,345.50', 476, 465),
  item('38 ნეტო (კგ)', 440, 455),
  item('10,000.00', 476, 442),
  item('C789', 410, 780),
  item('01/01/2026', 480, 780),
]

test('extracts declaration number, year, tank and gross weight', () => {
  assert.deepEqual(extractDeclaration(fields), {
    tankNumber: '123',
    quantity: '12345.50',
    declarationNumber: '789',
    declarationYear: '2026',
    registrationDate: '2026-01-01',
    exporter: '', importer: '', declarant: '', declarantId: '', warehouse: '', warehouseId: '',
    country: '', goods: '', goodsCode: '', storageDays: '',
  })
})

test('leaves missing or ambiguous fields for manual entry', () => {
  assert.equal(extractDeclaration(fields.filter((field) => field.text !== 'C789')).declarationNumber, '')
  assert.equal(extractDeclaration([...fields, item('C790', 420, 780)]).declarationNumber, '')
  assert.equal(extractDeclaration([...fields, item('რეზერვუარი #124', 80, 582)]).tankNumber, '')
  assert.equal(extractDeclaration([...fields, item('55.00', 490, 465)]).quantity, '')
})

test('requires a manual reservoir number when field 18 contains a range', () => {
  const range = fields.map((field) => field.text === 'რეზერვუარი #123' ? { ...field, text: 'რეზ;.LPG; 1-6' } : field)
  assert.equal(extractDeclaration(range).tankNumber, '')
  const explicitRange = fields.map((field) => field.text === 'რეზერვუარი #123' ? { ...field, text: 'რეზერვუარი 1-6' } : field)
  assert.equal(extractDeclaration(explicitRange).tankNumber, '')
})

test('extracts declaration details from their corresponding fields', () => {
  const extra = [
    item('2 ექსპორტიორი', 77, 802), item('Exp.: Exporter', 77, 791), item('Imp: Importer', 77, 772),
    item('8 იმპორტიორი', 77, 728), item('00123', 200, 727), item('Declarant', 77, 716),
    item('9 ფინანსურ დარ. პასუხ. პირი', 320, 728), item('00456', 434, 727), item('Warehouse', 318, 716),
    item('15 გამომგზავნი ქვეყანა', 320, 655), item('Country', 318, 643),
    item('31 საქონლის', 28, 506), item('Fuel', 77, 431),
    item('33 საქონლის კოდი', 379, 506), item('001234', 380, 494),
    item('49 საწყობის დასახელება', 440, 333), item('180', 546, 319),
  ]
  const result = extractDeclaration([...fields, ...extra])
  assert.deepEqual(
    [result.exporter, result.importer, result.declarant, result.declarantId, result.warehouse, result.warehouseId, result.country, result.goods, result.goodsCode, result.storageDays],
    ['Exporter', 'Importer', 'Declarant', '00123', 'Warehouse', '00456', 'Country', 'Fuel', '001234', '180'],
  )
  assert.equal(extractDeclaration([...fields, ...extra, item('Other', 77, 715)]).declarant, '')
})

test('recognizes shortened Ex and Im labels without matching ordinary words', () => {
  for (const [exportLabel, importLabel] of [['Ex:', 'Im:'], ['Ex.', 'Im.'], ['ex', 'im'], ['Exp.:', 'Imp:']]) {
    const result = extractDeclaration([
      ...fields, item('2 ექსპორტიორი', 77, 802),
      item(`${exportLabel} Exporter`, 77, 791), item(`${importLabel} Importer`, 77, 772),
    ])
    assert.equal(result.exporter, 'Exporter', exportLabel)
    assert.equal(result.importer, 'Importer', importLabel)
  }
  const result = extractDeclaration([
    ...fields, item('2 ექსპორტიორი', 77, 802),
    item('Example Company', 77, 791), item('Important Company', 77, 772),
  ])
  assert.equal(result.exporter, '')
  assert.equal(result.importer, '')
})
