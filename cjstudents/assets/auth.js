import { $, brand, icon, btn, tile, request, busy, errorBox, esc } from './common.js'
window.addEventListener('hashchange', () => {
  if (/^#(verify|reset)=/.test(location.hash)) location.reload()
})
const start = document.body.dataset.page
const params = new URLSearchParams(location.hash.slice(1))
const token = params.get('verify') || params.get('reset')
if (token) history.replaceState(null, '', location.pathname)
let mode = params.has('verify') ? 'verify' : params.has('reset') ? 'reset' : start
const copy = {
  signin: ['Welcome back', 'Sign in to your student portal.', 'Sign in'],
  signup: ['Create your account', 'Use your registered CJ Students email.', 'Create account'],
  verify: ['Verify your email', 'Confirm your sign-up password to activate your account.', 'Verify email'],
  forgot: ['Forgot your password?', 'Enter your email to request a reset link.', 'Send reset link'],
  reset: ['Set a new password', 'Choose a password with at least 10 characters.', 'Save password'],
}
$('#app').innerHTML = `<main class="auth">
 <div class="auth-top"><a href="../../" aria-label="RezFlow home">${brand}</a><a href="../" class="tenant" aria-label="Back to CJ Students portals">${icon('arrow-left', 15)}CJ Students</a></div>
 <section id="form-container" aria-live="polite"></section>
 <p class="auth-note">${icon('lock-keyhole', 14)} Student portal</p>
</main>`
function control(name, label, type, auto) {
  const password = type === 'password'
  return `<div class="cred"><div class="between"><label for="${name}">${label}</label>${password && mode === 'signin' ? '<button class="link" type="button" id="forgot">Forgot password?</button>' : ''}</div>
 <div class="inside">${icon(password ? 'lock-keyhole' : 'mail', 19)}<input id="${name}" autocomplete="${auto}" name="${name}" type="${type}" placeholder="${password ? (mode === 'signup' || mode === 'reset' ? 'At least 10 characters' : 'Enter your password') : 'you@example.com'}" required maxlength="${password ? 256 : 254}" ${password ? 'minlength="10"' : ''}>
 ${password ? `<button type="button" data-show="${name}" aria-label="Show password">${icon('eye', 18)}</button>` : ''}</div></div>`
}
function render() {
  const [title, sub, submit] = copy[mode],
    fresh = ['signup', 'reset'].includes(mode)
  $('#form-container').innerHTML = `<h1>${title}</h1><p>${sub}</p>
 <form>${['verify', 'reset'].includes(mode) ? '' : control('email', 'Email address', 'email', 'username')}
 ${mode === 'forgot' ? '' : control('password', fresh ? 'New password' : 'Password', 'password', fresh ? 'new-password' : 'current-password')}
 ${fresh ? control('confirm', 'Confirm password', 'password', 'new-password') : ''}
 <div id="error" role="alert" hidden></div>
 ${btn(submit, 'arrow-right')}</form>
 <p class="switch">${mode === 'signin' ? 'New here? <a href="../signup/">Create an account</a>' : (mode === 'signup' ? 'Already have an account? ' : '') + '<a href="../signin/">Sign in</a>'}</p>`
  $('#forgot')?.addEventListener('click', () => {
    mode = 'forgot'
    render()
    $('#email').focus()
  })
  for (const b of document.querySelectorAll('[data-show]'))
    b.onclick = () => {
      const i = $('#' + b.dataset.show),
        show = i.type === 'password'
      i.type = show ? 'text' : 'password'
      b.innerHTML = icon(show ? 'eye-off' : 'eye', 18)
      b.ariaLabel = show ? 'Hide password' : 'Show password'
    }
  $('form').onsubmit = async (e) => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target)),
      action = mode
    if (fresh && data.password !== data.confirm) return errorBox('Your passwords don’t match.')
    delete data.confirm
    const restore = busy(e.submitter, 'Please wait…')
    try {
      await request(action, { ...data, token })
      if (action === 'signin') return location.replace('../portal/')
      if (mode !== action) return
      const done = ['verify', 'reset'].includes(action)
      const note = done
        ? action === 'verify'
          ? 'Your email is verified. You can now sign in.'
          : 'Your password has been updated. Please sign in again.'
        : action === 'signup'
          ? `If ${esc(data.email)} is eligible for a new account, follow the verification link within 30 minutes. Already registered? Sign in or reset your password.`
          : `If ${esc(data.email)} is registered, a reset link will arrive shortly. It’s valid for 30 minutes.`
      $('#form-container').innerHTML =
        `${tile(done ? 'circle-check' : 'mail', 'green', 28)}<h2>${done ? 'All done' : 'Check your email'}</h2><p>${note}</p><a class="btn primary" href="../signin/">Back to sign in ${icon('arrow-right')}</a>${done ? '' : '<button class="link retry">Try again</button>'}`
      if (!done) $('.retry').onclick = render
    } catch (err) {
      errorBox(err.message)
    } finally {
      restore()
    }
  }
}
// Static directory previews have no account service. Do not collect credentials there.
let connected = false
try {
  const reply = await fetch('../api/ready', { cache: 'no-store', signal: AbortSignal.timeout(8000) })
  connected = reply.ok && (await reply.json()).service === 'cjstudents'
} catch {}
render()
if (!connected) {
  for (const input of document.querySelectorAll('form input, form button')) input.disabled = true
  $('form').onsubmit = (event) => event.preventDefault()
  const note = document.createElement('p')
  note.className = 'notice warning'
  note.setAttribute('role', 'status')
  note.textContent = 'Student accounts are unavailable on this site. Please try again later.'
  $('form').before(note)
}
