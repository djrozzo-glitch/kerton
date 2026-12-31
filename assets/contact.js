(() => {
  const id = 'G-FKY0PTZJH2';
  const key = 'kerton-consent';
  const disabled = 'ga-disable-' + id;
  const banner = document.getElementById('cookie');
  const production = location.hostname === 'kertonelektra.nl' || location.hostname === 'www.kertonelektra.nl';
  const valid = value => ['analytics', 'granted', 'denied'].includes(value);
  let choice, internal = false, started = false;
  const enabled = value => production && !internal && (value === 'analytics' || value === 'granted');

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = gtag;

  function consent(value) {
    const ads = value === 'granted' ? 'granted' : 'denied';
    return {
      analytics_storage: value === 'analytics' ? 'granted' : ads,
      ad_storage: ads, ad_user_data: ads, ad_personalization: ads
    };
  }
  gtag('consent', 'default', consent('denied'));
  gtag('set', 'ads_data_redaction', true);

  function apply(value) {
    choice = valid(value) ? value : null;
    banner.hidden = !!choice;
    window[disabled] = !enabled(choice);
    if (choice || started) gtag('consent', 'update', consent(window[disabled] ? null : choice));
    if (started || window[disabled]) return;
    started = true;
    gtag('js', new Date());
    gtag('config', id);
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(script);
  }

  function sync() {
    let stored;
    try {
      internal = localStorage.getItem('kerton-internal') === '1';
      stored = localStorage.getItem(key);
    } catch {
      // Storage unavailable. Keep an explicit choice for this page only.
      stored = choice;
    }
    if (stored !== choice || window[disabled] !== !enabled(stored)) apply(stored);
  }
  sync();
  window.addEventListener('storage', event => {
    if ([key, 'kerton-internal', null].includes(event.key)) sync();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) sync(); });

  function save(value) {
    try { localStorage.setItem(key, value); } catch {}
    apply(value);
  }
  document.getElementById('ck-no').onclick = () => save('denied');
  document.getElementById('ck-stats').onclick = () => save('analytics');
  document.getElementById('ck-yes').onclick = () => save('granted');
  document.getElementById('ck-open').onclick = () => {
    banner.hidden = false;
    document.getElementById('ck-no').focus();
  };

  // Before the first choice, keep only the public campaign labels on internal
  // navigation. Never decorate outbound links or copy click IDs or free text.
  function carryCampaign(link) {
    if (choice || internal || link.origin !== location.origin ||
        link.pathname === location.pathname || !link.pathname.endsWith('/') || link.search) return;
    const source = new URLSearchParams(location.search);
    if (source.get('utm_source') !== 'google' || source.get('utm_medium') !== 'cpc' ||
        source.get('utm_campaign') !== 'kerton_search') return;
    const url = new URL(link.href);
    for (const name of ['utm_source', 'utm_medium', 'utm_campaign']) {
      url.searchParams.set(name, source.get(name));
    }
    for (const name of ['utm_id', 'utm_content']) {
      const field = source.get(name);
      if (/^[0-9]{1,16}$/.test(field)) url.searchParams.set(name, field);
    }
    const original = link.getAttribute('href');
    link.href = url.href;
    setTimeout(() => link.setAttribute('href', original), 0);
  }

  const areas = {
    header: 'header', '.callbar': 'sticky_bar', '.hero': 'hero',
    '.services': 'services', '.spoed': 'spoed', '.check': 'check',
    '.steps': 'steps', '.price': 'price', '.faq': 'faq',
    '.contact': 'contact', footer: 'footer', main: 'content'
  };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    if (!choice) return carryCampaign(link);
    if (!started || window[disabled]) return;
    let name;
    if (link.protocol === 'tel:') name = 'click_call';
    else if (link.hostname === 'wa.me') name = 'click_whatsapp';
    else return;
    const area = Object.keys(areas).find(selector => link.closest(selector));
    gtag('event', name, {
      send_to: id, transport_type: 'beacon',
      link_location: areas[area] || 'other',
      service_type: link.closest('[data-service]')?.dataset.service || 'other',
      page_language: document.getElementById('app')?.dataset.lang || document.documentElement.lang
    });
  }, true);

  const actions = document.querySelector('.hero .ctas');
  const header = document.querySelector('header');
  if (actions && header && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('hero-in-view', entry.intersectionRatio >= 0.99);
    }, { rootMargin: '-' + header.offsetHeight + 'px 0px 0px', threshold: [0, 0.99] });
    observer.observe(actions);
  }
})();
