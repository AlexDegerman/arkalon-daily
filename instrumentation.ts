import { captureServer } from '@/lib/sentinel'

export function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routePath: string; routeType: string }
) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  captureServer(err, {
    component: `${context.routeType}:${context.routePath}`,
    url: request.path
  })
}
