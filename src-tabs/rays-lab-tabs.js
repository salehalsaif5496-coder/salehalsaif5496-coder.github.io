/* ريز — المختبرين في الشريط السفلي جنب المخزون (طبقة فوق التطبيق بدون ما تلمس كوده)
   - مختبر الوصفات: لمن يسمح له is_admin (نفس شرط صفحة /lab/)
   - مختبر المصنع: لمن يسمح له can_factory (نفس شرط صفحة /factory/)
   - لو ما لقى الشريط، تبقى الأزرار العائمة القديمة مثل ما هي */
(function () {
  var U = 'https://tjfgoymcjwatlcwovlhf.supabase.co', K = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRqZmdveW1jandhdGxjd292bGhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0MTgwNjksImV4cCI6MjEwOTk5NDA2OX0.89cqRUVgTJ2NB4frhmYIHiGZFI-Ypatp7jIpx4wmzJQ';
  var STOCK = ['الستوك', 'المخزون', 'Stock', 'Inventory'], MORE = ['المزيد', 'More'];
  var en = function () { return (window.__RAYS_LANG || document.documentElement.lang) === 'en'; };
  var TABS = [
    { id: 'factory', href: '/factory/', rpc: 'can_factory', ar: 'المصنع', en: 'Factory',
      icon: '<path d="M3 21V10l5 3V10l5 3V6l8 4v11z"/><path d="M7 17h2M12 17h2M17 17h2"/>' },
    { id: 'lab', href: '/lab/', rpc: 'is_admin', ar: 'المختبر', en: 'Lab',
      icon: '<path d="M9 3h6M10 3v6L4.5 18.5A1.6 1.6 0 0 0 5.9 21h12.2a1.6 1.6 0 0 0 1.4-2.5L14 9V3"/><path d="M7 15h10"/>' }
  ];
  var allow = { factory: false, lab: false };
  var css = document.createElement('style');
  css.textContent = 'html.rays-tabs-ok #rays-factory-btn,html.rays-tabs-ok #rays-lab-btn{display:none!important}';
  document.head.appendChild(css);

  function tok() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = localStorage.getItem(k); if (v.indexOf('base64-') === 0) v = atob(v.slice(7)); var s = JSON.parse(v); s = s.currentSession || s; if (s.access_token && (!s.expires_at || s.expires_at > Date.now() / 1000)) return s.access_token; } } } catch (e) {}
    return null;
  }
  function check() {
    var t = tok();
    if (!t) { allow.factory = allow.lab = false; sync(); return; }
    TABS.forEach(function (tb) {
      fetch(U + '/rest/v1/rpc/' + tb.rpc, { method: 'POST', headers: { apikey: K, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: '{}' })
        .then(function (r) { return r.ok ? r.json() : false; }).then(function (v) { allow[tb.id] = v === true; sync(); }).catch(function () {});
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
  function labelOf(item) {
    var ls = item.querySelectorAll('div,span');
    for (var i = 0; i < ls.length; i++) if (!ls[i].children.length && (ls[i].textContent || '').trim()) return ls[i];
    return null;
  }
  function template(bar) {
    var kids = Array.prototype.filter.call(bar.children, function (c) { return !c.hasAttribute('data-rays-tab') && labelOf(c); });
    var count = {}, pick = null, best = 0;
    kids.forEach(function (c) { var col = getComputedStyle(labelOf(c)).color; count[col] = (count[col] || 0) + 1; });
    for (var col in count) if (count[col] > best) { best = count[col]; pick = col; }
    for (var i = 0; i < kids.length; i++) if (getComputedStyle(labelOf(kids[i])).color === pick) return kids[i];
    return kids[0];
  }
  function build(tpl, tb) {
    var n = tpl.cloneNode(true), lab = labelOf(n), col = getComputedStyle(labelOf(tpl)).color;
    n.setAttribute('data-rays-tab', tb.id);
    ['aria-selected', 'aria-current', 'tabindex', 'id'].forEach(function (a) { n.removeAttribute(a); });
    n.setAttribute('role', 'link'); n.setAttribute('aria-label', en() ? tb.en : tb.ar);
    n.style.cursor = 'pointer';
    lab.textContent = en() ? tb.en : tb.ar;
    var old = n.querySelector('svg, img'), sz = 24;
    var ref = tpl.querySelector('svg, img'); if (ref) { var rr = ref.getBoundingClientRect(); if (rr.width) sz = Math.round(rr.width); }
    var svg = '<svg width="' + sz + '" height="' + sz + '" viewBox="0 0 24 24" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + tb.icon + '</svg>';
    var wrap = document.createElement('span'); wrap.innerHTML = svg; var ic = wrap.firstChild;
    if (old) old.parentNode.replaceChild(ic, old); else lab.parentNode.insertBefore(ic, lab);
    n.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); location.href = tb.href; }, true);
    return n;
  }
  function sync() {
    var locked = (document.getElementById('lock') || {}).style, lp = (document.getElementById('langpick') || {}).style;
    var hidden = (locked && locked.display === 'flex') || (lp && lp.display === 'flex');
    var f = hidden ? null : findBar();
    if (!f) { document.documentElement.classList.remove('rays-tabs-ok'); return; }
    var after = f.stock;
    TABS.forEach(function (tb) {
      var cur = f.bar.querySelector(':scope > [data-rays-tab="' + tb.id + '"]');
      if (!allow[tb.id]) { if (cur) cur.remove(); return; }
      if (!cur) cur = build(template(f.bar), tb);
      if (after.nextSibling !== cur) f.bar.insertBefore(cur, after.nextSibling);
      after = cur;
    });
    document.documentElement.classList.add('rays-tabs-ok');
  }
  setTimeout(check, 2400); setInterval(check, 30000); setInterval(sync, 700);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
})();
