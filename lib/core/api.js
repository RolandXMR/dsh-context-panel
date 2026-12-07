/**
 * JSON routes for the browser half, mounted on the Host web server under
 * `/api/context-panel/*` (behind the host's `/api` access check).
 *
 * Every route is `POST` with a JSON body and answers
 * `{ ok: true, value }` or `{ ok: false, error: { message } }`.
 *
 * @module dsh-context-panel/core/api
 */

export const API_PREFIX = '/api/context-panel'

function json(body, status = 200) {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
}

/** Error response with a user-facing message. */
export function failure(message, status = 200) {
  return json({ ok: false, error: { message } }, status)
}

/**
 * Register routes once the `connection` service is available.
 * @param {any} ctx - plugin context.
 * @param {Record<string, (body: any, request: Request) => Promise<unknown>>} routes - name → handler returning the value.
 */
export function registerRoutes(ctx, routes) {
  ctx.inject(['connection'], scoped => {
    const register = scoped.connection?.fetch?.register
    if (typeof register !== 'function') {
      scoped.logger.warn('context-panel: this host cannot serve plugin routes; the panel UI is unavailable')
      return
    }
    for (const [name, handler] of Object.entries(routes)) {
      scoped.effect(() => register.call(scoped.connection.fetch, {
        path: `${API_PREFIX}/${name}`,
        methods: ['POST'],
        requestBody: 'buffered',
        fetch: async request => {
          let body = {}
          try {
            const text = await request.text()
            body = text.trim() === '' ? {} : JSON.parse(text)
          } catch {
            return failure('Request body is not JSON.', 400)
          }
          try {
            return json({ ok: true, value: await handler(body ?? {}, request) })
          } catch (error) {
            return failure(error instanceof Error ? error.message : String(error))
          }
        },
      }), `context-panel: route ${name}`)
    }
  })
}
