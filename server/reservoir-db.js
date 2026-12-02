import { neon } from '@neondatabase/serverless'

let sql

function database() {
  const connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING
  if (!connectionString) throw Object.assign(new Error('მონაცემთა ბაზა არ არის კონფიგურირებული'), { code: 'DATABASE_NOT_CONFIGURED' })
  if (!sql) sql = neon(connectionString)
  return {
    query: (statement, parameters = []) => sql.query(statement, parameters, {
      fullResults: true,
      fetchOptions: { signal: AbortSignal.timeout(15000) },
    }),
  }
}

function invalid(message) {
  throw Object.assign(new Error(message), { code: 'INVALID_INPUT' })
}

function text(value, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 100) invalid(`${label} არასწორია`)
  return value.trim()
}

function quantity(value, label) {
  const input = String(value ?? '').trim()
  if (!/^\d{1,15}(?:\.\d{1,3})?$/.test(input) || Number(input) <= 0) invalid(`${label} არასწორია`)
  return input
}

function declarationText(value, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 500) invalid(`${label} არასწორია`)
  return value.trim()
}

export function createReservoirStore(getDatabase) {
  let ready

  async function ensureReady() {
    const db = getDatabase()
    if (!ready) {
      ready = (async () => {
        await db.query(`CREATE TABLE IF NOT EXISTS reservoirs (
          id BIGSERIAL PRIMARY KEY,
          number TEXT NOT NULL,
          section TEXT NOT NULL,
          capacity NUMERIC(18, 3) NOT NULL CHECK (capacity > 0),
          balance NUMERIC(18, 3) NOT NULL DEFAULT 0 CHECK (balance >= 0 AND balance <= capacity),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (section, number)
        )`)
        await db.query(`CREATE TABLE IF NOT EXISTS reservoir_movements (
          id BIGSERIAL PRIMARY KEY,
          reservoir_id BIGINT NOT NULL REFERENCES reservoirs(id),
          direction TEXT NOT NULL CHECK (direction IN ('add', 'subtract')),
          quantity NUMERIC(18, 3) NOT NULL CHECK (quantity > 0),
          balance_after NUMERIC(18, 3) NOT NULL CHECK (balance_after >= 0),
          declaration_number TEXT,
          declaration_year INTEGER,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CHECK ((declaration_number IS NULL AND declaration_year IS NULL) OR
            (declaration_number IS NOT NULL AND declaration_year IS NOT NULL)),
          UNIQUE (declaration_number, declaration_year)
        )`)
        await db.query(`CREATE TABLE IF NOT EXISTS reservoir_declarations (
          movement_id BIGINT PRIMARY KEY REFERENCES reservoir_movements(id),
          registration_date DATE NOT NULL,
          tank_number TEXT NOT NULL,
          exporter TEXT NOT NULL,
          importer TEXT NOT NULL,
          declarant TEXT NOT NULL,
          declarant_id TEXT NOT NULL,
          warehouse TEXT NOT NULL,
          warehouse_id TEXT NOT NULL,
          country TEXT NOT NULL,
          goods TEXT NOT NULL,
          goods_code TEXT NOT NULL,
          storage_days INTEGER NOT NULL CHECK (storage_days >= 0)
        )`)
        await db.query('CREATE UNIQUE INDEX IF NOT EXISTS reservoirs_number_unique_idx ON reservoirs (number)')
        await db.query('CREATE INDEX IF NOT EXISTS reservoir_movements_reservoir_idx ON reservoir_movements (reservoir_id, created_at DESC)')
      })().catch((error) => {
        ready = null
        throw error
      })
    }
    await ready
    return db
  }

  async function listReservoirs() {
    const db = await ensureReady()
    const reservoirs = await db.query('SELECT id, number, section, capacity, balance FROM reservoirs ORDER BY section, number')
    const movements = await db.query(`SELECT m.id, m.reservoir_id, m.direction, m.quantity, m.balance_after,
      m.declaration_number, m.declaration_year, m.created_at, r.number, r.section
      FROM reservoir_movements m JOIN reservoirs r ON r.id = m.reservoir_id
      ORDER BY m.created_at DESC, m.id DESC LIMIT 200`)
    return { reservoirs: reservoirs.rows, movements: movements.rows }
  }

  async function listDeclarations() {
    const db = await ensureReady()
    const result = await db.query(`SELECT m.id, m.declaration_number, m.declaration_year, m.quantity,
      d.tank_number, d.registration_date::text AS registration_date, d.exporter, d.importer, d.declarant, d.declarant_id,
      d.warehouse, d.warehouse_id, d.country, d.goods, d.goods_code, d.storage_days
      FROM reservoir_declarations d
      JOIN reservoir_movements m ON m.id = d.movement_id
      ORDER BY d.registration_date DESC, m.id DESC`)
    return result.rows
  }

  async function deleteDeclaration(body) {
    const id = Number(body.id)
    if (!Number.isSafeInteger(id) || id <= 0) invalid('დეკლარაცია არასწორია')
    const db = await ensureReady()
    const result = await db.query(`WITH target AS (
        SELECT m.id, m.reservoir_id, m.quantity, r.balance AS previous_balance
        FROM reservoir_declarations d
        JOIN reservoir_movements m ON m.id = d.movement_id
        JOIN reservoirs r ON r.id = m.reservoir_id
        WHERE m.id = $1 FOR UPDATE OF d, m, r
      ), updated AS (
        UPDATE reservoirs r SET balance = GREATEST(0, r.balance - target.quantity)
        FROM target WHERE r.id = target.reservoir_id
        RETURNING r.id, r.balance, LEAST(target.quantity, target.previous_balance) AS removed
      ), deleted AS (
        DELETE FROM reservoir_declarations d USING target, updated
        WHERE d.movement_id = target.id AND updated.id = target.reservoir_id
        RETURNING d.movement_id
      ), cleared AS (
        UPDATE reservoir_movements m SET declaration_number = NULL, declaration_year = NULL
        FROM deleted WHERE m.id = deleted.movement_id RETURNING m.id
      ), recorded AS (
        INSERT INTO reservoir_movements (reservoir_id, direction, quantity, balance_after)
        SELECT updated.id, 'subtract', updated.removed, updated.balance
        FROM updated JOIN target ON target.reservoir_id = updated.id
        JOIN cleared ON cleared.id = target.id
        WHERE updated.removed > 0 RETURNING id
      )
      SELECT cleared.id, (SELECT COUNT(*) FROM recorded) AS corrections FROM cleared`, [id])
    if (!result.rows.length) throw Object.assign(new Error('დეკლარაცია ვერ მოიძებნა'), { code: 'NOT_FOUND' })
  }

  async function createReservoir(body) {
    const number = text(body.number, 'რეზერვუარის ნომერი')
    const section = typeof body.section === 'string' ? body.section.trim() : ''
    const capacity = quantity(body.capacity, 'ტევადობა')
    const db = await ensureReady()
    const result = await db.query('INSERT INTO reservoirs (number, section, capacity) VALUES ($1, $2, $3) RETURNING *', [number, section, capacity])
    return result.rows[0]
  }

  async function updateReservoir(body) {
    if (!Number.isSafeInteger(Number(body.id)) || Number(body.id) <= 0) invalid('რეზერვუარი არასწორია')
    const number = text(body.number, 'რეზერვუარის ნომერი')
    const section = typeof body.section === 'string' ? body.section.trim() : ''
    const capacity = quantity(body.capacity, 'ტევადობა')
    const db = await ensureReady()
    const result = await db.query(`UPDATE reservoirs SET number = $2, section = $3, capacity = $4
      WHERE id = $1 AND balance <= $4 RETURNING *`, [body.id, number, section, capacity])
    if (!result.rows.length) throw Object.assign(new Error('რეზერვუარი ვერ მოიძებნა ან ტევადობა არსებულ ნაშთზე ნაკლებია'), { code: 'LIMIT_EXCEEDED' })
    return result.rows[0]
  }

  async function recordMovement(body) {
    const id = Number(body.id)
    if (!Number.isSafeInteger(id) || id <= 0) invalid('რეზერვუარი არასწორია')
    if (!['add', 'subtract'].includes(body.direction)) invalid('ოპერაცია არასწორია')
    const amount = quantity(body.quantity, 'რაოდენობა')
    let declarationNumber = null
    let declarationYear = null
    if (body.declarationNumber || body.declarationYear) {
      declarationNumber = text(body.declarationNumber, 'დეკლარაციის ნომერი')
      if (!/^\d+$/.test(declarationNumber)) invalid('დეკლარაციის ნომერი არასწორია')
      declarationNumber = declarationNumber.replace(/^0+(?=\d)/, '')
      declarationYear = Number(body.declarationYear)
      if (!Number.isInteger(declarationYear) || declarationYear < 1900 || declarationYear > 9999) invalid('დეკლარაციის წელი არასწორია')
    }
    const db = await ensureReady()
    const result = await db.query(`WITH updated AS (
        UPDATE reservoirs SET balance = CASE WHEN $2 = 'add' THEN balance + $3::numeric ELSE balance - $3::numeric END
        WHERE id = $1 AND CASE WHEN $2 = 'add' THEN balance + $3::numeric <= capacity ELSE balance >= $3::numeric END
        RETURNING *
      ), recorded AS (
        INSERT INTO reservoir_movements (reservoir_id, direction, quantity, balance_after, declaration_number, declaration_year)
        SELECT id, $2, $3, balance, $4, $5 FROM updated RETURNING reservoir_id
      )
      SELECT updated.* FROM updated JOIN recorded ON recorded.reservoir_id = updated.id`,
    [id, body.direction, amount, declarationNumber, declarationYear])
    if (!result.rows.length) {
      const existing = await db.query('SELECT 1 FROM reservoirs WHERE id = $1', [id])
      if (!existing.rows.length) throw Object.assign(new Error('რეზერვუარი ვერ მოიძებნა'), { code: 'NOT_FOUND' })
      throw Object.assign(new Error('რაოდენობა აჭარბებს თავისუფალ ტევადობას ან არსებულ ნაშთს'), { code: 'LIMIT_EXCEEDED' })
    }
    return result.rows[0]
  }

  async function importDeclarations(body) {
    if (!Array.isArray(body.declarations) || !body.declarations.length || body.declarations.length > 50) {
      invalid('აირჩიეთ 1-დან 50-მდე დეკლარაცია')
    }
    const declarations = body.declarations.map((entry, index) => {
      if (!entry || typeof entry !== 'object') invalid('დეკლარაციის მონაცემები არასწორია')
      const number = text(entry.tankNumber, 'რეზერვუარის ნომერი')
      let declarationNumber = text(entry.declarationNumber, 'დეკლარაციის ნომერი')
      if (!/^\d+$/.test(declarationNumber)) invalid('დეკლარაციის ნომერი არასწორია')
      declarationNumber = declarationNumber.replace(/^0+(?=\d)/, '')
      const year = Number(entry.declarationYear)
      if (!Number.isInteger(year) || year < 1900 || year > 9999) invalid('დეკლარაციის წელი არასწორია')
      const registrationDate = declarationText(entry.registrationDate, 'რეგისტრაციის თარიღი')
      const parsedDate = new Date(`${registrationDate}T00:00:00Z`)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(registrationDate) || Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== registrationDate || parsedDate.getUTCFullYear() !== year) {
        invalid('რეგისტრაციის თარიღი არასწორია')
      }
      const days = String(entry.storageDays ?? '').trim()
      if (!/^\d{1,9}$/.test(days)) invalid('დასაწყობების დღეები არასწორია')
      return {
        position: index,
        number,
        capacity: quantity(entry.capacity, 'ტევადობა'),
        quantity: quantity(entry.quantity, 'რაოდენობა'),
        declarationNumber,
        year,
        registrationDate,
        exporter: declarationText(entry.exporter, 'ექსპორტიორი'),
        importer: declarationText(entry.importer, 'იმპორტიორი'),
        declarant: declarationText(entry.declarant, 'დეკლარანტი'),
        declarantId: declarationText(entry.declarantId, 'დეკლარანტის ID'),
        warehouse: declarationText(entry.warehouse, 'საბაჟო საწყობი'),
        warehouseId: declarationText(entry.warehouseId, 'საბაჟო საწყობის ID'),
        country: declarationText(entry.country, 'გამომგზავნი ქვეყანა'),
        goods: declarationText(entry.goods, 'საქონელი'),
        goodsCode: declarationText(entry.goodsCode, 'საქონლის კოდი'),
        storageDays: Number(days),
      }
    })
    const declarationKeys = new Set()
    const capacities = new Map()
    for (const entry of declarations) {
      const key = `${entry.year}:${entry.declarationNumber}`
      if (declarationKeys.has(key)) invalid('ატვირთულ ფაილებში დეკლარაცია მეორდება')
      declarationKeys.add(key)
      if (capacities.has(entry.number) && Number(capacities.get(entry.number)) !== Number(entry.capacity)) {
        invalid(`რეზერვუარი №${entry.number}: ტევადობები ერთმანეთს არ ემთხვევა`)
      }
      capacities.set(entry.number, entry.capacity)
    }
    const db = await ensureReady()
    const result = await db.query(`WITH input AS (
        SELECT * FROM jsonb_to_recordset($1::jsonb) AS d(
          position integer, number text, capacity numeric, quantity numeric, "declarationNumber" text, year integer,
          "registrationDate" date, exporter text, importer text, declarant text, "declarantId" text,
          warehouse text, "warehouseId" text, country text, goods text, "goodsCode" text, "storageDays" integer
        )
      ), totals AS (
        SELECT number, MIN(capacity) AS capacity, SUM(quantity) AS quantity
        FROM input GROUP BY number
      ), updated AS (
        INSERT INTO reservoirs (number, section, capacity, balance)
        SELECT number, '', capacity, quantity FROM totals ORDER BY number
        ON CONFLICT (number) DO UPDATE SET balance = reservoirs.balance + EXCLUDED.balance
        RETURNING id, number, balance
      ), recorded AS (
        INSERT INTO reservoir_movements (reservoir_id, direction, quantity, balance_after, declaration_number, declaration_year)
        SELECT u.id, 'add', i.quantity,
          u.balance - t.quantity + SUM(i.quantity) OVER (PARTITION BY i.number ORDER BY i.position),
          i."declarationNumber", i.year
        FROM input i JOIN totals t ON t.number = i.number JOIN updated u ON u.number = i.number
        RETURNING id, declaration_number, declaration_year
      ), details AS (
        INSERT INTO reservoir_declarations (movement_id, registration_date, tank_number, exporter, importer, declarant, declarant_id,
          warehouse, warehouse_id, country, goods, goods_code, storage_days)
        SELECT r.id, i."registrationDate", i.number, i.exporter, i.importer, i.declarant, i."declarantId",
          i.warehouse, i."warehouseId", i.country, i.goods, i."goodsCode", i."storageDays"
        FROM input i JOIN recorded r ON r.declaration_number = i."declarationNumber" AND r.declaration_year = i.year
        RETURNING movement_id
      )
      SELECT COUNT(*)::integer AS count FROM details`, [JSON.stringify(declarations)])
    return result.rows[0].count
  }

  return { listReservoirs, listDeclarations, deleteDeclaration, createReservoir, updateReservoir, recordMovement, importDeclarations }
}

export const { listReservoirs, listDeclarations, deleteDeclaration, createReservoir, updateReservoir, recordMovement, importDeclarations } = createReservoirStore(database)
