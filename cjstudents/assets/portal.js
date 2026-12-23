import { $, esc, icon, brand, tile, btn, field, toast, request, busy, errorBox, fmt } from './common.js'
import {
  basics,
  groups,
  choices,
  progress,
  requirements,
  services,
  alerts,
  areas,
  stages,
  driverActions,
  requests,
} from './model.js'
import { openMap, updateMap, closeMap, locate, center } from './transport.js'
const app = $('#app'),
  sheet = $('#sheet')
const nav = {
  home: ['house', 'Home'],
  snags: ['wrench', 'Snags'],
  security: ['shield-check', 'Security'],
  transport: ['bus-front', 'Transport'],
  wifi: ['wifi', 'Wi-Fi'],
  visitors: ['users-round', 'Visitors'],
  profile: ['user-round', 'My profile'],
  documents: ['folder-open', 'Documents'],
  lease: ['file-text', 'My lease'],
}
const locked = ['snags', 'security', 'transport', 'wifi', 'visitors']
let state,
  p,
  page = 'home',
  modal = '',
  updating = false,
  revision = 0,
  filter = 'open'
const items = (kind) => state.events.filter((e) => e.kind === kind)
const activeSnags = () => items('snag').filter((e) => e.status !== 'Resolved')
const needSetup = () => Object.keys(basics).some((k) => !p[k])
const full = () => [p.First_Name, p.Surname].filter(Boolean).join(' ') || 'New student'
const avatar = () =>
  state.files.avatar
    ? `<img src="../files/avatar?v=${encodeURIComponent(state.files.avatar.updated)}" alt="">`
    : esc((p.First_Name?.[0] || '') + (p.Surname?.[0] || '') || p.Email_Address[0].toUpperCase())
const link = (what, title, end = 'chevron-right') =>
  `<button class="link" data-do="${what}">${title}${end ? icon(end, 16) : ''}</button>`
const ib = (what, key, label, cls = '') =>
  `<button class="ib ${cls}" aria-label="${esc(label)}" title="${esc(label)}" data-do="${what}">${icon(key)}</button>`
const button = (what, title, key, cls = 'primary') =>
  `<button type="button" class="btn ${cls}" data-do="${what}">${key ? icon(key, 18) : ''}${title}</button>`
const heading = (title, action = '') => `<div class="between heading"><h2>${title}</h2>${action}</div>`
const badge = (label, color = '') => `<span class="badge ${color}">${esc(label)}</span>`
const empty = (i, t, d) => `<div class="empty">${tile(i, 'grey')}<strong>${t}</strong><p>${d}</p></div>`
const notice = (s, cls = '') => `<div class="notice ${cls}">${icon('info', 18)}<span>${s}</span></div>`
const fileLink = (slot, title = 'Download') =>
  `<a href="../files/${slot}" class="link" download>${icon('download', 16)} ${title}</a>`
function set(data) {
  state = data
  p = state.p
  revision++
}
function navigation(id) {
  const [i, t] = nav[id] || ['ellipsis', 'More']
  return `<button data-do="${id}" ${id === page || (id === 'more' && !['home', 'snags', 'security', 'transport'].includes(page)) ? 'aria-current="page"' : ''}>${icon(i)}${t}${!state.access && locked.includes(id) ? icon('lock-keyhole', 14) : ''}</button>`
}
function news() {
  return [
    ...state.notices.map((n) => ({ ...n, i: 'megaphone', color: 'blue' })),
    ...state.events
      .filter((e) => (e.kind === 'chat' ? e.meta.sender === 'Staff' : e.status && e.kind !== 'lease'))
      .map((e) => ({
        id: e.id,
        title: e.category + (e.kind === 'chat' ? ' replied' : ' · ' + e.status),
        body: e.meta.note || e.body,
        created: e.updated,
        i: {
          snag: 'wrench',
          alert: 'shield-check',
          driver: 'bus-front',
          chat: 'message-circle',
          request: 'clipboard-list',
          visitor: 'users-round',
        }[e.kind],
        color: e.kind === 'alert' ? 'rose' : e.kind === 'snag' ? 'amber' : 'green',
      })),
  ].sort((a, b) => b.created.localeCompare(a.created))
}
function updates(limit = 100) {
  return (
    news()
      .slice(0, limit)
      .map(
        (n) =>
          `<button class="row feed" data-do="news:${esc(n.id)}">${tile(n.i, n.color, 18)}<span class="grow"><strong>${esc(n.title)}</strong><small>${esc(fmt(n.created))}</small></span>${n.created > state.seen ? '<span class="unread"></span>' : icon('chevron-right', 16)}</button>`,
      )
      .join('') || empty('bell', 'You’re up to date', 'Residence notices and replies will appear here.')
  )
}
function draw() {
  closeMap()
  const unread = news().some((n) => n.created > state.seen)
  const title = page === 'home' ? brand : ib('home', 'arrow-left', 'Back home', 'back') + esc(nav[page][1])
  const body = { home, snags, security, transport, wifi, visitors, profile, documents, lease }[page]()
  app.innerHTML = `<main class="workspace">
  <header>
    <h1 tabindex="-1">${title}${state.demo && page === 'home' ? '<span class="demo">Demo</span>' : ''}</h1>
    <div class="top-actions">${ib('refresh', 'refresh-cw', 'Refresh portal', 'refresh')}${ib('notifications', 'bell', 'Notifications', unread ? 'has-news' : '')}<button class="avatar" data-do="profile" aria-label="My profile">${avatar()}</button></div>
  </header>
  <div id="offline" hidden>Connection lost. Showing saved information. ${link('refresh', 'Retry', '')}</div>
  <div class="page" id="${page}">${body}</div></main>
  <nav class="dock" aria-label="Student services">${['home', 'snags', 'security', 'transport', 'more'].map(navigation).join('')}</nav>`
  if (page === 'transport') openMap(state.shuttle)
}
function resident() {
  const room = p.Room_Allocation || 'Pending'
  return `<section class="resident deep">
   <div class="res-main">
    <div class="res-head">CJ Students</div>
    <h2>${esc(full())}</h2>
    <p>Student no. <b>${esc(p.Student_Number || '—')}</b></p>
    <button class="res-link" data-do="profile">My profile ${icon('arrow-up-right', 16)}</button>
   </div>
   <div class="room ${room.length > 6 ? 'long' : ''}">
     ${icon('door-open', 23)}<strong>${esc(room)}</strong><span>Room</span>
   </div>
 </section>`
}
function bar(label, act, i, n, total) {
  const percent = Math.round((n * 100) / total)
  return `<button class="meter" data-do="${act}">${icon(i, 20)}<span class="grow">
 <span class="between"><strong>${label}</strong><b>${percent}%</b></span>
 <progress value="${n}" max="${total}" aria-label="${label}"></progress></span>${icon('chevron-right', 16)}</button>`
}
function setup() {
  const a = progress(p, state.files)
  const help = p.Admin_Note
    ? esc(p.Admin_Note)
    : a.complete
      ? 'The residence team will review your details.'
      : 'Complete both steps for residence approval.'
  return `<section class="panel setup">
  ${heading('Your progress', badge(state.access ? 'Approved' : p.Vetting_Status || 'Incomplete', state.access ? 'green' : 'amber'))}
  ${bar('Personal information', 'personal', 'user-round', a.info, a.total)}
  ${bar('Documents', 'documents', 'folder-open', a.docs, a.needed)}
  ${!state.access ? `<div class="hint">${icon('info', 16)}${help}</div>` : ''}
 </section>`
}
function shortcut(key, title, i) {
  return `<button class="shortcut" data-do="${key}"><span>${icon(i, 23)}${!state.access && locked.includes(key) ? icon('lock-keyhole', 13) : ''}</span>${title}</button>`
}
function home() {
  const open = activeSnags()
  return `${resident()}
 <section class="shortcuts" aria-label="Quick actions">
   ${shortcut('snags', 'Log snag', 'wrench')}
   ${shortcut('visitors', 'Visitors', 'users-round')}
   ${shortcut('wifi', 'Wi-Fi', 'wifi')}
   ${shortcut('lease', 'My lease', 'file-text')}
 </section>
 ${setup()}
 <section class="panel home-snags">
   ${heading('My snags', link('snags', 'View all'))}
   ${open.length ? tracker(open[0], true) : `<p>No open repairs. ${link('snags', 'Log a snag', 'plus')}</p>`}
 </section>
 <section class="panel updates">${heading('Updates', link('notifications', 'View all'))}${updates(3)}</section>`
}
function profile() {
  return `<div class="panel row identity"><div class="avatar big">${avatar()}</div><div class="grow"><h2>${esc(full())}</h2><p>${esc(p.Email_Address)}</p></div>${button('photo', 'Change photo', 'camera', 'secondary')}</div>
 <div class="two">${[
   [
     'Student details',
     {
       Student_Number: 'Student number',
       Room_Allocation: 'Room',
       Vetting_Status: 'Application',
       Funding_Type: 'Funding',
     },
   ],
   ...groups,
 ]
   .map(
     ([title, keys], idx) => `<section class="panel">
 ${heading(title, idx ? link('personal', 'Edit', 'pencil') : link('documents', 'Documents'))}<dl>${Object.entries(
   keys,
 )
   .map(
     ([k, l]) =>
       `<div><dt>${esc(l.replace(' (optional)', ''))}</dt><dd>${esc(p[k] || 'Not provided')}</dd></div>`,
   )
   .join('')}</dl></section>`,
   )
   .join('')}
 <section class="panel">${heading('Residence requests')}${(state.access ? requests : [requests[3]]).map((q) => `<button class="row" data-do="request:${q}">${esc(q)}${icon('chevron-right', 16)}</button>`).join('')}${list('request')}</section></div>`
}
function documents() {
  const a = progress(p, state.files)
  return `<section class="panel">${heading('How are you paying?')}
 <div class="fund">${choices.Funding_Type.map((v) => `<button class="btn ${v === p.Funding_Type ? 'primary' : 'secondary'}" aria-pressed="${v === p.Funding_Type}" data-do="funding:${v}">${v === p.Funding_Type ? icon('check', 16) : ''}${v}</button>`).join('')}</div></section>
 <section class="panel">${heading('Required documents', p.Funding_Type ? badge(a.docs + ' of ' + a.needed, 'blue') : '')}
 ${
   !p.Funding_Type
     ? empty('folder-open', 'Choose a funding option', 'The files you need will appear here.')
     : `<p>Upload a PDF, JPG or PNG up to 5 MB per file.</p>
 ${Object.entries(requirements(p.Funding_Type))
   .map(([slot, label]) => {
     const f = state.files[slot]
     return `<div class="row doc">${tile(f ? 'file-check-2' : 'file-up', f ? 'green' : 'blue')}<div class="grow"><strong>${label}</strong>
 <small>${f ? esc(f.name) + ' · ' + Math.ceil(f.bytes / 1024) + ' KB' : 'Waiting for upload'}</small>${f ? fileLink(slot) : ''}</div>
 ${button('upload:' + slot, f ? 'Replace' : 'Upload', 'upload', 'secondary')}</div>`
   })
   .join('')}`
 }</section>
 ${p.Signed_Lease ? `<section class="panel">${heading('Lease') + link('lease', 'View your signed agreement')}</section>` : ''}`
}

function tracker(e, compact = false) {
  const n = stages.indexOf(e.status)
  return `<button class="tracker ${compact ? 'compact' : 'panel'}" data-do="ticket:${e.id}">
 <span class="row">${tile(services[e.category], 'blue')}<span class="grow"><strong>${esc(e.category)}</strong><small>${esc(e.meta.location)} · ${fmt(e.created)}</small></span>${badge(e.status, n === 3 ? 'green' : n ? 'blue' : 'amber')}</span>
 <span class="summary">${esc(e.body)}</span>
 <span class="steps" role="progressbar" aria-valuemin="0" aria-valuemax="3" aria-valuenow="${n}" aria-valuetext="${e.status}" aria-label="Repair status">
 <span class="track"><i style="width:${(n / 3) * 100}%"></i></span>
 ${stages.map((s, j) => `<span class="step ${j < n || n === 3 ? 'done' : j === n ? 'current' : ''}"><i>${j < n || n === 3 ? icon('check', 12) : ''}</i><small>${s}</small></span>`).join('')}</span>
 ${!compact ? `<span class="between ticket-end">${e.id} <span>View details ${icon('chevron-right', 15)}</span></span>` : ''}</button>`
}
function tiles(entries, action) {
  return `<div class="tiles">${Object.entries(entries)
    .map(
      ([label, i]) =>
        `<button data-do="${action}:${esc(label)}">${icon(i, 22)}<strong>${esc(label)}</strong>${icon('chevron-right', 15)}</button>`,
    )
    .join('')}</div>`
}
function trackers() {
  const entries = items('snag').filter((e) =>
    filter === 'open' ? e.status !== 'Resolved' : e.status === 'Resolved',
  )
  return (
    heading(
      'My requests',
      `<div class="seg">${['open', 'resolved'].map((s) => `<button aria-pressed="${s === filter}" data-do="filter:${s}">${s === 'open' ? 'Open (' + activeSnags().length + ')' : 'Resolved'}</button>`).join('')}</div>`,
    ) +
    (entries.length
      ? `<div class="two">${entries.map((e) => tracker(e)).join('')}</div>`
      : `<div class="panel">${empty('clipboard-check', 'No ' + filter + ' requests', filter === 'open' ? 'Choose a service above to report a snag.' : 'Completed repairs will appear here.')}</div>`)
  )
}
function snags() {
  return `<section>${heading('Report a problem', button('chat:Maintenance', 'Chat', 'message-circle', 'secondary'))}
 ${tiles(services, 'snag')}</section>
 <section id="tracking">${trackers()}</section>`
}
function list(kind) {
  return items(kind)
    .map(
      (e) => `<div class="row event">
 <div class="grow"><strong>${esc(e.category)}</strong><small>${fmt(e.created)} ${e.meta.location ? ' · ' + esc(e.meta.location) : ''}</small>
 ${e.body ? `<p>${esc(e.body)}</p>` : ''}
 ${e.meta.note ? `<p>Staff reply — ${esc(e.meta.note)}</p>` : ''}
 ${kind === 'visitor' && e.status === 'Approved' && e.meta.expires > Date.now() ? `<strong>PIN ${e.meta.pin}</strong><small>Expires ${fmt(e.meta.expires)}</small>` : ''}</div>
 ${badge(kind === 'visitor' && e.meta.expires < Date.now() ? 'Expired' : e.status, e.status === 'Pending' || e.status === 'Recorded' ? 'amber' : 'blue')}</div>`,
    )
    .join('')
}
function emergency() {
  return `<div class="emergency"><div class="row">${tile('siren', 'rose', 25)}<div class="grow"><h2>In danger?</h2><p>Call 112 from a mobile in South Africa.</p></div></div><div class="actions">
 <a class="btn danger" href="tel:112">${icon('phone', 17)}Call 112</a>${state.security ? `<a class="btn secondary" href="tel:${state.security}">Call security</a>` : ''}${state.access ? button('alert:SOS', 'Test SOS', 'siren', 'secondary') : ''}</div></div>`
}
function chatLog(channel) {
  const messages = items('chat')
    .filter((e) => e.category === channel)
    .reverse()
  return (
    messages
      .map(
        (e) =>
          `<div class="bubble ${e.meta.sender === 'Student' ? 'mine' : ''}"><div>${esc(e.body)}</div><small>${e.meta.sender === 'Student' ? 'You' : channel} · ${fmt(e.created)}</small></div>`,
      )
      .join('') ||
    empty('messages-square', 'Start a conversation', 'Ask a question or share an update with the team.')
  )
}
function chat(channel) {
  return `<div class="conversation"><div role="log" aria-label="Chat messages" id="log">${chatLog(channel)}</div>
 <form data-action="chat" data-value="${channel}" class="send"><input aria-label="Message" name="body" placeholder="Type a message…" maxlength="1000" required><button class="btn primary" aria-label="Send message">${icon('send', 19)}</button></form></div>`
}
function security() {
  return `${emergency()}${notice('Test mode. Alerts and chats are saved here. They don’t send a guard or call emergency services.', 'warning')}
 <button class="btn secondary mobile-chat" data-do="chat-focus">${icon('message-circle', 18)}Message security</button>
 <div class="two security-grid"><div class="stack"><section>${heading('Request help')}${tiles(alerts, 'alert')}</section>
 <section class="panel">${heading('Recent alerts')}<div id="history">${list('alert') || '<p>No alerts yet.</p>'}</div></section></div>
 <section class="panel chat">${heading('Security chat', tile('shield-check', 'teal', 18))}${chat('Security')}</section></div>`
}
function transport() {
  return `<div class="panel map-panel"><div class="between map-top"><div class="grow"><h2>Residence shuttle</h2><p id="status" role="status">Checking shuttle position…</p></div>
 <div class="actions">${ib('center', 'bus-front', 'Centre on shuttle')}${ib('locate', 'locate-fixed', 'Show my location')}</div></div>
 <div id="map" aria-label="Shuttle map of Pretoria"></div><div id="map-note" hidden></div>
 <div class="map-bottom"><span><i class="dot"></i> Shuttle</span><span><i class="dot me"></i> You</span><span class="grow" id="distance"></span></div></div>
 <section class="panel">${heading('Contact the driver')}<div class="actions">${driverActions.map((d, n) => button('driver:' + d, d, ['map-pin', 'timer', 'message-circle'][n], 'secondary')).join('')}</div>
 <div id="history">${list('driver')}</div></section>`
}
function wifi() {
  return `<section class="panel stack">${tile('wifi', 'blue', 26)}<h2>${esc(p.Wifi_Name || 'Residence Wi-Fi')}</h2>
 ${p.Wifi_Password ? `<div class="inside"><input readonly type="password" aria-label="Wi-Fi password" id="network" value="${esc(p.Wifi_Password)}">${ib('show', 'eye', 'Show or hide password')}${ib('copy', 'copy', 'Copy password')}</div>` : '<p>The residence hasn’t assigned your network details yet.</p>'}
 <div>${button('request:Wi-Fi help', 'Request Wi-Fi help', 'life-buoy')}</div></section>`
}
function visitors() {
  return `<div class="panel">${heading('Visitor passes', button('visitor', 'New visit', 'plus'))}
 <p>Request a PIN for a guest. Once approved, it appears here until 24 hours after your request.</p>
 ${notice('Test passes are not connected to the gate. Check with reception before your guest arrives.', 'warning')}
 ${list('visitor') || empty('users-round', 'No visits yet', 'Your guest list will appear here.')}</div>`
}
function lease() {
  const signed = p.Signed_Lease
  return `<section class="panel stack">${heading('Residence agreement', badge(signed ? 'Signed' : state.access && state.lease ? 'Ready for review' : 'Pending', signed ? 'green' : 'amber'))}
 ${
   signed
     ? `<p>Accepted by ${esc(full())} on ${fmt(signed)}.</p><img class="signature" src="../files/signature" alt="Your signature">${fileLink('lease', 'Download agreement')}${fileLink('signature', 'Download signature')}`
     : !state.access
       ? notice('You can sign after your application is approved and your room is assigned.')
       : !state.lease
         ? notice('The office has not added your lease yet. Please ask for a copy.')
         : `<p>Download and read your lease before you sign. A copy and your signature will be saved in Documents.</p>${fileLink('terms', 'Download lease')}<div>${button('lease-sign', 'Sign lease', 'signature')}</div>`
 }
 <a class="link" href="mailto:hello@cjstudents.co.za?subject=Lease%20copy">Contact CJ Students ${icon('mail', 16)}</a></section>`
}

// iOS can resize the visual viewport without resizing the layout viewport.
function fitSheet() {
  const viewport = window.visualViewport
  if (!viewport || !sheet.open || viewport.scale !== 1) return
  const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
  sheet.style.setProperty('--keyboard', keyboard + 'px')
  sheet.style.setProperty('--visible-height', viewport.height + 'px')
  const field = document.activeElement
  if (sheet.contains(field) && field.matches('input,textarea,select')) {
    const box = field.getBoundingClientRect()
    const top = sheet.querySelector('.sheet-top').getBoundingClientRect().bottom
    const bottom =
      sheet.querySelector('.submit')?.getBoundingClientRect().top || sheet.getBoundingClientRect().bottom
    if (box.top < top || box.bottom > bottom) field.scrollIntoView({ block: 'center' })
  }
}
window.visualViewport?.addEventListener('resize', fitSheet)
function show(title, body, key = '', wide = false) {
  modal = key
  sheet.className = wide ? 'wide' : ''
  sheet.dataset.screen = key
  sheet.innerHTML = `<div class="sheet-top between"><h2 id="sheet-title">${title}</h2>${key === 'init' ? link('signout', 'Sign out', '') : ib('close', 'x', 'Close')}</div><div class="sheet-body">${body}</div>`
  if (!sheet.open) {
    sheet.querySelector('.sheet-top button')?.setAttribute('autofocus', '')
    sheet.showModal()
  }
  fitSheet()
  sheet.scrollTop = 0
  if (!matchMedia('(pointer:coarse)').matches)
    sheet.querySelector('input:not([type=file]),textarea,select')?.focus({ preventScroll: true })
  scrollChat(true)
}
function close() {
  if (updating || needSetup()) return
  sheet.close()
  sheet.innerHTML = ''
  modal = ''
}
sheet.oncancel = (e) => {
  e.preventDefault()
  close()
}
sheet.onclick = (e) => {
  if (e.target === sheet) {
    const r = sheet.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close()
  }
}
function form(key, value, title, body, submit, wide = false) {
  show(
    title,
    `<form data-action="${key}" data-value="${esc(value)}">${body}
 <div id="error" role="alert" hidden></div><div class="submit">${btn(submit, 'arrow-right', key === 'alert' && value !== 'Escort' ? 'danger' : 'primary')}</div></form>`,
    key,
    wide,
  )
}
function welcome() {
  form(
    'init',
    '',
    'Welcome to CJ Students',
    `<p>Enter your details once to set up your profile.</p>
 <div class="form-grid">${Object.entries(basics)
   .filter(([k]) => !p[k])
   .map(([k, l]) =>
     field(k, l, {
       limit: k === 'Student_Number' ? 25 : 60,
       auto: k === 'First_Name' ? 'given-name' : k === 'Surname' ? 'family-name' : 'off',
     }),
   )
   .join('')}</div>`,
    'Continue',
  )
}
function personal() {
  form(
    'profile',
    '',
    'Personal information',
    `<p>Save what you know now and finish later.</p>${groups
      .map(
        ([name, keys]) =>
          `<fieldset><legend>${name}</legend><div class="form-grid">${Object.entries(keys)
            .map(([k, l]) =>
              field(k, l, {
                value: p[k],
                type: /^(Guardian_Number|Mobile_Number)$/.test(k)
                  ? 'tel'
                  : k === 'Medical'
                    ? 'textarea'
                    : 'text',
                limit: k === 'Medical' ? 500 : 120,
                options: choices[k],
                required: false,
                attr: k === 'Postal_Code' ? 'inputmode="numeric" pattern="[0-9]{4}"' : '',
              }),
            )
            .join('')}</div></fieldset>`,
      )
      .join('')}`,
    'Save details',
    true,
  )
}
const prompts = {
  Plumbing: 'For example, the tap won’t stop dripping.',
  Electrical: 'For example, the socket by my desk has no power.',
  Furniture: 'For example, my desk has a loose leg.',
  'Doors & locks': 'For example, my room key gets stuck in the lock.',
  'Common area': 'Tell us what’s wrong and where to find it.',
  Housekeeping: 'Tell us which area needs cleaning.',
  Other: 'Describe the issue and where it is.',
}
const description = (label = 'What happened?', placeholder = 'Describe the issue…', required = true) =>
  field('body', label, { type: 'textarea', placeholder, limit: 1000, required })
const fileInput = (
  required = true,
  doc = false,
) => `<label class="drop">${icon('cloud-upload', 30)}<strong>${doc ? 'Choose a document' : required ? 'Add a photo' : 'Add a photo (optional)'}</strong><small>${doc ? 'PDF, ' : ''}JPG or PNG up to 5 MB</small>
 <input type="file" name="item" accept="image/jpeg,image/png${doc ? ',application/pdf' : ''}" ${required ? 'required' : ''}></label>`
function signature() {
  form(
    'lease',
    '',
    'Sign your lease',
    `<p>Draw your signature below.</p><canvas width="900" height="300" aria-label="Draw signature"></canvas>
 <button type="button" class="link" data-do="clear">Clear signature</button><label class="check"><input type="checkbox" name="accept" required>I have read and agree to the residence lease.</label>`,
    'Confirm signature',
  )
  const c = $('canvas'),
    ctx = c.getContext('2d')
  ctx.strokeStyle = '#152344'
  ctx.lineWidth = 4
  ctx.lineCap = 'round'
  const point = (e) => [(e.offsetX * c.width) / c.clientWidth, (e.offsetY * c.height) / c.clientHeight]
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId)
    ctx.beginPath()
    ctx.moveTo(...point(e))
  }
  c.onpointermove = (e) => {
    if (c.hasPointerCapture(e.pointerId)) {
      ctx.lineTo(...point(e))
      ctx.stroke()
      c.dataset.drawn = 'yes'
    }
  }
}
function ticket(id) {
  const e = items('snag').find((x) => x.id === id)
  if (!e) return
  show(
    esc(e.category),
    `<small>${id} · ${esc(e.meta.location)}</small><p>${esc(e.body)}</p>
 ${e.meta.photo ? fileLink(id, 'Download photo') : ''}<h3>Repair updates</h3>
 ${[{ time: e.created, status: 'Logged' }, ...(e.meta.history || [])]
   .reverse()
   .map(
     (h) =>
       `<div class="row">${tile('check', 'teal', 17)}<div class="grow"><strong>${h.status}</strong><small>${fmt(h.time)}</small>${h.note ? `<p>${esc(h.note)}</p>` : ''}</div></div>`,
   )
   .join('')}
 ${button('chat:Maintenance', 'Message maintenance', 'message-circle')}`,
    'ticket',
  )
}
function go(id) {
  if (locked.includes(id) && !state.access) {
    return show(
      'Room approval needed',
      `${id === 'security' ? emergency() : ''}<p>Finish your personal information and documents. Residence services open after approval and room allocation.</p>${setup()}`,
    )
  }
  close()
  page = id
  if (location.hash !== '#' + id) history.pushState(null, '', '#' + id)
  draw()
  window.scrollTo(0, 0)
  $('h1').focus({ preventScroll: true })
}
async function click(b) {
  const [key, value] = b.dataset.do.split(':')
  if (updating) return
  if (Object.hasOwn(nav, key)) return go(key)
  switch (key) {
    case 'signout': {
      const restore = busy(b, 'Signing out…')
      try {
        await request('signout', {})
        location.replace('../signin/')
      } finally {
        restore()
      }
      break
    }
    case 'close':
      close()
      break
    case 'refresh':
      await refresh(true)
      break
    case 'more':
      show(
        'More',
        `<nav class="all-links">${Object.keys(nav).slice(4).map(navigation).join('')}${button('help', 'Help', 'circle-help', 'secondary')}${button('signout', 'Sign out', 'log-out', 'secondary')}</nav>`,
      )
      break
    case 'help':
      show(
        'Need help?',
        `<p>For room, student number or application changes, contact the residence office.</p><a class="link" href="mailto:hello@cjstudents.co.za">hello@cjstudents.co.za</a>${emergency()}`,
      )
      break
    case 'personal':
      personal()
      break
    case 'photo':
      form('photo', '', 'Profile photo', fileInput(), 'Save photo')
      break
    case 'upload':
      form('document', value, requirements(p.Funding_Type)[value], fileInput(true, true), 'Upload document')
      break
    case 'funding':
      if (p.Funding_Type === value) return
      if (p.Funding_Type)
        form(
          'funding',
          value,
          'Switch to ' + value + '?',
          notice(
            'This removes previous funding proof and payslips. If you’re switching to or from cash, you’ll also need to upload the correct IDs again.',
            'warning',
          ),
          'Change funding',
        )
      else await mutate('funding', { funding: value }, b)
      break
    case 'snag':
      form(
        'snag',
        value,
        esc(value),
        `${value === 'Common area' ? field('area', 'Where is the problem?', { options: areas }) : notice('Room ' + esc(p.Room_Allocation))}
  ${description('What needs attention?', prompts[value])}${fileInput(value === 'Housekeeping')}`,
        'Submit request',
      )
      break
    case 'ticket':
      ticket(value)
      break
    case 'filter':
      filter = value
      $('#tracking').innerHTML = trackers()
      break
    case 'alert':
      if (value === 'Escort') {
        form(
          'alert',
          value,
          'Request an escort',
          `<p>Ask security to meet your visitor and walk them to the exit.</p>
           ${field('location', 'Where should security meet your visitor?', { value: p.Room_Allocation, limit: 100 })}
           ${description('Note for security (optional)', 'For example, please use the main gate.', false)}
           ${notice('Test mode. This saves your request without sending a guard.', 'warning')}`,
          'Save test request',
        )
        break
      }
      form(
        'alert',
        value,
        esc(value),
        `${notice('This is a test alert. In an emergency, call <a href="tel:112">112</a> from a mobile.', 'warning')}
  ${field('location', 'Where are you?', { value: p.Room_Allocation, limit: 100 })}${description('Details (optional)', 'Add a short note…', false)}`,
        'Save test alert',
      )
      break
    case 'chat-focus':
      $('.send input').focus()
      $('.send').scrollIntoView({ block: 'center' })
      scrollChat(true)
      break
    case 'chat':
      show(
        value + ' chat',
        `<p>Test conversation. Replies appear when staff respond.</p>${chat(value)}`,
        'chat',
      )
      break
    case 'driver':
      form(
        'driver',
        value,
        value,
        field('body', 'Message', {
          type: 'textarea',
          limit: 350,
          value:
            value === driverActions[0]
              ? 'Please stop at Quagga.'
              : value === driverActions[1]
                ? 'Could you wait five minutes, please?'
                : '',
        }) + notice('Test request. Wait for a reply before relying on a pickup.'),
        'Send request',
      )
      break
    case 'request':
      form('request', value, value, description('Reason', 'How can we help?'), 'Submit request')
      break
    case 'visitor':
      form(
        'visitor',
        '',
        'Request a visitor PIN',
        field('name', 'Visitor’s full name', { limit: 100 }) +
          field('email', 'Visitor’s email', { type: 'email', limit: 254 }),
        'Request PIN',
      )
      break
    case 'lease-sign':
      signature()
      break
    case 'clear': {
      const c = $('canvas')
      c.getContext('2d').clearRect(0, 0, c.width, c.height)
      delete c.dataset.drawn
      break
    }
    case 'show':
      $('#network').type = $('#network').type === 'password' ? 'text' : 'password'
      break
    case 'copy':
      await navigator.clipboard.writeText(p.Wifi_Password)
      toast('Password copied')
      break
    case 'center':
      center()
      break
    case 'locate':
      locate()
      break
    case 'notifications':
      show('Updates', updates(), 'notifications')
      if (news().some((n) => n.created > state.seen)) {
        const data = await request('seen', { id: crypto.randomUUID() })
        set(data)
        $('.has-news')?.classList.remove('has-news')
      }
      break
    case 'news': {
      const n = news().find((x) => x.id === value)
      if (n)
        show(
          esc(n.title),
          `<small>${fmt(n.created)}</small><p>${esc(n.body)}</p>${link('notifications', 'All updates')}`,
        )
      break
    }
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]')
  if (b) {
    e.preventDefault()
    click(b).catch((err) => errorBox(err.message))
  }
})
function readFile(file) {
  if (file.size > 5242880) throw Error('Choose a file up to 5 MB.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, data: reader.result.split(',')[1] })
    reader.onerror = () => reject(Error('We couldn’t open that file. Choose another one.'))
    reader.readAsDataURL(file)
  })
}
document.addEventListener('input', (e) => {
  if (e.target.form) delete e.target.form.dataset.id
})
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  const f = e.target,
    k = f.dataset.action,
    v = f.dataset.value
  if (updating || !k) return
  try {
    const d = Object.fromEntries(new FormData(f))
    if (d.item) {
      if (d.item.size) d.item = await readFile(d.item)
      else delete d.item
    }
    if (k === 'lease') {
      if (!$('canvas').dataset.drawn) throw Error('Draw your signature to continue.')
      d.item = { data: $('canvas').toDataURL().split(',')[1], name: 'Signature.png' }
      d.version = state.lease
      d.confirm = !!d.accept
    }
    if (k === 'document') {
      d.slot = v
      d.funding = p.Funding_Type
    } else if (k === 'funding') d.funding = v
    else if (v) d.category = v
    if (d.body != null && !d.body.trim() && k !== 'alert') throw Error('Please add a message.')
    if (!f.dataset.id) f.dataset.id = crypto.randomUUID()
    d.id = f.dataset.id
    await mutate(k, d, e.submitter, f)
  } catch (err) {
    errorBox(err.message)
  }
})
async function mutate(k, d, b, f) {
  if (updating) return
  updating = true
  revision++
  const restore = busy(b, d.item ? 'Uploading…' : 'Saving…')
  try {
    const draft = $('.send input')?.value
    const data = await request(k, { id: crypto.randomUUID(), ...d })
    set(data)
    updating = false
    if (k === 'chat') {
      f.reset()
      delete f.dataset.id
      $('#log').innerHTML = chatLog(d.category)
      scrollChat(true)
      f.querySelector('input').focus()
    } else {
      close()
      if (k === 'snag') filter = 'open'
      draw()
      if (draft && $('.send input')) $('.send input').value = draft
      if (k === 'snag') $('#tracking').scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      toast(
        {
          init: 'Welcome, ' + p.First_Name,
          document: 'Document uploaded',
          profile: 'Details saved',
          snag: 'Request logged',
          driver: 'Driver request recorded',
          alert:
            d.category === 'Escort'
              ? 'Test escort request saved. No guard was sent.'
              : 'Test alert recorded. No dispatch confirmed.',
          lease: 'Lease acceptance saved',
          visitor: 'Visit requested',
        }[k] || 'Saved',
      )
    }
  } finally {
    updating = false
    restore()
  }
}
function scrollChat(force) {
  const log = $('#log')
  if (log && force) log.scrollTop = log.scrollHeight
}
async function refresh(manual = false, first = false) {
  const version = revision
  if (updating) return
  try {
    const next = await request('state', null, first)
    if (updating || version !== revision) return
    const changed = !first && JSON.stringify(next) !== JSON.stringify(state)
    const important =
      !first && (next.access !== state.access || JSON.stringify(next.p) !== JSON.stringify(p))
    set(next)
    if (first) {
      const hash = location.hash.slice(1)
      if (Object.hasOwn(nav, hash) && (!locked.includes(hash) || state.access)) page = hash
    }
    if (!state.access && locked.includes(page)) {
      page = 'home'
      close()
    }
    const pending = $('.send input')?.value
    if (
      first ||
      manual ||
      (important && !sheet.open) ||
      (changed && !sheet.open && !['transport', 'security', 'snags'].includes(page))
    )
      draw()
    else {
      if (page === 'transport') updateMap(state.shuttle)
      if (changed) {
        if ($('#tracking')) $('#tracking').innerHTML = trackers()
        if ($('#history'))
          $('#history').innerHTML =
            list(page === 'security' ? 'alert' : 'driver') ||
            (page === 'security' ? '<p>No alerts yet.</p>' : '')
        const log = $('#log')
        if (log) {
          const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 64
          log.innerHTML = chatLog(page === 'security' ? 'Security' : 'Maintenance')
          scrollChat(atEnd)
        }
        $('.top-actions [data-do="notifications"]')?.classList.toggle(
          'has-news',
          news().some((n) => n.created > state.seen),
        )
      }
    }
    if (pending && $('.send input')) $('.send input').value = pending
    $('#offline').hidden = true
    if (needSetup() && modal !== 'init') welcome()
    if (manual) toast('Up to date')
  } catch (err) {
    if (err.name !== 'Error') console.error(err)
    if (!state)
      app.innerHTML = `<div class="loading">${esc(err.message)} <a href="../portal/">Try again</a></div>`
    else if ($('#offline')) $('#offline').hidden = false
    else console.error(err)
  }
}
window.onpopstate = () => {
  if (!state || needSetup() || updating) return
  const key = location.hash.slice(1)
  go(Object.hasOwn(nav, key) ? key : 'home')
}
window.addEventListener('pagehide', () => {
  document.body.style.visibility = 'hidden'
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state) refresh()
})
await refresh(false, true)
setInterval(() => {
  if (state && !document.hidden) refresh()
}, 10000)
