import 'server-only'

type SentinelLevel = 'error' | 'fatal'

type SentinelPayload = {
  name?: string
  message: string
  stack?: string
  url?: string
  component?: string
  level?: SentinelLevel
}

export function forwardToSentinel(payload: SentinelPayload): void {
  if (process.env.NODE_ENV !== 'production' || !process.env.SENTINEL_URL) return
  fetch(`${process.env.SENTINEL_URL}/api/internal/ingest`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-secret': process.env.INTERNAL_SERVICE_SECRET ?? ''
    },
    body: JSON.stringify({
      ...payload,
      appSlug: process.env.APP_SLUG,
      environment: 'production',
      source: 'app',
      releaseSha: process.env.DEPLOY_SHA
    }),
    signal: AbortSignal.timeout(2000)
  }).catch(() => {})
}

export function captureServer(
  err: unknown,
  extra: Partial<Pick<SentinelPayload, 'component' | 'level' | 'url'>> = {}
): void {
  const e = err instanceof Error ? err : new Error(String(err))
  forwardToSentinel({
    name: e.name,
    message: e.message,
    stack: e.stack,
    ...extra
  })
}
