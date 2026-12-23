import { $, brand, icon, btn, tile, request, busy, configured, errorBox, esc } from './common.js'
let mode = document.body.dataset.page
const copy = {
  signin: ['Welcome back', 'Sign in to your student portal.', 'Sign in'],
  signup: ['Create your account', 'Use an email address you can verify.', 'Create account'],
  forgot: ['Forgot your password?', 'Enter your email to request a reset link.', 'Send reset link'],
}
$('#app').innerHTML = `<main class="auth">
 <div class="auth-top"><a href="../../" aria-label="RezFlow home">${brand}</a><a href="../" class="tenant" aria-label="Back to CJ Students portals">${icon('arrow-left', 15)}CJ Students</a></div>
 <section id="form-container" aria-live="polite"></section>
 <p class="auth-note">${icon('lock-keyhole', 14)} Test portal · Use test details only</p>
</main>`
function control(name, label, type, auto) {
  const password = type === 'password'
  return `<div class="cred"><div class="between"><label for="${name}">${label}</label>${password && mode === 'signin' ? '<button class="link" type="button" id="forgot">Forgot password?</button>' : ''}</div>
 <div class="inside">${icon(password ? 'lock-keyhole' : 'mail', 19)}<input id="${name}" autocomplete="${auto}" name="${name}" type="${type}" placeholder="${password ? (mode === 'signup' ? 'At least 10 characters' : 'Enter your password') : 'you@example.com'}" required maxlength="${password ? 256 : 254}" ${password ? 'minlength="10"' : ''}>
 ${password ? `<button type="button" data-show="${name}" aria-label="Show password">${icon('eye', 18)}</button>` : ''}</div></div>`
}
function render() {
  const [title, sub, submit] = copy[mode],
    fresh = mode === 'signup'
  $('#form-container').innerHTML = `<h1>${title}</h1><p>${sub}</p>
 <form>${control('email', 'Email address', 'email', 'username')}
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
      await request(action, data)
      if (action === 'signin') return location.replace('../portal/')
      if (mode !== action) return
      const note =
        action === 'signup'
          ? `We sent a verification link to ${esc(data.email)}. Open it, then come back to sign in. Check your spam folder too.`
          : 'If this email is registered, you’ll receive a link to reset your password.'
      $('#form-container').innerHTML =
        `${tile('mail', 'green', 28)}<h2>Check your email</h2><p>${note}</p><a class="btn primary" href="../signin/">Back to sign in ${icon('arrow-right')}</a>`
    } catch (err) {
      errorBox(err.message)
    } finally {
      restore()
    }
  }
}
render()
if (!configured) {
  for (const input of document.querySelectorAll('form input, form button')) input.disabled = true
  $('form').onsubmit = (event) => event.preventDefault()
  const note = document.createElement('p')
  note.className = 'notice warning'
  note.setAttribute('role', 'status')
  note.textContent = 'The residence is still connecting student accounts.'
  $('form').before(note)
}
