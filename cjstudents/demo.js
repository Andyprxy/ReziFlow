// Local-only, throwaway demonstration. No shared database, no network integrations.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
Object.assign(process.env, {
  CJ_DEMO: 'yes',
  ORIGIN: 'http://127.0.0.1:3030',
  PORT: '3030',
  HOST: '127.0.0.1',
  DATA_DIR: mkdtempSync(join(tmpdir(), 'rezflow-demo-')),
  SMTP_HOST: '',
  TEST_HOOKS: '',
  LEASE_PDF: '',
  SECURITY_PHONE: '',
  SHEET_KEY: '',
  INVITE_ONLY: 'false',
})
const { register, run, hash, event, save, stamp, file } = await import('./lib/store.js')
const { update, telemetry } = await import('./lib/staff.js')
const u = register('nandi@example.test'),
  student = '24038619'
run(
  "UPDATE residents SET credential=?,student=?,state='Active' WHERE uid=?",
  await hash('MeetRezFlow!'),
  student,
  u.uid,
)
save(u, {
  First_Name: 'Nandi',
  Surname: 'Mokoena',
  Mobile_Number: '0000000000',
  Campus_Hub: 'TUT Pretoria West',
  Course: 'Information Technology',
  Year_Level: '2nd Year',
  Gender: 'Female',
  City: 'Pretoria',
  Postal_Code: '0001',
  Guardian_Name: 'Demo guardian',
  Guardian_Relationship: 'Parent',
  Guardian_Number: '0000000000',
  Funding_Type: 'NSFAS',
})
update({ action: 'approve', target: student, value: 'B-204' })
const id = event(u.uid, 'snag', 'Plumbing', 'The bathroom tap is leaking when turned off.', 'Logged', {
  location: 'Room B-204',
  room: 'B-204',
})
update({
  action: 'snag',
  target: id,
  value: 'Assigned',
  note: 'The maintenance team has received your request.',
})
update({ action: 'snag', target: id, value: 'Fixing', note: 'A plumber is working on the tap.' })
update({
  action: 'notice',
  value: 'Study room hours',
  note: 'In this demo, the study room is open from 07:00 to 21:00.',
})
update({
  action: 'notice',
  value: 'Weekend shuttle schedule',
  note: 'Sample notice. Check with the front desk for the current timetable.',
})
update({
  action: 'Security',
  target: student,
  value: 'This is a test chat. Your messages will be saved in this session.',
})
for (const slot of ['id', 'reg'])
  file(
    u.uid,
    slot,
    'image/png',
    'Example-' + slot + '.png',
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aB9sAAAAASUVORK5CYII=',
      'base64',
    ),
  )
telemetry({ Driver_ID: 'Example', Latitude: -25.748, Longitude: 28.22, Speed: 23, Timestamp: stamp() })
console.log(
  'Fictional local demo only. Use nandi@example.test and MeetRezFlow! — data folder:',
  process.env.DATA_DIR,
)
await import('../server.js')
