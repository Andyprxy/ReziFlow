import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { randomUUID, randomBytes } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { progress, requirements, details } from '../cjstudents/assets/model.js'
import columns from '../cjstudents/sheets/columns.json' with { type: 'json' }
import paths from '../cjstudents/workflows/paths.json' with { type: 'json' }

test('Two independent progress calculations with no repeated welcome fields', () => {
  for (const k of ['Student_Number', 'First_Name', 'Surname', 'Email_Address', 'Funding_Type'])
    assert(!Object.hasOwn(details, k))
  const p = Object.fromEntries(
    Object.keys(details)
      .filter((k) => k !== 'Medical')
      .map((k) => [k, 'x']),
  )
  const all = { id: {}, reg: {}, fund: {} }
  assert.equal(progress(p, all).docs, 0)
  for (const f of ['NSFAS', 'Bursary', 'Cash']) {
    p.Funding_Type = f
    const a = progress(p, all)
    assert.equal(a.info, a.total)
    assert.equal(a.complete, f !== 'Cash')
    assert.equal(progress(p, requirements(f)).complete, true)
    assert.equal(progress({ ...p, City: '' }, requirements(f)).complete, false)
  }
})

test('The four inactive workflow sets match every app event', () => {
  const names = []
  for (const f of readdirSync('cjstudents/workflows/import')) {
    const w = JSON.parse(readFileSync('cjstudents/workflows/import/' + f))
    assert.equal(w.active, false)
    for (const n of w.nodes) {
      assert(!n.credentials)
      if (n.type === 'n8n-nodes-base.webhook') {
        names.push(n.parameters.path)
        assert.equal(n.parameters.httpMethod, 'POST')
        const t = w.nodes.find((x) => x.name === w.connections[n.name].main[0][0].node)
        assert.equal(t.type, 'n8n-nodes-base.set')
        assert.equal(paths[t.parameters.assignments.assignments[0].value], n.parameters.path)
      }
    }
  }
  assert.deepEqual(names.sort(), Object.values(paths).sort())
})
test('Isolated portal, student and staff flows', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'rezflow-test-'))
  const port = 32000 + Math.floor(Math.random() * 8000),
    origin = 'http://127.0.0.1:' + port,
    url = origin + '/cjstudents/'
  const sheet = randomBytes(32).toString('hex'),
    position = randomBytes(32).toString('hex')
  const env = {
    ...process.env,
    PORT: String(port),
    ORIGIN: origin,
    HOST: '127.0.0.1',
    SMTP_HOST: '',
    SHEET_KEY: sheet,
    POSITION_KEY: position,
    DATA_DIR: dir,
    TEST_HOOKS: '',
    LEASE_PDF: dir + '/terms.pdf',
    INVITE_ONLY: 'false',
  }
  writeFileSync(env.LEASE_PDF, '%PDF-1.4\nFictional terms')
  const csv = join(dir, 'reserved.csv')
  writeFileSync(
    csv,
    'Email_Address,Student_Number,First_Name,Surname,Account_Status,Funding_Type\nresident@example.test,08222,Test,Person,Active,cash\nother@example.test,12832,Other,Person,Unverified,nsfas\n',
  )
  const migrate = (flags) =>
    execFileSync(process.execPath, ['cjstudents/sheets/migrate.js', csv, ...flags], {
      env,
      encoding: 'utf8',
    })
  assert.match(migrate([]), /Eligible: 1 Skipped: 1/)
  assert.match(migrate(['--apply']), /verification: 1 Skipped: 1/)
  const server = spawn(process.execPath, ['server.js'], { env, stdio: ['ignore', 'pipe', 'inherit'] })
  t.after(() => server.kill())
  let mail = ''
  server.stdout.on('data', (v) => {
    mail += v
  })
  await once(server.stdout, 'data')
  let cookie = ''
  async function api(route, data, status = 200, headers = {}) {
    const r = await fetch(url + 'api/' + route, {
      method: data ? 'POST' : 'GET',
      headers: { origin, cookie, 'X-RezFlow': 'portal', 'Content-Type': 'application/json', ...headers },
      body: data ? JSON.stringify({ id: randomUUID(), ...data }) : null,
    })
    const j = await r.json()
    assert.equal(r.status, status, route + ' ' + r.status + ' ' + j.error)
    if (r.headers.get('set-cookie')) {
      assert.match(r.headers.get('set-cookie'), /HttpOnly; SameSite=Lax/)
      cookie = r.headers.get('set-cookie').split(';')[0]
    }
    return j
  }
  const sync = (updates = [], status = 200) => api('sync', { updates }, status, { 'x-rezflow-key': sheet })
  async function mailed(purpose) {
    for (let i = 0; i < 40 && !mail.includes('#' + purpose + '='); i++) await wait(25)
    const key = mail.match(new RegExp('#' + purpose + '=([0-9a-f]{64})'))?.[1]
    assert(key, 'Expected a local mail preview')
    mail = ''
    return key
  }
  async function activate(account) {
    await api('signup', account)
    const token = await mailed('verify')
    await api('signin', account, 403)
    await api('verify', { token, password: account.password })
    await api('verify', { token, password: account.password }, 400)
    await api('signin', account)
  }
  const acct = { email: 'alex@example.test', password: 'Portal test 1234' }
  const second = { email: 'resident@example.test', password: 'Other test 1234' }
  const get = (path, c = cookie) => fetch(url + path, { redirect: 'manual', headers: { cookie: c } })
  for (const p of ['portal', 'portal/', 'portal/index.html']) {
    const r = await get(p, 'reziAuthToken=true')
    assert.equal(r.status, 303)
    assert.equal(r.headers.get('location'), '/cjstudents/signin/')
  }
  await api('state', null, 401)
  await api('sync', { updates: [] }, 403)
  await api('position', {}, 403)
  await api('signup', acct, 403, { origin: 'https://example.test' })
  await activate(acct)
  assert.equal((await get('portal/')).status, 200)
  for (const alias of ['portal', 'portal/index.html']) {
    const page = await get(alias)
    assert.equal(page.status, 303)
    assert.equal(page.headers.get('location'), '/cjstudents/portal/')
  }
  assert.equal((await get('')).status, 200)
  await api('init', { First_Name: 'Alex', Surname: 'Lee', Student_Number: '08222' }, 409)
  await api('init', { First_Name: 'Alex', Surname: 'Lee', Student_Number: '01234' })
  await api('init', { First_Name: 'Jane', Surname: 'Lee', Student_Number: '01991' }, 409)
  const info = await api('profile', {
    Medical: 'None',
    City: 'Pretoria',
    Student_Number: '08222',
    Email_Address: second.email,
    First_Name: 'Jane',
    Vetting_Status: 'Approved',
    Room_Allocation: '1',
  })
  assert.equal(info.p.Student_Number, '01234')
  assert.equal(info.p.Email_Address, acct.email)
  assert.equal(info.p.First_Name, 'Alex')
  assert.equal(info.p.Medical, 'None')
  assert.equal(info.access, false)
  await api('snag', { category: 'Plumbing', body: 'Test' }, 403)
  await api('funding', { funding: 'Cash' })
  await api(
    'document',
    { slot: 'id', funding: 'Cash', item: { name: 'oops.pdf', data: 'bm90IGEgZmlsZQ==' } },
    400,
  )
  const pdf = { name: 'proof.pdf', data: Buffer.from('%PDF-1.4\nExample').toString('base64') }
  for (const slot of ['id', 'payslip', 'reg']) await api('document', { slot, funding: 'Cash', item: pdf })
  assert.equal((await get('files/id')).status, 200)
  const switched = await api('funding', { funding: 'NSFAS' })
  assert(switched.files.reg && !switched.files.id && !switched.files.payslip)
  const approve = { action: 'approve', target: '01234', value: 'Room 1', id: randomUUID() }
  const snapshot = await sync([approve])
  for (const [k, rows] of Object.entries(snapshot.sheets)) {
    assert.deepEqual(rows[0], columns[k])
    assert(rows.every((row) => row.length === columns[k].length))
  }
  assert(!JSON.stringify(snapshot).includes(acct.password))
  const snag = { id: randomUUID(), category: 'Electrical', body: 'Broken plug', Student_Number: '08222' }
  const result = await api('snag', snag)
  const ticket = result.events[0]
  assert.equal(ticket.status, 'Logged')
  const replay = await api('snag', snag)
  assert.equal(replay.duplicate, true)
  assert.equal(replay.events.length, 1)
  await api('snag', { category: 'Housekeeping', body: 'Clean' }, 400)
  await api('snag', { category: 'Common area', area: 'Laundry room', body: 'Pipe' })
  await api('alert', { category: 'SOS', body: '', location: 'Room 1' })
  const escort = await api('alert', { category: 'Escort', body: 'Use the main gate.', location: 'Lobby' })
  const alert = escort.events.find((e) => e.kind === 'alert' && e.category === 'Escort')
  assert.equal(alert.meta.location, 'Lobby')
  assert.equal(alert.status, 'Recorded')
  const records = (await sync()).sheets.Security_Alerts
  const row = records.find((r) => r[7] === alert.id)
  assert.deepEqual(row.slice(3, 7), ['Escort', 'Standard', 'Use the main gate.', 'Recorded'])
  assert.equal(row[8], 'Lobby')
  await api('chat', { category: 'Security', body: 'Please help' })
  const reply = { id: randomUUID(), action: 'Security', target: '01234', value: 'Staff reply' }
  await sync([reply, { action: 'snag', target: ticket.id, value: 'Fixing', id: randomUUID() }])
  await sync([reply])
  const request = await api('visitor', { name: 'Test friend', email: 'friend@example.test' })
  const pass = request.events.find((e) => e.kind === 'visitor')
  assert.equal(pass.meta.pin, undefined)
  await sync([{ action: 'visitor', target: pass.id, value: 'Approved', id: randomUUID() }])
  await api('driver', { category: 'Quagga stop', body: 'Stop here' })
  await api(
    'position',
    { Driver_ID: 'ST1', Timestamp: new Date().toISOString(), Latitude: -25.74, Longitude: 28.2, Speed: 0 },
    200,
    { 'x-position-key': position },
  )
  const state = await api('state')
  assert.equal(state.shuttle.speed, 0)
  assert.equal(state.shuttle.lng, 28.2)
  assert.equal(state.events.filter((e) => e.body === 'Staff reply').length, 1)
  assert.equal(state.events.find((e) => e.id === ticket.id).status, 'Fixing')
  assert.match(state.events.find((e) => e.kind === 'visitor').meta.pin, /^\d{6}$/)
  const first = cookie
  await activate(second)
  const reserved = await api('state')
  assert.equal(reserved.p.Student_Number, '08222')
  assert.equal(reserved.p.Funding_Type, 'Cash')
  assert.equal(reserved.events.length, 0)
  assert.equal((await get('files/reg')).status, 404)
  await api('signout', {})
  assert.equal((await get('portal/', first)).status, 303)
  await api('signin', acct)
  const old = cookie
  await api('forgot', { email: acct.email })
  const reset = await mailed('reset')
  await api('reset', { token: reset, password: 'Next password 5678' })
  assert.equal((await get('portal/', old)).status, 303)
  await api('signin', acct, 403)
  await api('signin', { ...acct, password: 'Next password 5678' })
  await sync([{ action: 'disable', target: acct.email, id: randomUUID() }])
  await api('state', null, 401)
  assert.equal((await get('portal/')).status, 303)
})
