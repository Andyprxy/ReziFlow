import icons from '../../assets/icons.js'
export const $ = (s) => document.querySelector(s)
export const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
export const icon = (key, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[key] || icons.info}</svg>`
export const brand = `<span class="brand"><img src="../../assets/RezFlow_Logo.png" alt="">Rez<span>Flow</span></span>`
export const tile = (name, color = 'blue', size = 22) =>
  `<span class="tile ${color}">${icon(name, size)}</span>`
export const btn = (text, i = '', cls = 'primary') =>
  `<button type="submit" class="btn ${cls}">${text} ${i ? icon(i, 18) : ''}</button>`
export function field(
  key,
  label,
  {
    value = '',
    type = 'text',
    options,
    required = true,
    attr = '',
    placeholder = '',
    auto = 'off',
    limit = 120,
  } = {},
) {
  const attrs = `name="${key}" ${required ? 'required' : ''} ${attr} autocomplete="${auto}"`
  const txt = `placeholder="${esc(placeholder)}" maxlength="${limit}"`
  return `<label class="field"><span>${esc(label)}</span>${
    options
      ? `<select ${attrs}><option value="">Choose…</option>${options.map((v) => `<option ${value === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`
      : type === 'textarea'
        ? `<textarea ${attrs} ${txt} rows="3">${esc(value)}</textarea>`
        : `<input type="${type}" ${attrs} ${txt} value="${esc(value)}">`
  }</label>`
}
let timer
export function toast(msg, error = false) {
  const t = $('#toast')
  t.className = error ? 'visible bad' : 'visible'
  t.textContent = msg
  clearTimeout(timer)
  timer = setTimeout(() => (t.className = ''), 4200)
}
import { firebaseKey, scriptUrl } from './config.js'
const storageKey = 'rezflow.cj.test.session'
export const configured =
  /^AIza[a-zA-Z0-9_-]{30,}$/.test(firebaseKey) &&
  /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{25,}\/exec$/.test(scriptUrl)
function leave() {
  sessionStorage.removeItem(storageKey)
  document.body.style.visibility = 'hidden'
  location.replace('../signin/')
  throw Error('Sign in to open your portal.')
}
async function post(url, payload, google = false) {
  const opts = {
    method: 'POST',
    mode: 'cors',
    credentials: 'omit',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': google ? 'application/json' : 'text/plain;charset=UTF-8' },
    signal: AbortSignal.timeout(90000),
    body: JSON.stringify(payload),
  }
  let j
  try {
    const r = await fetch(url, opts)
    j = await r.json()
  } catch {
    throw Error('We couldn’t connect. Refresh to check what was saved before trying again.')
  }
  if (google) {
    if (!j.error) return j
    const code = j.error.message?.split(' ')[0]
    throw Error(
      {
        EMAIL_EXISTS: 'Try signing in or use Forgot password.',
        TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many requests. Try again later.',
        WEAK_PASSWORD: 'Choose a stronger password.',
        PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'Use a stronger password with at least 10 characters.',
        INVALID_LOGIN_CREDENTIALS: 'Check your email and password.',
        INVALID_PASSWORD: 'Check your email and password.',
        EMAIL_NOT_FOUND: 'Check your email and password.',
        INVALID_EMAIL: 'Enter a valid email address.',
        OPERATION_NOT_ALLOWED: 'The residence needs to enable email sign-in.',
      }[code] || 'We couldn’t complete that account request. Please try again.',
    )
  }
  return j
}
const firebase = (action, d) =>
  post(
    'https://identitytoolkit.googleapis.com/v1/accounts:' + action + '?key=' + encodeURIComponent(firebaseKey),
    d,
    true,
  )
export async function request(action, data, initial = false) {
  const auth = ['signin', 'signup', 'forgot'].includes(action)
  const session = sessionStorage.getItem(storageKey)
  if (!auth && (!configured || !session)) leave()
  if (!configured) throw Error('The residence is still connecting the portal.')
  if (auth) {
    const email = data.email.trim()
    if (action === 'forgot') {
      await firebase('sendOobCode', { requestType: 'PASSWORD_RESET', email })
      return { ok: true }
    }
    const { idToken } = await firebase(action === 'signup' ? 'signUp' : 'signInWithPassword', {
      email,
      password: data.password,
      returnSecureToken: true,
    })
    const j = await post(scriptUrl, { action, idToken })
    if (j.code === 'VERIFY' || (j.ok && action === 'signup')) {
      try {
        await firebase('sendOobCode', { requestType: 'VERIFY_EMAIL', idToken })
      } catch {
        throw Error('Your account exists. Sign in again later to request a new verification email.')
      }
      if (action === 'signin')
        throw Error('Check your inbox for the new verification link, then sign in again.')
    }
    if (!j.ok) throw Error(j.error || 'Please try again.')
    if (action === 'signin') {
      if (!/^[a-f0-9]{64}$/.test(j.session)) throw Error('Could not open your portal.')
      sessionStorage.setItem(storageKey, j.session)
    }
    return j
  }
  let j
  try {
    j = await post(scriptUrl, { ...data, action, session })
  } finally {
    if (action === 'signout') leave()
  }
  if (j.code === 'AUTH') leave()
  if (!j.ok) throw Error(j.error || 'Please try again.')
  return j
}
export function busy(b, text = 'Saving…') {
  if (!b) return () => {}
  const html = b.innerHTML
  b.disabled = true
  b.innerHTML = icon('loader-circle', 17) + text
  b.setAttribute('aria-busy', 'true')
  return () => {
    b.innerHTML = html
    b.disabled = false
    b.removeAttribute('aria-busy')
  }
}
export function errorBox(msg) {
  const el = $('#error')
  if (el) {
    el.textContent = msg
    el.hidden = false
    el.scrollIntoView({ block: 'nearest' })
  } else toast(msg, true)
}
export const fmt = (time, opts = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) =>
  new Date(time).toLocaleString('en-GB', { timeZone: 'Africa/Johannesburg', ...opts })
// Retire session flags from the previous release.
try {
  localStorage.removeItem('reziflow_session_cjstudents')
  localStorage.removeItem('reziflow_portal_init_cjstudents')
  sessionStorage.removeItem('reziAuthToken')
} catch {}
