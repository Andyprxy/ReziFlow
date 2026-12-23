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
export async function request(route, data, initial = false) {
  const opts = { headers: { 'X-RezFlow': 'portal' }, cache: 'no-store', signal: AbortSignal.timeout(30000) }
  if (initial) opts.headers['X-Initial'] = 'yes'
  if (data) {
    opts.method = 'POST'
    opts.headers['Content-Type'] = 'application/json'
    opts.body = JSON.stringify(data)
  }
  let r, j
  try {
    r = await fetch('../api/' + route, opts)
    if (
      r.status === 401 ||
      (initial && (r.status === 404 || !r.headers.get('content-type')?.includes('application/json')))
    ) {
      location.replace('../signin/')
      throw Error()
    }
    j = await r.json()
  } catch {
    throw Error('Connection lost. Check your connection and refresh to see what was saved.')
  }
  if (!r.ok || !j.ok) throw Error(j.error || 'Please try again.')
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
