/* ريز — عداد الطحنة وبروفايل الضغط في وصفات الاسبريسو (طبقة فوق التطبيق بدون ما تلمس كوده)
   - يشتغل في تبويب الوصفات فقط، على وصفات الإسبريسو فقط (category = 'الإسبريسو')
   - عداد نص دائرة من grinder_scales + بروفايل ضغط (ثابت / متدرّج) من جدول recipes
   - القراءة للكل؛ زر "تعديل" لمن عنده has_perm('recipes')
   - زر "اختبر وصفتك في الكرة" لمن يدخل المختبر (is_admin، نفس شرط تبويب المختبر)
   - ما يلمس المختبر ولا تبويب الكرة ولا ENABLE_ADVANCED_DEVICES
   - مؤقت: يدخل كود التطبيق نفسه لما يرجع الكود */
(function () {
  var U = 'https://tjfgoymcjwatlcwovlhf.supabase.co';
  var K = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRqZmdveW1jandhdGxjd292bGhmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0MTgwNjksImV4cCI6MjEwOTk5NDA2OX0.89cqRUVgTJ2NB4frhmYIHiGZFI-Ypatp7jIpx4wmzJQ';
  var CAT = 'الإسبريسو';
  var OR = '#F15227', TX = '#EFE7D3', MUT = 'rgba(239,231,211,.62)', GREY = 'rgba(239,231,211,.26)', CARD = '#120353', LINE = 'rgba(239,231,211,.14)';
  var root = document.getElementById('root');
  if (!root) return;

  var en = function () { return (window.__RAYS_LANG || document.documentElement.lang) === 'en'; };
  function T(ar, e) { return en() ? e : ar; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function num(v) { if (v === '' || v == null) return null; var n = Number(String(v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace('٫', '.').replace(',', '.')); return isFinite(n) ? n : null; }
  function fx(n) { return Math.round(n * 10) / 10; }
  function f1(n) { return (Math.round(n * 10) / 10).toFixed(1); }
  function fs(n) { var r = fx(n); return r % 1 === 0 ? String(r) : r.toFixed(1); }

  // ---------- الجلسة و Supabase ----------
  function sess() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = localStorage.getItem(k); if (v.indexOf('base64-') === 0) v = atob(v.slice(7)); var s = JSON.parse(v); s = s.currentSession || s; if (!s.access_token) continue;
      var uid = (s.user && s.user.id) || ''; if (!uid) try { uid = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub; } catch (e) {}
      return { token: s.access_token, uid: uid, valid: !s.expires_at || s.expires_at > Date.now() / 1000 + 10 }; } } } catch (e) {}
    return null;
  }
  function api(path, o) {
    o = o || {}; var s = sess();
    if (!s || !s.valid) return Promise.reject(new Error(T('سجّل دخولك من جديد', 'Please sign in again')));
    var h = { apikey: K, Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json' };
    if (o.prefer) h.Prefer = o.prefer;
    return fetch(U + path, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined }).then(function (r) {
      return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {} if (!r.ok) throw new Error((j && (j.message || j.hint)) || ('HTTP ' + r.status)); return j; });
    });
  }

  var S = { uid: null, at: 0, loading: false, recipes: [], scales: [], canEdit: false, canLab: false };
  function load(force) {
    var s = sess();
    if (!s || !s.valid) return;
    if (S.loading || (!force && S.uid === s.uid && Date.now() - S.at < 60000)) return;
    S.loading = true;
    try { var c = JSON.parse(localStorage.getItem('rays_tabs_allow_v1') || 'null'); if (c && c.uid === s.uid) S.canLab = !!c.lab; } catch (e) {}
    Promise.all([
      api('/rest/v1/recipes?category=eq.' + encodeURIComponent(CAT) + '&select=id,name,product_id,grinder,grind_setting_num,pressure_profile_type,preinfusion_seconds,target_bar,pressure_stages,time_min_s,time_max_s,yield_g&order=name'),
      api('/rest/v1/grinder_scales?select=name,dial_min,dial_max,step&order=name'),
      api('/rest/v1/rpc/has_perm', { method: 'POST', body: { p: 'recipes' } }).catch(function () { return false; }),
      api('/rest/v1/rpc/is_admin', { method: 'POST', body: {} }).catch(function () { return S.canLab; })
    ]).then(function (r) {
      S.recipes = r[0] || []; S.scales = r[1] || []; S.canEdit = r[2] === true; S.canLab = r[3] === true;
      S.uid = s.uid; S.at = Date.now(); S.loading = false;
      var p = document.getElementById('rays-esp'); if (p && !p.__editing) p.remove();
      schedule();
    }).catch(function () { S.loading = false; S.at = Date.now(); S.uid = s.uid; });
  }

  // ---------- البيانات ----------
  function scaleOf(name) { for (var i = 0; i < S.scales.length; i++) if (S.scales[i].name === name) return S.scales[i]; return null; }
  function usable(sc) { return sc && sc.dial_min != null && sc.dial_max != null && sc.step != null && Number(sc.dial_max) > Number(sc.dial_min) && Number(sc.step) > 0; }
  function stagesOf(r) {
    var st = Array.isArray(r.pressure_stages) ? r.pressure_stages : [];
    return st.map(function (x) { return { bar: num(x && x.bar), from_second: num(x && x.from_second), ml: num(x && x.ml) }; })
      .filter(function (x) { return x.bar != null && x.from_second != null; })
      .sort(function (a, b) { return a.from_second - b.from_second; });
  }
  // مراحل بالمل (من مستشعر البارات في «المعتمد» بالمختبر): [{bar, from_ml, to_ml}]، آخر مرحلة لين نهاية الاستخلاص
  function mlStages(r) {
    var st = Array.isArray(r.pressure_stages) ? r.pressure_stages : [];
    return st.map(function (x) { return { bar: num(x && x.bar), from_ml: num(x && x.from_ml), to_ml: num(x && x.to_ml) }; })
      .filter(function (x) { return x.bar != null && x.from_ml != null; })
      .sort(function (a, b) { return a.from_ml - b.from_ml; });
  }
  function shotEnd(r, minEnd) {
    var t = num(r.time_max_s); if (t == null) t = num(r.time_min_s);
    if (t == null || t <= minEnd) t = minEnd + 6;
    return t;
  }
  function hasGrind(r) { var sc = scaleOf(r.grinder); return !!(r.grinder && num(r.grind_setting_num) != null && usable(sc)); }
  function hasProfile(r) {
    if (mlStages(r).length) return true;
    if (r.pressure_profile_type === 'flat') return num(r.preinfusion_seconds) != null && num(r.target_bar) != null;
    if (r.pressure_profile_type === 'stepped') return stagesOf(r).length > 0;
    return false;
  }

  // ---------- عداد الطحنة (نص دائرة) ----------
  function dialSVG(sc, val) {
    var mn = Number(sc.dial_min), mx = Number(sc.dial_max), st = Number(sc.step);
    var W = 320, H = 190, cx = 160, cy = 168, R = 128, eps = st / 1000;
    var n = Math.round((mx - mn) / st);
    function ang(v) { return Math.PI * (1 - (v - mn) / (mx - mn)); } // الأصغر يسار والأكبر يمين
    function pt(v, r) { var a = ang(v); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; }
    var isInt = function (v) { return Math.abs(v - Math.round(v)) < eps; };
    var isHalf = function (v) { return Math.abs(v * 2 - Math.round(v * 2)) < eps * 2; };
    var g = '';
    // كم رقم صحيح؟ لو كثير نكتب كل رقمين
    var ints = Math.floor(mx) - Math.ceil(mn) + 1, every = ints > 18 ? 2 : 1;
    for (var k = 0; k <= n; k++) {
      var v = mn + k * st; v = Math.round(v * 1e6) / 1e6;
      var L = isInt(v) ? 20 : isHalf(v) ? 13 : 7;
      var w = isInt(v) ? 2.6 : isHalf(v) ? 2 : 1.3;
      var on = val != null && v <= val + eps;
      var a = pt(v, R), b = pt(v, R - L);
      g += '<line x1="' + a[0].toFixed(2) + '" y1="' + a[1].toFixed(2) + '" x2="' + b[0].toFixed(2) + '" y2="' + b[1].toFixed(2) + '" stroke="' + (on ? OR : GREY) + '" stroke-width="' + w + '" stroke-linecap="round"/>';
      if (isInt(v) && (Math.round(v) - Math.ceil(mn)) % every === 0) {
        var t = pt(v, R - 34);
        g += '<text x="' + t[0].toFixed(2) + '" y="' + (t[1] + 5).toFixed(2) + '" text-anchor="middle" font-size="13" font-weight="600" fill="' + (on ? TX : MUT) + '">' + Math.round(v) + '</text>';
      }
    }
    var ptr = '';
    if (val != null) {
      var a0 = ang(val), tip = pt(val, R + 3), b1 = [cx + (R + 17) * Math.cos(a0 + 0.045), cy - (R + 17) * Math.sin(a0 + 0.045)], b2 = [cx + (R + 17) * Math.cos(a0 - 0.045), cy - (R + 17) * Math.sin(a0 - 0.045)];
      ptr = '<polygon points="' + [tip, b1, b2].map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join(' ') + '" fill="' + OR + '"/>';
    }
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:340px;display:block;margin:0 auto;direction:ltr" role="img" aria-label="' + esc(T('الطحنة ', 'Grind ') + (val == null ? '' : f1(val))) + '">' +
      '<path d="M' + (cx - R) + ' ' + cy + ' A' + R + ' ' + R + ' 0 0 1 ' + (cx + R) + ' ' + cy + '" fill="none" stroke="' + LINE + '" stroke-width="1"/>' + g + ptr +
      '<text x="' + cx + '" y="' + (cy - 26) + '" text-anchor="middle" font-size="44" font-weight="700" fill="' + TX + '">' + (val == null ? '—' : f1(val)) + '</text>' +
      '<text x="' + cx + '" y="' + (cy - 4) + '" text-anchor="middle" font-size="12" fill="' + MUT + '">' + esc(T('الطحنة المعتمدة', 'Approved grind')) + '</text></svg>';
  }

  // ---------- رسم بروفايل الضغط ----------
  // segs: [{a, b, bar}] بعد التشريب؛ pre = ثواني التشريب؛ end = نهاية الشوت
  function chartSVG(pre, segs, end, xlab) {
    var W = 320, H = 170, l = 30, r = 12, t = 14, b = 30, pw = W - l - r, ph = H - t - b;
    var ymax = 10; // ثابت 0–10
    var X = function (s) { return l + pw * (s / end); }, Y = function (v) { return t + ph * (1 - v / ymax); };
    var g = '';
    g += '<line x1="' + l + '" y1="' + Y(0).toFixed(1) + '" x2="' + (W - r) + '" y2="' + Y(0).toFixed(1) + '" stroke="' + LINE + '" stroke-width="1"/><text x="' + (l - 6) + '" y="' + (Y(0) + 4).toFixed(1) + '" text-anchor="end" font-size="10" fill="' + MUT + '">0</text>';
    [3, 6, 9].forEach(function (y) { g += '<line x1="' + l + '" y1="' + Y(y).toFixed(1) + '" x2="' + (W - r) + '" y2="' + Y(y).toFixed(1) + '" stroke="' + LINE + '" stroke-width="1"/><text x="' + (l - 6) + '" y="' + (Y(y) + 4).toFixed(1) + '" text-anchor="end" font-size="10" fill="' + MUT + '">' + y + '</text>'; });
    if (pre > 0) {
      g += '<rect x="' + X(0) + '" y="' + t + '" width="' + (X(pre) - X(0)).toFixed(1) + '" height="' + ph + '" fill="rgba(239,231,211,.07)"/>' +
        '<text x="' + ((X(0) + X(pre)) / 2).toFixed(1) + '" y="' + (t + 14) + '" text-anchor="middle" font-size="10.5" fill="' + MUT + '">' + esc(T('تشريب', 'Pre-inf.')) + '</text>';
    }
    var d = 'M' + X(pre).toFixed(1) + ' ' + Y(0).toFixed(1);
    segs.forEach(function (s) { d += ' L' + X(s.a).toFixed(1) + ' ' + Y(s.bar).toFixed(1) + ' L' + X(s.b).toFixed(1) + ' ' + Y(s.bar).toFixed(1); });
    g += '<path d="' + d + '" fill="none" stroke="' + OR + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>';
    var ticks = {}; ticks[0] = 1; ticks[fx(pre)] = 1; segs.forEach(function (s) { ticks[fx(s.a)] = 1; ticks[fx(s.b)] = 1; });
    var last = -99;
    Object.keys(ticks).map(Number).sort(function (a, c) { return a - c; }).forEach(function (s) {
      if (X(s) - last < 16) return; last = X(s);
      g += '<text x="' + X(s).toFixed(1) + '" y="' + (H - b + 15) + '" text-anchor="middle" font-size="10" fill="' + MUT + '">' + fs(s) + '</text>';
    });
    g += '<text x="' + (W - r) + '" y="' + (H - 3) + '" text-anchor="end" font-size="10" fill="' + MUT + '">' + esc(xlab || T('ثانية', 'sec')) + '</text>' +
      '<text x="' + 2 + '" y="' + (t - 3) + '" font-size="10" fill="' + MUT + '">' + esc(T('بار', 'bar')) + '</text>';
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="max-width:360px;display:block;margin:6px auto 0;direction:ltr" role="img">' + g + '</svg>';
  }

  // ---------- عرض الوصفة ----------
  var NOT_SET = function () { return '<div class="re-none">' + esc(T('ما تحدد بعد في المعتمد', 'Not set yet in the approved recipe')) + '</div>'; };
  function grindHTML(r) {
    if (!hasGrind(r)) return NOT_SET();
    return '<div class="re-gname">' + esc(r.grinder) + '</div>' + dialSVG(scaleOf(r.grinder), num(r.grind_setting_num));
  }
  function profileHTML(r) {
    if (!hasProfile(r)) return NOT_SET();
    var ms = mlStages(r);
    if (ms.length) {
      var last = ms[ms.length - 1], y = num(r.yield_g), endMl = Math.max(last.to_ml != null ? last.to_ml : 0, y != null && y > last.from_ml ? y : last.from_ml + 10);
      var segsMl = ms.map(function (x, i) { var b = x.to_ml != null ? x.to_ml : (i < ms.length - 1 ? ms[i + 1].from_ml : endMl); return { a: x.from_ml, b: b, bar: x.bar, open: i === ms.length - 1 && x.to_ml == null }; });
      return chartSVG(0, segsMl, endMl, T('مل', 'ml')) + '<div class="re-cards">' + segsMl.map(function (x) {
        return '<div class="re-card">' + (x.open ? fs(x.a) + esc(T(' مل ← النهاية', ' ml → end')) : fs(x.a) + '–' + fs(x.b) + esc(T(' مل', ' ml'))) + ' · ' + fs(x.bar) + esc(T(' بار', ' bar')) + '</div>';
      }).join('') + '</div>';
    }
    if (r.pressure_profile_type === 'flat') {
      var pre = num(r.preinfusion_seconds), bar = num(r.target_bar), end = shotEnd(r, pre + 2);
      return '<div class="re-line">' + esc(T('تشريب ', 'Pre-infusion ')) + '<b>' + fs(pre) + esc(T(' ث', ' s')) + '</b> ' + (en() ? '→' : '←') + esc(T(' يرتقي إلى ', ' ramps to ')) + '<b>' + fs(bar) + esc(T(' بار', ' bar')) + '</b></div>' +
        chartSVG(pre, [{ a: pre, b: end, bar: bar }], end);
    }
    var st = stagesOf(r), pre0 = st[0].from_second, end2 = shotEnd(r, st[st.length - 1].from_second);
    var segs = st.map(function (s, i) { return { a: s.from_second, b: i < st.length - 1 ? st[i + 1].from_second : end2, bar: s.bar, ml: s.ml }; });
    var cards = '<div class="re-card re-mut">0–' + fs(pre0) + esc(T('ث', 's')) + ' · ' + esc(T('تشريب', 'Pre-infusion')) + '</div>' +
      segs.map(function (s) { return '<div class="re-card">' + fs(s.a) + '–' + fs(s.b) + esc(T('ث', 's')) + ' · ' + fs(s.bar) + esc(T(' بار', ' bar')) + (s.ml != null ? ' · ' + fs(s.ml) + esc(T(' مل', ' ml')) : '') + '</div>'; }).join('');
    return chartSVG(pre0, segs, end2) + '<div class="re-cards">' + cards + '</div>';
  }
  function viewHTML(r) {
    return '<div class="re-sec"><div class="re-h">' + esc(T('الطحنة', 'Grind')) + '</div>' + grindHTML(r) + '</div>' +
      '<div class="re-sec"><div class="re-h">' + esc(T('بروفايل الضغط', 'Pressure profile')) + '</div>' + profileHTML(r) + '</div>';
  }

  // ---------- التعديل ----------
  function editHTML(d) {
    var scs = S.scales.filter(usable);
    var opts = '<option value="">' + esc(T('— اختر الطاحونة —', '— Choose grinder —')) + '</option>' + scs.map(function (s) { return '<option value="' + esc(s.name) + '"' + (s.name === d.grinder ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('');
    var sc = scaleOf(d.grinder), rng = usable(sc) ? ' min="' + sc.dial_min + '" max="' + sc.dial_max + '" step="' + sc.step + '"' : '';
    var stages = (d.stages || []).map(function (s, i) {
      return '<div class="re-row" data-i="' + i + '"><label>' + esc(T('البار', 'Bar')) + '<input class="re-in" data-k="bar" type="number" inputmode="decimal" step="0.5" min="3" max="9" value="' + (s.bar == null ? '' : s.bar) + '"></label>' +
        '<label>' + esc(T('من الثانية', 'From second')) + '<input class="re-in" data-k="from" type="number" inputmode="decimal" step="0.5" min="0.5" value="' + (s.from_second == null ? '' : s.from_second) + '"></label>' +
        '<label>' + esc(T('المل', 'ml')) + '<input class="re-in" data-k="ml" type="number" inputmode="numeric" step="1" min="0" value="' + (s.ml == null ? '' : s.ml) + '"></label>' +
        '<button type="button" class="re-del" data-del="' + i + '" aria-label="' + esc(T('حذف', 'Delete')) + '">✕</button></div>';
    }).join('');
    return '<div class="re-form">' +
      '<div class="re-h">' + esc(T('تعديل الطحنة والضغط', 'Edit grind & pressure')) + '</div>' +
      '<div class="re-2"><label>' + esc(T('الطاحونة', 'Grinder')) + '<select id="re-grinder">' + opts + '</select></label>' +
      '<label>' + esc(T('رقم الطحنة', 'Grind setting')) + (usable(sc) ? ' <span class="re-hint">(' + sc.dial_min + '–' + sc.dial_max + ')</span>' : '') + '<input id="re-grind" type="number" inputmode="decimal"' + rng + ' value="' + (d.grind == null ? '' : d.grind) + '"' + (usable(sc) ? '' : ' disabled') + '></label></div>' +
      '<div class="re-err" id="re-gerr"></div>' +
      (d.mlMode ? '<div class="re-none">' + esc(T('بروفايل الضغط معتمد بالمل من مستشعر البارات في المختبر، وينعدّل من هناك.', 'The pressure profile is approved in ml from the bar sensor in the lab, and is edited there.')) + '</div>' : '<div class="re-seg"><button type="button" data-pt="flat" class="' + (d.type === 'flat' ? 'on' : '') + '">' + esc(T('ثابت', 'Flat')) + '</button><button type="button" data-pt="stepped" class="' + (d.type === 'stepped' ? 'on' : '') + '">' + esc(T('متدرّج', 'Stepped')) + '</button></div>' +
      (d.type === 'flat' ? '<div class="re-2"><label>' + esc(T('مدة التشريب (ث)', 'Pre-infusion (s)')) + '<input id="re-pre" type="number" inputmode="decimal" min="0" step="0.5" value="' + (d.pre == null ? '' : d.pre) + '"></label>' +
        '<label>' + esc(T('البار المستهدف', 'Target bar')) + '<input id="re-bar" type="number" inputmode="decimal" min="3" max="9" step="0.5" value="' + (d.bar == null ? '' : d.bar) + '"></label></div>' : '') +
      (d.type === 'stepped' ? '<div id="re-stages">' + stages + '</div><button type="button" class="re-add" id="re-add">' + esc(T('+ مرحلة', '+ Stage')) + '</button>' : '')) +
      '<div class="re-err" id="re-perr"></div>' +
      '<div class="re-acts"><button type="button" class="re-save" id="re-save">' + esc(T('حفظ', 'Save')) + '</button><button type="button" class="re-cancel" id="re-cancel">' + esc(T('إلغاء', 'Cancel')) + '</button></div></div>';
  }
  function draftOf(r) {
    return { grinder: r.grinder || '', grind: num(r.grind_setting_num), type: r.pressure_profile_type || '', pre: num(r.preinfusion_seconds), bar: num(r.target_bar),
      stages: stagesOf(r).map(function (s) { return { bar: s.bar, from_second: s.from_second, ml: s.ml }; }), mlMode: mlStages(r).length > 0 };
  }
  // يحوّل المسودة لشكل صف الوصفة عشان نرسمها مباشرة
  function draftRow(r, d) {
    var o = {}; for (var k in r) o[k] = r[k];
    o.grinder = d.grinder || null; o.grind_setting_num = d.gOk ? d.grind : (d.lastGood != null ? d.lastGood : null);
    if (d.mlMode) return o; // الضغط بالمل ما ينلمس من هنا
    o.pressure_profile_type = d.type || null; o.preinfusion_seconds = d.pre; o.target_bar = d.bar;
    o.pressure_stages = d.type === 'stepped' ? (d.stages || []).filter(function (s) { return s.bar != null && s.from_second != null && s.bar >= 3 && s.bar <= 9 && s.from_second > 0; }) : null;
    return o;
  }
  function grindCheck(d) {
    var sc = scaleOf(d.grinder);
    if (!d.grinder) return d.grind == null ? '' : T('اختر الطاحونة أول', 'Choose a grinder first');
    if (!usable(sc)) return T('هذي الطاحونة ما لها مدى مسجّل', 'This grinder has no dial range');
    if (d.grind == null) return '';
    var mn = Number(sc.dial_min), mx = Number(sc.dial_max), st = Number(sc.step);
    if (d.grind < mn || d.grind > mx) return T('الرقم برا مدى الطاحونة (' + mn + '–' + mx + ')', 'Out of grinder range (' + mn + '–' + mx + ')');
    var k = (d.grind - mn) / st; if (Math.abs(k - Math.round(k)) > 1e-6) return T('الرقم لازم يكون بخطوات ' + st, 'Must be in steps of ' + st);
    return '';
  }
  function profCheck(d) {
    if (d.mlMode || !d.type) return '';
    if (d.type === 'flat') {
      if (d.pre == null || d.bar == null) return T('اكتب مدة التشريب والبار المستهدف', 'Enter pre-infusion and target bar');
      if (d.pre < 0) return T('مدة التشريب ما تكون بالسالب', 'Pre-infusion cannot be negative');
      if (d.bar < 3 || d.bar > 9) return T('البار لازم بين 3 و 9', 'Bar must be 3–9');
      return '';
    }
    if (!d.stages.length) return T('أضف مرحلة وحدة على الأقل', 'Add at least one stage');
    for (var i = 0; i < d.stages.length; i++) {
      var s = d.stages[i];
      if (s.bar == null || s.from_second == null) return T('كمّل البار والثانية لكل مرحلة', 'Fill bar and second for every stage');
      if (s.bar < 3 || s.bar > 9) return T('البار لازم بين 3 و 9', 'Bar must be 3–9');
      if (s.ml != null && s.ml < 0) return T('المل ما يكون بالسالب', 'ml cannot be negative');
      if (s.from_second <= 0) return T('"من الثانية" لازم أكبر من صفر', '"From second" must be above 0');
      if (i && s.from_second === d.stages[i - 1].from_second) return T('فيه مرحلتين بنفس الثانية', 'Two stages share the same second');
    }
    return '';
  }

  function render(panel, r) {
    var d = panel.__draft;
    var row = d ? draftRow(r, d) : r;
    panel.querySelector('.re-view').innerHTML = viewHTML(row);
  }
  function openEdit(panel, r) {
    panel.__editing = true;
    var d = panel.__draft = draftOf(r);
    d.gOk = true; d.lastGood = d.grind;
    var box = panel.querySelector('.re-edit');
    panel.querySelector('.re-editbtn').style.display = 'none';
    function paint() {
      box.innerHTML = editHTML(d); wire();
      check(); render(panel, r);
    }
    function check() {
      var ge = grindCheck(d), pe = profCheck(d);
      d.gOk = !ge; if (!ge) d.lastGood = d.grind;
      box.querySelector('#re-gerr').textContent = ge;
      box.querySelector('#re-perr').textContent = pe;
      box.querySelector('#re-save').disabled = !!(ge || pe);
      return !(ge || pe);
    }
    function sortStages() { d.stages.sort(function (a, b) { if (a.from_second == null) return 1; if (b.from_second == null) return -1; return a.from_second - b.from_second; }); }
    function wire() {
      var g = box.querySelector('#re-grinder'), gi = box.querySelector('#re-grind');
      g.onchange = function () { d.grinder = g.value; var sc = scaleOf(d.grinder); if (usable(sc) && d.grind != null && (d.grind < sc.dial_min || d.grind > sc.dial_max)) d.grind = null; paint(); };
      gi.oninput = function () { d.grind = num(gi.value); check(); render(panel, r); };
      gi.onchange = function () { var v = num(gi.value); if (v != null) { d.grind = fx(v); gi.value = d.grind; } check(); render(panel, r); };
      Array.prototype.forEach.call(box.querySelectorAll('[data-pt]'), function (b) { b.onclick = function () {
        d.type = b.getAttribute('data-pt');
        if (d.type === 'stepped' && !d.stages.length) d.stages = [{ bar: null, from_second: null, ml: null }];
        paint();
      }; });
      var pre = box.querySelector('#re-pre'), bar = box.querySelector('#re-bar');
      if (pre) pre.oninput = function () { d.pre = num(pre.value); check(); render(panel, r); };
      if (bar) bar.oninput = function () { d.bar = num(bar.value); check(); render(panel, r); };
      Array.prototype.forEach.call(box.querySelectorAll('.re-row'), function (row) {
        var i = +row.getAttribute('data-i');
        Array.prototype.forEach.call(row.querySelectorAll('.re-in'), function (inp) {
          var dk = inp.getAttribute('data-k'), key = dk === 'bar' ? 'bar' : dk === 'ml' ? 'ml' : 'from_second';
          inp.oninput = function () { d.stages[i][key] = num(inp.value); check(); render(panel, r); };
          if (key === 'from_second') inp.onchange = function () { sortStages(); paint(); }; // ترتيب تلقائي حسب الثانية
        });
      });
      Array.prototype.forEach.call(box.querySelectorAll('[data-del]'), function (b) { b.onclick = function () { d.stages.splice(+b.getAttribute('data-del'), 1); paint(); }; });
      var add = box.querySelector('#re-add');
      if (add) add.onclick = function () {
        var lastS = d.stages.length ? d.stages[d.stages.length - 1].from_second : null;
        d.stages.push({ bar: null, from_second: lastS != null ? lastS + 6 : null, ml: null }); paint();
        var ins = box.querySelectorAll('.re-row .re-in[data-k="bar"]'); if (ins.length) ins[ins.length - 1].focus();
      };
      box.querySelector('#re-cancel').onclick = function () { closeEdit(panel, r); };
      box.querySelector('#re-save').onclick = function () { save(panel, r, d, this); };
    }
    paint();
  }
  function closeEdit(panel, r) {
    panel.__editing = false; panel.__draft = null;
    panel.querySelector('.re-edit').innerHTML = '';
    var eb = panel.querySelector('.re-editbtn'); if (eb) eb.style.display = '';
    render(panel, r);
  }
  function save(panel, r, d, btn) {
    if (grindCheck(d) || profCheck(d)) return;
    sortStagesFinal(d);
    var body = { grinder: d.grinder || null, grind_setting_num: d.grinder && d.grind != null ? fx(d.grind) : null };
    if (body.grind_setting_num != null) body.grind_setting = f1(body.grind_setting_num);
    if (d.mlMode) { /* بروفايل الضغط بالمل ينعدّل من المختبر، فما نرسله */ }
    else if (d.type === 'flat') { body.pressure_profile_type = 'flat'; body.preinfusion_seconds = d.pre; body.target_bar = d.bar; body.pressure_stages = null; }
    else if (d.type === 'stepped') { body.pressure_profile_type = 'stepped'; body.pressure_stages = d.stages.map(function (s) { var o = { bar: s.bar, from_second: s.from_second }; if (s.ml != null) o.ml = Math.round(s.ml); return o; }); body.preinfusion_seconds = d.stages[0].from_second; body.target_bar = null; }
    else { body.pressure_profile_type = null; body.preinfusion_seconds = null; body.target_bar = null; body.pressure_stages = null; }
    btn.disabled = true; btn.textContent = T('يحفظ…', 'Saving…');
    api('/rest/v1/recipes?id=eq.' + encodeURIComponent(r.id), { method: 'PATCH', prefer: 'return=representation', body: body }).then(function (rows) {
      if (!rows || !rows.length) throw new Error(T('ما عندك صلاحية تعديل الوصفات', 'You do not have permission to edit recipes'));
      for (var k in rows[0]) r[k] = rows[0][k];
      closeEdit(panel, r); toast(T('انحفظت الوصفة ✓', 'Recipe saved ✓'));
    }).catch(function (e) {
      btn.disabled = false; btn.textContent = T('حفظ', 'Save');
      var pe = panel.querySelector('#re-perr'); if (pe) pe.textContent = e.message;
    });
  }
  function sortStagesFinal(d) { if (d.stages) d.stages.sort(function (a, b) { return a.from_second - b.from_second; }); }
  function toast(msg) {
    var t = document.createElement('div'); t.className = 're-toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.style.opacity = '0'; }, 1800); setTimeout(function () { t.remove(); }, 2300);
  }

  // ---------- اللوحة ----------
  function buildPanel(r) {
    var p = document.createElement('div');
    p.id = 'rays-esp'; p.setAttribute('data-rid', r.id); p.dir = en() ? 'ltr' : 'rtl';
    p.innerHTML = '<div class="re-view"></div>' +
      (S.canEdit ? '<button type="button" class="re-editbtn">' + esc(T('تعديل', 'Edit')) + '</button><div class="re-edit"></div>' : '<div class="re-edit"></div>') +
      (S.canLab ? '<button type="button" class="re-lab"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="9" ry="3.4"/><path d="M7.6 7.2A6 6 0 0 1 11 5.6"/></svg>' + esc(T('اختبر وصفتك في الكرة', 'Test your recipe in the Orb')) + '</button>' : '');
    ['touchstart', 'touchmove', 'mousedown', 'pointerdown', 'click', 'keydown'].forEach(function (ev) { p.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    render(p, r);
    var eb = p.querySelector('.re-editbtn'); if (eb) eb.onclick = function () { openEdit(p, r); };
    var lb = p.querySelector('.re-lab'); if (lb) lb.onclick = function () {
      location.href = '/lab/?drink=espresso&crop=' + encodeURIComponent(r.product_id || r.id);
    };
    return p;
  }

  // ---------- إيجاد شاشة وصفة الاسبريسو ----------
  var MARK = ['الجرعة', 'الطحنة', 'الطاحونة', 'الحرارة', 'الوقت', 'المخرج', 'الريشيو', 'الخطوات', 'Dose', 'Grind', 'Grinder', 'Temp', 'Time', 'Yield', 'Ratio', 'Steps'];
  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }
  function visible(el) { var b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && b.bottom > 0 && getComputedStyle(el).visibility !== 'hidden'; }
  function byPath() {
    var p = decodeURIComponent(location.pathname + location.search);
    for (var i = 0; i < S.recipes.length; i++) { var id = S.recipes[i].id; var re = new RegExp('(^|[/=])' + id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[/&?#])'); if (re.test(p)) return S.recipes[i]; }
    return null;
  }
  function findTarget() {
    var names = {}; S.recipes.forEach(function (r) { if (r.name) names[norm(r.name)] = r; });
    var hits = [], seen = {}, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, marks = 0, txt;
    while ((n = w.nextNode())) {
      txt = norm(n.nodeValue); if (!txt) continue;
      var el = n.parentElement; if (!el || el.closest('#rays-esp')) continue;
      if (names[txt] && visible(el)) { hits.push({ r: names[txt], el: el }); seen[names[txt].id] = 1; }
      else if (MARK.indexOf(txt.replace(/[:：]$/, '')) >= 0 && visible(el)) marks++;
    }
    var pr = byPath();
    if (pr) { var h = hits.filter(function (x) { return x.r.id === pr.id; })[0]; return { r: pr, el: h ? h.el : null }; }
    if (Object.keys(seen).length !== 1 || marks < 2) return null; // شاشة الوصفة نفسها: اسم وصفة اسبريسو وحدة + حقول الوصفة
    return hits[0];
  }
  function scroller(el) {
    for (var e = el; e && e !== root; e = e.parentElement) {
      var o = getComputedStyle(e).overflowY;
      if ((o === 'auto' || o === 'scroll') && e.firstElementChild) return e;
    }
    return null;
  }
  function place(t) {
    var cur = document.getElementById('rays-esp');
    if (cur && cur.getAttribute('data-rid') === t.r.id && cur.isConnected && visible(cur.parentElement || cur)) return;
    if (cur && cur.__editing && cur.getAttribute('data-rid') === t.r.id) return;
    if (cur) cur.remove();
    var anchor = t.el;
    if (!anchor) return; // نحتاج اسم الوصفة ظاهر عشان نعرف وين نحط اللوحة
    var sc = scroller(anchor), host = sc ? sc.firstElementChild : null;
    if (!host) { host = anchor.parentElement && anchor.parentElement.parentElement || anchor.parentElement; }
    if (!host) return;
    host.appendChild(buildPanel(t.r)); // أسفل الوصفة
  }
  function scan() {
    if (/\/complaint\//.test(location.pathname)) { var c = document.getElementById('rays-esp'); if (c) c.remove(); return; }
    load(false);
    if (!S.recipes.length) return;
    var t = findTarget();
    var cur = document.getElementById('rays-esp');
    if (!t) { if (cur && !cur.__editing) cur.remove(); return; }
    place(t);
  }

  var css = document.createElement('style');
  css.textContent =
    '@font-face{font-family:RaysPlex;font-weight:400;src:url(/assets/node_modules/@expo-google-fonts/ibm-plex-sans-arabic/400Regular/IBMPlexSansArabic_400Regular.ba73b8c18f3ecabea995bfe7535607e1.ttf)}' +
    '@font-face{font-family:RaysPlex;font-weight:600;src:url(/assets/node_modules/@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold/IBMPlexSansArabic_600SemiBold.719a0ad23789571b3e5f40f95e50c791.ttf)}' +
    '@font-face{font-family:RaysPlex;font-weight:700;src:url(/assets/node_modules/@expo-google-fonts/ibm-plex-sans-arabic/700Bold/IBMPlexSansArabic_700Bold.db14cbdd87f0e4ad48c703f5313038f3.ttf)}' +
    '#rays-esp{font-family:RaysPlex,-apple-system,system-ui,sans-serif;color:' + TX + ';margin:14px 16px 24px;display:flex;flex-direction:column;gap:12px;-webkit-user-select:text;user-select:text}' +
    '#rays-esp svg text{font-family:RaysPlex,-apple-system,system-ui,sans-serif}' +
    '#rays-esp .re-sec,#rays-esp .re-form{background:' + CARD + ';border:1px solid ' + LINE + ';border-radius:18px;padding:14px}' +
    '#rays-esp .re-h{font-weight:700;font-size:15px;margin-bottom:8px}' +
    '#rays-esp .re-gname{text-align:center;font-weight:600;font-size:15px;color:' + TX + ';margin-bottom:2px}' +
    '#rays-esp .re-none{color:' + MUT + ';font-size:14px;padding:6px 0}' +
    '#rays-esp .re-line{font-size:15px;line-height:1.7}#rays-esp .re-line b{color:' + OR + '}' +
    '#rays-esp .re-cards{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
    '#rays-esp .re-card{background:rgba(239,231,211,.08);border:1px solid ' + LINE + ';border-radius:12px;padding:7px 11px;font-size:13.5px;font-weight:600;direction:ltr;unicode-bidi:plaintext}' +
    '#rays-esp .re-card.re-mut{color:' + MUT + ';font-weight:400}' +
    '#rays-esp button{font-family:inherit;cursor:pointer}' +
    '#rays-esp .re-editbtn{align-self:flex-start;background:transparent;color:' + TX + ';border:1px solid rgba(239,231,211,.35);border-radius:12px;padding:8px 18px;font-size:14px;font-weight:600}' +
    '#rays-esp .re-lab{display:flex;align-items:center;justify-content:center;gap:8px;background:' + OR + ';color:#fff;border:0;border-radius:14px;padding:13px;font-size:15px;font-weight:700}' +
    '#rays-esp label{display:flex;flex-direction:column;gap:5px;font-size:13px;color:' + MUT + ';flex:1;min-width:0}' +
    '#rays-esp input,#rays-esp select{font-family:inherit;font-size:16px;color:' + TX + ';background:rgba(239,231,211,.07);border:1px solid ' + LINE + ';border-radius:10px;padding:9px 10px;width:100%;box-sizing:border-box;direction:ltr;text-align:center}' +
    '#rays-esp select{direction:inherit;text-align:start}#rays-esp select option{background:' + CARD + '}' +
    '#rays-esp input:disabled{opacity:.45}' +
    '#rays-esp .re-2,#rays-esp .re-row{display:flex;gap:10px;align-items:flex-end;margin-bottom:8px}' +
    '#rays-esp .re-hint{font-size:11px}' +
    '#rays-esp .re-err{color:#FF8A6B;font-size:12.5px;min-height:0}#rays-esp .re-err:empty{display:none}' +
    '#rays-esp .re-seg{display:flex;background:rgba(239,231,211,.07);border-radius:12px;padding:3px;margin:10px 0}' +
    '#rays-esp .re-seg button{flex:1;background:transparent;border:0;color:' + MUT + ';padding:8px;border-radius:9px;font-size:14px;font-weight:600}' +
    '#rays-esp .re-seg button.on{background:' + OR + ';color:#fff}' +
    '#rays-esp .re-del{background:transparent;border:1px solid ' + LINE + ';color:' + MUT + ';border-radius:10px;width:40px;height:40px;flex:none;font-size:15px}' +
    '#rays-esp .re-add{background:transparent;border:1px dashed rgba(239,231,211,.35);color:' + TX + ';border-radius:10px;padding:8px;width:100%;font-size:14px;font-weight:600}' +
    '#rays-esp .re-acts{display:flex;gap:10px;margin-top:12px}' +
    '#rays-esp .re-save{flex:1;background:' + OR + ';color:#fff;border:0;border-radius:12px;padding:11px;font-size:15px;font-weight:700}#rays-esp .re-save:disabled{opacity:.4}' +
    '#rays-esp .re-cancel{background:transparent;color:' + TX + ';border:1px solid ' + LINE + ';border-radius:12px;padding:11px 16px;font-size:15px}' +
    '.re-toast{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);background:' + CARD + ';color:' + TX + ';border:1px solid ' + LINE + ';padding:10px 16px;border-radius:12px;z-index:99999;font-family:RaysPlex,system-ui,sans-serif;font-size:14px;transition:opacity .4s}';
  document.head.appendChild(css);

  var pending = false;
  function schedule() { if (pending) return; pending = true; setTimeout(function () { pending = false; try { scan(); } catch (e) {} }, 250); }
  new MutationObserver(function (m) {
    for (var i = 0; i < m.length; i++) { var tg = m[i].target; if (tg.nodeType === 3) tg = tg.parentElement; if (!tg || !tg.closest || !tg.closest('#rays-esp')) { schedule(); return; } }
  }).observe(root, { childList: true, subtree: true, characterData: true });
  addEventListener('popstate', schedule);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { load(true); schedule(); } });
  setInterval(schedule, 1500);
  schedule();
})();
