import { Hono } from 'hono'

// Minimal Worker in front of the static build. The portfolio is fully static:
// the only server route is a health check for hosting diagnostics.
type Env = { ASSETS: Fetcher }

const app = new Hono<{ Bindings: Env }>()

app.get('/api/health', (c) => c.json({ ok: true }))
app.post('/api/agent', (c) => c.json({ fallback: true, reason: 'static_worker' }))
app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404))
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
