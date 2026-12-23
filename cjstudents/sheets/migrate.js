// Run against a private CSV export of Registration_Hub reviewed by the residence office.
import { readFileSync } from 'node:fs'
import { parse } from 'csv-parse/sync'
import { details, choices } from '../assets/model.js'
import { atomic, clean, email, one, register, run, save, student } from '../lib/store.js'

const [path, flag] = process.argv.slice(2)
if (!path || (flag && flag !== '--apply')) throw Error('Usage: npm run migrate -- file.csv [--apply]')
const rows = parse(readFileSync(path), { bom: true, columns: true, skip_empty_lines: true, trim: true })
if (
  !['Email_Address', 'Student_Number', 'Account_Status', 'First_Name', 'Surname'].every((k) =>
    Object.hasOwn(rows[0] || {}, k),
  )
)
  throw Error('Expected Registration_Hub column headers.')
const list = []
let skipped = 0
const counts = (m, v) => m.set(v, (m.get(v) || 0) + 1)
const emails = new Map(),
  numbers = new Map()
for (const r of rows) {
  counts(emails, r.Email_Address?.toLowerCase())
  counts(numbers, r.Student_Number?.toUpperCase())
}
for (const [i, r] of rows.entries()) {
  if (r.Account_Status?.toLowerCase() !== 'active') {
    if (r.Email_Address) skipped++
    continue
  }
  try {
    const e = email(r.Email_Address),
      s = student(r.Student_Number)
    if (emails.get(e) > 1 || numbers.get(s) > 1) throw Error('duplicate in source')
    if (one('SELECT 1 FROM residents WHERE student=? OR email=?', s, e)) throw Error('already exists')
    const p = {
      First_Name: clean(r.First_Name, 60),
      Surname: clean(r.Surname, 60),
      Vetting_Status: 'Incomplete',
    }
    for (const k of Object.keys(details)) {
      const v = r[k] || (k === 'Medical' ? r.Medical_Condition : '')
      if (v && (!choices[k] || choices[k].includes(v))) p[k] = clean(v, k === 'Medical' ? 500 : 120)
    }
    p.Funding_Type =
      choices.Funding_Type.find((f) => f.toLowerCase() === r.Funding_Type?.toLowerCase()) || ''
    if (
      r.Vetting_Status === 'Approved' &&
      r.Room_Allocation &&
      !/^(unassigned|pending|--|n\/a)$/i.test(r.Room_Allocation)
    ) {
      p.Room_Allocation = clean(r.Room_Allocation, 50)
      p.Vetting_Status = 'Approved'
    }
    list.push({ e, s, p })
  } catch (err) {
    skipped++
    console.warn(
      'Skipped data record',
      i + 1,
      err.http
        ? 'Check names, number or email.'
        : err.message === 'already exists' || err.message === 'duplicate in source'
          ? err.message
          : 'Check row.',
    )
  }
}
if (flag === '--apply')
  atomic(() => {
    for (const { e, s, p } of list) {
      const u = register(e)
      run('UPDATE residents SET student=? WHERE uid=?', s, u.uid)
      save(u, p)
    }
  })
console.log(
  flag === '--apply' ? 'Reserved for email verification:' : 'Dry run. Eligible:',
  list.length,
  'Skipped:',
  skipped,
)
