import {
  local,
  origin,
  key,
  digest,
  register,
  check,
  email,
  run,
  one,
  hash,
  matches,
  userByEmail,
  revoke,
  atomic,
} from './store.js'
const mail = process.env.SMTP_HOST
if (
  !local &&
  (!origin.startsWith('https://') ||
    !mail ||
    !process.env.MAIL_FROM ||
    !process.env.SMTP_USER ||
    !process.env.SMTP_PASS)
) {
  throw Error('Remote access needs an HTTPS origin and SMTP mail settings.')
}
export const cookieName = local ? 'cj_session' : '__Host-cj_session'
const cookie = (value, seconds) =>
  `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${local ? '' : '; Secure'}`
async function send(to, purpose, token) {
  const verify = purpose === 'verify'
  const link = origin + '/cjstudents/' + (verify ? 'signup' : 'signin') + '/#' + purpose + '=' + token
  if (!mail && local) {
    console.log('Local mail preview:', link)
    return
  }
  const { default: nodemailer } = await import('nodemailer')
  const port = Number(process.env.SMTP_PORT || 465)
  const transport = nodemailer.createTransport({
    host: mail,
    port,
    secure: port === 465,
    requireTLS: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 12000,
    socketTimeout: 15000,
  })
  const subject = verify ? 'Verify your CJ Students email' : 'Reset your CJ Students password'
  try {
    await transport.sendMail({
      from: process.env.MAIL_FROM,
      to,
      subject,
      text:
        subject +
        ' by opening this link within 30 minutes.\n\n' +
        link +
        '\n\nIf you did not request this, please ignore this message.',
    })
  } catch {
    check(false, 'We couldn’t send the email. Please try again later.', 503)
  }
}
export async function auth(action, data, token, res) {
  if (action === 'signout') {
    run('DELETE FROM sessions WHERE digest=?', digest(token))
    res.setHeader('Set-Cookie', cookie('', 0))
    return
  }
  run('DELETE FROM links WHERE expires<=?', Date.now())
  run('DELETE FROM sessions WHERE expires<=?', Date.now())
  if (['verify', 'reset'].includes(action)) {
    const id = digest(String(data.token))
    const link = one('SELECT * FROM links WHERE digest=? AND purpose=?', id, action)
    const expired = 'This link has expired or was already used. Request a new one.'
    check(link, expired)
    const credential = action === 'verify' ? link.pending : await hash(data.password)
    if (action === 'verify')
      check(await matches(data.password, credential), 'Enter the password you chose when you signed up.')
    atomic(() => {
      check(one('SELECT 1 FROM links WHERE digest=? AND expires>?', id, Date.now()), expired)
      const result = run(
        "UPDATE residents SET state='Active',credential=? WHERE uid=? AND state=?",
        credential,
        link.uid,
        action === 'verify' ? 'Pending' : 'Active',
      )
      check(result.changes === 1, expired)
      revoke(link.uid)
    })
    return
  }
  const address = email(data.email)
  if (action === 'signin') {
    const u = userByEmail(address)
    check(
      (await matches(data.password, u?.credential)) && u?.state === 'Active',
      'Check your email and password, and make sure you’ve verified your account.',
      403,
    )
    const t = key()
    atomic(() => {
      const current = userByEmail(address)
      check(current.credential === u.credential && current.state === 'Active', 'Please sign in again.', 403)
      run('DELETE FROM sessions WHERE digest=?', digest(token))
      run('INSERT INTO sessions VALUES(?,?,?)', digest(t), u.uid, Date.now() + 28800000)
    })
    res.setHeader('Set-Cookie', cookie(t, 28800))
    return
  }
  const signup = action === 'signup'
  const pending = signup ? await hash(data.password) : null
  let u = userByEmail(address)
  if (!u && signup && process.env.INVITE_ONLY !== 'true') u = register(address)
  if (!u || u.state !== (signup ? 'Pending' : 'Active')) return
  const t = key(),
    purpose = signup ? 'verify' : 'reset'
  run('INSERT INTO links VALUES(?,?,?,?,?)', digest(t), u.uid, purpose, Date.now() + 1800000, pending)
  try {
    await send(address, purpose, t)
  } catch (err) {
    run('DELETE FROM links WHERE digest=?', digest(t))
    throw err
  }
}
