import {config, applicationUrls} from './config.js';
import {newReference, readPending, savePending, clearPending} from './device.js';
import {normalisePhone, validateSubmission, residences} from './contract.js';
import {fetchJSON} from './http.js';

const get = (id) => document.getElementById(id);
const form = get('resident-form');
const panels = [...form.querySelectorAll('[data-step]')];
const rails = [...document.querySelectorAll('[data-rail]')];
const submit = get('continue'), back = get('back');
const field = (name) => form.elements.namedItem(name);
const answer = (name) => String(field(name)?.value || '').trim();
let step = 1, busy = false, previousReturn = '';
let submissionId;

function showError(message = '') {
  get('form-error').textContent = message;
  get('form-error').hidden = !message;
}
function enableSection(section, enabled) {
  section.hidden = !enabled;
  section.disabled = !enabled;
}
function showStep(next, moveFocus = true) {
  step = next;
  showError();
  panels.forEach((p, i) => enableSection(p, i === step - 1));
  const comingBack = answer('returning') === 'yes';
  enableSection(get('reservation-fields'), step === 3 && comingBack);
  enableSection(get('leaving-fields'), step === 3 && !comingBack);
  rails.forEach((li, i) => {
    li.classList.toggle('done', i < step - 1);
    if (i === step - 1) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
  back.hidden = step === 1;
  submit.textContent = step === 3 ? 'Submit response' : 'Continue';
  get('step-label').textContent = 'Step ' + step + ' of 3';
  get('progress-fill').style.width = (100 * step / 3) + '%';
  if (moveFocus) {
    const title = [...panels[step - 1].querySelectorAll('.question-title')].find(el => !el.closest('[hidden]'));
    title?.focus();
    form.scrollIntoView({block: 'nearest'});
  }
}
function setDetailRequirement() {
  const other = answer('reason') === 'Other';
  field('reasonDetail').required = other;
  get('detail-label').textContent = other ? 'Please tell us why' : 'Anything to add? (optional)';
  field('reasonDetail').placeholder = other ? 'Tell us your main reason for leaving.' : 'Share a little more if you’d like.';
}
form.addEventListener('change', (event) => {
  if (event.target.name === 'returning' && answer('returning') !== previousReturn) {
    previousReturn = answer('returning');
    form.querySelectorAll('[name="reservation"]').forEach(el => { el.checked = false; });
    field('reason').value = '';
    field('reasonDetail').value = '';
    setDetailRequirement();
  }
  if (event.target.name === 'reason') setDetailRequirement();
  if (event.target.name === 'residence') switchResidence(answer('residence'));
});
form.addEventListener('input', e => {
  e.target.setCustomValidity?.('');
  showError();
});
function validStep() {
  for (const el of panels[step - 1].querySelectorAll('input, select, textarea')) {
    if (el.matches(':disabled')) continue;
    el.setCustomValidity('');
    const value = el.value.trim();
    if (el.required && !value && ['text','textarea'].includes(el.type)) el.setCustomValidity('Please fill in this field.');
    if (el.name === 'phone' && value && !normalisePhone(value)) el.setCustomValidity('Enter a 10-digit South African number, or include your international country code.');
    if (el.name === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) el.setCustomValidity('Enter a complete email address, for example you@example.com.');
    if (!el.checkValidity()) {
      el.reportValidity();
      if (el.type === 'radio') showError('Choose one of the options to continue.');
      return false;
    }
  }
  return true;
}
function answers() {
  const returning = answer('returning');
  return {
    residence: answer('residence'), intakeYear: 2027,
    firstName: answer('firstName'), lastName: answer('lastName'), email: answer('email').toLowerCase(),
    phone: normalisePhone(answer('phone')), gender: answer('gender'), room: answer('room'), returning,
    reservation: returning === 'yes' ? answer('reservation') : 'not_applicable',
    reason: returning === 'no' ? answer('reason') : '', reasonDetail: returning === 'no' ? answer('reasonDetail') : ''
  };
}
const handoffKey = 'rezflow-2027-residence-switch';
const draftFields = ['firstName','lastName','email','phone','gender','room','returning','reservation','reason','reasonDetail'];
let switching = false;

function takeDraft() {
  try {
    const raw = sessionStorage.getItem(handoffKey);
    sessionStorage.removeItem(handoffKey);
    const draft = JSON.parse(raw);
    return draft?.target === config.hostResidence && draft.expires > Date.now() ? draft : null;
  } catch { return null; }
}

function switchResidence(target, carryAnswers = true) {
  if (busy || switching || !Object.hasOwn(residences, target) || target === config.hostResidence) return;
  if (readPending(config.hostResidence)) {
    field('residence').value = config.hostResidence;
    showError('Retry the current residence response to confirm its status before switching residences.');
    return;
  }
  const values = Object.fromEntries(draftFields.map(name => [name, field(name).value]));
  if (carryAnswers) {
    try {
      sessionStorage.setItem(handoffKey, JSON.stringify({target, submissionId, expires:Date.now() + 90_000, fields:values}));
    } catch {
      field('residence').value = config.hostResidence;
      showError('This browser couldn’t transfer your answers. You can stay here or open the other form with a fresh start.');
      const link = get('switch-fresh');
      link.textContent = 'Open ' + residences[target] + ' with a blank form';
      link.hidden = false;
      link.onclick = () => switchResidence(target, false);
      return;
    }
  }
  switching = true;
  get('switch-fresh').hidden = true;
  field('residence').disabled = true;
  submit.disabled = back.disabled = true;
  get('switch-status').textContent = 'Opening ' + residences[target] + '…';
  document.body.classList.add('switching-residence');
  const destination = new URL('../../' + target + '/students/', import.meta.url);
  const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 120;
  window.setTimeout(() => window.location.replace(destination.href), delay);
}

function updateResidence() {
  const selected = residences[answer('residence')] || residences[config.hostResidence];
  document.querySelectorAll('[data-selected-residence]').forEach(el => { el.textContent = selected; });
}
function showReceipt(receipt, firstName = '') {
  form.reset();
  form.hidden = true;
  get('complete').hidden = false;
  get('thanks-heading').textContent = 'Thank you, ' + firstName + '!';
  get('receipt-description').textContent = 'Your feedback has been recorded successfully.';
  const place = residences[receipt.residence];
  const needsApplication = Boolean(place && receipt.reservation === 'not_applied');
  const note = get('outcome-note');
  note.textContent = needsApplication ? 'Your next step is to apply for a 2027 reservation at ' + place + '.'
    : firstName && receipt.reservation === 'applied' ? 'We’ve noted that you plan to return and have already applied for your room.'
    : firstName ? 'Thank you for sharing your plans with the residence team.' : 'If your plans change, please contact residence management.';
  const link = get('apply-link');
  link.hidden = !needsApplication;
  if (needsApplication) link.href = applicationUrls[receipt.residence];
  else link.removeAttribute('href');
  rails.forEach(li => { li.removeAttribute('aria-current'); li.classList.add('done'); });
  get('thanks-heading').focus();
  get('complete').scrollIntoView({block: 'nearest'});
}
back.addEventListener('click', () => { if (!busy && step > 1) showStep(step - 1); });
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || switching || !validStep()) return;
  if (step < 3) { showStep(step + 1); return; }
  busy = true;
  const payload = answers();
  showError();
  submit.disabled = back.disabled = true;
  panels[step - 1].disabled = true;
  submit.textContent = 'Saving…';
  form.setAttribute('aria-busy','true');
  try {
    const validated = validateSubmission({...payload, submissionId});
    if (!validated.ok) { showError(validated.error); return; }
    savePending(config.hostResidence, {submissionId, fields:payload});
    const receipt = await fetchJSON(config.submitUrl, {
      method: 'POST', headers: {'Content-Type':'application/json','Accept':'application/json'}, body: JSON.stringify(validated.row)
    });
    if (receipt?.ok !== true || receipt.submissionId !== submissionId) throw new Error('Receipt not confirmed.');
    const saved = {residence:payload.residence, reservation:payload.reservation};
    clearPending(config.hostResidence);
    showReceipt(saved, payload.firstName);
  } catch (error) {
    if (error.status === 409) {
      showError('This response reference has a different saved record. Ask residence management to check the record before continuing.');
      return;
    }
    showError(error.status === 400 ? 'The form could not be accepted. Use Back to check your answers and try again.' : 'We couldn’t confirm that your response was saved. Your answers are still here. Check your connection and tap Submit response again.');
  } finally {
    busy = false;
    panels[step - 1].disabled = false;
    submit.disabled = back.disabled = false;
    submit.textContent = 'Submit response';
    form.removeAttribute('aria-busy');
  }
});
function startQuestionnaire(draft, focus) {
  submissionId = draft?.submissionId || newReference();
  form.reset();
  previousReturn = '';
  for (const input of form.querySelectorAll('input,select,textarea')) input.setCustomValidity('');
  field('residence').value = config.hostResidence;
  if (draft) {
    for (const name of draftFields) {
      if (typeof draft.fields?.[name] === 'string') field(name).value = draft.fields[name];
    }
    previousReturn = answer('returning');
  }
  setDetailRequirement();
  updateResidence();
  get('complete').hidden = true;
  get('thanks-heading').textContent = '';
  get('outcome-note').textContent = '';
  get('apply-link').removeAttribute('href');
  get('apply-link').hidden = true;
  get('switch-fresh').hidden = true;
  get('switch-status').textContent = '';
  form.hidden = false;
  showStep(draft?.retry ? 3 : 1, focus);
  if (draft?.retry) showError('Your previous save is awaiting confirmation. Retry this response before capturing another.');
}
get('capture-another').addEventListener('click', () => startQuestionnaire(null, true));
const handoff = takeDraft();
const pending = readPending(config.hostResidence);
startQuestionnaire(pending ? {...pending, retry:true} : handoff, false);
if (handoff && !pending) get('switch-status').textContent = 'Switched to ' + residences[config.hostResidence] + '. Your answers are here.';
