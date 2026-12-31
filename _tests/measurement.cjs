// Run with node --test _tests/measurement.cjs. No requests or live contacts.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(__dirname + '/../assets/contact.js', 'utf8');
const origin = 'https://kertonelektra.nl';
const campaign = '?utm_source=google&utm_medium=cpc&utm_campaign=kerton_search&utm_id=24465116321&utm_content=834918567775';
const page = origin + '/spoed-elektricien/' + campaign + '&gclid=test&gbraid=test&email=private';

function setup(url = page, storage = {}) {
  const elements = {}, handlers = {}, scripts = [];
  const on = (name, fn) => { handlers[name] = fn; };
  const ctx = vm.createContext({
    URL, URLSearchParams, location: new URL(url),
    addEventListener: on, setTimeout: fn => { handlers.restore = fn; },
    document: {
      getElementById: name => elements[name] ||= {dataset: {lang: 'nl'}, focus() {}},
      head: {appendChild: script => scripts.push(script.src)},
      createElement: () => ({}), addEventListener: on, querySelector: () => null
    },
    localStorage: {
      getItem: key => storage[key] ?? null,
      setItem: (key, value) => { storage[key] = value; }
    }
  });
  ctx.window = ctx;
  vm.runInContext(source, ctx);
  function click(href) {
    const link = new URL(href, url);
    link.getAttribute = () => link.href;
    link.setAttribute = (_, value) => { link.href = value; };
    link.closest = sel => ['a[href]', '.hero'].includes(sel) ? link : null;
    handlers.click({target: link});
    return link;
  }
  return {
    ctx, scripts, handlers, elements, click,
    choose: value => elements['ck-' + value].onclick(),
    commands: key => ctx.dataLayer.filter(args => args[0] === key)
  };
}

test('no tracking before choice, when refused, on previews or for the owner', () => {
  for (const t of [setup(), setup(page, {'kerton-consent':'denied'}),
    setup(page, {'kerton-internal':'1','kerton-consent':'granted'}),
    setup('http://localhost:8000/', {'kerton-consent':'analytics'})]) {
    t.click('tel:+31000000000');
    t.click('https://wa.me/000');
    assert.equal(t.commands('event').length, 0);
    assert.equal(t.scripts.length, 0);
  }
});

test('one config, two channels, consent change and withdrawal', () => {
  const t = setup();
  t.choose('stats');
  assert.equal(t.commands('consent').at(-1)[2].ad_storage, 'denied');
  assert.equal(t.commands('consent').at(-1)[2].analytics_storage, 'granted');
  t.click('tel:+31000000000');
  t.choose('yes');
  assert.equal(t.commands('consent').at(-1)[2].ad_storage, 'granted');
  t.click('https://wa.me/000');
  t.choose('no');
  t.click('https://wa.me/000');
  assert.equal(t.scripts.length, 1);
  assert.equal(t.commands('config').length, 1);
  assert.deepEqual(Array.from(t.commands('event'), e => e[1]), ['click_call','click_whatsapp']);
});

test('campaign continuity while undecided, no click IDs, no outbound decoration', () => {
  const t = setup();
  const link = t.click('/en/emergency-electrician/#top');
  assert.equal(link.href, origin + '/en/emergency-electrician/' + campaign + '#top');
  t.handlers.restore();
  assert.equal(link.search, '');
  for (const url of ['https://wa.me/123', 'tel:+31000000000', 'https://example.org/', origin + '/other/?utm_source=other']) {
    assert.equal(t.click(url).href, url);
  }
  for (const choice of ['no','stats','yes']) {
    t.choose(choice);
    assert.equal(t.click('/en/').search, '');
  }
});

test('a change in another tab or returning from history updates consent', () => {
  const storage = {'kerton-consent':'analytics'};
  const t = setup(page, storage);
  storage['kerton-internal'] = '1';
  t.handlers.storage({key:'kerton-internal'});
  t.click('tel:+31000000000');
  delete storage['kerton-internal'];
  delete storage['kerton-consent'];
  t.handlers.pageshow({persisted:true});
  assert.equal(t.elements.cookie.hidden, false);
  t.click('tel:+31000000000');
  assert.equal(t.commands('event').length, 0);
  t.choose('stats');
  t.click('tel:+31000000000');
  assert.equal(t.commands('event').length, 1);
  assert.equal(t.scripts.length, 1);
});
