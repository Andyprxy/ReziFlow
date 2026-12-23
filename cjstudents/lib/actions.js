import {
  check,
  email,
  student,
  clean,
  one,
  run,
  save,
  stamp,
  files,
  profile,
  allowed,
  file,
  event,
  lease,
  digest,
} from './store.js'
import {
  details,
  choices,
  areas,
  services,
  driverActions,
  alerts,
  requests,
  requirements,
  progress,
} from '../assets/model.js'
import { randomInt } from 'node:crypto'

function upload(uid, slot, item, photo = false) {
  check(item && typeof item.data === 'string' && item.data.length < 7100000, 'Choose a file up to 5 MB.')
  const bytes = Buffer.from(item.data, 'base64')
  const type = bytes.subarray(0, 8).toString('hex')
  const mime = type.startsWith('ffd8ff')
    ? 'image/jpeg'
    : type === '89504e470d0a1a0a'
      ? 'image/png'
      : type.startsWith('255044462d')
        ? 'application/pdf'
        : ''
  check(
    bytes.length > 10 && bytes.length <= 5242880 && mime && (!photo || mime !== 'application/pdf'),
    photo ? 'Use a JPG or PNG photo up to 5 MB.' : 'Use a PDF, JPG or PNG up to 5 MB.',
  )
  file(uid, slot, mime, clean(item.name, 170), bytes)
}
const pick = (value, items) => {
  check(items.includes(value), 'Choose one of the listed options.')
  return value
}
function vetting(p, uid) {
  if (!allowed(p) && p.Vetting_Status !== 'Approved')
    p.Vetting_Status = progress(p, files(uid)).complete ? 'Under review' : 'Incomplete'
}
export function action(u, what, d) {
  const uid = u.uid,
    p = profile(u),
    room = p.Room_Allocation
  if (what === 'seen') {
    run('UPDATE residents SET seen=? WHERE uid=?', stamp(), uid)
    return
  }
  if (what === 'init') {
    check(!u.student || !p.First_Name || !p.Surname, 'Your details have already been saved.', 409)
    const number = u.student || student(d.Student_Number)
    check(
      !one('SELECT 1 FROM residents WHERE student=? AND uid<>?', number, uid),
      'This student number is already registered. Please contact the residence office.',
      409,
    )
    run('UPDATE residents SET student=? WHERE uid=?', number, uid)
    p.First_Name = p.First_Name || clean(d.First_Name, 60)
    p.Surname = p.Surname || clean(d.Surname, 60)
    p.Vetting_Status = p.Vetting_Status || 'Incomplete'
    save(u, p)
    return
  }
  check(u.student && p.First_Name && p.Surname, 'Finish your welcome form first.', 403)
  switch (what) {
    case 'profile':
      for (const k of Object.keys(details)) {
        if (!Object.hasOwn(d, k)) continue
        const v = clean(d[k], k === 'Medical' ? 500 : 120, false)
        if (v && choices[k]) pick(v, choices[k])
        if (v && k.endsWith('_Number') && k !== 'ID_Number')
          check(
            /^\+?[\d() -]{7,23}$/.test(v) && v.replace(/\D/g, '').length >= 7,
            'Check both phone numbers.',
          )
        if (v && k === 'Postal_Code') check(/^\d{4}$/.test(v), 'Enter a four-digit postal code.')
        if (v && k === 'ID_Number')
          check(/^[\dA-Za-z -]{5,25}$/.test(v), 'Check your ID or passport number.')
        p[k] = v
      }
      vetting(p, uid)
      save(u, p)
      break
    case 'funding': {
      const funding = pick(d.funding, choices.Funding_Type)
      if (funding !== p.Funding_Type) {
        run("DELETE FROM files WHERE uid=? AND slot IN ('fund','payslip')", uid)
        if ([p.Funding_Type, funding].includes('Cash'))
          run("DELETE FROM files WHERE uid=? AND slot='id'", uid)
        p.Funding_Type = funding
        vetting(p, uid)
        save(u, p)
      }
      break
    }
    case 'document':
      check(p.Funding_Type && d.funding === p.Funding_Type, 'Check your funding option before uploading.')
      upload(uid, pick(d.slot, Object.keys(requirements(p.Funding_Type))), d.item)
      vetting(p, uid)
      save(u, p)
      break
    case 'photo':
      upload(uid, 'avatar', d.item, true)
      break
    case 'lease':
      check(
        allowed(p) && lease && digest(lease) === d.version && !p.Signed_Lease && d.confirm === true,
        'Check the current lease and your room approval before signing.',
        403,
      )
      upload(uid, 'signature', d.item, true)
      file(uid, 'lease', 'application/pdf', 'Lease.pdf', lease)
      p.Signed_Lease = stamp()
      event(uid, 'lease', 'Lease accepted', 'I agree to the attached lease.', 'Signed', {
        room,
        version: d.version,
      })
      save(u, p)
      break
    case 'request': {
      const type = pick(d.category, requests)
      if (type === 'Review application')
        check(progress(p, files(uid)).complete, 'Finish your details and documents first.')
      else check(allowed(p), 'Wait for room approval first.', 403)
      check(
        !one(
          "SELECT 1 FROM events WHERE uid=? AND kind='request' AND category=? AND status='Pending'",
          uid,
          type,
        ),
        'You already have this request open.',
        409,
      )
      event(uid, 'request', type, clean(d.body, 1000), 'Pending', { room })
      break
    }
    default:
      check(
        allowed(p),
        'These services open once the residence approves your application and assigns a room.',
        403,
      )
      switch (what) {
        case 'snag': {
          const type = pick(d.category, Object.keys(services)),
            location = type === 'Common area' ? pick(d.area, areas) : room
          const id = event(uid, 'snag', type, clean(d.body, 1200), 'Logged', {
            room,
            location,
            photo: !!d.item,
          })
          if (type === 'Housekeeping' || d.item) upload(uid, id, d.item, true)
          break
        }
        case 'alert': {
          const type = pick(d.category, [...Object.keys(alerts), 'SOS'])
          event(uid, 'alert', type, clean(d.body, 1000, false), 'Recorded', {
            room,
            location: clean(d.location || room, 100),
          })
          break
        }
        case 'chat':
          event(
            uid,
            'chat',
            pick(d.category, ['Security', 'Maintenance']),
            clean(d.body, 1000),
            'Recorded',
            { sender: 'Student' },
          )
          break
        case 'driver':
          event(uid, 'driver', pick(d.category, driverActions), clean(d.body, 350), 'Pending', { room })
          break
        case 'visitor': {
          const limit = Date.now() + 86400000
          let pin
          do {
            pin = String(randomInt(100000, 1000000))
          } while (
            one(
              "SELECT 1 FROM events WHERE kind='visitor' AND json_extract(meta,'$.pin')=? AND json_extract(meta,'$.expires')>?",
              pin,
              Date.now(),
            )
          )
          event(uid, 'visitor', clean(d.name, 100), email(d.email), 'Requested', {
            room,
            pin,
            expires: limit,
          })
          break
        }
        default:
          check(false, 'No such action.', 404)
      }
  }
}
