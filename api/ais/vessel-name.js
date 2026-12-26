export default function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET')
    return res.status(405).json({ error: 'Method Not Allowed' })
  }
  return res.status(410).json({ error: 'Vessel data is available directly from Open Waters' })
}
