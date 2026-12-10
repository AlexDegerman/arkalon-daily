import 'server-only'
import { timingSafeEqual } from 'crypto'

const SECRET = () => process.env.INTERNAL_SERVICE_SECRET ?? ''

export function checkInternalSecret(req: Request): boolean {
  const header = req.headers.get('x-internal-secret') ?? ''
  const secret = SECRET()
  if (!secret || !header) return false
  if (header.length !== secret.length) return false
  return timingSafeEqual(Buffer.from(header), Buffer.from(secret))
}
