import { all, profile, files, atomic, run, check, events, one, stamp } from './store.js'
import { telemetry, update } from './staff.js'
import columns from '../sheets/columns.json' with { type: 'json' }

// These tabs are server-owned projections. Never accept row changes as login credentials.
export function snapshot() {
  const sheets = Object.fromEntries(
    Object.entries(columns)
      .filter(([k]) => !['Staff_Updates', 'Live_Telemetry'].includes(k))
      .map(([k, v]) => [k, [v]]),
  )
  for (const u of all('SELECT uid,profile,student,email,created,state FROM residents ORDER BY created')) {
    const p = profile(u),
      f = files(u.uid),
      s = u.student || ''
    const info = { ...p, Account_Status: u.state, Timestamp: u.created, Account_ID: u.uid }
    for (const [key, slot] of Object.entries({
      Doc_1_URL_ID: 'id',
      Doc_2_URL_Reg: 'reg',
      Doc_3_URL_Funding: 'fund',
      Doc_4_URL_Payslip: 'payslip',
    }))
      info[key] = f[slot] ? 'Private file / ' + slot : ''
    sheets.Registration_Hub.push(columns.Registration_Hub.map((k) => info[k] ?? ''))
    for (const { id, kind, category: c, body: b, status: x, meta: m, created: t, updated: d } of events(
      u.uid,
    )) {
      const n = m.note || '',
        r = m.room || ''
      switch (kind) {
        case 'snag':
          sheets.Maintenance_Logs.push([
            t,
            id,
            s,
            r,
            c,
            b,
            x,
            m.location,
            n,
            m.photo ? 'Private file / ' + id : '',
            d,
          ])
          break
        case 'alert':
          sheets.Security_Alerts.push([
            t,
            s,
            r,
            c,
            c === 'SOS' ? 'Urgent' : 'Standard',
            b,
            x,
            id,
            m.location,
            n,
            d,
          ])
          break
        case 'chat':
          sheets.Messages.push([id, t, s, c, m.sender, b, x])
          break
        case 'driver':
          sheets.Driver_Dispatch.push([id, t, p.First_Name + ' ' + p.Surname, r, c, b, x, s, n])
          break
        case 'visitor':
          sheets.Visitor_Logs.push([
            t,
            s,
            r,
            c,
            b,
            m.expires > Date.now() && x === 'Approved' ? m.pin : '',
            x,
            id,
            new Date(m.expires).toISOString(),
          ])
          break
        case 'request':
          sheets.Request_Logs.push([t, s, p.First_Name, p.Surname, r, c, b, x, n, d, u.email, id])
          break
        case 'lease':
          sheets.Lease_Agreement.push([s, t, id, m.version, r])
          break
      }
    }
  }
  return sheets
}
export function sync(data) {
  const result = {}
  check(Array.isArray(data.updates) && data.updates.length <= 100, 'Send up to 100 updates at a time.')
  if (data.position) atomic(() => telemetry(data.position))
  for (const cmd of data.updates) {
    check(/^[a-f0-9-]{36}$/i.test(cmd.id), 'Invalid update ID.')
    try {
      atomic(() => {
        if (one("SELECT 1 FROM writes WHERE actor='staff' AND nonce=?", cmd.id)) return
        update(cmd)
        run("INSERT INTO writes VALUES('staff',?,?)", cmd.id, cmd.action)
      })
      result[cmd.id] = 'Saved ' + stamp()
    } catch (err) {
      result[cmd.id] = err.http ? err.message : 'Unable to apply update.'
    }
  }
  return { result, sheets: snapshot() }
}
