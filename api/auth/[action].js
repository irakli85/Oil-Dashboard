import { getAdminSession, loginAdmin } from '../../server/admin-auth.js'

export default function authRoutes(req, res) {
  const pathname = new URL(req.url, 'http://localhost').pathname

  if (pathname === '/api/auth/login') return loginAdmin(req, res)
  if (pathname === '/api/auth/session') return getAdminSession(req, res)

  res.statusCode = 404
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify({ error: 'Not found' }))
}
