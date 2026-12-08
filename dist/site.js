/* Rho Kappa Sigma demo site: menus, motion, slideshow, lightbox, small page logic */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  root.classList.add('js');
  var CHEV_L = '<svg class="i" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3L5 8l5 5"/></svg>';
  var CHEV_R = CHEV_L.replace('M10 3L5 8l5 5', 'M6 3l5 5-5 5');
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
    dot.style.cssText = 'width:6px;height:6px;border-radius:50%;background:var(--rks-white);flex:0 0 auto';
    run.appendChild(dot);
    track.style.gap = '0';
    track.appendChild(run);
    if (!reduce) {
      var copy = run.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      $$('a', copy).forEach(function (a) { a.tabIndex = -1; });
      track.appendChild(copy);
    }
    var play = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4l13 8-13 8z"/></svg>';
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
      dots.forEach(function (d, k) { d.style.width = k === idx ? '22px' : '10px'; d.style.background = k === idx ? 'var(--rks-blue)' : 'var(--rks-gray)'; });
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
      lb.innerHTML = '<button class="lb-x" aria-label="Close">×</button><button class="lb-p" aria-label="Previous photo">' + CHEV_L + '</button><img alt=""><p></p><button class="lb-n" aria-label="Next photo">' + CHEV_R + '</button>';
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
    $$('a[href="app-home.html"]', b).forEach(function (l) { l.addEventListener('click', function () { try { sessionStorage.setItem('rks-welcome', '1'); } catch (e) {} }); });
  }


  /* ---- chapter app: join a committee ---- */
  function committees() {
    var banner = $('[data-join-banner]'); if (!banner) return;
    var title = $('[data-join-title]', banner), undo = $('[data-join-undo]', banner), mine = $$('[data-my-count]'), last = null;
    function bump(el, d) { if (!el) return; el.textContent = el.textContent.replace(/(\d+)/, function (n) { return String(parseInt(n, 10) + d); }); }
    function setJoined(btn, on) {
      var card = btn.closest('article'), count = card && $('[data-join-count]', card);
      btn.__joined = on;
      btn.innerHTML = on ? 'Joined <svg class="i" viewBox="0 0 16 16" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>' : 'Join';
      btn.style.background = on ? 'var(--rks-white)' : 'var(--rks-blue)';
      btn.style.color = on ? 'var(--rks-blue)' : 'var(--rks-white)';
      btn.style.boxShadow = on ? 'inset 0 0 0 1.5px var(--rks-blue)' : 'none';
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


  /* ---- Home headline: word-by-word reveal ---- */
  function revealWords() {
    $$('.reveal-words').forEach(function (h) {
      if (reduce) return;
      var words = h.textContent.trim().split(/\s+/);
      h.setAttribute('aria-label', h.textContent.trim());
      h.textContent = '';
      words.forEach(function (w, i) {
        var s = doc.createElement('span'); s.className = 'w'; s.style.setProperty('--i', i); s.setAttribute('aria-hidden', 'true'); s.textContent = w;
        h.appendChild(s); if (i < words.length - 1) h.appendChild(doc.createTextNode(' '));
      });
    });
  }

  /* ---- Gallery: tilt on hover ---- */
  function tilt() {
    if (reduce || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    $$('.gal-item').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.classList.add('tilting');
        el.style.setProperty('--ry', (x * 8).toFixed(2) + 'deg');
        el.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
        el.style.setProperty('--s', '1.03');
      });
      el.addEventListener('pointerleave', function () {
        el.classList.remove('tilting');
        el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); el.style.setProperty('--s', '1');
      });
    });
  }

  /* ---- Gallery: swipeable card stack (phones) ---- */
  function cardStack() {
    var box = $('[data-slides]'); if (!box || !$('.gal-item')) return;
    var photos; try { photos = JSON.parse(box.getAttribute('data-slides')); } catch (e) { return; }
    if (!photos.length) return;
    var wrap = doc.createElement('div'); wrap.className = 'stack-wrap';
    wrap.innerHTML = '<div class="stack" role="group" aria-roledescription="photo stack" aria-label="Featured photos"></div>' +
      '<p class="stack-cap" aria-live="polite"></p>' +
      '<div class="stack-ctl"><button type="button" aria-label="Previous photo">' + CHEV_L + '</button><span class="stack-count"></span><button type="button" aria-label="Next photo">' + CHEV_R + '</button></div>' +
      '<p class="stack-hint">Swipe the photo to see the next one</p>';
    box.parentNode.insertBefore(wrap, box);
    var stack = $('.stack', wrap), cap = $('.stack-cap', wrap), count = $('.stack-count', wrap);
    var n = photos.length, top = 0, cards = [];
    for (var i = 0; i < Math.min(4, n); i++) { var c = doc.createElement('div'); c.className = 'card-ph'; stack.appendChild(c); cards.push(c); }
    function paint() {
      cards.forEach(function (c, k) {
        var p = photos[(top + k) % n];
        c.style.backgroundImage = "url('" + p.src + "')";
        c.style.zIndex = String(10 - k);
        c.style.opacity = k < 3 ? '1' : '0';
        c.style.transform = 'translateY(' + (k * 12) + 'px) scale(' + (1 - k * 0.05) + ')';
        if (k === 0) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', p.alt); } else { c.removeAttribute('role'); c.removeAttribute('aria-label'); }
      });
      cap.textContent = photos[top].alt;
      count.textContent = (top + 1) + ' of ' + n;
    }
    function go(d) {
      var first = cards[0];
      if (!reduce && d > 0) {
        first.style.transform = 'translateX(' + (d * -130) + '%) rotate(' + (d * -14) + 'deg)';
        first.style.opacity = '0';
        setTimeout(function () { top = (top + d + n) % n; paint(); }, 260);
      } else { top = (top + d + n) % n; paint(); }
    }
    var startX = 0, dx = 0, dragging = false;
    stack.addEventListener('pointerdown', function (e) { dragging = true; startX = e.clientX; dx = 0; cards[0].classList.add('dragging'); stack.setPointerCapture(e.pointerId); });
    stack.addEventListener('pointermove', function (e) {
      if (!dragging) return; dx = e.clientX - startX;
      cards[0].style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 18) + 'deg)';
    });
    function end() {
      if (!dragging) return; dragging = false; cards[0].classList.remove('dragging');
      if (Math.abs(dx) > 70) {
        var c = cards[0]; c.style.transform = 'translateX(' + (dx > 0 ? 140 : -140) + '%) rotate(' + (dx > 0 ? 16 : -16) + 'deg)'; c.style.opacity = '0';
        setTimeout(function () { top = (top + 1) % n; paint(); }, 260);
      } else paint();
    }
    stack.addEventListener('pointerup', end); stack.addEventListener('pointercancel', end);
    var btns = $$('.stack-ctl button', wrap);
    btns[0].addEventListener('click', function () { go(-1); });
    btns[1].addEventListener('click', function () { go(1); });
    paint();
  }


  /* ---- images below the fold load when they come near the screen ---- */
  function lazyBg() {
    var els = $$('[data-bg]'); if (!els.length) return;
    function show(el) { el.style.backgroundImage = "url('" + el.getAttribute('data-bg') + "')"; el.removeAttribute('data-bg'); }
    if (!('IntersectionObserver' in window)) { els.forEach(show); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } }); }, { rootMargin: '600px 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  function skipTarget() {
    var k = $('.skip'); if (!k) return;
    k.addEventListener('click', function (e) {
      var t = [$('#main'), $('#main-m')].filter(function (x) { return x && x.offsetParent !== null; })[0];
      if (t) { e.preventDefault(); if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus(); t.scrollIntoView(); }
    });
  }

  /* ---- chapter app Home: greeting, dues countdown, entrance after sign-in ---- */
  function welcome() {
    var ws = $$('.welcome'); if (!ws.length) return;
    var h = new Date().getHours();
    var greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    $$('[data-greet]').forEach(function (g) { g.textContent = greet; });
    var now = new Date(), due = new Date(now.getFullYear(), 11, 31, 23, 59);
    var days = Math.max(0, Math.ceil((due - now) / 86400000));
    $$('[data-dues-days]').forEach(function (d) { d.textContent = String(days); d.nextElementSibling.textContent = (days === 1 ? 'day' : 'days') + ' to pay ' + (now.getFullYear() + 1) + ' chapter dues'; });
    var fresh = false;
    try { fresh = sessionStorage.getItem('rks-welcome') === '1'; sessionStorage.removeItem('rks-welcome'); } catch (e) {}
    if (fresh) ws.forEach(function (w) { $$('.tile', w).forEach(function (t, k) { t.style.setProperty('--k', k); }); w.classList.add('enter'); });
  }


  /* ---- chapter app: a Brother's own birthday, Sigmaversary and initiating chapter ---- */
  function myDetails() { try { return JSON.parse(localStorage.getItem('rks-me-details') || 'null'); } catch (e) { return null; } }
  function validDate(v, withYear) {
    var m = withYear ? /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v) : /^(\d{2})\/(\d{2})$/.exec(v); if (!m) return false;
    var mo = +m[1], d = +m[2], y = withYear ? +m[3] : 2000;
    if (mo < 1 || mo > 12 || d < 1) return false;
    if (d > new Date(y, mo, 0).getDate()) return false;
    if (withYear && (y < 1914 || new Date(y, mo - 1, d) > new Date())) return false;
    return true;
  }
  function meForm() {
    var f = $('[data-me-details]'); if (!f) return;
    var bd = $('#me-bday'), sg = $('#me-sigma'), ch = $('#me-init'), sb = $('#me-show-bday'), ss = $('#me-show-sigma'), err = $('.me-err', f), saved = $('.me-saved', f);
    var cur = myDetails();
    if (cur) {
      if (cur.bday) bd.value = cur.bday; if (cur.sigma) sg.value = cur.sigma; if (typeof cur.init === 'string') ch.value = cur.init;
      sb.checked = cur.showBday !== false; ss.checked = cur.showSigma !== false;
    }
    var tags = function () { [bd, sg].forEach(function (el) { var t = $('[data-tag-for="' + el.id + '"]', f); if (t) t.textContent = el.value === el.getAttribute('data-roster') ? 'From the roster' : 'Corrected by you'; }); };
    var slash = function (el, parts) { el.addEventListener('input', function () {
      var d = el.value.replace(/\D/g, ''), out = d.slice(0, 2);
      if (d.length > 2) out += '/' + d.slice(2, 4);
      if (parts === 3 && d.length > 4) out += '/' + d.slice(4, 8);
      el.value = out;
    }); };
    slash(bd, 2); slash(sg, 3); tags();
    f.addEventListener('input', function () { saved.textContent = ''; });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      [bd, sg].forEach(function (x) { x.removeAttribute('aria-invalid'); });
      var bad = !validDate(bd.value, false) ? [bd, 'Enter your birthday as month and day, like 03/14.']
        : !validDate(sg.value, true) ? [sg, 'Enter your Sigmaversary as a full date, like 04/14/2018. It cannot be in the future or before 1914.'] : null;
      if (bad) { bad[0].setAttribute('aria-invalid', 'true'); err.textContent = bad[1]; err.hidden = false; saved.textContent = ''; bad[0].focus(); return; }
      err.hidden = true;
      try { localStorage.setItem('rks-me-details', JSON.stringify({ bday: bd.value, sigma: sg.value, init: ch.value.trim(), showBday: sb.checked, showSigma: ss.checked })); saved.textContent = 'Saved on this device'; tags(); }
      catch (x) { saved.textContent = 'Could not save on this device'; }
    });
  }

  /* ---- chapter app: admin store (officers and committee chairs) ---- */
  function adminStore() {
    var el = $('#admin-data'); if (!el) return null;
    var d; try { d = JSON.parse(el.textContent); } catch (e) { return null; }
    var st = null; try { st = JSON.parse(localStorage.getItem('rks-admin') || 'null'); } catch (e) {}
    if (!st || !st.officers || !st.chairs) st = { officers: d.officers, custom: [], chairs: d.chairs, log: d.log };
    var bro = function (id) { return d.brothers.filter(function (b) { return b.id === id; })[0]; };
    return {
      d: d, st: st, bro: bro,
      save: function () { try { localStorage.setItem('rks-admin', JSON.stringify(st)); return true; } catch (e) { return false; } },
      officerIds: function () { return d.elected.map(function (o) { return st.officers[o]; }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); },
      chairOf: function (c) { return st.chairs[c] || null; },
      officeOf: function (id) { var all = d.elected.concat(st.custom || []); for (var i = 0; i < all.length; i++) if (st.officers[all[i]] === id) return all[i]; return ''; }
    };
  }
  function adminPage() {
    var page = $('[data-admin]'); if (!page) return;
    var A = adminStore(); if (!A) return;
    var offEl = $('[data-adm-officers]', page), chEl = $('[data-adm-chairs]', page), logEl = $('[data-adm-log]', page), ok = $('.recog-ok', page), addForm = $('[data-adm-add]', page), addIn = $('#adm-office'), addErr = $('.recog-err', addForm);
    var today = function () { return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
    var opts = function (cur, none) { return '<option value="">' + none + '</option>' + A.d.brothers.map(function (b) { return '<option value="' + b.id + '"' + (b.id === cur ? ' selected' : '') + '>' + esc(b.name) + '</option>'; }).join(''); };
    var slug = function (t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, '-'); };
    var draw = function () {
      var custom = A.st.custom || [];
      offEl.innerHTML = A.d.elected.concat(custom).map(function (o) {
        var isCustom = custom.indexOf(o) > -1, id = 'adm-o-' + slug(o);
        return '<li><label for="' + id + '">' + esc(o) + (isCustom ? '' : ' <span class="doc-tag">Elected</span>') + '</label><span class="adm-ctl"><select id="' + id + '" data-office="' + esc(o) + '">' + opts(A.st.officers[o], 'Vacant') + '</select>' +
          (isCustom ? '<button type="button" class="bro-btn" data-office-del="' + esc(o) + '">Remove<span class="sr-only"> the office of ' + esc(o) + '</span></button>' : '') + '</span></li>';
      }).join('');
      chEl.innerHTML = A.d.committees.map(function (c) { var id = 'adm-c-' + slug(c); return '<li><label for="' + id + '">' + esc(c) + '</label><span class="adm-ctl"><select id="' + id + '" data-committee="' + esc(c) + '">' + opts(A.st.chairs[c], 'No chair yet') + '</select></span></li>'; }).join('');
      logEl.innerHTML = (A.st.log || []).map(function (l) { return '<li>' + esc(l.text) + '<small>' + esc(l.when) + '</small></li>'; }).join('');
    };
    var done = function (msg, logText, focusSel) {
      A.st.log = A.st.log || []; A.st.log.unshift({ text: logText, when: today() });
      var kept = A.save(); draw(); ok.textContent = msg + (kept ? '' : ' It could not be saved on this device.'); ok.hidden = false;
      if (focusSel) { var f = $(focusSel, page); if (f) f.focus(); }
    };
    var me = A.bro(A.d.me).name;
    page.addEventListener('change', function (e) {
      var s = e.target; if (s.tagName !== 'SELECT') return;
      var id = s.value ? +s.value : null, who = id ? A.bro(id).name : null;
      if (s.hasAttribute('data-office')) {
        var o = s.getAttribute('data-office'); A.st.officers[o] = id;
        done(who ? who + ' is now ' + o + '.' : 'The office of ' + o + ' is now vacant.', who ? me + ' named ' + who + ' ' + o : me + ' marked ' + o + ' vacant', '#' + s.id);
      } else if (s.hasAttribute('data-committee')) {
        var c = s.getAttribute('data-committee'); A.st.chairs[c] = id;
        done(who ? who + ' now chairs the ' + c + ' Committee.' : 'The ' + c + ' Committee has no chair.', who ? me + ' named ' + who + ' chair of the ' + c + ' Committee' : me + ' removed the chair of the ' + c + ' Committee', '#' + s.id);
      }
    });
    page.addEventListener('click', function (e) {
      var b = e.target.closest('[data-office-del]'); if (!b) return; var o = b.getAttribute('data-office-del');
      A.st.custom = (A.st.custom || []).filter(function (x) { return x !== o; }); delete A.st.officers[o];
      done('The office of ' + o + ' was removed.', me + ' removed the office of ' + o, '#adm-office');
    });
    addForm.addEventListener('submit', function (e) {
      e.preventDefault(); var v = addIn.value.trim().replace(/\s+/g, ' ');
      var all = A.d.elected.concat(A.st.custom || []).map(function (x) { return x.toLowerCase(); });
      var bad = !v ? 'Type the name of the office.' : all.indexOf(v.toLowerCase()) > -1 ? 'That office is already listed.' : '';
      if (bad) { addErr.textContent = bad; addErr.hidden = false; addIn.focus(); return; }
      addErr.hidden = true; A.st.custom = (A.st.custom || []).concat([v]); A.st.officers[v] = null; addIn.value = '';
      done('The office of ' + v + ' was added. Choose who holds it.', me + ' added the office of ' + v, '#adm-o-' + slug(v));
    });
    draw();
  }

  /* ---- chapter app: what a committee chair can do on the committee page ---- */
  function chairTools() {
    var bars = $$('[data-invite]'); if (!bars.length) return;
    var A = adminStore(), com = 'Technology', me = A ? A.d.me : 1;
    var chairId = A ? A.chairOf(com) : me, isChair = chairId === me;
    $$('[data-chair-name]').forEach(function (n) { n.textContent = chairId && A ? A.bro(chairId).name : 'none yet'; });
    if (!isChair) { bars.forEach(function (b) { b.hidden = true; }); return; }
    var get = function (k) { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
    var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    var FORMS = {
      post: { h: 'Post an update to the ' + com + ' Committee', p: 'Every member of the committee sees it on this page and on Home. Chapter officers can see it too.', go: 'Post update',
        f: '<label for="ct-title">Subject</label><input id="ct-title" maxlength="80" autocomplete="off"><label for="ct-body">Message</label><textarea id="ct-body" maxlength="600"></textarea><label class="me-check"><input type="checkbox" id="ct-ack"> Ask members to acknowledge it</label>' },
      meet: { h: 'Post a committee meeting', p: 'Members see it on this page and on the chapter calendar.', go: 'Post meeting',
        f: '<label for="ct-title">Meeting name</label><input id="ct-title" maxlength="80" autocomplete="off" value="' + com + ' Committee meeting"><div class="ct-two"><div><label for="ct-date">Date</label><input id="ct-date" type="date"></div><div><label for="ct-time">Start time</label><input id="ct-time" type="time" value="19:00"></div></div><label for="ct-where">Where</label><input id="ct-where" maxlength="120" autocomplete="off" placeholder="A place, or a video call link"><label for="ct-body">Agenda or notes <span style="font-weight:400">(optional)</span></label><textarea id="ct-body" maxlength="400"></textarea>' },
      doc: { h: 'Add a document to the committee’s files', p: 'It goes in the ' + com + ' Committee folder, which the committee’s members and chapter officers can open.', go: 'Add document',
        f: '<label for="ct-title">Document name</label><input id="ct-title" maxlength="80" autocomplete="off"><label for="ct-kind">Type</label><select id="ct-kind"><option value="Doc">Google Doc</option><option value="Sheet">Google Sheet</option><option value="PDF">PDF</option></select>' }
    };
    var dlg = doc.createElement('dialog'); dlg.className = 'inv-dlg ct-dlg'; dlg.setAttribute('aria-labelledby', 'ct-h'); doc.body.appendChild(dlg);
    var opener = null, kind = '';
    var say = function (html) { bars.forEach(function (bar) { var ok = $('.inv-ok', bar); ok.innerHTML = html; ok.hidden = false; }); };
    var nice = function (dt, tm) { var d = new Date(dt + 'T' + (tm || '00:00')); return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (tm ? ' at ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : ''); };
    var draw = function () {
      var meets = get('rks-chair-meetings'), posts = get('rks-chair-posts');
      var html = '';
      if (meets.length) html += '<h3>Upcoming committee meetings</h3><ul class="ct-list">' + meets.map(function (m, i) { return '<li><span><strong>' + esc(m.title) + '</strong><small>' + esc(nice(m.date, m.time)) + (m.where ? ', ' + esc(m.where) : '') + '</small>' + (m.body ? '<small>' + esc(m.body) + '</small>' : '') + '</span><button type="button" data-ct-cancel="' + i + '">Cancel meeting<span class="sr-only"> ' + esc(m.title) + '</span></button></li>'; }).join('') + '</ul>';
      if (posts.length) html += '<h3>Your updates to the committee</h3><ul class="ct-list">' + posts.map(function (p) { return '<li><span><strong>' + esc(p.title) + '</strong><small>' + esc(p.body) + '</small><small>Posted ' + esc(p.when) + (p.ack ? ', acknowledgment requested' : '') + '</small></span></li>'; }).join('') + '</ul>';
      $$('[data-chair-out]').forEach(function (o) { o.innerHTML = html; });
    };
    var close = function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); if (opener) opener.focus(); };
    bars.forEach(function (bar) {
      bar.addEventListener('click', function (e) {
        var c = e.target.closest('[data-ct-cancel]');
        if (c) { var m = get('rks-chair-meetings'), gone = m.splice(+c.getAttribute('data-ct-cancel'), 1)[0]; set('rks-chair-meetings', m); draw(); say('The meeting “' + esc(gone.title) + '” was canceled.'); return; }
        var b = e.target.closest('[data-chair]'); if (!b) return;
        opener = b; kind = b.getAttribute('data-chair'); var F = FORMS[kind];
        dlg.innerHTML = '<h2 id="ct-h">' + esc(F.h) + '</h2><p>' + esc(F.p) + '</p><form novalidate>' + F.f + '<p class="recog-err" role="alert" hidden></p><div class="recog-acts"><button type="submit" class="bro-btn primary">' + F.go + '</button><button type="button" class="bro-btn" data-ct-close>Cancel</button></div></form>';
        if (kind === 'meet') { var dd = new Date(Date.now() + 7 * 864e5); $('#ct-date', dlg).value = dd.getFullYear() + '-' + ('0' + (dd.getMonth() + 1)).slice(-2) + '-' + ('0' + dd.getDate()).slice(-2); }
        if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
        (kind === 'meet' ? $('#ct-date', dlg) : $('#ct-title', dlg)).focus();
      });
    });
    dlg.addEventListener('click', function (e) { if (e.target.closest('[data-ct-close]')) close(); });
    dlg.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = function (id) { var x = $('#' + id, dlg); return x ? x.value.trim() : ''; }, err = $('.recog-err', dlg);
      var fail = function (id, msg) { err.textContent = msg; err.hidden = false; $('#' + id, dlg).focus(); };
      var when = new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
      if (kind === 'post') {
        if (!v('ct-title')) return fail('ct-title', 'Give the update a subject.');
        if (!v('ct-body')) return fail('ct-body', 'Write the message.');
        var p = get('rks-chair-posts'); p.unshift({ title: v('ct-title'), body: v('ct-body'), ack: $('#ct-ack', dlg).checked, when: when }); set('rks-chair-posts', p);
        close(); draw(); say('Update posted to the members of the ' + com + ' Committee.');
      } else if (kind === 'meet') {
        if (!v('ct-title')) return fail('ct-title', 'Give the meeting a name.');
        if (!v('ct-date')) return fail('ct-date', 'Choose the date.');
        if (!v('ct-where')) return fail('ct-where', 'Say where it is, or paste the video call link.');
        var m = get('rks-chair-meetings'); m.push({ title: v('ct-title'), date: v('ct-date'), time: v('ct-time'), where: v('ct-where'), body: v('ct-body') });
        m.sort(function (a, b) { return (a.date + a.time).localeCompare(b.date + b.time); }); set('rks-chair-meetings', m);
        close(); draw(); say('Meeting posted. Committee members will see it here and on the chapter calendar.');
      } else {
        if (!v('ct-title')) return fail('ct-title', 'Give the document a name.');
        var docs; try { docs = JSON.parse(localStorage.getItem('rks-docs') || '[]'); } catch (x) { docs = []; }
        docs.unshift({ name: v('ct-title'), folder: '# ' + com, by: A ? A.bro(me).name : 'You', updated: 'Today', kind: v('ct-kind') || 'Doc', new: 1 }); set('rks-docs', docs);
        close(); say('“' + esc(v('ct-title')) + '” was added to the committee’s files. <a href="app-documents.html#technology">Open the committee files</a>');
      }
    });
    draw();
  }

  /* ---- chapter app: documents, committee files and sensitive records access ---- */
  function docStore() {
    var el = $('#docs-data'), bel = $('#brothers-data'); if (!el || !bel) return null;
    var d, bros; try { d = JSON.parse(el.textContent); bros = JSON.parse(bel.textContent); } catch (e) { return null; }
    var AS = adminStore(); if (AS) { d.officers = AS.officerIds(); bros = bros.map(function (b) { var c = {}; for (var k in b) c[k] = b[k]; c.office = AS.officeOf(b.id) || (AS.d.elected.indexOf(b.office) > -1 ? '' : b.office); return c; }); }
    var get = function (k, fb) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v === null ? fb : v; } catch (e) { return fb; } };
    var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
    var bro = function (id) { return bros.filter(function (x) { return x.id === id; })[0]; };
    return {
      d: d, bros: bros, bro: bro, get: get, set: set,
      label: function (id) { var b = bro(id); return b ? b.name + (b.office ? ' (' + b.office + ')' : '') : 'A Brother'; },
      designees: function () { return get('rks-designees', d.designees); },
      log: function () { return get('rks-access-log', d.log); },
      docs: function () { return get('rks-docs', []).concat(d.docs); },
      viewAs: function () { return get('rks-view-as', 'officer'); }
    };
  }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
  function documents() {
    var box = $('[data-docs]'); if (!box) return;
    var st = docStore(); if (!st) return;
    var input = $('.bro-search input', box), chipsEl = $('.doc-chips', box), listEl = $('.doc-list', box), count = $('.doc-count', box), empty = $('.doc-empty', box);
    var ctx = $('.docs-ctx', box), boardBox = $('[data-board-box]', box), boardText = $('[data-board-text]', box), viewBtn = $('[data-view-as]', box), manage = $('[data-manage]', box), addBox = $('[data-add-box]', box);
    var dlg = $('.doc-dlg', box), folder = '', shown = [];
    var KIND = { Doc: 'Google Doc', Sheet: 'Google Sheet', PDF: 'PDF', Form: 'Form' };
    var slug = { technology: '# Technology', 'sigma-beta-club': '# Sigma Beta Club', board: 'Board only' };
    var canBoard = function () { return st.viewAs() === 'officer'; };
    var lock = '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    var draw = function () {
      var board = canBoard(), all = st.docs().filter(function (x) { return board || x.folder !== 'Board only'; });
      var folders = st.d.folders.filter(function (f) { return board || f !== 'Board only'; });
      if (folder && folders.indexOf(folder) < 0) folder = '';
      chipsEl.innerHTML = [''].concat(folders).map(function (f) {
        var n = f ? all.filter(function (x) { return x.folder === f; }).length : all.length;
        return '<button type="button" class="chip" data-f="' + esc(f) + '" aria-pressed="' + (f === folder) + '">' + (f === 'Board only' ? lock + ' ' : '') + esc(f || 'All') + ' <span class="chip-n">' + n + '</span></button>';
      }).join('');
      var q = (input.value || '').trim().toLowerCase();
      shown = all.filter(function (x) { return (!folder || x.folder === folder) && (!q || (x.name + ' ' + x.folder + ' ' + x.by).toLowerCase().indexOf(q) > -1); });
      if (!folder && !q) shown = shown.filter(function (x) { return x.pinned; }).concat(shown.filter(function (x) { return !x.pinned; }));
      listEl.innerHTML = shown.map(function (x, i) {
        return '<li class="doc-row' + (x.folder === 'Board only' ? ' is-board' : '') + '"><span class="doc-kind k-' + esc(x.kind) + '" aria-hidden="true">' + esc(x.kind) + '</span>' +
          '<span class="doc-main"><button type="button" class="doc-name" data-i="' + i + '">' + esc(x.name) + '</button>' +
          '<span class="doc-sub">' + esc(x.folder.replace('# ', '')) + ', added by ' + esc(x.by) + ', updated ' + esc(x.updated) + '</span></span>' +
          '<span class="doc-tags">' + (x.pinned ? '<span class="doc-tag">Pinned</span>' : '') + (x.new ? '<span class="doc-tag new">New</span>' : '') + (x.folder === 'Board only' ? '<span class="doc-tag board">' + lock + ' Board only</span>' : '') + '</span></li>';
      }).join('');
      count.textContent = shown.length + (shown.length === 1 ? ' document' : ' documents') + (folder ? ' in ' + folder.replace('# ', '') : '') + (q ? ' matching “' + input.value.trim() + '”' : '');
      empty.hidden = shown.length > 0;
      var isCom = folder.indexOf('# ') === 0;
      ctx.hidden = !isCom; if (isCom) $('[data-ctx-name]', ctx).textContent = folder.slice(2) + ' Committee';
      var h1 = $('.app-top h1'); if (h1) h1.textContent = isCom ? folder.slice(2) + ' Committee files' : 'Documents';
      boardText.textContent = board ? 'You can open these because you are an elected officer. Other Brothers do not see this folder or anything in it.'
        : 'Some chapter records are kept for the elected officers and the Brothers they designate. They are not shown in your list.';
      manage.hidden = !board; addBox.hidden = !board;
      viewBtn.textContent = board ? 'See this screen as a Brother without board access' : 'Back to the elected officer view';
      var on = $('.chip[aria-pressed="true"]', chipsEl); if (on && chipsEl.scrollWidth > chipsEl.clientWidth) chipsEl.scrollLeft = Math.max(0, on.offsetLeft - chipsEl.offsetLeft - 16);
    };
    chipsEl.addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; folder = b.getAttribute('data-f'); draw(); var again = $$('.chip', chipsEl).filter(function (c) { return c.getAttribute('data-f') === folder; })[0]; if (again) again.focus(); });
    input.addEventListener('input', draw);
    viewBtn.addEventListener('click', function () { st.set('rks-view-as', canBoard() ? 'brother' : 'officer'); draw(); viewBtn.focus(); });
    listEl.addEventListener('click', function (e) {
      var b = e.target.closest('.doc-name'); if (!b) return; var x = shown[+b.getAttribute('data-i')]; if (!x) return;
      $('#dd-h').textContent = x.name;
      $('.doc-meta', dlg).innerHTML = [['Folder', x.folder.replace('# ', '')], ['Type', KIND[x.kind] || x.kind], ['Added by', x.by], ['Updated', x.updated], ['Who can open it', x.folder === 'Board only' ? 'Elected officers and their designees' : 'Financial Brothers']]
        .map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
      $('.doc-dlg-status', dlg).textContent = '';
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    });
    $('[data-doc-close]', dlg).addEventListener('click', function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); });
    $('[data-doc-open]', dlg).addEventListener('click', function () { $('.doc-dlg-status', dlg).textContent = 'The file store is not connected in this demo, so there is nothing to open yet.'; });
    var form = $('.doc-add', box), openBtn = $('[data-add-open]', box), nm = $('#da-name'), fo = $('#da-folder'), err = $('.recog-err', form), added = $('.doc-added', box);
    var showForm = function (on) { form.hidden = !on; openBtn.hidden = on; openBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { added.textContent = ''; if (folder) fo.value = folder; nm.focus(); } };
    openBtn.addEventListener('click', function () { showForm(true); });
    $('[data-add-cancel]', form).addEventListener('click', function () { showForm(false); openBtn.focus(); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!nm.value.trim()) { err.textContent = 'Give the document a name.'; err.hidden = false; nm.focus(); return; }
      err.hidden = true;
      var mine = st.get('rks-docs', []); mine.unshift({ name: nm.value.trim(), folder: fo.value, by: 'Bro. Sample Adams', updated: 'Today', kind: 'Doc', new: 1 });
      var kept = st.set('rks-docs', mine);
      added.textContent = '“' + nm.value.trim() + '” was added to ' + fo.value.replace('# ', '') + '.' + (kept ? '' : ' It could not be saved on this device.');
      form.reset(); showForm(false); draw();
    });
    var fromHash = function () { var k = (location.hash || '').slice(1); if (slug[k]) { folder = slug[k]; draw(); } };
    draw(); fromHash(); window.addEventListener('hashchange', fromHash);
  }
  function recordsAccess() {
    var page = $('[data-access]'); if (!page) return;
    var st = docStore(); if (!st) return;
    var offEl = $('[data-officers]', page), desEl = $('[data-designees]', page), logEl = $('[data-log]', page), none = $('.acc-none', page), sel = $('#acc-bro'), form = $('.acc-add', page), err = $('.recog-err', form), ok = $('.recog-ok', page);
    var today = function () { return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
    var draw = function () {
      var des = st.designees(), ids = des.map(function (x) { return x.id; });
      offEl.innerHTML = st.d.officers.map(function (id) { var b = st.bro(id); return '<li><span class="acc-who"><strong>' + esc(b.name) + '</strong><small>' + esc(b.office) + '</small></span><span class="doc-tag">By office</span></li>'; }).join('');
      desEl.innerHTML = des.map(function (x) { var b = st.bro(x.id); return '<li><span class="acc-who"><strong>' + esc(b ? b.name : 'A Brother') + '</strong><small>Designated by ' + esc(st.label(x.by)) + ', ' + esc(x.when) + '</small></span><button type="button" class="bro-btn" data-remove="' + x.id + '">Remove<span class="sr-only"> ' + esc(b ? b.name : '') + '</span></button></li>'; }).join('');
      none.hidden = des.length > 0;
      sel.innerHTML = '<option value="">Choose a financial Brother</option>' + st.bros.filter(function (b) { return st.d.officers.indexOf(b.id) < 0 && ids.indexOf(b.id) < 0; }).map(function (b) { return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join('');
      logEl.innerHTML = st.log().map(function (l) { return '<li>' + esc(l.text) + '<small>' + esc(l.when) + '</small></li>'; }).join('');
    };
    var say = function (t) { ok.textContent = t; ok.hidden = false; };
    var record = function (t) { var l = st.log(); l.unshift({ text: t, when: today() }); st.set('rks-access-log', l); };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!sel.value) { err.textContent = 'Choose the Brother you are giving access to.'; err.hidden = false; sel.focus(); return; }
      err.hidden = true;
      var id = parseInt(sel.value, 10), des = st.designees(); des.push({ id: id, by: st.d.me, when: today() }); st.set('rks-designees', des);
      record(st.label(st.d.me) + ' designated ' + st.bro(id).name); draw(); say(st.bro(id).name + ' can now open Board only documents.');
    });
    desEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-remove]'); if (!b) return; var id = parseInt(b.getAttribute('data-remove'), 10);
      st.set('rks-designees', st.designees().filter(function (x) { return x.id !== id; }));
      record(st.label(st.d.me) + ' removed ' + st.bro(id).name); draw(); say(st.bro(id).name + ' no longer has access to Board only documents.'); sel.focus();
    });
    draw();
  }

  /* ---- donate: donor details on this site, card on Stripe ---- */
  function donate() {
    var dlg;
    var build = function () {
      dlg = doc.createElement('dialog'); dlg.className = 'give-dlg'; dlg.setAttribute('aria-labelledby', 'give-h');
      var f = function (id, label, type, auto, req, extra) { return '<div class="give-f' + (extra || '') + '"><label for="' + id + '">' + label + (req ? '' : ' <span class="give-opt">optional</span>') + '</label><input id="' + id + '" type="' + type + '" autocomplete="' + auto + '"' + (req ? ' required aria-required="true"' : '') + '></div>'; };
      dlg.innerHTML =
        '<form class="give-step" data-step="details" novalidate><p class="give-steps">Step 1 of 2</p><h2 id="give-h">Your details</h2><p class="give-sum" data-sum></p>' +
        '<div class="give-grid">' + f('g-first', 'First name', 'text', 'given-name', 1) + f('g-last', 'Last name', 'text', 'family-name', 1) +
        f('g-email', 'Email, for your receipt', 'email', 'email', 1, ' wide') + f('g-phone', 'Phone', 'tel', 'tel', 0) + f('g-org', 'Company or organization', 'text', 'organization', 0) +
        f('g-street', 'Mailing address', 'text', 'street-address', 0, ' wide') + f('g-city', 'City', 'text', 'address-level2', 0) +
        '<div class="give-f give-pair">' + '<div><label for="g-state">State <span class="give-opt">optional</span></label><input id="g-state" type="text" autocomplete="address-level1" maxlength="2"></div><div><label for="g-zip">ZIP <span class="give-opt">optional</span></label><input id="g-zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="10"></div></div></div>' +
        '<p class="give-err" role="alert" hidden></p>' +
        '<p class="give-note">We use these to send your receipt and thank you. We do not ask for card details here.</p>' +
        '<div class="give-acts"><button type="submit" class="give-go">Continue to secure payment</button><button type="button" class="give-back" data-give-close>Cancel</button></div></form>' +
        '<div class="give-step" data-step="pay" hidden><p class="give-steps">Step 2 of 2</p><h2 tabindex="-1">Secure payment</h2><dl class="give-dl" data-review></dl>' +
        '<p class="give-note strong">You will enter your card on Stripe’s secure payment page. Rho Kappa Sigma never sees or stores your card number.</p>' +
        '<div class="give-acts"><button type="button" class="give-go" data-give-pay></button><button type="button" class="give-back" data-give-edit>Edit my details</button></div></div>' +
        '<div class="give-step" data-step="stripe" hidden><h2 tabindex="-1">Stripe’s payment page opens here</h2>' +
        '<p class="give-note">In the live site this step happens on Stripe, not on this website. The donor types the card number, expiry date and security code there, and Stripe sends them back here when the payment is complete.</p>' +
        '<div class="give-acts"><button type="button" class="give-go" data-give-finish>Finish the demo payment</button><button type="button" class="give-back" data-give-close>Cancel</button></div></div>';
      doc.body.appendChild(dlg);
    };
    window.RKSGive = function (o) {
      if (!dlg) build();
      var money = '$' + (o.amount % 1 ? o.amount.toFixed(2) : String(o.amount).replace(/\B(?=(\d{3})+(?!\d))/g, ',')) + (o.monthly ? ' a month' : '');
      var steps = $$('.give-step', dlg), form = steps[0], err = $('.give-err', dlg);
      var go = function (name) { steps.forEach(function (s) { s.hidden = s.getAttribute('data-step') !== name; }); var h = $('.give-step:not([hidden]) h2', dlg); if (name !== 'details' && h) h.focus(); };
      $('[data-sum]', dlg).textContent = money + (o.monthly ? '' : ', one time') + ', to the ' + o.fund;
      $('[data-give-pay]', dlg).textContent = 'Pay ' + money + ' on Stripe';
      var val = function (id) { return ($('#' + id, dlg).value || '').trim(); };
      form.onsubmit = function (e) {
        e.preventDefault();
        $$('input', form).forEach(function (i) { i.removeAttribute('aria-invalid'); });
        var bad = !val('g-first') ? ['g-first', 'Enter your first name.'] : !val('g-last') ? ['g-last', 'Enter your last name.'] : !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val('g-email')) ? ['g-email', 'Enter an email address like name@example.com, so we can send your receipt.'] : null;
        if (bad) { var el = $('#' + bad[0], dlg); el.setAttribute('aria-invalid', 'true'); err.textContent = bad[1]; err.hidden = false; el.focus(); return; }
        err.hidden = true;
        var addr = [val('g-street'), val('g-city'), [val('g-state').toUpperCase(), val('g-zip')].filter(Boolean).join(' ')].filter(Boolean).join(', ');
        var rows = [['Gift', money + (o.monthly ? '' : ', one time')], ['Fund', o.fund], ['Name', val('g-first') + ' ' + val('g-last')], ['Email', val('g-email')]];
        if (val('g-phone')) rows.push(['Phone', val('g-phone')]);
        if (val('g-org')) rows.push(['Organization', val('g-org')]);
        if (addr) rows.push(['Mailing address', addr]);
        if (o.dedication) rows.push(['Dedication', o.dedication]);
        $('[data-review]', dlg).innerHTML = rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('');
        go('pay');
      };
      form.oninput = function () { err.hidden = true; };
      $('[data-give-edit]', dlg).onclick = function () { go('details'); $('#g-first', dlg).focus(); };
      $('[data-give-pay]', dlg).onclick = function () { go('stripe'); };
      $('[data-give-finish]', dlg).onclick = function () { dlg.close(); form.reset(); o.done(); };
      $$('[data-give-close]', dlg).forEach(function (b) { b.onclick = function () { dlg.close(); }; });
      err.hidden = true; go('details');
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      $('#g-first', dlg).focus();
    };
  }

  /* ---- chapter app: a chairperson invites a Brother to the committee ---- */
  function invites() {
    var el = $('#invite-data'); if (!el) return;
    var d; try { d = JSON.parse(el.textContent); } catch (e) { return; }
    var get = function (k, fb) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v === null ? fb : v; } catch (e) { return fb; } };
    var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
    var bro = function (id) { return d.brothers.filter(function (b) { return b.id === id; })[0]; };
    var today = function () { return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' }); };

    var AS2 = adminStore(), iChair = !AS2 || AS2.chairOf(d.committee) === d.me;
    if (!iChair) { $$('.inv-hint').forEach(function (h) { h.hidden = true; }); $$('[data-inv-profile]').forEach(function (b) { b.innerHTML = ''; }); }
    /* the chairperson's side, on the committee page */
    var bars = iChair ? $$('[data-invite]') : [];
    if (bars.length) {
      var dlg = doc.createElement('dialog'); dlg.className = 'inv-dlg'; dlg.setAttribute('aria-labelledby', 'inv-h');
      dlg.innerHTML = '<h2 id="inv-h">Invite a Brother to the ' + esc(d.committee) + ' Committee</h2><p>He gets the invitation on his Home screen and chooses whether to join. Only financial Brothers who are not already on the committee are listed.</p>' +
        '<form novalidate><label for="inv-bro">Which Brother?</label><select id="inv-bro"></select><label for="inv-note">A note to him <span style="font-weight:400">(optional)</span></label><textarea id="inv-note" maxlength="200" placeholder="Why you thought of him, or what the committee is working on."></textarea>' +
        '<p class="recog-err" role="alert" hidden></p><div class="recog-acts"><button type="submit" class="bro-btn primary">Send invitation</button><button type="button" class="bro-btn" data-inv-cancel>Cancel</button></div></form>';
      doc.body.appendChild(dlg);
      var sel = $('#inv-bro', dlg), note = $('#inv-note', dlg), err = $('.recog-err', dlg), opener = null;
      var draw = function () {
        var out = get('rks-invites-out', []), ids = out.map(function (x) { return x.id; });
        sel.innerHTML = '<option value="">Choose a Brother</option>' + d.brothers.filter(function (b) { return b.committees.indexOf(d.committee) < 0 && ids.indexOf(b.id) < 0; }).map(function (b) { return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join('');
        bars.forEach(function (bar) {
          $('.inv-pending', bar).innerHTML = out.map(function (x) { var b = bro(x.id); return '<li><span>' + esc(b.name) + '<small>Invited ' + esc(x.when) + ', waiting for his answer</small></span><button type="button" data-inv-undo="' + x.id + '">Cancel invitation<span class="sr-only"> to ' + esc(b.name) + '</span></button></li>'; }).join('');
        });
      };
      var say = function (t) { bars.forEach(function (bar) { var ok = $('.inv-ok', bar); ok.textContent = t; ok.hidden = false; }); };
      bars.forEach(function (bar) {
        $('[data-invite-open]', bar).addEventListener('click', function (e) { opener = e.currentTarget; err.hidden = true; note.value = ''; draw(); if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); sel.focus(); });
        bar.addEventListener('click', function (e) {
          var u = e.target.closest('[data-inv-undo]'); if (!u) return; var id = +u.getAttribute('data-inv-undo');
          set('rks-invites-out', get('rks-invites-out', []).filter(function (x) { return x.id !== id; })); draw(); say('The invitation to ' + bro(id).name + ' was canceled.');
        });
      });
      var close = function () { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); if (opener) opener.focus(); };
      $('[data-inv-cancel]', dlg).addEventListener('click', close);
      $('form', dlg).addEventListener('submit', function (e) {
        e.preventDefault();
        if (!sel.value) { err.textContent = 'Choose the Brother you want to invite.'; err.hidden = false; sel.focus(); return; }
        var id = +sel.value, out = get('rks-invites-out', []); out.unshift({ id: id, note: note.value.trim(), when: today() }); set('rks-invites-out', out);
        close(); draw(); say('Invitation sent. ' + bro(id).name + ' will see it on his Home screen.');
      });
      draw();
    }

/* the chairperson's side, from a Brother's profile in the directory */
    window.RKSInviteProfile = function () {
      if (!iChair) return;
      $$('[data-inv-profile]').forEach(function (box) {
        var id = +box.getAttribute('data-inv-profile'), b = bro(id); if (!b || id === d.me) { box.innerHTML = ''; return; }
        var out = get('rks-invites-out', []), mine = out.filter(function (x) { return x.id === id; })[0];
        box.innerHTML = b.committees.indexOf(d.committee) > -1 ? '<p class="inv-state">Already on the ' + esc(d.committee) + ' Committee, which you chair.</p>'
          : mine ? '<p class="inv-state" role="status"><strong>Invitation sent.</strong> Invited to the ' + esc(d.committee) + ' Committee on ' + esc(mine.when) + ', waiting for his answer.</p><button type="button" class="bro-btn" data-inv-prof-undo>Cancel invitation</button>'
          : '<p class="inv-state">You chair the ' + esc(d.committee) + ' Committee.</p><button type="button" class="bro-btn primary" data-inv-prof-send>Invite ' + esc(b.name) + ' to the ' + esc(d.committee) + ' Committee</button>';
        box.onclick = function (e) {
          var cur = get('rks-invites-out', []);
          if (e.target.closest('[data-inv-prof-send]')) { cur.unshift({ id: id, note: '', when: today() }); set('rks-invites-out', cur); window.RKSInviteProfile(); var u = $('[data-inv-prof-undo]', box); if (u) u.focus(); }
          else if (e.target.closest('[data-inv-prof-undo]')) { set('rks-invites-out', cur.filter(function (x) { return x.id !== id; })); window.RKSInviteProfile(); var s2 = $('[data-inv-prof-send]', box); if (s2) s2.focus(); }
        };
      });
    };
    window.RKSInviteProfile();

        /* the invited Brother's side, on Home */
    var cards = $$('[data-invite-in]');
    if (cards.length && d.incoming) {
      var from = bro(d.incoming.by), com = d.incoming.committee;
      var show = function () {
        var st = get('rks-invite-in', 'pending');
        cards.forEach(function (c) {
          c.hidden = st === 'declined'; c.classList.toggle('done', st === 'accepted');
          c.innerHTML = st === 'accepted' ? '<p role="status">Success! You’ve joined the ' + esc(com) + ' Committee. The committee chairperson will be in contact with you shortly.</p>'
            : '<p><strong>' + esc(from.name) + '</strong> invited you to join the <strong>' + esc(com) + ' Committee</strong>.<small>He chairs the committee. You choose whether to join.</small></p><div class="inv-acts"><button type="button" class="bro-btn primary" data-inv-yes>Join the committee</button><button type="button" class="bro-btn" data-inv-no>No, thank you</button></div>';
        });
      };
      cards.forEach(function (c) { c.addEventListener('click', function (e) {
        if (e.target.closest('[data-inv-yes]')) { set('rks-invite-in', 'accepted'); show(); }
        else if (e.target.closest('[data-inv-no]')) { set('rks-invite-in', 'declined'); show(); }
      }); });
      show();
    }
  }

  /* ---- chapter app: account menu and sign out ---- */
  function account() {
    $$('[data-signout]').forEach(function (a) { a.addEventListener('click', function () { try { sessionStorage.clear(); } catch (e) {} }); });
    var accts = $$('.acct');
    var close = function (a, refocus) { var b = $('.acct-btn', a), m = $('.acct-menu', a); if (m.hidden) return; m.hidden = true; b.setAttribute('aria-expanded', 'false'); if (refocus) b.focus(); };
    accts.forEach(function (a) {
      var b = $('.acct-btn', a), m = $('.acct-menu', a);
      b.addEventListener('click', function () { var open = m.hidden; accts.forEach(function (o) { close(o); }); if (open) { m.hidden = false; b.setAttribute('aria-expanded', 'true'); } });
      a.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(a, true); });
    });
    if (accts.length) doc.addEventListener('click', function (e) { accts.forEach(function (a) { if (!a.contains(e.target)) close(a); }); });
  }

  /* ---- chapter app: recognitions under The 12 Inch Rule ---- */
  function recogStore() {
    var el = $('#recog-data'), bel = $('#brothers-data'); if (!el || !bel) return null;
    var d, bros; try { d = JSON.parse(el.textContent); bros = JSON.parse(bel.textContent); } catch (e) { return null; }
    var mine = []; try { mine = JSON.parse(localStorage.getItem('rks-recog') || '[]'); } catch (e) {}
    return {
      principles: d.principles, me: d.me, bros: bros,
      all: function () { return mine.concat(d.seed); },
      name: function (id) { var b = bros.filter(function (x) { return x.id === id; })[0]; return b ? b.name : 'A Brother'; },
      add: function (r) { mine.unshift(r); try { localStorage.setItem('rks-recog', JSON.stringify(mine)); return true; } catch (e) { return false; } }
    };
  }
  function recognize() {
    var page = $('[data-rule-page]'); if (!page) return;
    var st = recogStore(); if (!st) return;
    var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
    var form = $('.recog-form', page), open = $('.rule-open', page), ok = $('.recog-ok', page), err = $('.recog-err', page);
    var bro = $('#rc-bro'), pr = $('#rc-p'), note = $('#rc-note'), left = $('#rc-left'), listEl = $('[data-recog-list]', page);
    var now = new Date(), today = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000) % 12;
    pr.value = String(today);
    var draw = function () {
      var all = st.all(), counts = st.principles.map(function () { return 0; });
      all.forEach(function (r) { counts[r.p]++; });
      $$('[data-inch-count]', page).forEach(function (c, i) { c.textContent = counts[i] ? counts[i] + (counts[i] === 1 ? ' recognition' : ' recognitions') : 'No recognitions yet'; });
      listEl.innerHTML = all.slice(0, 8).map(function (r) {
        return '<li class="recog-item' + (r.mine ? ' new' : '') + '"><p class="recog-who"><a href="app-brother.html#' + r.to + '">' + esc(st.name(r.to)) + '</a> was recognized by ' + esc(st.name(r.by)) + '</p>' +
          '<span class="recog-p">Inch ' + (r.p + 1) + ': ' + esc(st.principles[r.p]) + '</span><p class="recog-note">' + esc(r.note) + '</p><p class="recog-when">' + esc(r.when) + '</p></li>';
      }).join('');
    };
    var show = function (on, focus) {
      form.hidden = !on; open.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { ok.hidden = true; if (focus !== false) bro.focus(); form.scrollIntoView({ block: 'nearest' }); }
    };
    var fromHash = function () {
      var m = /^#recognize(?:-(\d+))?$/.exec(location.hash || '');
      if (!m) return;
      if (m[1] && parseInt(m[1], 10) !== st.me) bro.value = m[1];
      show(true);
      if (m[1]) note.focus();
    };
    open.addEventListener('click', function () { show(form.hidden); });
    $('[data-recog-cancel]', form).addEventListener('click', function () { show(false); open.focus(); });
    note.addEventListener('input', function () { var n = 240 - note.value.length; left.textContent = n + (n === 1 ? ' character left' : ' characters left'); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var miss = !bro.value ? [bro, 'Choose the Brother you are recognizing.'] : !note.value.trim() ? [note, 'Say what he did, in a sentence or two.'] : null;
      if (miss) { err.textContent = miss[1]; err.hidden = false; miss[0].focus(); return; }
      err.hidden = true;
      var r = { to: parseInt(bro.value, 10), by: st.me, p: parseInt(pr.value, 10), note: note.value.trim(), when: 'Just now', mine: true };
      var kept = st.add(r);
      ok.textContent = 'Recognition sent. ' + st.name(r.to) + ' is recognized for ' + st.principles[r.p] + '.' + (kept ? '' : ' It could not be saved on this device.');
      ok.hidden = false; form.reset(); pr.value = String(today); left.textContent = '240 characters left'; show(false); ok.hidden = false;
      draw(); ok.setAttribute('tabindex', '-1'); ok.focus(); ok.scrollIntoView({ block: 'nearest' });
    });
    draw(); fromHash(); window.addEventListener('hashchange', fromHash);
  }

  /* ---- chapter app: The 12 Inch Rule, one principle a day ---- */
  function inchRule() {
    var now = new Date(), start = new Date(now.getFullYear(), 0, 0);
    var k = Math.floor((now - start) / 86400000) % 12;
    $$('.rule-strip').forEach(function (s) {
      var list; try { list = JSON.parse(s.getAttribute('data-rule')); } catch (e) { return; }
      var n = $('[data-rule-n]', s), nm = $('[data-rule-name]', s);
      if (n) n.textContent = String(k + 1);
      if (nm) nm.textContent = list[k];
      var t = $$('.rule-ticks i', s)[k]; if (t) t.classList.add('on');
    });
    $$('[data-inches]').forEach(function (ol) {
      var li = ol.children[k]; if (!li) return;
      li.classList.add('on'); li.setAttribute('aria-current', 'true');
      var b = $('.inch-today', li); if (b) b.hidden = false;
    });
  }

  /* ---- chapter app: Brother directory filters and profile ---- */
  function brothers() {
    var dataEl = $('#brothers-data'); if (!dataEl) return;
    var list; try { list = JSON.parse(dataEl.textContent); } catch (e) { return; }
    var grid = $('.bro-grid');
    if (grid) {
      var input = $('.bro-search input'), chips = $$('.bro-chips .chip'), count = $('.bro-count'), empty = $('.bro-empty'), f = '';
      var cards = $$('.bro-card', grid);
      var apply = function () {
        var q = (input.value || '').trim().toLowerCase(), n = 0;
        cards.forEach(function (c) {
          var ok = (!f || c.getAttribute('data-tags').split('|').indexOf(f) > -1) && (!q || c.getAttribute('data-text').indexOf(q) > -1);
          c.hidden = !ok; if (ok) n++;
        });
        count.textContent = n + (n === 1 ? ' Brother' : ' Brothers') + (f ? ' · ' + f : '') + (q ? ' matching “' + input.value.trim() + '”' : '');
        empty.hidden = n > 0;
      };
      input.addEventListener('input', apply);
      chips.forEach(function (ch) { ch.addEventListener('click', function () { f = ch.getAttribute('data-f'); chips.forEach(function (o) { o.setAttribute('aria-pressed', o === ch ? 'true' : 'false'); }); apply(); }); });
      apply();
    }
    var prof = $('[data-brother-profile]');
    if (prof) {
      var render = function () {
        var id = parseInt((location.hash || '#1').slice(1), 10) || 1;
        var b = list.filter(function (x) { return x.id === id; })[0] || list[0];
        var k = (list.indexOf(b)) % 4;
        var ini = (function (n) { var p = n.replace('Bro. ', '').split(' '); return p.length > 1 ? p[p.length - 1][0] + p[0][0] : n.slice(0, 2); })(b.name);
        var esc = function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };
        var ic = function (d) { return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; };
        var mail = ic('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'), phone = ic('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'), chat = ic('<path d="M4 5h16v11H8l-4 4z"/>');
        var mine = b.id === 1 ? myDetails() : null, fx = { bday: b.bday, sigma: b.sigma, init: b.init };
        if (mine) fx = { bday: mine.showBday === false ? '' : (mine.bday || b.bday), sigma: mine.showSigma === false ? '' : (mine.sigma || b.sigma), init: mine.showSigma === false ? '' : mine.init };
        var yrs = '';
        if (fx.sigma) { var sp = fx.sigma.split('/'), nw = new Date(), y = nw.getFullYear() - (+sp[2]); if (nw < new Date(nw.getFullYear(), +sp[0] - 1, +sp[1])) y--; if (y >= 1) yrs = '<small>' + y + (y === 1 ? ' year' : ' years') + ' in Sigma</small>'; }
        var fact = function (k, v, extra) { return '<div><dt>' + k + '</dt><dd>' + (v ? esc(v) + (extra || '') : 'Not shared') + '</dd></div>'; };
        var factsBox = '<section class="bro-box"><h3>Sigma details</h3><dl class="bro-facts">' + fact('Birthday', fx.bday) + fact('Sigmaversary', fx.sigma, yrs) + fact('Initiating chapter', fx.init) + '</dl></section>';
        var st = recogStore(), ruleBox = '';
        if (st) {
          var got = st.all().filter(function (r) { return r.to === b.id; }), has = {};
          got.forEach(function (r) { has[r.p] = 1; });
          var inches = Object.keys(has).length;
          ruleBox = '<section class="bro-box"><h3>The 12 Inch Rule</h3>' +
            '<div class="bro-ruler" role="img" aria-label="' + inches + ' of 12 inches earned">' + st.principles.map(function (n, i) { return '<span' + (has[i] ? ' class="on"' : '') + '>' + (i + 1) + '</span>'; }).join('') + '</div>' +
            '<p class="bro-inches">' + (inches ? '<strong>' + inches + ' of 12 inches.</strong> Recognized ' + got.length + (got.length === 1 ? ' time' : ' times') + ' by his Brothers.' : 'No recognitions yet.') + '</p>' +
            (got.length ? '<ul class="bro-recogs">' + got.map(function (r) { return '<li><strong>Inch ' + (r.p + 1) + ': ' + esc(st.principles[r.p]) + '</strong>' + esc(r.note) + '<small>From ' + esc(st.name(r.by)) + ', ' + esc(r.when).toLowerCase() + '</small></li>'; }).join('') + '</ul>' : '') +
            (b.id !== st.me ? '<a class="bro-btn primary" href="app-12-inch-rule.html#recognize-' + b.id + '">Recognize ' + esc(b.name) + '</a>' : '') + '</section>';
        }
        var key = 'rks-note-' + b.id, note = '';
        try { note = localStorage.getItem(key) || ''; } catch (e) {}
        $('.bro-sheet', prof).innerHTML =
          '<section class="bro-hero" aria-labelledby="bro-h"><span class="bro-av av-' + k + '" aria-hidden="true">' + ini + '</span><div>' +
          '<h1 id="bro-h">' + esc(b.name) + '</h1><p>' + esc(b.office || 'Brother') + ' · ' + esc(b.work) + '</p>' +
          '<div class="bro-pills"><span class="bro-pill">Financial for 2026</span><span class="bro-pill">' + esc(b.city) + '</span><span class="bro-pill">Rho Kappa Sigma since ' + b.since + '</span></div></div></section>' +
          '<section class="bro-box"><h3>Get in touch</h3><div class="bro-actions">' +
          '<a class="bro-btn primary" href="mailto:' + esc(b.email) + '">' + mail + 'Email</a>' +
          (b.phone ? '<a class="bro-btn" href="tel:' + esc(b.phone) + '">' + phone + 'Call</a><a class="bro-btn" href="sms:' + esc(b.phone) + '">' + chat + 'Text</a>'
                   : '<span class="bro-btn" aria-disabled="true">' + phone + 'Phone not shared</span>') +
          '</div></section>' +
          factsBox + ruleBox +
          '<section class="bro-box"><h3>Ask him about</h3><div class="bro-ask">' + b.ask.map(function (a) { return '<span>' + esc(a) + '</span>'; }).join('') + '</div></section>' +
          '<section class="bro-box"><h3>Committees</h3><div class="bro-ask">' + b.committees.map(function (a) { return '<span># ' + esc(a) + '</span>'; }).join('') + '</div><div class="inv-prof" data-inv-profile="' + b.id + '"></div></section>' +
          '<section class="bro-box"><h3><label for="bro-note">Your private notes</label></h3><textarea id="bro-note" placeholder="What you talked about, what to follow up on. Only you can see this, on this device."></textarea><p class="bro-saved" aria-live="polite"></p></section>';
        var ta = $('#bro-note'), saved = $('.bro-saved', prof), t;
        ta.value = note;
        ta.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { try { localStorage.setItem(key, ta.value); saved.textContent = 'Saved on this device'; } catch (e) { saved.textContent = 'Could not save on this device'; } }, 400); });
        if (window.RKSInviteProfile) window.RKSInviteProfile();
        document.title = b.name + ', Rho Kappa Sigma chapter app';
      };
      render(); window.addEventListener('hashchange', render);
    }
  }

  function init() { mountComponent(); header(); banner(); motion(); slideshow(); lightbox(); directory(); signin(); committees(); revealWords(); tilt(); cardStack(); lazyBg(); skipTarget(); welcome(); brothers(); inchRule(); recognize(); account(); meForm(); documents(); recordsAccess(); donate(); invites(); adminPage(); chairTools(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else init();
})();
