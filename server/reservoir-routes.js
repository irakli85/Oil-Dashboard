import { requireAdmin } from './admin-auth.js'
import { createReservoir, deleteDeclaration, importDeclarations, listDeclarations, listReservoirs, recordMovement, updateReservoir } from './reservoir-db.js'

export default async function reservoirRoutes(req, res) {
  if (!requireAdmin(req, res)) return
  try {
    if (req.method === 'GET' && req.query?.action === 'declarations') return res.status(200).json({ declarations: await listDeclarations() })
    if (req.method === 'GET') {
      const { reservoirs } = await listReservoirs()
      return res.status(200).json({ reservoirs })
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'მეთოდი დაუშვებელია' })
    const body = req.body || {}
    if (body.action === 'create') return res.status(201).json({ reservoir: await createReservoir(body) })
    if (body.action === 'update') return res.status(200).json({ reservoir: await updateReservoir(body) })
    if (body.action === 'movement') return res.status(200).json({ reservoir: await recordMovement(body) })
    if (body.action === 'import') return res.status(200).json({ count: await importDeclarations(body) })
    if (body.action === 'deleteDeclaration') {
      await deleteDeclaration(body)
      return res.status(200).json({ deleted: true })
    }
    return res.status(400).json({ error: 'ოპერაცია არასწორია' })
  } catch (error) {
    if (error.code === '23505') return res.status(409).json({ error: 'ასეთი რეზერვუარი ან დეკლარაცია უკვე არსებობს' })
    if (error.code === '23514' || error.code === '22003') return res.status(409).json({ error: 'რაოდენობა აჭარბებს რეზერვუარის ტევადობას' })
    if (error.code === 'LIMIT_EXCEEDED') return res.status(409).json({ error: error.message })
    if (error.code === 'NOT_FOUND') return res.status(404).json({ error: error.message })
    if (error.code === 'INVALID_INPUT') return res.status(400).json({ error: error.message })
    if (error.code === 'DATABASE_NOT_CONFIGURED') return res.status(503).json({ error: error.message })
    console.error('[reservoir api]', error)
    return res.status(503).json({ error: 'რეზერვუარების მონაცემების დამუშავება ვერ მოხერხდა' })
  }
}
