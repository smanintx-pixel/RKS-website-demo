/* Rho Kappa Sigma demo site: menus, motion, slideshow, lightbox, small page logic */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }

  /* ---- tiny renderer for the two interactive pages (contact, donate) ---- */
  function lookup(path, scope) {
    var parts = path.trim().split('.'), v = scope;
    for (var i = 0; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  function fill(str, scope) {
    return str.replace(/\{\{([^}]+)\}\}/g, function (_, p) { var v = lookup(p, scope); return v == null || typeof v === 'function' ? '' : v; });
  }
  function build(node, scope, out) {
    if (node.nodeType === 3) { out.appendChild(doc.createTextNode(fill(node.nodeValue, scope))); return; }
    if (node.nodeType !== 1) return;
    var tag = node.tagName.toLowerCase(), i, kids = node.childNodes;
    if (tag === 'sc-for') {
      var list = lookup((node.getAttribute('list') || '').replace(/[{}]/g, ''), scope) || [];
      var as = node.getAttribute('as') || 'item';
      list.forEach(function (item) {
        var s = Object.create(scope); s[as] = item;
        for (var k = 0; k < kids.length; k++) build(kids[k], s, out);
      });
      return;
    }
    if (tag === 'sc-if') {
      if (lookup((node.getAttribute('value') || '').replace(/[{}]/g, ''), scope)) for (i = 0; i < kids.length; i++) build(kids[i], scope, out);
      return;
    }
    var el = node.cloneNode(false);
    for (i = 0; i < node.attributes.length; i++) {
      var a = node.attributes[i];
      if (a.name === 'data-on-click') {
        var fn = lookup(a.value.replace(/[{}]/g, ''), scope);
        el.removeAttribute(a.name);
        if (typeof fn === 'function') el.addEventListener('click', fn);
      } else if (a.value.indexOf('{{') > -1) el.setAttribute(a.name, fill(a.value, scope));
    }
    for (i = 0; i < kids.length; i++) build(kids[i], scope, el);
    out.appendChild(el);
  }
  window.DCLogic = function (props) { this.props = props || {}; this.state = {}; };
  window.DCLogic.prototype.setState = function (s) { for (var k in s) this.state[k] = s[k]; if (this.__render) this.__render(); };
  function mountComponent() {
    var mounts = $$('.dc-mount');
    if (!mounts.length || typeof window.RKSComponent !== 'function') return;
    var c = new window.RKSComponent({});
    c.__render = function () {
      var vals = c.renderVals();
      mounts.forEach(function (m) {
        var keep = $$('input,textarea,select', m).map(function (f) { return f.type === 'checkbox' || f.type === 'radio' ? f.checked : f.value; });
        var tpl = doc.getElementById(m.getAttribute('data-tpl'));
        var frag = doc.createDocumentFragment();
        var kids = tpl.content.childNodes;
        for (var i = 0; i < kids.length; i++) build(kids[i], vals, frag);
        m.textContent = '';
        m.appendChild(frag);
        var now = $$('input,textarea,select', m);
        if (now.length === keep.length) now.forEach(function (f, i) { if (f.type === 'checkbox' || f.type === 'radio') f.checked = keep[i]; else f.value = keep[i]; });
      });
    };
    c.__render();
  }

  /* ---- header: phone menu and dropdowns ---- */
  function header() {
    var nav = $('.site-nav'), tog = $('.nav-toggle');
    var bars = '<path d="M4 7h16M4 12h16M4 17h16"/>', cross = '<path d="M6 6l12 12M18 6L6 18"/>';
    function setMenu(open) {
      var head = $('.site-header');
      if (open && head) root.style.setProperty('--navtop', Math.max(0, Math.round(head.getBoundingClientRect().bottom)) + 'px');
      nav.classList.toggle('open', open);
      doc.body.classList.toggle('nav-open', open);
      tog.setAttribute('aria-expanded', open ? 'true' : 'false');
      tog.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      var svg = $('svg', tog); if (svg) svg.innerHTML = open ? cross : bars;
    }
    if (tog && nav) {
      tog.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
      doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); tog.focus(); } });
      window.addEventListener('resize', function () { if (window.innerWidth > 960 && nav.classList.contains('open')) setMenu(false); });
    }
    var dds = $$('.dd');
    function closeAll(except) { dds.forEach(function (d) { if (d !== except) { d.classList.remove('open'); $('.dd-btn', d).setAttribute('aria-expanded', 'false'); } }); }
    dds.forEach(function (d) {
      var b = $('.dd-btn', d);
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        var open = d.classList.toggle('open');
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
        closeAll(d);
      });
    });
    doc.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('.dd')) closeAll(); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });
  }

  /* ---- announcement banner ---- */
  function banner() {
    var ann = $('.ann'); if (!ann) return;
    var track = $('.ann-track', ann), btn = $('.ann-pause', ann);
    var run = doc.createElement('div'); run.className = 'ann-run';
    while (track.firstChild) run.appendChild(track.firstChild);
    var dot = doc.createElement('span');
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = 'width:6px;height:6px;border-radius:50%;background:#FFFFFF;flex:0 0 auto';
    run.appendChild(dot);
    track.style.gap = '0';
    track.appendChild(run);
    if (!reduce) {
      var copy = run.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      $$('a', copy).forEach(function (a) { a.tabIndex = -1; });
      track.appendChild(copy);
    }
    var play = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M7 4l13 8-13 8z"/></svg>';
    var pause = btn ? btn.innerHTML : '';
    if (btn) {
      if (reduce) { btn.hidden = true; return; }
      btn.addEventListener('click', function () {
        var p = ann.classList.toggle('paused');
        btn.innerHTML = p ? play : pause;
        btn.setAttribute('aria-label', p ? 'Play announcements' : 'Pause announcements');
      });
    }
    ann.addEventListener('focusin', function () { ann.classList.add('paused'); if (btn) { btn.innerHTML = play; btn.setAttribute('aria-label', 'Play announcements'); } });
  }

  /* ---- reveal on scroll, count-up ---- */
  function motion() {
    var items = $$('.rv');
    function count(el) {
      if (el.__done) return; el.__done = true;
      var raw = el.getAttribute('data-count'), m = raw.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/);
      if (!m || reduce) return;
      var target = parseFloat(m[2].replace(/,/g, '')), comma = m[2].indexOf(',') > -1, t0 = null, dur = 1100;
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / dur), v = Math.round(target * (1 - Math.pow(1 - p, 3)));
        el.textContent = m[1] + (comma ? v.toLocaleString('en-US') : v) + m[3];
        if (p < 1) requestAnimationFrame(step); else el.textContent = raw;
      }
      requestAnimationFrame(step);
    }
    var counters = $$('[data-count]');
    if (!('IntersectionObserver' in window)) { items.forEach(function (i) { i.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    items.forEach(function (i) { io.observe(i); });
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { count(e.target); co.unobserve(e.target); } });
    }, { threshold: 0.6 });
    counters.forEach(function (c) { co.observe(c); });
  }

  /* ---- home slideshow ---- */
  function slideshow() {
    var box = $('[data-slides]'); if (!box) return;
    var photos; try { photos = JSON.parse(box.getAttribute('data-slides')); } catch (e) { return; }
    var tiles = $$('.slide', box), n = photos.length, idx = 0, timer = null, playing = !reduce;
    var cap = $('[data-slide-caption]'), dotsBox = $('[data-slide-dots]'), pauseBtn = $('[data-slide-pause]');
    var dots = [];
    if (dotsBox) {
      dotsBox.textContent = '';
      for (var i = 0; i < n; i++) { var s = doc.createElement('span'); s.style.cssText = 'height:10px;border-radius:999px;transition:width .3s ease,background .3s ease'; dotsBox.appendChild(s); dots.push(s); }
    }
    function paint() {
      tiles.forEach(function (t, k) {
        var p = photos[(idx + k - 1 + n) % n];
        t.style.backgroundImage = "url('" + p.src + "')";
        if (k === 1) { t.setAttribute('role', 'img'); t.setAttribute('aria-label', p.alt); t.removeAttribute('aria-hidden'); }
      });
      if (cap) cap.textContent = photos[idx].alt;
      dots.forEach(function (d, k) { d.style.width = k === idx ? '22px' : '10px'; d.style.background = k === idx ? '#164f90' : '#c8c9c7'; });
    }
    function go(d) {
      if (reduce) { idx = (idx + d + n) % n; paint(); return; }
      tiles.forEach(function (t) { t.classList.add('out'); });
      setTimeout(function () { idx = (idx + d + n) % n; paint(); tiles.forEach(function (t) { t.classList.remove('out'); }); }, 300);
    }
    function start() { stop(); if (playing) timer = setInterval(function () { go(1); }, 4500); }
    function stop() { if (timer) clearInterval(timer); timer = null; }
    var prev = $('[aria-label="Previous photo"]', box), next = $('[aria-label="Next photo"]', box);
    if (prev) prev.addEventListener('click', function () { go(-1); start(); });
    if (next) next.addEventListener('click', function () { go(1); start(); });
    if (pauseBtn) {
      var label = pauseBtn.lastChild;
      var icons = { pause: '<rect x="5" y="4" width="5" height="16"/><rect x="14" y="4" width="5" height="16"/>', play: '<path d="M7 4l13 8-13 8z"/>' };
      function sync() {
        var svg = $('svg', pauseBtn); if (svg) svg.innerHTML = playing ? icons.pause : icons.play;
        if (label && label.nodeType === 3) label.nodeValue = playing ? 'Pause' : 'Play';
        pauseBtn.setAttribute('aria-label', playing ? 'Pause slideshow' : 'Play slideshow');
      }
      pauseBtn.addEventListener('click', function () { playing = !playing; sync(); start(); });
      sync();
    }
    paint(); start();
  }

  /* ---- gallery lightbox ---- */
  function lightbox() {
    var items = $$('.gal-item'); if (!items.length) return;
    var lb = null, i = 0, last = null;
    function show(k) {
      i = (k + items.length) % items.length;
      $('img', lb).src = items[i].getAttribute('data-full') || items[i].src;
      $('img', lb).alt = items[i].alt || items[i].getAttribute('aria-label') || '';
      $('p', lb).textContent = $('img', lb).alt;
    }
    function close() { if (lb) { lb.remove(); lb = null; doc.body.style.overflow = ''; if (last) last.focus(); } }
    function open(k) {
      last = doc.activeElement;
      lb = doc.createElement('div'); lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Photo viewer');
      lb.innerHTML = '<button class="lb-x" aria-label="Close">×</button><button class="lb-p" aria-label="Previous photo">‹</button><img alt=""><p></p><button class="lb-n" aria-label="Next photo">›</button>';
      doc.body.appendChild(lb); doc.body.style.overflow = 'hidden';
      $('.lb-x', lb).addEventListener('click', close);
      $('.lb-p', lb).addEventListener('click', function () { show(i - 1); });
      $('.lb-n', lb).addEventListener('click', function () { show(i + 1); });
      lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
      show(k); $('.lb-x', lb).focus();
    }
    items.forEach(function (el, k) {
      el.tabIndex = 0; el.setAttribute('role', 'button');
      el.addEventListener('click', function () { open(k); });
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(k); } });
    });
    doc.addEventListener('keydown', function (e) {
      if (!lb) return;
      if (e.key === 'Escape') close(); else if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'ArrowRight') show(i + 1);
    });
  }

  /* ---- business directory: search and category filter ---- */
  function directory() {
    var tools = $('.dir-tools'); if (!tools) return;
    var cards = $$('article[data-cat]'), input = $('input', tools), chips = $$('.chip', tools), status = $('[data-dir-count]'), cat = '';
    function apply() {
      var q = (input.value || '').trim().toLowerCase(), shown = 0;
      cards.forEach(function (c) {
        var ok = (!cat || c.getAttribute('data-cat') === cat) && (!q || c.textContent.toLowerCase().indexOf(q) > -1);
        c.hidden = !ok; if (ok) shown++;
      });
      $$('[data-group]').forEach(function (g) { g.hidden = !$$('article[data-cat]', g).some(function (c) { return !c.hidden; }); });
      if (status) status.textContent = shown + (shown === 1 ? ' business' : ' businesses') + (cat ? ' in ' + cat : '') + (q ? ' matching “' + input.value.trim() + '”' : '');
    }
    input.addEventListener('input', apply);
    chips.forEach(function (ch) {
      ch.addEventListener('click', function () {
        cat = ch.getAttribute('data-cat') || '';
        chips.forEach(function (o) { o.setAttribute('aria-pressed', o === ch ? 'true' : 'false'); });
        apply();
      });
    });
    apply();
  }

  /* ---- member sign-in walk-through ---- */
  function signin() {
    var a = $('[data-signin="ask"]'), b = $('[data-signin="sent"]'); if (!a || !b) return;
    var email = $('input', a), go = $('[data-signin-go]', a), back = $('[data-signin-back]', b), shown = $('[data-signin-email]', b);
    b.hidden = true;
    go.addEventListener('click', function (e) {
      e.preventDefault();
      if (shown && email && email.value.trim()) shown.textContent = email.value.trim();
      a.hidden = true; b.hidden = false;
      var h = $('h2', b); if (h) { h.tabIndex = -1; h.focus(); }
    });
    if (back) back.addEventListener('click', function (e) { e.preventDefault(); b.hidden = true; a.hidden = false; if (email) email.focus(); });
  }


  /* ---- chapter app: join a committee ---- */
  function committees() {
    var banner = $('[data-join-banner]'); if (!banner) return;
    var title = $('[data-join-title]', banner), undo = $('[data-join-undo]', banner), mine = $$('[data-my-count]'), last = null;
    function bump(el, d) { if (!el) return; el.textContent = el.textContent.replace(/(\d+)/, function (n) { return String(parseInt(n, 10) + d); }); }
    function setJoined(btn, on) {
      var card = btn.closest('article'), count = card && $('[data-join-count]', card);
      btn.__joined = on;
      btn.textContent = on ? 'Joined ✓' : 'Join';
      btn.style.background = on ? '#FFFFFF' : '#164f90';
      btn.style.color = on ? '#164f90' : '#FFFFFF';
      btn.style.boxShadow = on ? 'inset 0 0 0 1.5px #164f90' : 'none';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      bump(count, on ? 1 : -1); mine.forEach(function (m) { bump(m, on ? 1 : -1); });
    }
    $$('[data-join]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.__joined) return;
        setJoined(btn, true); last = btn;
        title.textContent = 'Success! You’ve joined the ' + btn.getAttribute('data-join') + ' Committee.';
        banner.hidden = false;
        banner.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
        banner.focus({ preventScroll: true });
      });
    });
    if (undo) undo.addEventListener('click', function () {
      if (last) { setJoined(last, false); last.focus(); last = null; }
      banner.hidden = true;
    });
  }

  function init() { mountComponent(); header(); banner(); motion(); slideshow(); lightbox(); directory(); signin(); committees(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
