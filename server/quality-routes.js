import { neon } from '@neondatabase/serverless'
import { dieselStandards, gasolineStandards, unitsByType } from '../src/services/gasolineQuality.js'

let sql

function database() {
  const url = process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_URL_NON_POOLING
  if (!url) throw Object.assign(new Error('მონაცემთა ბაზა არ არის კონფიგურირებული'), { code: 'DATABASE_NOT_CONFIGURED' })
  if (!sql) sql = neon(url)
  return { query: (statement, parameters = []) => sql.query(statement, parameters, { fullResults: true, fetchOptions: { signal: AbortSignal.timeout(15000) } }) }
}

function validate(body) {
  if (!body || typeof body.product !== 'string' || !body.product.trim() || body.product.trim().length > 100 ||
      !body.measurements || typeof body.measurements !== 'object' || Array.isArray(body.measurements)) {
    throw Object.assign(new Error('პროდუქტი ან მონაცემები არასწორია'), { code: 'INVALID_INPUT' })
  }
  const fuelType = body.fuelType === undefined ? 'gasoline' : body.fuelType
  if (fuelType !== 'gasoline' && fuelType !== 'diesel') {
    throw Object.assign(new Error('საწვავის ტიპი არასწორია'), { code: 'INVALID_INPUT' })
  }
  const result = {}
  for (const standard of fuelType === 'diesel' ? dieselStandards : gasolineStandards) {
    const entry = body.measurements[standard.id]
    if (!entry || typeof entry.value !== 'string' || entry.value.length > 40 ||
        !unitsByType[standard.unit].includes(entry.unit) ||
        (entry.marked !== undefined && typeof entry.marked !== 'boolean') ||
        (entry.informational !== undefined && (standard.id !== 'cetane' || typeof entry.informational !== 'boolean')) ||
        (entry.value && !/^(?:[<>≤≥]=?)?\s*-?\d+(?:[.,]\d+)?$/.test(entry.value.trim()))) {
      throw Object.assign(new Error('ხარისხის მაჩვენებელი არასწორია'), { code: 'INVALID_INPUT' })
    }
    result[standard.id] = { value: entry.value.trim(), unit: entry.unit, ...(entry.marked ? { marked: true } : {}), ...(entry.informational ? { informational: true } : {}) }
  }
  return { product: body.product.trim(), measurements: result, fuelType }
}

export function createQualityRoutes(getDatabase) {
  let ready
  async function ensureReady() {
    const db = getDatabase()
    if (!ready) {
      ready = db.query(`CREATE TABLE IF NOT EXISTS gasoline_quality_reports (
        id BIGSERIAL PRIMARY KEY,
        product TEXT NOT NULL,
        measurements JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`).then(() => db.query(`CREATE TABLE IF NOT EXISTS diesel_quality_reports (
        id BIGSERIAL PRIMARY KEY,
        product TEXT NOT NULL,
        measurements JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`)).catch((error) => {
        ready = null
        throw error
      })
    }
    await ready
    return db
  }
  return async function qualityRoutes(req, res) {
    try {
      if (req.method === 'GET') {
        const db = await ensureReady()
        const reports = await db.query(`SELECT id, product, measurements, created_at, 'gasoline' AS fuel_type FROM gasoline_quality_reports
          UNION ALL SELECT id, product, measurements, created_at, 'diesel' AS fuel_type FROM diesel_quality_reports
          ORDER BY created_at DESC, id DESC LIMIT 200`)
        return res.status(200).json({ reports: reports.rows })
      }
      if (req.method === 'POST') {
        const { product, measurements, fuelType } = validate(req.body)
        const db = await ensureReady()
        const table = fuelType === 'diesel' ? 'diesel_quality_reports' : 'gasoline_quality_reports'
        const result = await db.query(`INSERT INTO ${table} (product, measurements)
          VALUES ($1, $2::jsonb) RETURNING id, product, measurements, created_at`, [product, JSON.stringify(measurements)])
        return res.status(201).json({ report: { ...result.rows[0], fuel_type: fuelType } })
      }
      return res.status(405).json({ error: 'მეთოდი დაუშვებელია' })
    } catch (error) {
      if (error.code === 'INVALID_INPUT') return res.status(400).json({ error: error.message })
      if (error.code === 'DATABASE_NOT_CONFIGURED') return res.status(503).json({ error: error.message })
      console.error('[quality api]', error)
      return res.status(503).json({ error: 'ხარისხის მონაცემების დამუშავება ვერ მოხერხდა' })
    }
  }
}

export default createQualityRoutes(database)
