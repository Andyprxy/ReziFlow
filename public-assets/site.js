(() => {
  const button = document.querySelector('.menu-toggle');
  const menu = document.getElementById('mobile-nav');
  const compact = matchMedia('(max-width: 920px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let closeTimer;
  function closeMenu(restoreFocus = false, immediate = false) {
    clearTimeout(closeTimer);
    if (!menu || menu.hidden) return;
    button.setAttribute('aria-expanded','false');
    button.textContent = 'Menu';
    menu.inert = true;
    menu.classList.remove('opening');
    if (restoreFocus) button.focus();
    if (immediate || reduce.matches) {
      menu.hidden = true;
    } else {
      menu.classList.add('closing-menu');
      closeTimer = setTimeout(() => { menu.hidden = true; },180);
    }
  }
  if (button && menu) {
    button.hidden = false;
    button.addEventListener('click',() => {
      if (button.getAttribute('aria-expanded') === 'true') return closeMenu(true);
      clearTimeout(closeTimer);
      menu.hidden = false;
      menu.inert = false;
      menu.classList.remove('closing-menu');
      menu.classList.add('opening');
      button.setAttribute('aria-expanded','true');
      button.textContent = 'Close';
      menu.querySelector('a').focus();
    });
    document.addEventListener('keydown',event => {
      if (event.key === 'Escape' && !menu.hidden) closeMenu(true);
    });
    document.addEventListener('focusin',event => {
      if (!menu.hidden && !event.target.closest('.site-head')) closeMenu(false,true);
    });
    document.addEventListener('click',event => {
      if (!menu.hidden && !event.target.closest('.site-head')) closeMenu();
    });
    compact.addEventListener('change',() => { if (!compact.matches) closeMenu(false,true); });
    window.addEventListener('pagehide',() => closeMenu(false,true));
    window.addEventListener('pageshow',() => closeMenu(false,true));
  }
  if ('IntersectionObserver' in window && !reduce.matches) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('seen');
        observer.unobserve(entry.target);
      });
    },{threshold:.1});
    for (const element of document.querySelectorAll('.signature,.section-head,.product-figure,.closing .wrap')) {
      if (!element.classList.contains('signature')) element.classList.add('rf-reveal');
      observer.observe(element);
    }
  }
})();
