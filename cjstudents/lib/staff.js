import {
  run,
  one,
  check,
  email,
  student,
  userByEmail,
  profile,
  save,
  event,
  stamp,
  register,
  revoke,
  clean,
} from './store.js'
import { stages, dispatch } from '../assets/model.js'
import { randomUUID } from 'node:crypto'

export function telemetry(row) {
  const { Driver_ID, Timestamp, Latitude, Longitude, Speed } = row
  const time = Date.parse(Timestamp)
  check(
    Driver_ID &&
      typeof Timestamp === 'string' &&
      /(Z|[+-]\d\d:\d\d)$/.test(Timestamp) &&
      Number.isFinite(time) &&
      time <= Date.now() + 30000,
    'Enter a driver and an ISO date and time with timezone.',
  )
  check(
    [Latitude, Longitude].every((v) => v != null && String(v).trim() !== '' && Number.isFinite(+v)) &&
      Math.abs(+Latitude) <= 90 &&
      Math.abs(+Longitude) <= 180,
    'Invalid shuttle coordinates.',
  )
  const prior = one('SELECT data FROM shuttle WHERE id=1')
  if (prior && Date.parse(JSON.parse(prior.data).time) > time) return
  run(
    'INSERT OR REPLACE INTO shuttle VALUES(1,?)',
    JSON.stringify({
      lat: +Latitude,
      lng: +Longitude,
      time: new Date(time).toISOString(),
      speed: Speed !== '' && Speed != null && Number.isFinite(+Speed) && +Speed >= 0 ? +Speed : null,
    }),
  )
}

export function update({ action, target = '', value = '', note = '' }) {
  target = clean(target, 254, false)
  value = clean(value, 1000, false)
  note = clean(note, 1000, false)
  if (action === 'notice') {
    check(value && note, 'Use Value for the title and Note for the announcement.')
    run('INSERT INTO notices VALUES(?,?,?,?)', randomUUID(), value, note, stamp())
    return
  }
  if (['snag', 'alert', 'request', 'visitor', 'driver'].includes(action)) {
    const valid = {
      snag: stages,
      alert: dispatch,
      request: ['Approved', 'Declined', 'Closed'],
      visitor: ['Approved', 'Declined', 'Used'],
      driver: ['Seen', 'Accepted', 'Declined'],
    }
    check(valid[action].includes(value), 'Unknown status.')
    const row = one('SELECT * FROM events WHERE id=? AND kind=?', target, action)
    check(row, 'Check the event ID.')
    const meta = JSON.parse(row.meta)
    if (note) meta.note = note
    if (action === 'snag') meta.history = [...(meta.history || []), { time: stamp(), status: value, note }]
    run(
      'UPDATE events SET status=?,meta=?,updated=? WHERE id=?',
      value,
      JSON.stringify(meta),
      stamp(),
      target,
    )
    return
  }
  if (action === 'invite') {
    const e = email(target)
    check(!userByEmail(e), 'This email already has an account.')
    const u = register(e)
    if (value) {
      check(!one('SELECT 1 FROM residents WHERE student=?', student(value)), 'Student number in use.')
      run('UPDATE residents SET student=? WHERE uid=?', student(value), u.uid)
    }
    return
  }
  if (action === 'disable' || action === 'enable') {
    const u = userByEmail(email(target))
    check(u, 'Check the email.')
    run(
      'UPDATE residents SET state=? WHERE uid=?',
      action === 'disable' ? 'Disabled' : u.credential ? 'Active' : 'Pending',
      u.uid,
    )
    revoke(u.uid)
    return
  }
  const user = one('SELECT * FROM residents WHERE student=?', student(target))
  check(user, 'Check the student number.')
  const p = profile(user)
  switch (action) {
    case 'approve':
      check(value && value.length <= 50 && p.First_Name && p.Surname, 'Check the room and student details.')
      p.Room_Allocation = value
      p.Vetting_Status = 'Approved'
      p.Admin_Note = note
      break
    case 'review':
      p.Vetting_Status = 'Needs changes'
      p.Admin_Note = note || value
      break
    case 'wifi':
      check(value && note, 'Use Value for the network and Note for the password.')
      p.Wifi_Name = value
      p.Wifi_Password = note
      break
    case 'Security':
    case 'Maintenance':
      event(user.uid, 'chat', action, clean(value, 1000), 'Sent', { sender: 'Staff' })
      return
    default:
      check(false, 'Unknown staff action.')
  }
  save(user, p)
}
