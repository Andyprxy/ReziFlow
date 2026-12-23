import { timingSafeEqual } from 'node:crypto'
import {
  origin,
  check,
  session,
  run,
  one,
  byId,
  view,
  lease,
  allowed,
  profile,
  atomic,
  digest,
} from './store.js'
import { auth, cookieName } from './auth.js'
import { action } from './actions.js'
import { telemetry } from './staff.js'
import { sync } from './sync.js'
import { notify } from './hooks.js'

const root = '/cjstudents/'
const rates = new Map()
function limit(k, max) {
  const now = Date.now()
  if (rates.size > 5000) for (const [name, r] of rates) if (r.ends < now) rates.delete(name)
  let rate = rates.get(k)
  if (!rate || rate.ends < now) {
    rate = { ends: now + 600000, count: 0 }
    rates.set(k, rate)
  }
  check(++rate.count <= max, 'Too many attempts. Please wait ten minutes and try again.', 429)
}
async function body(req, max) {
  check(/^application\/json\b/i.test(req.headers['content-type'] || ''), 'Send JSON.', 415)
  const chunks = []
  let size = 0
  for await (const b of req) {
    size += b.length
    check(size <= max, 'File too large. Choose a smaller file.', 413)
    chunks.push(b)
  }
  let d
  try {
    d = JSON.parse(Buffer.concat(chunks).toString())
  } catch {}
  check(d && typeof d === 'object' && !Array.isArray(d), 'Invalid input.')
  return d
}
export function json(res, d = {}, code = 200) {
  res.writeHead(code, { 'Content-Type': 'application/json;charset=utf-8' })
  res.end(JSON.stringify({ ok: code === 200, ...d }))
}

function sessionToken(req) {
  return (
    (req.headers.cookie || '')
      .split(/;\s*/)
      .find((v) => v.startsWith(cookieName + '='))
      ?.slice(cookieName.length + 1) || ''
  )
}

export function signedIn(req) {
  const token = sessionToken(req)
  return Boolean(token && session(token))
}

export async function handleCJ(req, res, path) {
  const token = sessionToken(req)
  const u = token ? session(token) : null
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (path === root + 'api/ready') return json(res, { service: 'cjstudents' })
    check(u, 'Sign in to continue.', 401)
    if (path === root + 'api/state') {
      if (req.headers['x-initial'] === 'yes') notify('state')
      return json(res, view(u))
    }
    const f = path.match(/^\/cjstudents\/files\/([a-zA-Z0-9-]+)$/)
    if (f) {
      const slot = f[1]
      const row =
        slot === 'terms' && lease && allowed(profile(u))
          ? { mime: 'application/pdf', data: lease }
          : one('SELECT data,mime FROM files WHERE uid=? AND slot=?', u.uid, slot)
      check(row, 'File not found.', 404)
      const ext = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg' }[row.mime]
      const inline = slot === 'avatar' || slot === 'signature'
      res.writeHead(200, {
        'Content-Type': row.mime,
        'Content-Disposition': (inline ? 'inline' : 'attachment') + '; filename="' + slot + '.' + ext + '"',
        'Cross-Origin-Resource-Policy': 'same-origin',
      })
      return res.end(row.data)
    }
  }
  const route = path.match(/^\/cjstudents\/api\/([a-z]+)$/)?.[1]
  check(route && req.method === 'POST', 'Page not found.', 404)
  if (route === 'position') {
    const secret = process.env.POSITION_KEY || ''
    check(
      secret.length >= 40 &&
        timingSafeEqual(
          Buffer.from(digest(secret)),
          Buffer.from(digest(req.headers['x-position-key'] || '')),
        ),
      'Position key required.',
      403,
    )
    const data = await body(req, 1024)
    atomic(() => telemetry(data))
    notify('shuttle')
    return json(res)
  }
  if (route === 'sync') {
    const secret = process.env.SHEET_KEY || ''
    check(
      secret.length >= 40 &&
        timingSafeEqual(
          Buffer.from(digest(secret)),
          Buffer.from(digest(req.headers['x-rezflow-key'] || '')),
        ),
      'Check your sheet connection.',
      403,
    )
    const d = await body(req, 1500000)
    const result = sync(d)
    if (d.position) notify('shuttle')
    notify('sync')
    return json(res, result)
  }
  check(
    req.headers.origin === origin && req.headers['x-rezflow'] === 'portal',
    'Please reload the page and try again.',
    403,
  )
  if (['signup', 'signin', 'signout', 'verify', 'forgot', 'reset'].includes(route)) {
    const data = await body(req, 4096)
    const ip = (process.env.TRUST_PROXY === 'true' && req.headers['x-real-ip']) || req.socket.remoteAddress
    if (route !== 'signout') {
      limit('auth:' + ip, 80)
      limit(
        route +
          ':' +
          ip +
          ':' +
          String(data.email || data.token || '')
            .trim()
            .toLowerCase(),
        ['signup', 'forgot'].includes(route) ? 5 : 12,
      )
    }
    await auth(route, data, token, res)
    notify(route)
    return json(res)
  }
  check(u, 'Sign in to continue.', 401)
  const data = await body(req, ['snag', 'photo', 'document', 'lease'].includes(route) ? 7200000 : 20000)
  check(/^[a-f0-9-]{36}$/i.test(data.id || ''), 'Missing request ID.')
  limit('write:' + u.uid, 180)
  const duplicate = atomic(() => {
    const fresh = session(token)
    check(fresh && fresh.uid === u.uid, 'Sign in to continue.', 401)
    const prev = one('SELECT action FROM writes WHERE actor=? AND nonce=?', u.uid, data.id)
    if (prev) {
      check(prev.action === route, 'Request ID was reused.', 409)
      return true
    }
    action(fresh, route, data)
    run('INSERT INTO writes VALUES(?,?,?)', u.uid, data.id, route)
    return false
  })
  if (!duplicate)
    notify(
      route === 'chat'
        ? data.category.toLowerCase() + '-chat'
        : route === 'snag' && data.category === 'Housekeeping'
          ? 'housekeeping'
          : route,
      data.id,
    )
  json(res, { ...view(byId(u.uid)), duplicate })
}
