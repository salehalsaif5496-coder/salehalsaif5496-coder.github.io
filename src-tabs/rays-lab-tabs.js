/* ريز — المختبرين في الشريط السفلي جنب المخزون (طبقة فوق التطبيق بدون ما تلمس كوده)
   - مختبر الوصفات: لمن يسمح له is_admin (نفس شرط صفحة /lab/)
   - مختبر المصنع: لمن يسمح له can_factory (نفس شرط صفحة /factory/)
   - لو ما لقى الشريط، تبقى الأزرار العائمة القديمة مثل ما هي */
(function () {
  var U = 'https://tjfgoymcjwatlcwovlhf.supabase.co', K = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRqZmdveW1jandhdGxjd292bGhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0MTgwNjksImV4cCI6MjEwOTk5NDA2OX0.89cqRUVgTJ2NB4frhmYIHiGZFI-Ypatp7jIpx4wmzJQ';
  var STOCK = ['الستوك', 'المخزون', 'Stock', 'Inventory'], MORE = ['المزيد', 'More'];
  var en = function () { return (window.__RAYS_LANG || document.documentElement.lang) === 'en'; };
  var TABS = [
    { id: 'factory', href: '/factory/', rpc: 'can_factory', ar: 'مختبر التحميص', en: 'Roasting Lab',
      icon: '<path d="M9 2h5l-1.3 3h-2.4z"/><rect x="3.5" y="5.5" width="15" height="8.5" rx="4.25"/><circle cx="7.5" cy="9.75" r="1.8"/><path d="M18.5 8H21V3"/><path d="M8 14v3M15 14v5"/><ellipse cx="8.5" cy="19.5" rx="5" ry="1.7"/>' },
    { id: 'lab', href: '/lab/', rpc: 'is_admin', ar: 'مختبر التذوق والمعايرة', en: 'Tasting & Calibration Lab',
      icon: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="3.4"/><path d="M7.6 7.2A6 6 0 0 1 11 5.6"/>' }
  ];
  var allow = { factory: false, lab: false };
  var css = document.createElement('style');
  css.textContent = 'html.rays-tabs-ok #rays-factory-btn,html.rays-tabs-ok #rays-lab-btn{display:none!important}';
  document.head.appendChild(css);

  // الجلسة المحفوظة: التوكن + رقم المستخدم (حتى لو انتهى التوكن، نعرف مين صاحب الجوال)
  function sess() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = localStorage.getItem(k); if (v.indexOf('base64-') === 0) v = atob(v.slice(7)); var s = JSON.parse(v); s = s.currentSession || s; if (!s.access_token) continue;
      var uid = (s.user && s.user.id) || ''; if (!uid) try { uid = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch (e) {}
      return { token: s.access_token, uid: uid, valid: !s.expires_at || s.expires_at > Date.now() / 1000 + 10 }; } } } catch (e) {}
    return null;
  }
  // الصلاحيات تنحفظ في الجوال، فالتبويبين يطلعون من أول ما ينفتح التطبيق، والتأكد يصير بالخلفية
  var CK = 'rays_tabs_allow_v1';
  (function () { try { var c = JSON.parse(localStorage.getItem(CK) || 'null'), s = sess(); if (c && s && c.uid === s.uid) { allow.factory = !!c.factory; allow.lab = !!c.lab; } } catch (e) {} })();
  var tries = 0, verified = false;
  function check() {
    var s = sess();
    if (!s) { allow.factory = allow.lab = false; sync(); return; }
    if (!s.valid) { if (!verified && tries++ < 60) setTimeout(check, 1000); return; }
    var got = {}, n = 0;
    TABS.forEach(function (tb) {
      fetch(U + '/rest/v1/rpc/' + tb.rpc, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json' }, body: '{}' })
        .then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (v) {
          got[tb.id] = v === true; allow[tb.id] = got[tb.id]; sync();
          if (++n === TABS.length) { verified = true; try { localStorage.setItem(CK, JSON.stringify({ uid: s.uid, factory: !!got.factory, lab: !!got.lab })); } catch (e) {} }
        })
        .catch(function () { if (!verified && tries++ < 60) setTimeout(check, 1500); });
    });
  }
  function leaf(words) {
    var all = document.querySelectorAll('#root div, #root span');
    for (var i = all.length - 1; i >= 0; i--) {
      var e = all[i];
      if (e.closest('[data-rays-tab]') || e.children.length) continue;
      if (words.indexOf((e.textContent || '').trim()) >= 0) return e;
    }
    return null;
  }
  function childOf(bar, el) { while (el && el.parentElement !== bar) el = el.parentElement; return el; }
  function findBar() {
    var s = leaf(STOCK), m = leaf(MORE);
    if (!s || !m) return null;
    var bar = s.parentElement;
    while (bar && !bar.contains(m)) bar = bar.parentElement;
    if (!bar || bar === document.body) return null;
    var r = bar.getBoundingClientRect();
    if (r.height > 140 || r.bottom < innerHeight * 0.75) return null;
    return { bar: bar, stock: childOf(bar, s) };
  }
  function leaves(item) {
    return Array.prototype.filter.call(item.querySelectorAll('div,span'), function (e) { return !e.children.length && (e.textContent || '').trim(); });
  }
  function isGlyph(e) { return (e.textContent || '').trim().length <= 2; }
  function glyphOf(item) { var l = leaves(item); for (var i = 0; i < l.length; i++) if (isGlyph(l[i])) return l[i]; return null; }
  function iconColor(item) {
    var sv = item.querySelector('svg');
    if (sv) {
      var els = [sv].concat(Array.prototype.slice.call(sv.querySelectorAll('*')));
      for (var i = 0; i < els.length; i++) { var cs = getComputedStyle(els[i]); if (cs.stroke && cs.stroke !== 'none' && els[i] !== sv) return cs.stroke; }
      for (var j = 0; j < els.length; j++) { var cf = getComputedStyle(els[j]); if (cf.fill && cf.fill !== 'none' && cf.fill !== 'rgb(0, 0, 0)' && els[j] !== sv) return cf.fill; }
      return getComputedStyle(sv).color;
    }
    var g = glyphOf(item) || leaves(item)[0];
    return g ? getComputedStyle(g).color : null;
  }
  function tabs(bar) {
    return Array.prototype.filter.call(bar.children, function (c) { return !c.hasAttribute('data-rays-tab') && (leaves(c).length || c.querySelector('svg')); });
  }
  function idleColor(bar) {
    var count = {}, pick = null, best = 0;
    tabs(bar).forEach(function (c) { var col = iconColor(c); if (col) count[col] = (count[col] || 0) + 1; });
    for (var col in count) if (count[col] > best) { best = count[col]; pick = col; }
    if (best < 2) { var lo = 1e9; for (var c2 in count) { var m = c2.match(/\d+(\.\d+)?/g) || [0, 0, 0]; var sat = Math.max(m[0], m[1], m[2]) - Math.min(m[0], m[1], m[2]); if (sat < lo) { lo = sat; pick = c2; } } }
    return pick;
  }
  function template(bar, col) {
    var k = tabs(bar);
    for (var i = 0; i < k.length; i++) if (iconColor(k[i]) === col) return k[i];
    return k[0];
  }
  function build(tpl, tb, col) {
    var n = tpl.cloneNode(true), name = en() ? tb.en : tb.ar;
    n.setAttribute('data-rays-tab', tb.id);
    ['aria-selected', 'aria-current', 'tabindex', 'id', 'href'].forEach(function (a) { n.removeAttribute(a); });
    n.setAttribute('role', 'link'); n.setAttribute('aria-label', name); n.setAttribute('title', name);
    n.style.cursor = 'pointer';
    var src = leaves(tpl), dst = leaves(n), done = false;
    for (var i = 0; i < dst.length; i++) {
      if (isGlyph(src[i]) && !done) {
        var fs = Math.round(parseFloat(getComputedStyle(src[i]).fontSize)) || 24;
        var w = document.createElement('span');
        w.innerHTML = '<svg data-rays-ic="1" width="' + fs + '" height="' + fs + '" viewBox="0 0 24 24" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="display:block">' + tb.icon + '</svg>';
        dst[i].textContent = ''; dst[i].appendChild(w.firstChild); done = true;
      } else if (!isGlyph(src[i])) dst[i].textContent = name;
    }
    var olds = n.querySelectorAll('svg:not([data-rays-ic]), img'), ref = tpl.querySelector('svg, img');
    var osz = ref ? Math.round(ref.getBoundingClientRect().width) || 24 : 24;
    if (!done && olds[0]) { var w2 = document.createElement('span'); w2.innerHTML = '<svg data-rays-ic="1" width="' + osz + '" height="' + osz + '" viewBox="0 0 24 24" fill="none" stroke="' + col + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + tb.icon + '</svg>'; olds[0].parentNode.replaceChild(w2.firstChild, olds[0]); }
    n.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); location.href = tb.href; }, true);
    return n;
  }
  function sync() {
    var locked = (document.getElementById('lock') || {}).style, lp = (document.getElementById('langpick') || {}).style;
    var hidden = (locked && locked.display === 'flex') || (lp && lp.display === 'flex');
    if (!sess()) hidden = true;
    var f = hidden ? null : findBar();
    if (!f) { document.documentElement.classList.remove('rays-tabs-ok'); return; }
    var after = f.stock, col = idleColor(f.bar);
    TABS.forEach(function (tb) {
      var cur = f.bar.querySelector(':scope > [data-rays-tab="' + tb.id + '"]');
      if (!allow[tb.id]) { if (cur) cur.remove(); return; }
      if (!cur) cur = build(template(f.bar, col), tb, col);
      var ic = cur.querySelector('svg[data-rays-ic]');
      if (ic && col && ic.getAttribute('stroke') !== col) ic.setAttribute('stroke', col);
      if (after.nextSibling !== cur) f.bar.insertBefore(cur, after.nextSibling);
      after = cur;
    });
    document.documentElement.classList.add('rays-tabs-ok');
  }
  check(); setInterval(check, 60000); setInterval(sync, 250);
  var queued = false;
  try { new MutationObserver(function () {
    if (queued || !(allow.factory || allow.lab) || document.querySelector('[data-rays-tab]')) return;
    queued = true; requestAnimationFrame(function () { queued = false; sync(); });
  }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
})();
