import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { createReservoirStore } from './reservoir-db.js'

const details = {
  registrationDate: '2026-12-01', exporter: 'Exporter', importer: 'Importer', declarant: 'Declarant',
  declarantId: '00123', warehouse: 'Warehouse', warehouseId: '00456', country: 'Country',
  goods: 'Fuel', goodsCode: '001234', storageDays: '180',
}

test('preserves balances, limits and declaration uniqueness transactionally', async () => {
  const db = new PGlite()
  const { createReservoir, listReservoirs, recordMovement, updateReservoir } = createReservoirStore(() => db)

  try {
    const first = await createReservoir({ number: '101', section: 'A', capacity: '1000' })
    const second = await createReservoir({ number: '102', section: 'A', capacity: '1000' })
    await recordMovement({ id: first.id, direction: 'add', quantity: '700.125', declarationNumber: '789', declarationYear: '2026' })
    await recordMovement({ id: first.id, direction: 'subtract', quantity: '200.125' })

    await assert.rejects(recordMovement({ id: first.id, direction: 'add', quantity: '500.001' }), { code: 'LIMIT_EXCEEDED' })
    await assert.rejects(recordMovement({ id: first.id, direction: 'subtract', quantity: '500.001' }), { code: 'LIMIT_EXCEEDED' })
    await assert.rejects(recordMovement({ id: second.id, direction: 'add', quantity: '100', declarationNumber: '0789', declarationYear: '2026' }), { code: '23505' })
    await assert.rejects(updateReservoir({ id: first.id, number: '101', section: 'A', capacity: '499' }), { code: 'LIMIT_EXCEEDED' })

    const result = await listReservoirs()
    assert.equal(Number(result.reservoirs.find((tank) => tank.id === first.id).balance), 500)
    assert.equal(Number(result.reservoirs.find((tank) => tank.id === second.id).balance), 0)
    assert.equal(result.movements.length, 2)
  } finally {
    await db.close()
  }
})

test('imports multiple declarations atomically, creating and updating reservoirs', async () => {
  const db = new PGlite()
  const store = createReservoirStore(() => db)
  const declaration = (tankNumber, quantity, declarationNumber, capacity = '1000') => ({
    ...details, tankNumber, quantity, declarationNumber, declarationYear: '2026', capacity,
  })

  try {
    assert.equal(await store.importDeclarations({ declarations: [
      declaration('254', '100', '10'), declaration('254', '200', '11'), declaration('253', '50', '12'),
    ] }), 3)
    let result = await store.listReservoirs()
    assert.equal(Number(result.reservoirs.find((tank) => tank.number === '254').balance), 300)
    assert.deepEqual(result.movements.filter((m) => m.number === '254').map((m) => Number(m.balance_after)).sort((a, b) => a - b), [100, 300])
    const savedDeclarations = await store.listDeclarations()
    assert.equal(savedDeclarations.length, 3)
    const saved = savedDeclarations.find((entry) => entry.declaration_number === '10')
    assert.deepEqual(
      [saved.registration_date, saved.exporter, saved.importer, saved.declarant, saved.declarant_id,
        saved.warehouse, saved.warehouse_id, saved.country, saved.tank_number, saved.goods, saved.goods_code, saved.storage_days, Number(saved.quantity)],
      ['2026-12-01', 'Exporter', 'Importer', 'Declarant', '00123', 'Warehouse', '00456', 'Country', '254', 'Fuel', '001234', 180, 100],
    )

    await assert.rejects(store.importDeclarations({ declarations: [
      declaration('254', '10', '13'), declaration('253', '10', '010'),
    ] }), { code: '23505' })
    await assert.rejects(store.importDeclarations({ declarations: [
      declaration('254', '900', '14'), declaration('255', '10', '15'),
    ] }), { code: '23514' })
    await assert.rejects(store.importDeclarations({ declarations: [
      declaration('254', '1', '16'), declaration('253', '1', '016'),
    ] }), { code: 'INVALID_INPUT' })

    result = await store.listReservoirs()
    assert.equal(result.reservoirs.length, 2)
    assert.equal(Number(result.reservoirs.find((tank) => tank.number === '254').balance), 300)
    assert.equal(result.movements.length, 3)
    assert.equal((await store.listDeclarations()).length, 3)
    assert.equal(await store.importDeclarations({ declarations: [declaration('254', '50', '17')] }), 1)
    assert.equal(Number((await store.listReservoirs()).reservoirs.find((tank) => tank.number === '254').balance), 350)
    await assert.rejects(store.createReservoir({ number: '254', capacity: '1000' }), { code: '23505' })
  } finally {
    await db.close()
  }
})

test('imports declarations using text reservoir identifiers', async () => {
  const db = new PGlite()
  const store = createReservoirStore(() => db)
  try {
    const declaration = { ...details, tankNumber: ' LPG 1-6 ', capacity: '1000', quantity: '100', declarationYear: '2026' }
    await store.importDeclarations({ declarations: [{ ...declaration, declarationNumber: '20' }] })
    await store.importDeclarations({ declarations: [{ ...declaration, tankNumber: 'LPG 1-6', declarationNumber: '21' }] })
    const { reservoirs } = await store.listReservoirs()
    assert.equal(reservoirs.length, 1)
    assert.equal(reservoirs[0].number, 'LPG 1-6')
    assert.equal(Number(reservoirs[0].balance), 200)
    await assert.rejects(store.importDeclarations({ declarations: [{ ...declaration, tankNumber: '   ', declarationNumber: '22' }] }), { code: 'INVALID_INPUT' })
    await assert.rejects(store.importDeclarations({ declarations: [{ ...declaration, goods: '', declarationNumber: '22' }] }), { code: 'INVALID_INPUT' })
    await assert.rejects(store.importDeclarations({ declarations: [{ ...declaration, registrationDate: '2026-02-30', declarationNumber: '22' }] }), { code: 'INVALID_INPUT' })
  } finally {
    await db.close()
  }
})

test('deletes declarations and adjusts balances without removing tanks or history', async () => {
  const db = new PGlite()
  const store = createReservoirStore(() => db)
  const declaration = (number, quantity, declarationNumber) => ({
    ...details, tankNumber: number, capacity: '1000', quantity, declarationNumber, declarationYear: '2026',
  })

  try {
    await store.importDeclarations({ declarations: [
      declaration('A', '100', '100'), declaration('A', '200', '101'),
      declaration('B', '100', '102'), declaration('C', '100', '103'),
    ] })
    let result = await store.listReservoirs()
    const b = result.reservoirs.find((tank) => tank.number === 'B')
    const c = result.reservoirs.find((tank) => tank.number === 'C')
    await store.recordMovement({ id: b.id, direction: 'subtract', quantity: '70' })
    await store.recordMovement({ id: c.id, direction: 'subtract', quantity: '100' })
    const records = await store.listDeclarations()
    const byNumber = (number) => records.find((entry) => entry.declaration_number === number).id

    await store.deleteDeclaration({ id: byNumber('100') })
    await store.deleteDeclaration({ id: byNumber('102') })
    const beforeZero = (await store.listReservoirs()).movements.length
    await store.deleteDeclaration({ id: byNumber('103') })
    result = await store.listReservoirs()
    assert.equal(Number(result.reservoirs.find((tank) => tank.number === 'A').balance), 200)
    assert.equal(Number(result.reservoirs.find((tank) => tank.number === 'B').balance), 0)
    assert.equal(Number(result.reservoirs.find((tank) => tank.number === 'C').balance), 0)
    assert.equal(result.movements.length, beforeZero)
    assert.equal(result.movements.find((movement) => String(movement.id) === String(byNumber('100'))).declaration_number, null)
    assert.deepEqual((await store.listDeclarations()).map((entry) => entry.declaration_number), ['101'])
    await assert.rejects(store.deleteDeclaration({ id: byNumber('100') }), { code: 'NOT_FOUND' })
    await assert.rejects(store.deleteDeclaration({ id: 0 }), { code: 'INVALID_INPUT' })
    await store.importDeclarations({ declarations: [declaration('A', '100', '100')] })
    assert.equal(Number((await store.listReservoirs()).reservoirs.find((tank) => tank.number === 'A').balance), 300)
  } finally {
    await db.close()
  }
})

test('rolls back deletion if the corrective movement fails', async () => {
  const db = new PGlite()
  const store = createReservoirStore(() => db)
  try {
    await store.importDeclarations({ declarations: [{
      ...details, tankNumber: 'A', capacity: '1000', quantity: '100', declarationNumber: '100', declarationYear: '2026',
    }] })
    const [declaration] = await store.listDeclarations()
    await db.query(`CREATE FUNCTION reject_correction() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'correction failed'; END $$`)
    await db.query(`CREATE TRIGGER reject_correction BEFORE INSERT ON reservoir_movements
      FOR EACH ROW EXECUTE FUNCTION reject_correction()`)
    await assert.rejects(store.deleteDeclaration({ id: declaration.id }), /correction failed/)
    const result = await store.listReservoirs()
    assert.equal(Number(result.reservoirs[0].balance), 100)
    assert.equal(result.movements[0].declaration_number, '100')
    assert.equal((await store.listDeclarations()).length, 1)
  } finally {
    await db.close()
  }
})
