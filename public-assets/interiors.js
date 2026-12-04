(() => {
  if (!('IntersectionObserver' in window)) return;

  const nav = document.querySelector('.ip-method-nav');
  if (nav) {
    const links = [...nav.querySelectorAll('a[href^="#step-"]')];
    const stages = links.map(link => document.getElementById(link.hash.slice(1)));
    const activate = current => {
      stages.forEach((stage, index) => {
        stage.classList.toggle('is-current', stage === current);
        if (stage === current) links[index].setAttribute('aria-current', 'location');
        else links[index].removeAttribute('aria-current');
      });
    };
    const update = () => {
      const focusLine = Math.max(110, innerHeight * 0.36);
      const current = stages.filter(stage => stage.getBoundingClientRect().top <= focusLine).pop() || stages[0];
      activate(current);
    };
    const observer = new IntersectionObserver(update, { rootMargin: '-35% 0px -60% 0px' });
    stages.forEach(stage => observer.observe(stage));
    window.addEventListener('pageshow', update);
    update();
  }

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('ip-in-view');
          observer.unobserve(entry.target);
        }
      });
    });
    document.querySelectorAll('.ip-model, .ip-cap-figure').forEach(figure => observer.observe(figure));
  }
})();
