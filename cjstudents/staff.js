import { writeFileSync } from 'node:fs'
import { atomic, one, check } from './lib/store.js'
import { update, telemetry } from './lib/staff.js'
const [action, target, value, note] = process.argv.slice(2)
try {
  if (action === 'export') {
    const f = one('SELECT mime,data FROM files WHERE uid=? AND slot=?', target, value)
    check(f && note, 'Give an account ID, file slot and unused destination path.')
    writeFileSync(note, f.data, { flag: 'wx', mode: 0o600 })
    console.log('Private attachment format', f.mime)
  } else
    atomic(() =>
      action === 'shuttle'
        ? telemetry({
            Driver_ID: 'Shuttle',
            Latitude: target,
            Longitude: value,
            Speed: note,
            Timestamp: new Date().toISOString(),
          })
        : update({ action, target, value, note }),
    )
  console.log('Saved.')
} catch (e) {
  console.error(e.http ? e.message : 'Could not apply change.')
  process.exitCode = 1
}
