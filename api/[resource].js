import qualityRoutes from '../server/quality-routes.js'
import reservoirRoutes from '../server/reservoir-routes.js'

export default function resourceRoutes(req, res) {
  const { pathname } = new URL(req.originalUrl || req.url, 'http://localhost')
  if (pathname === '/api/quality' || pathname === '/api/quality/') return qualityRoutes(req, res)
  if (pathname === '/api/reservoirs' || pathname === '/api/reservoirs/') return reservoirRoutes(req, res)
  return res.status(404).json({ error: 'გვერდი ვერ მოიძებნა' })
}
