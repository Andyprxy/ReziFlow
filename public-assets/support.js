(() => {
  const form = document.getElementById('sp-enquiry');
  if (!form) return;

  const status = document.getElementById('sp-mail-status');
  const manual = document.getElementById('sp-manual');
  const copy = document.getElementById('sp-draft-copy');
  const open = document.getElementById('sp-open-draft');
  form.addEventListener('input', () => {
    manual.hidden = true;
    status.textContent = '';
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const read = name => String(data.get(name) || '').trim();
    const organisation = read('organisation');
    const subject = 'RezFlow enquiry – ' + read('topic');
    const body = [
      'Hello RezFlow,',
      'I’m ' + read('name') + ' from ' + organisation + '.',
      'I’m interested in ' + read('topic').toLowerCase() + '.',
      read('message'),
      'Regards,\n' + read('name')
    ].filter(Boolean).join('\n\n');
    copy.value = 'To: admin@rezflow.co.za\nSubject: ' + subject + '\n\n' + body;
    manual.hidden = false;
    status.textContent = 'Your draft is ready. Open it in your email app to review and send, or copy the text below.';
    open.href = 'mailto:admin@rezflow.co.za?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });
  form.hidden = false;
})();
