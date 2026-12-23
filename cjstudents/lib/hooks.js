import paths from '../workflows/paths.json' with { type: 'json' }
import { randomUUID } from 'node:crypto'
export const base = 'https://engine.automania.cloud/webhook-test/'
const enabled = (process.env.TEST_HOOKS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
if (enabled.some((x) => !Object.values(paths).includes(x)))
  throw Error('Only paths from cjstudents/workflows/paths.json are allowed.')
export function sample(action, eventId = randomUUID()) {
  return { eventId, action, occurredAt: new Date().toISOString(), test: true }
}
export async function post(action, payload) {
  if (!Object.hasOwn(paths, action)) throw Error('Unknown test path')
  const r = await fetch(base + paths[action], {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify(payload),
  })
  if (!r.ok) throw Error('n8n returned ' + r.status)
  const reply = await r.json()
  if (reply.eventId !== payload.eventId || reply.action !== action || reply.accepted !== true)
    throw Error('Unexpected Set output')
  return reply
}
// Only test metadata leaves this process. Never forward a request body, cookies or student data.
export function notify(action, id) {
  if (!enabled.includes(paths[action])) return
  post(action, sample(action, id))
    .then(() => console.log('n8n test received:', action))
    .catch((err) => console.warn('n8n test not confirmed:', action, err.message))
}
