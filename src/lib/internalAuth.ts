import 'server-only'
import { timingSafeEqual } from 'crypto'

const SECRET = () => process.env.INTERNAL_SERVICE_SECRET ?? ''

export function checkInternalSecret(req: Request): boolean {
  const header = req.headers.get('x-internal-secret') ?? ''
  const secret = SECRET()
  if (!secret || !header) return false
  const provided = Buffer.from(header)
  const expected = Buffer.from(secret)
  if (provided.length !== expected.length) return false
  return timingSafeEqual(provided, expected)
}
