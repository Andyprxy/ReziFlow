(() => {
  const route = document.querySelector('.rf-route');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (route && !reducedMotion.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        route.setAttribute('data-trace', '');
        observer.disconnect();
      }
    }, {threshold: 0.35});
    observer.observe(route);
  }

  const scene = document.querySelector('[data-rf-sequence]');
  if (!scene) return;

  const stages = [
    ['Fault reported', 'Captured in the resident portal'],
    ['In the maintenance queue', 'Room and fault available together'],
    ['Repair recorded', 'Resolution note added'],
    ['Resolved', 'Available in repair history']
  ];
  const steps = Array.from(scene.querySelectorAll('[data-rf-step]'));
  const play = scene.querySelector('[data-rf-play]');
  const playLabel = scene.querySelector('[data-rf-play-label]');
  const stamp = scene.querySelector('[data-rf-short]');
  const status = scene.querySelector('[data-rf-status]');
  const note = scene.querySelector('[data-rf-note]');
  const announcement = document.createElement('span');
  announcement.className = 'rf-story-sr';
  announcement.setAttribute('role', 'status');
  scene.append(announcement);
  let index = 0;
  let timer = null;

  const buttons = steps.map((step, position) => {
    const heading = step.querySelector('h3');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'rf-step-button';
    button.textContent = heading.textContent;
    heading.replaceChildren(button);
    button.addEventListener('click', () => {
      pause();
      show(position);
    });
    return button;
  });

  function updatePlayer() {
    const playing = timer !== null;
    play.toggleAttribute('data-playing', playing);
    if (playing) {
      playLabel.textContent = 'Pause sequence';
    } else if (index === stages.length - 1) {
      playLabel.textContent = 'Replay sequence';
    } else {
      playLabel.textContent = index ? 'Play from this step' : 'Play sequence';
    }
  }

  function pause() {
    window.clearTimeout(timer);
    timer = null;
    updatePlayer();
  }

  function show(position, announce = true) {
    index = position;
    const [state, detail] = stages[position];
    scene.dataset.stage = String(position);
    steps.forEach((step, number) => {
      const selected = number === position;
      step.toggleAttribute('data-current', selected);
      buttons[number].setAttribute('aria-pressed', String(selected));
    });
    stamp.textContent = '0' + (position + 1) + ' / 04';
    status.textContent = state;
    note.textContent = detail;
    if (announce) announcement.textContent = 'Step ' + (position + 1) + ' of 4. ' + state + '. ' + detail + '.';
    updatePlayer();
  }

  function advance() {
    show(index + 1);
    if (index === stages.length - 1) pause();
    else timer = window.setTimeout(advance, 3200);
  }

  play.addEventListener('click', () => {
    if (timer !== null) {
      pause();
      return;
    }
    if (index === stages.length - 1) show(0);
    timer = window.setTimeout(advance, 3200);
    updatePlayer();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  window.addEventListener('pagehide', pause);
  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(entries => {
      if (entries.every(entry => !entry.isIntersecting)) pause();
    });
    visibility.observe(scene);
  }
  show(0, false);
  play.hidden = false;
})();
