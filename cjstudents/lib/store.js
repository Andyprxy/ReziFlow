import { DatabaseSync } from 'node:sqlite'
import { randomUUID, randomBytes, createHash, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

process.umask(0o077)
export const origin = new URL(process.env.ORIGIN || 'http://127.0.0.1:3000').origin
export const local = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
export const dir = resolve(process.env.DATA_DIR || 'data')
mkdirSync(dir, { recursive: true, mode: 0o700 })
export const db = new DatabaseSync(resolve(dir, 'residence.sqlite'))
db.exec(`PRAGMA busy_timeout = 5000;
 PRAGMA journal_mode = WAL;
 PRAGMA foreign_keys = ON;
 CREATE TABLE IF NOT EXISTS residents (
  uid TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, credential TEXT,
  state TEXT DEFAULT 'Pending', student TEXT UNIQUE, profile TEXT DEFAULT '{}',
  created TEXT NOT NULL, seen TEXT DEFAULT ''
 );
 CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, uid TEXT REFERENCES residents, expires INTEGER);
 CREATE TABLE IF NOT EXISTS links (digest TEXT PRIMARY KEY, uid TEXT REFERENCES residents, purpose TEXT, expires INTEGER, pending TEXT);
 CREATE TABLE IF NOT EXISTS files (uid TEXT REFERENCES residents, slot TEXT, mime TEXT, name TEXT, data BLOB, updated TEXT, PRIMARY KEY(uid,slot));
 CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, uid TEXT REFERENCES residents, kind TEXT, category TEXT, body TEXT, status TEXT, meta TEXT, created TEXT, updated TEXT);
 CREATE INDEX IF NOT EXISTS user_events ON events(uid,created DESC);
 CREATE TABLE IF NOT EXISTS writes (actor TEXT, nonce TEXT, action TEXT, PRIMARY KEY(actor,nonce));
 CREATE TABLE IF NOT EXISTS shuttle (id INTEGER PRIMARY KEY, data TEXT);
 CREATE TABLE IF NOT EXISTS notices (id TEXT PRIMARY KEY, title TEXT, body TEXT, created TEXT);
`)
export const run = (sql, ...args) => db.prepare(sql).run(...args)
export const one = (sql, ...args) => db.prepare(sql).get(...args)
export const all = (sql, ...args) => db.prepare(sql).all(...args)
export function atomic(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
export const stamp = () => new Date().toISOString()
export const key = () => randomBytes(32).toString('hex')
export const digest = (s) => createHash('sha256').update(s).digest('hex')
export function check(ok, message = 'Please check the details and try again.', code = 400) {
  if (!ok) throw Object.assign(new Error(message), { http: code })
}
export function clean(v, max = 120, required = true) {
  check(
    typeof v === 'string' &&
      v.trim().length <= max &&
      (!required || v.trim()) &&
      !/[\u0000-\u0008\u000b-\u001f]/.test(v),
  )
  return v.trim()
}
export function email(v) {
  const e = clean(v, 254).toLowerCase()
  check(/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(e), 'Enter a valid email address.')
  return e
}
export function student(v) {
  const s = clean(v, 25).toUpperCase()
  check(/^[A-Z0-9-]{4,25}$/.test(s), 'Use 4 to 25 letters, numbers or hyphens for your student number.')
  return s
}
export const userByEmail = (e) => one('SELECT * FROM residents WHERE email=?', e)
export const byId = (id) => one('SELECT * FROM residents WHERE uid=?', id)
export const session = (t) =>
  one(
    "SELECT r.* FROM residents r JOIN sessions s ON r.uid=s.uid WHERE s.digest=? AND s.expires>? AND r.state='Active'",
    digest(t),
    Date.now(),
  )
export const profile = (u) => ({
  ...JSON.parse(u.profile),
  Email_Address: u.email,
  Student_Number: u.student || '',
})
export function save(u, p) {
  const { Email_Address, Student_Number, ...body } = p
  run('UPDATE residents SET profile=? WHERE uid=?', JSON.stringify(body), u.uid)
}
export function register(e) {
  const id = randomUUID()
  run('INSERT INTO residents(uid,email,created) VALUES(?,?,?)', id, e, stamp())
  return byId(id)
}
export function revoke(uid) {
  run('DELETE FROM sessions WHERE uid=?', uid)
  run('DELETE FROM links WHERE uid=?', uid)
}
const derive = promisify(scrypt)
let hashing = 0
export async function hash(password, salt = key()) {
  check(
    typeof password === 'string' && password.length >= 10 && password.length <= 256,
    'Use a password with 10 to 256 characters.',
  )
  check(hashing < 3, 'Please try signing in again in a moment.', 503)
  hashing++
  try {
    return (
      salt +
      ':' +
      (await derive(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 })).toString(
        'hex',
      )
    )
  } finally {
    hashing--
  }
}
export async function matches(input, stored) {
  const pwd = typeof input === 'string' && input.length <= 256 && input.length >= 10 ? input : null
  const computed = await hash(pwd || 'invalid entry', stored?.split(':')[0])
  return !!(pwd && stored && timingSafeEqual(Buffer.from(computed), Buffer.from(stored)))
}
export const lease = process.env.LEASE_PDF ? readFileSync(process.env.LEASE_PDF) : null
if (lease)
  check(lease.subarray(0, 5).toString() === '%PDF-' && lease.length <= 15000000, 'Invalid lease PDF.')
export function file(uid, slot, mime, name, data) {
  run('INSERT OR REPLACE INTO files VALUES(?,?,?,?,?,?)', uid, slot, mime, name, data, stamp())
}
export function files(uid) {
  return Object.fromEntries(
    all('SELECT slot,mime,name,updated,length(data) bytes FROM files WHERE uid=?', uid).map((f) => [
      f.slot,
      f,
    ]),
  )
}
export function event(uid, kind, category, body, status = '', meta = {}) {
  const id = kind[0].toUpperCase() + '-' + randomBytes(6).toString('hex').toUpperCase(),
    t = stamp()
  run(
    'INSERT INTO events VALUES(?,?,?,?,?,?,?,?,?)',
    id,
    uid,
    kind,
    category,
    body,
    status,
    JSON.stringify(meta),
    t,
    t,
  )
  return id
}
export function events(uid) {
  return all('SELECT * FROM events WHERE uid=? ORDER BY created DESC,rowid DESC', uid).map(
    ({ uid, meta, ...e }) => ({ ...e, meta: JSON.parse(meta) }),
  )
}
export const allowed = (p) => Boolean(p.Vetting_Status === 'Approved' && p.Room_Allocation)
export function view(u) {
  const p = profile(u),
    access = allowed(p)
  if (!access) {
    delete p.Wifi_Name
    delete p.Wifi_Password
  }
  return {
    p,
    access,
    files: files(u.uid),
    events: events(u.uid).map((e) => {
      if (e.kind === 'visitor' && (e.status !== 'Approved' || e.meta.expires < Date.now()))
        delete e.meta.pin
      return e
    }),
    seen: u.seen,
    notices: all('SELECT * FROM notices ORDER BY created DESC LIMIT 20'),
    shuttle: access ? JSON.parse(one('SELECT data FROM shuttle WHERE id=1')?.data || 'null') : null,
    lease: lease ? digest(lease) : '',
    security: /^\+?\d{7,15}$/.test(process.env.SECURITY_PHONE || '') ? process.env.SECURITY_PHONE : '',
    demo: local && process.env.CJ_DEMO === 'yes',
    test: true,
  }
}
