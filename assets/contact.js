(() => {
  // Keep the mobile shortcuts out of the way until the main actions scroll away.
  const actions = document.querySelector('.hero .ctas');
  const header = document.querySelector('header');
  if (actions && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('hero-in-view', entry.intersectionRatio >= 0.99);
    }, { rootMargin: '-' + header.offsetHeight + 'px 0px 0px', threshold: [0, 0.99] });
    observer.observe(actions);
  }

  const areas = {
    header: 'header', '.callbar': 'sticky_bar', '.hero': 'hero',
    '.services': 'services', '.spoed': 'spoed', '.check': 'check',
    '.steps': 'steps', '.price': 'price', '.faq': 'faq',
    '.contact': 'contact', footer: 'footer'
  };
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    let name;
    if (link.protocol === 'tel:') name = 'click_call';
    else if (link.hostname === 'wa.me') name = 'click_whatsapp';
    else return;

    const area = Object.keys(areas).find(selector => link.closest(selector));
    const params = {
      link_location: areas[area] || 'other',
      service_type: link.closest('[data-service]')?.dataset.service || 'other',
      page_language: document.documentElement.lang
    };
    gtag('event', name, { ...params, transport_type: 'beacon' });
    window.dataLayer.push({ event: name + '_gtm', ...params });
  });
})();
