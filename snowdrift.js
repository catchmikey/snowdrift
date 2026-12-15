/*!
 * Snowdrift v1.0.7
 * Holiday effects that land on your actual website.
 * Snow piles up on your headings and buttons, string lights hang off the top
 * of the screen, and the glass frosts over. One script tag, zero dependencies.
 *
 * <script src="https://webodew.com/snowdrift/snowdrift-1.0.7.js" data-effects="snow lights" defer></script>
 *
 * MIT License. Made by Webodew (webodew.com).
 */
(function (win, doc) {
  'use strict';
  if (win.Snowdrift) return;

  var SCRIPT = doc.currentScript;
  var STORE_KEY = 'snowdrift:off';

  var DEFAULTS = {
    effects: 'snow lights',            // any mix of: snow, lights, frost
    surfaces: 'h1, h2, h3, button, .button, .w-button, img, [data-snowdrift]',
    flakes: 1,                          // density multiplier
    flakeSize: 1,                       // size multiplier for the flakes (1.3 = 30% bigger)
    clickPuff: true,                    // a little puff of snow wherever someone clicks or taps
    maxPile: 22,                        // tallest pile on any element, in px
    pileRate: 1,                        // how fast piles build up
    startPile: 0,                       // 0 to 1: piles already there when the page loads
    ground: true,                       // snowbank along the bottom of the screen
    groundHeight: 26,
    wind: 0.2,                          // -1 (blows left) to 1 (blows right)
    frostTarget: null,                  // CSS selector: frost one section instead of the whole screen
    frostStrength: 1,                   // 0 to 1: how thick the frost is
    frostFadeBottom: 0,                 // px: soften the bottom edge of a frostTarget so it melts into the next section
    lightsSag: 1.09,                    // how loose the light string hangs (1.01 tight, 1.15 droopy)
    lightsAnchor: null,                 // CSS selector of a fixed bar (e.g. your nav): the lights hang from its bottom edge
    snowman: false,                     // true, or a CSS selector: build a snowman out of the snowbank (only on pages that match)
    snowmanAfter: 45,                   // seconds on the page before he starts rolling himself up (0: already standing at load)
    snowmanAgain: 40,                   // seconds before he rebuilds after being knocked over
    sleigh: false,                      // Santa's sleigh flies along the bottom as a scroll-progress indicator
    sleighAvoid: null,                  // CSS selector: bottom bars (cookie banner...) the sleigh flies over
    weave: null,                        // CSS selector of a headline: a light string woven in front of and behind its letters
    drift: null,                        // CSS selector of headings whose snow drifts up against the base of the letters instead of sitting on top
    toggle: true,                       // small on/off button, bottom left
    remember: true,                     // the toggle remembers 'off' between visits (localStorage)
    until: null,                        // 'YYYY-MM-DD': switches itself off after this day
    zIndex: 2147483000,
    respectReducedMotion: true,
    autostart: true
  };

  // ---------------------------------------------------------------- helpers
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function makeCanvas(w, h) {
    var c = doc.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function bool(v) { return !(v === 'false' || v === '0' || v === 'off' || v === 'no'); }

  function readScriptOptions() {
    var o = {};
    if (!SCRIPT || !SCRIPT.dataset) return o;
    var d = SCRIPT.dataset;
    if (d.effects != null) o.effects = d.effects;
    if (d.surfaces) o.surfaces = d.surfaces;
    if (d.until) o.until = d.until;
    if (d.flakes) o.flakes = parseFloat(d.flakes);
    if (d.flakeSize) o.flakeSize = clamp(parseFloat(d.flakeSize) || 1, 0.3, 3);
    if (d.clickPuff != null) o.clickPuff = bool(d.clickPuff);
    if (d.maxPile) o.maxPile = parseFloat(d.maxPile);
    if (d.pileRate) o.pileRate = parseFloat(d.pileRate);
    if (d.startPile) o.startPile = clamp(parseFloat(d.startPile) || 0, 0, 1);
    if (d.frostTarget) o.frostTarget = d.frostTarget;
    if (d.frostStrength) o.frostStrength = clamp(parseFloat(d.frostStrength) || 1, 0, 1);
    if (d.frostFadeBottom) o.frostFadeBottom = Math.max(0, parseFloat(d.frostFadeBottom) || 0);
    if (d.wind) o.wind = parseFloat(d.wind);
    if (d.lightsSag) o.lightsSag = Math.max(1.005, parseFloat(d.lightsSag));
    if (d.lightsAnchor) o.lightsAnchor = d.lightsAnchor;
    if (d.snowman != null) o.snowman = (d.snowman === '' || d.snowman === 'true') ? true : (d.snowman === 'false' ? false : d.snowman);
    if (d.snowmanAfter) o.snowmanAfter = Math.max(0, parseFloat(d.snowmanAfter) || 0);
    if (d.snowmanAgain) o.snowmanAgain = Math.max(0, parseFloat(d.snowmanAgain) || 0);
    if (d.sleigh != null) o.sleigh = bool(d.sleigh);
    if (d.sleighAvoid) o.sleighAvoid = d.sleighAvoid;
    if (d.weave) o.weave = d.weave;
    if (d.drift) o.drift = d.drift;
    if (d.ground != null) o.ground = bool(d.ground);
    if (d.groundHeight) o.groundHeight = parseFloat(d.groundHeight);
    if (d.toggle != null) o.toggle = bool(d.toggle);
    if (d.remember != null) o.remember = bool(d.remember);
    if (d.autostart != null) o.autostart = bool(d.autostart);
    if (d.zIndex) o.zIndex = parseInt(d.zIndex, 10);
    return o;
  }

  function parseEffects(str) {
    var on = { snow: false, lights: false, frost: false };
    String(str || '').toLowerCase().split(/[\s,]+/).forEach(function (k) {
      if (k in on) on[k] = true;
    });
    return on;
  }

  function expired(until) {
    if (!until) return false;
    var end = new Date(until + 'T23:59:59');
    return !isNaN(end) && Date.now() > end.getTime();
  }

  // ------------------------------------------------------------- core state
  var opts = {};
  var on = { snow: false, lights: false, frost: false };
  var canvas = null, ctx = null, W = 0, H = 0, DPR = 1;
  var raf = 0, last = 0, time = 0, running = false, started = false;
  var toggleBtn = null, resizeTimer = 0, pendingHeight = false, lastWheel = -1e9;
  var pointer = { x: -9999, y: -9999, vx: 0, vy: 0, speed: 0, t: 0, inside: false };
  var scroll = { y: 0, vel: 0, delta: 0 };
  var blizzardUntil = 0;

  // ================================================================= SNOW
  var Snow = (function () {
    var COL = 4;                 // heightmap column width in px
    var flakes = [], puffs = [];
    var groups = [];             // one per matched element
    var groupByEl = (typeof Map !== 'undefined') ? new Map() : null;
    var occluders = [];          // fixed / sticky headers that sit above content
    var ground = null;
    var dotSprite = null, crystalSprite = null;
    var scanTimer = 0, shedCool = 0, sweepAcc = 0;
    var measureCtx = null;

    // ---- sprites
    function buildSprites() {
      dotSprite = makeCanvas(32, 32);
      var c = dotSprite.getContext('2d');
      var g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.45, 'rgba(255,255,255,1)');
      g.addColorStop(0.62, 'rgba(176,196,226,0.55)');
      g.addColorStop(1, 'rgba(176,196,226,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, 32, 32);

      crystalSprite = makeCanvas(64, 64);
      c = crystalSprite.getContext('2d');
      c.translate(32, 32);
      c.lineCap = 'round';
      [['rgba(110,135,180,0.45)', 4.5], ['#ffffff', 2.2]].forEach(function (pass) {
        c.strokeStyle = pass[0];
        c.lineWidth = pass[1];
        for (var a = 0; a < 6; a++) {
          c.save();
          c.rotate(a * Math.PI / 3);
          c.beginPath();
          c.moveTo(0, 0); c.lineTo(0, -26);
          c.moveTo(0, -11); c.lineTo(-7, -18);
          c.moveTo(0, -11); c.lineTo(7, -18);
          c.moveTo(0, -18); c.lineTo(-5, -23);
          c.moveTo(0, -18); c.lineTo(5, -23);
          c.stroke();
          c.restore();
        }
      });
    }

    // ---- flakes
    function resetFlake(f, anywhere) {
      var depth = Math.pow(Math.random(), 1.3);   // more far-away flakes than close ones
      f.depth = depth;
      f.r = (0.7 + depth * 2.7 + Math.random() * 0.5) * (opts.flakeSize || 1);
      f.x = rand(-60, W + 60);
      f.y = anywhere ? rand(-20, H) : rand(-40, -8);
      f.vy = 20 + depth * 58 + Math.random() * 14;
      f.sway = rand(6, 26);
      f.swayF = rand(0.4, 1.4);
      f.ph = rand(0, 6.283);
      f.collide = depth > 0.3;
      f.crystal = depth > 0.68 && Math.random() < 0.4;
      f.rot = rand(0, 6.283);
      f.vr = rand(-1, 1);
      f.alpha = 0.4 + depth * 0.6;
      f.gx = 0; f.gy = 0;
      return f;
    }

    function targetCount() {
      var base = (W * H) / 6500 * (opts.flakes || 1);
      var n = clamp(base, 50, 320);
      if (performance.now() < blizzardUntil) n *= 2.6;
      return Math.round(n);
    }

    // ---- surfaces
    function capAscent(el, style, fs) {
      // distance from the top of the text box to the top of the tallest glyph
      try {
        if (!measureCtx) measureCtx = makeCanvas(4, 4).getContext('2d');
        measureCtx.font = style.fontStyle + ' ' + style.fontWeight + ' ' + fs + 'px ' + style.fontFamily;
        var txt = (el.textContent || 'H').trim().slice(0, 60) || 'H';
        if (style.textTransform === 'uppercase') txt = txt.toUpperCase();
        var m = measureCtx.measureText(txt);
        if (m.fontBoundingBoxAscent && m.actualBoundingBoxAscent) {
          return Math.max(0, m.fontBoundingBoxAscent - m.actualBoundingBoxAscent);
        }
      } catch (e) {}
      return fs * 0.22;
    }

    function fontAscent(style, fs) {
      // distance from the top of the text box to the baseline
      try {
        if (!measureCtx) measureCtx = makeCanvas(4, 4).getContext('2d');
        measureCtx.font = style.fontStyle + ' ' + style.fontWeight + ' ' + fs + 'px ' + style.fontFamily;
        var m = measureCtx.measureText('H');
        if (m.fontBoundingBoxAscent) return m.fontBoundingBoxAscent;
      } catch (e) {}
      return fs * 0.9;
    }

    function isTextEl(el) {
      if (el.hasAttribute('data-snowdrift') && el.getAttribute('data-snowdrift') === 'box') return false;
      if (el.getAttribute('data-snowdrift') === 'text') return true;
      if (/^(BUTTON|IMG|INPUT|SVG|VIDEO|PICTURE|CANVAS|IFRAME)$/i.test(el.tagName)) return false;
      if (el.classList.contains('button') || el.classList.contains('w-button')) return false;
      return /^H[1-6]$/.test(el.tagName);
    }

    function lineBoxes(el, rect) {
      // One box per visual line, measured from the text itself (not the
      // elements around it), so a pile only covers the words. Each run of text
      // uses its own font for the gap above the glyphs, so mixed fonts in one
      // heading (a condensed caps line next to an italic serif) still line up.
      var walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
      var range = doc.createRange(), lines = [], insets = new Map(), node;
      while ((node = walker.nextNode())) {
        var txt = node.nodeValue;
        if (!txt || !/\S/.test(txt)) continue;
        var host = node.parentElement || el;
        var met = insets.get(host);
        if (met == null) {
          var hcs = getComputedStyle(host), hfs = parseFloat(hcs.fontSize) || 16;
          met = { inset: capAscent(host, hcs, hfs), asc: fontAscent(hcs, hfs) };
          insets.set(host, met);
        }
        var inset = met.inset;
        // skip leading/trailing spaces and closing punctuation, so the pile
        // stops at the last letter and never rests on a full stop
        var a = txt.search(/\S/), b = txt.length - (txt.match(/[\s.,!?;:\u2026"'\u201D\u2019)\]]*$/)[0].length);
        if (b <= a) continue;
        range.setStart(node, a); range.setEnd(node, b);
        var rects = range.getClientRects();
        for (var i = 0; i < rects.length; i++) {
          var r = rects[i];
          if (r.width < 2 || r.height < 2) continue;
          var glyphTop = r.top + inset, base = r.top + met.asc, hit = null;
          for (var j = 0; j < lines.length; j++) {
            var L = lines[j];
            if (r.top < L.bottom - 2 && r.bottom > L.top + 2 &&
                Math.abs((r.top + r.bottom) - (L.top + L.bottom)) < Math.max(r.height, L.bottom - L.top)) { hit = L; break; }
          }
          if (hit) {
            if (!hit.host) hit.host = host;
            hit.left = Math.min(hit.left, r.left);
            hit.right = Math.max(hit.right, r.right);
            hit.top = Math.min(hit.top, r.top);
            hit.bottom = Math.max(hit.bottom, r.bottom);
            hit.gt = Math.min(hit.gt, glyphTop);
            hit.bl = Math.max(hit.bl, base);
          } else {
            lines.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, gt: glyphTop, bl: base, host: host });
          }
        }
      }
      if (range.detach) range.detach();
      lines.sort(function (p, q) { return p.top - q.top; });
      return lines.map(function (l) {
        // offsets are kept against the line's own element, so if that element
        // moves on its own (a headline that slides in on scroll) the pile rides along
        var h = (l.host && l.host !== el && el.contains(l.host)) ? l.host : el;
        var hr = h === el ? rect : h.getBoundingClientRect();
        return { ox: l.left - hr.left, oy: l.gt - hr.top, ob: l.bl - hr.top, w: l.right - l.left, host: h === el ? null : h };
      });
    }

    function makeSurface(ox, oy, w, cap) {
      var n = Math.max(2, Math.ceil(w / COL));
      var s = { ox: ox, oy: oy, w: w, n: n, h: new Float32Array(n), caps: new Float32Array(n),
                sx: 0, sy: 0, vis: false, maxH: 0, cap: cap, glints: [], ph: rand(0, 50) };
      // Real snow never piles into a slab: the ends round off like a pillow and
      // the top rolls in soft lumps, so each column gets its own ceiling.
      var p1 = rand(0, 6.3), p2 = rand(0, 6.3), p3 = rand(0, 6.3);
      var f1 = COL / rand(70, 120), f2 = COL / rand(26, 40), f3 = COL / rand(11, 16);
      var R = Math.max(6, cap * 1.7);
      for (var i = 0; i < n; i++) {
        var edge = Math.min(i, n - 1 - i) * COL + COL * 0.5;
        var e = Math.min(1, edge / R), round = Math.sqrt(1 - (1 - e) * (1 - e));
        var lump = 0.76 + 0.14 * Math.sin(i * f1 + p1) + 0.07 * Math.sin(i * f2 + p2) + 0.03 * Math.sin(i * f3 + p3);
        s.caps[i] = Math.max(1, cap * round * lump);
      }
      var g = Math.max(1, Math.round(w / 70));
      for (var k = 0; k < g; k++) s.glints.push({ f: rand(0.08, 0.92), ph: rand(0, 50), sp: rand(0.6, 1.4) });
      return s;
    }

    function resample(oldS, newS) {
      if (!oldS) return newS;
      // same size: keep the pile's shape (each re-scan rolls new lumps, and a
      // full pile would otherwise jump to them every 1.2 seconds)
      if (oldS.n === newS.n) { newS.caps = oldS.caps; newS.glints = oldS.glints; }
      for (var i = 0; i < newS.n; i++) {
        var j = Math.min(oldS.n - 1, Math.floor(i * oldS.n / newS.n));
        newS.h[i] = Math.min(newS.caps[i], oldS.h[j]);
      }
      return newS;
    }

    function shown(el) {
      var cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05;
    }

    function hiddenByStyle(el) {
      var node = el, depth = 0;
      while (node && node.nodeType === 1 && depth < 4) {
        var cs = getComputedStyle(node);
        if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.08) return true;
        node = node.parentElement; depth++;
      }
      return false;
    }

    function scan() {
      var list;
      try { list = doc.querySelectorAll(opts.surfaces); } catch (e) { list = []; }
      var next = [], nextMap = groupByEl ? new Map() : null;
      for (var i = 0; i < list.length && next.length < 140; i++) {
        var el = list[i];
        if (el.closest('[data-snowdrift-ignore]')) continue;
        var rect = el.getBoundingClientRect();
        if (rect.width < 24 || rect.height < 4) continue;
        var prev = groupByEl ? groupByEl.get(el) : null;
        var g = { el: el, rect: rect, lines: [], hidden: hiddenByStyle(el), text: isTextEl(el), occ: null };
        var cap = Math.min(opts.maxPile, Math.max(4, rect.width * 0.2));
        if (g.text) {
          var cs = getComputedStyle(el), fs = parseFloat(cs.fontSize) || 16;
          var boxes = lineBoxes(el, rect);
          var lcap = Math.min(cap, fs * 0.55 + 3), drift = false;
          if (opts.drift) { try { drift = el.matches(opts.drift); } catch (e) {} }
          boxes.forEach(function (b, idx) {
            if (b.w < 14) return;
            if (drift) {
              // a drift banked up against the bottom of the letters, spilling a
              // little past the first and last letter
              var spill = fs * 0.04;
              var d = makeSurface(b.ox - spill, b.ob + fs * 0.012, b.w + spill * 2, fs * 0.24 + 2);
              d.host = b.host;
              // patchy, like snow that's been blown about: some stretches
              // mounded up, some thin, never one smooth pillow
              var q1 = rand(0, 6.3), q2 = rand(0, 6.3), q3 = rand(0, 6.3), sc = COL / Math.max(30, fs * 0.5);
              for (var dc = 0; dc < d.n; dc++) {
                var nz = 0.5 + 0.28 * Math.sin(dc * sc * 1.3 + q1) + 0.18 * Math.sin(dc * sc * 3.1 + q2) + 0.1 * Math.sin(dc * sc * 7.3 + q3);
                d.caps[dc] *= clamp(0.38 + 0.75 * nz, 0.3, 1);
              }
              if (!(prev && prev.lines[idx])) {
                // already banked up when the page loads, then it keeps growing
                for (var di = 0; di < d.n; di++) d.h[di] = d.caps[di] * (0.78 + 0.1 * Math.sin(di * 0.3 + q2));
              }
              g.lines.push(prev && prev.lines[idx] ? resample(prev.lines[idx], d) : d);
              return;
            }
            // pull the pile in from both ends so it sits on the letters, not past them
            var pad = Math.min(b.w * 0.05, fs * 0.08);
            var s = makeSurface(b.ox + pad, b.oy, b.w - pad * 2, idx === 0 ? lcap : Math.min(lcap, fs * 0.16 + 2));
            s.host = b.host;
            g.lines.push(prev && prev.lines[idx] ? resample(prev.lines[idx], s) : s);
          });
        } else {
          var s0 = makeSurface(0, 0, rect.width, cap);
          g.lines.push(prev && prev.lines[0] ? resample(prev.lines[0], s0) : s0);
        }
        if (!g.lines.length) continue;
        next.push(g);
        if (nextMap) nextMap.set(el, g);
      }
      groups = next;
      if (nextMap) groupByEl = nextMap;

      // fixed or sticky bars at the top: piles scrolling under them get hidden
      occluders = [];
      var cands = doc.querySelectorAll('header, nav, .w-nav, [data-snowdrift-cover]');
      for (var c = 0; c < cands.length && occluders.length < 6; c++) {
        var pos = getComputedStyle(cands[c]).position;
        if (pos === 'fixed' || pos === 'sticky' || cands[c].hasAttribute('data-snowdrift-cover')) occluders.push(cands[c]);
      }
      groups.forEach(function (gr) {
        for (var k = 0; k < occluders.length; k++) if (occluders[k].contains(gr.el)) gr.inside = true;
      });
    }

    function buildGround() {
      if (!opts.ground) { ground = null; return; }
      var gh = Math.min(opts.groundHeight, Math.max(10, H * 0.035));
      var old = ground;
      ground = makeSurface(0, 0, W, gh);
      for (var i = 0; i < ground.n; i++) {
        var x = i / ground.n;
        var wave = 0.62 + 0.22 * Math.sin(x * 9.1 + 1.3) + 0.16 * Math.sin(x * 23.7 + 4.1);
        ground.caps[i] = gh * clamp(wave, 0.25, 1);
      }
      if (old) resample(old, ground);
    }

    function place() {
      var occ = [];
      for (var k = 0; k < occluders.length; k++) {
        if (!shown(occluders[k])) continue;
        var r = occluders[k].getBoundingClientRect();
        if (r.height > 0 && r.top < H * 0.4) occ.push(r);
      }
      for (var i = 0; i < groups.length; i++) {
        var g = groups[i];
        var rect = g.el.getBoundingClientRect();
        g.rect = rect;
        var offscreen = g.hidden || rect.width === 0 || rect.bottom < -60 || rect.top > H + 60;
        for (var j = 0; j < g.lines.length; j++) {
          var s = g.lines[j];
          var hr = (s.host && !offscreen) ? s.host.getBoundingClientRect() : rect;
          s.sx = hr.left + s.ox;
          s.sy = hr.top + s.oy;
          var vis = !offscreen && s.sy > -30 && s.sy < H + 30;
          if (vis && !g.inside) {
            for (var o = 0; o < occ.length; o++) {
              var R = occ[o];
              if (s.sy < R.bottom && s.sy > R.top - 4 && s.sx < R.right && s.sx + s.w > R.left) { vis = false; break; }
            }
          }
          s.vis = vis;
        }
      }
      if (ground) { ground.sx = 0; ground.sy = H; ground.vis = true; }
    }

    // ---- pile physics
    function add(s, i, a) {
      if (i < 0 || i >= s.n) return;
      var v = s.h[i] + a;
      s.h[i] = v > s.caps[i] ? s.caps[i] : v;
    }

    function deposit(s, x, vol) {
      var i = Math.floor((x - s.sx) / COL);
      var a = vol * 1.7 * (opts.pileRate || 1);
      add(s, i, a * 0.4);
      add(s, i - 1, a * 0.2); add(s, i + 1, a * 0.2);
      add(s, i - 2, a * 0.1); add(s, i + 2, a * 0.1);
    }

    function relax(s) {
      var h = s.h, n = s.n, R = 1.15, maxH = 0;
      for (var i = 0; i < n - 1; i++) {
        var d = h[i] - h[i + 1], m;
        if (d > R) { m = (d - R) * 0.3; h[i] -= m; h[i + 1] += m; }
        else if (d < -R) { m = (-d - R) * 0.3; h[i + 1] -= m; h[i] += m; }
      }
      for (var k = 0; k < n; k++) {
        if (h[k] > s.caps[k]) h[k] = s.caps[k];
        if (h[k] < 0.02) h[k] = 0;
        if (h[k] > maxH) maxH = h[k];
      }
      s.maxH = maxH;
    }

    function tryLand(x, y, prevY, vol) {
      for (var i = 0; i < groups.length; i++) {
        var lines = groups[i].lines;
        for (var j = 0; j < lines.length; j++) {
          var s = lines[j];
          if (!s.vis || x < s.sx || x >= s.sx + s.w) continue;
          var col = Math.floor((x - s.sx) / COL);
          var top = s.sy - s.h[col];
          if (y >= top && prevY <= top + 6) {
            if (s.h[col] >= s.caps[col] - 0.1) return 'full';
            deposit(s, x, vol);
            return true;
          }
        }
      }
      if (ground) {
        var gi = clamp(Math.floor(x / COL), 0, ground.n - 1);
        if (y >= H - ground.h[gi]) { deposit(ground, x, vol * 0.6); return true; }
      }
      return false;
    }

    // ---- knocked-off snow
    function puff(x, y, vx, vy, r, life) {
      if (puffs.length > 900) return;
      puffs.push({ x: x, y: y, vx: vx, vy: vy, r: r, life: life || rand(2.2, 3.4), py: y });
    }

    function burst(s, power) {
      for (var i = 0; i < s.n; i++) {
        var amt = s.h[i] * power;
        if (amt < 0.3) continue;
        s.h[i] -= amt;
        var x = s.sx + i * COL + COL / 2, y = s.sy - s.h[i];
        var count = Math.min(4, Math.ceil(amt / 2.4));
        for (var k = 0; k < count; k++) {
          puff(x + rand(-2, 2), y - rand(0, amt), rand(-90, 90), rand(-380, -140), rand(1, 2.6));
        }
      }
    }

    function sweep(dt) {
      var sp = pointer.speed;
      if (sp < 110 || !pointer.inside) return;
      var R = 22, px = pointer.x, py = pointer.y;
      var strength = (0.6 + sp / 700) * 3.2 * Math.min(2, dt * 60);
      var all = ground ? [{ lines: [ground] }].concat(groups) : groups;
      for (var g = 0; g < all.length; g++) {
        var lines = all[g].lines;
        for (var l = 0; l < lines.length; l++) {
          var s = lines[l];
          if (!s.vis || s.maxH < 0.3) continue;
          if (px < s.sx - R || px > s.sx + s.w + R) continue;
          if (py > s.sy + 10 || py < s.sy - s.maxH - R) continue;
          var i0 = Math.max(0, Math.floor((px - R - s.sx) / COL));
          var i1 = Math.min(s.n - 1, Math.ceil((px + R - s.sx) / COL));
          for (var i = i0; i <= i1; i++) {
            if (s.h[i] <= 0) continue;
            var cx = s.sx + i * COL + COL / 2, dx = Math.abs(cx - px);
            var top = s.sy - s.h[i];
            if (dx > R || py < top - R * 0.7) continue;
            var take = Math.min(s.h[i], strength * (1 - dx / R));
            s.h[i] -= take;
            sweepAcc += take;
            while (sweepAcc > 2.1) {
              sweepAcc -= 2.1;
              puff(cx, top, pointer.vx * rand(0.2, 0.5) + rand(-50, 50),
                   pointer.vy * rand(0.15, 0.35) - rand(80, 220), rand(1, 2.4));
            }
          }
        }
      }
    }

    function shed() {
      // a hard flick of the scroll wheel shakes snow loose
      if (shedCool > 0 || Math.abs(scroll.vel) < 2600 || performance.now() - lastWheel > 250) return;
      shedCool = 0.12;
      for (var g = 0; g < groups.length; g++) {
        var lines = groups[g].lines;
        for (var l = 0; l < lines.length; l++) {
          var s = lines[l];
          if (!s.vis || s.maxH < 1) continue;
          for (var i = 0; i < s.n; i += 2) {
            var amt = s.h[i] * 0.22;
            if (amt < 0.6) continue;
            s.h[i] -= amt;
            if (i + 1 < s.n) s.h[i + 1] -= Math.min(s.h[i + 1], amt);
            puff(s.sx + i * COL, s.sy - s.h[i], rand(-60, 60), rand(-60, 40), rand(1, 2.2));
          }
        }
      }
    }

    // ---- frame
    function update(dt) {
      var want = targetCount();
      while (flakes.length < want) flakes.push(resetFlake({}, flakes.length < want * 0.9 && time < 0.2));
      if (flakes.length > want + 20) flakes.length = want;

      scanTimer -= dt;
      if (scanTimer <= 0) { scan(); scanTimer = 1.2; }
      place();
      shedCool -= dt;
      shed();
      sweep(dt);

      var windNow = (opts.wind || 0) * 60 + Math.sin(time * 0.13) * 14 + Math.sin(time * 0.41) * 7;
      if (performance.now() < blizzardUntil) windNow += 90;
      var gustOn = pointer.speed > 60 && pointer.inside;
      var decay = Math.exp(-2.4 * dt);

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.ph += f.swayF * dt;
        f.rot += f.vr * dt;
        if (gustOn) {
          var dx = f.x - pointer.x, dy = f.y - pointer.y, d2 = dx * dx + dy * dy;
          if (d2 < 14400) {
            var k = (1 - Math.sqrt(d2) / 120) * (0.4 + f.depth) * dt * 2.4;
            f.gx += pointer.vx * k; f.gy += pointer.vy * k;
          }
        }
        f.gx *= decay; f.gy *= decay;
        var prevY = f.y;
        f.x += (windNow * (0.45 + f.depth * 0.8) + Math.cos(f.ph) * f.sway + f.gx) * dt;
        f.y += (f.vy + f.gy) * dt;

        if (f.collide && f.y > 0) {
          var res = tryLand(f.x, f.y, prevY, f.r / (opts.flakeSize || 1));
          if (res === true) { resetFlake(f, false); continue; }
        }
        if (f.y > H + 12) resetFlake(f, false);
        else if (f.x < -80) f.x += W + 160;
        else if (f.x > W + 80) f.x -= W + 160;
      }

      for (var p = puffs.length - 1; p >= 0; p--) {
        var q = puffs[p];
        q.vy += 620 * dt;
        q.vx *= Math.exp(-1.4 * dt);
        q.py = q.y;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.life -= dt;
        var dead = q.life <= 0 || q.y > H + 20;
        if (!dead && q.vy > 0 && tryLand(q.x, q.y, q.py, q.r * 0.8) === true) dead = true;
        if (dead) puffs.splice(p, 1);
      }

      for (var g = 0; g < groups.length; g++) {
        var lines = groups[g].lines;
        for (var l = 0; l < lines.length; l++) if (lines[l].vis) relax(lines[l]);
      }
      if (ground) relax(ground);
    }

    function pilePath(s, sink) {
      // sink > 0 traces a slightly lower contour (used for the contact shadow)
      var x0 = s.sx, y0 = s.sy, h = s.h, n = s.n, ph = s.ph || 0;
      function yAt(i) { return y0 - h[i] + (sink ? Math.min(sink, h[i] * 0.45) : 0); }
      // the snow sags a little over the front edge, in soft scallops, instead
      // of stopping on a ruler-straight line
      function lip(i) { return Math.min(h[i] * 0.2, 3.2) * (0.55 + 0.45 * Math.sin(i * 0.55 + ph)); }
      ctx.moveTo(x0 + 1, y0 + lip(0));
      // rounded end
      ctx.quadraticCurveTo(x0 - h[0] * 0.3 - 1, y0 - h[0] * 0.2, s.sx + COL / 2, yAt(0));
      var px = s.sx + COL / 2, py = yAt(0);
      for (var i = 1; i < n; i++) {
        var x = s.sx + i * COL + COL / 2, y = yAt(i);
        ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        px = x; py = y;
      }
      var xe = s.sx + s.w;
      ctx.quadraticCurveTo(xe + h[n - 1] * 0.3 + 1, y0 - h[n - 1] * 0.2, xe - 1, y0 + lip(n - 1));
      // back along the underside
      var bx = xe - 1, by = y0 + lip(n - 1);
      for (var k = n - 2; k >= 0; k -= 2) {
        var lx = s.sx + k * COL + COL / 2, ly = y0 + lip(k);
        ctx.quadraticCurveTo(bx, by, (bx + lx) / 2, (by + ly) / 2);
        bx = lx; by = ly;
      }
      ctx.lineTo(x0 + 1, y0 + lip(0));
    }

    function drawPile(s) {
      if (s.maxH < 0.5) return;
      var y0 = s.sy;
      // soft contact shadow under the snow
      ctx.save();
      ctx.translate(0, 1.6);
      ctx.fillStyle = 'rgba(20,35,70,0.16)';
      ctx.beginPath(); pilePath(s, 1.6); ctx.closePath(); ctx.fill();
      ctx.restore();
      // the pile itself: bright on top, cooler toward the ledge
      var grad = ctx.createLinearGradient(0, y0 - s.maxH, 0, y0 + 3);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#f4f8fd');
      grad.addColorStop(1, '#d9e4f2');
      ctx.fillStyle = grad;
      ctx.beginPath(); pilePath(s, 0); ctx.closePath(); ctx.fill();
      // shade that follows the lumps: a copy of the top contour, dropped and
      // nudged right, tints everything below each bump, so the mounds read as
      // round shapes lit from the upper left instead of a flat band
      if (s.maxH > 3) {
        ctx.save();
        ctx.beginPath(); pilePath(s, 0); ctx.closePath(); ctx.clip();
        var drop = Math.max(2.5, s.maxH * 0.42);
        var sh = ctx.createLinearGradient(0, y0 - s.maxH + drop, 0, y0 + 3);
        sh.addColorStop(0, 'rgba(140,166,206,0)');
        sh.addColorStop(0.35, 'rgba(140,166,206,0.34)');
        sh.addColorStop(1, 'rgba(118,146,192,0.58)');
        ctx.translate(Math.min(3, s.maxH * 0.12), drop);
        ctx.fillStyle = sh;
        ctx.beginPath(); pilePath(s, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // cool rim so it reads on white sites too (clipped so bare stretches stay invisible)
      ctx.save();
      ctx.beginPath(); ctx.rect(s.sx - 4, y0 - s.maxH - 4, s.w + 8, s.maxH + 3.2); ctx.clip();
      ctx.strokeStyle = 'rgba(105,130,178,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath(); pilePath(s, 0); ctx.stroke();
      ctx.restore();
      // glints
      for (var g = 0; g < s.glints.length; g++) {
        var gl = s.glints[g];
        var i = Math.floor(gl.f * s.n);
        if (s.h[i] < 5) continue;
        var tw = Math.sin(time * gl.sp * 2.2 + gl.ph);
        if (tw < 0.82) continue;
        var a = (tw - 0.82) / 0.18;
        var gx = s.sx + i * COL + 2, gy = y0 - s.h[i] + 2.5, sz = 2 + a * 2.5;
        ctx.strokeStyle = 'rgba(255,255,255,' + a.toFixed(2) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(gx - sz, gy); ctx.lineTo(gx + sz, gy);
        ctx.moveTo(gx, gy - sz); ctx.lineTo(gx, gy + sz);
        ctx.stroke();
      }
    }

    function draw() {
      for (var g = 0; g < groups.length; g++) {
        var lines = groups[g].lines;
        for (var l = 0; l < lines.length; l++) if (lines[l].vis) drawPile(lines[l]);
      }
      Snowman.draw();
      if (ground) drawPile(ground);

      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        if (f.y < -20) continue;
        ctx.globalAlpha = f.alpha;
        if (f.crystal) {
          var s = f.r * 3.4;
          ctx.save();
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.drawImage(crystalSprite, -s, -s, s * 2, s * 2);
          ctx.restore();
        } else {
          var d = f.r * 2.6;
          ctx.drawImage(dotSprite, f.x - d / 2, f.y - d / 2, d, d);
        }
      }
      for (var p = 0; p < puffs.length; p++) {
        var q = puffs[p], pd = q.r * 2.6;
        ctx.globalAlpha = 0.95 * Math.min(1, q.life / 0.35);   // melt away instead of popping out
        ctx.drawImage(dotSprite, q.x - pd / 2, q.y - pd / 2, pd, pd);
      }
      ctx.globalAlpha = 1;
    }

    return {
      init: function () { if (!dotSprite) buildSprites(); scan(); buildGround(); },
      resize: function () { scan(); buildGround(); },
      frame: function (dt) { update(dt); draw(); },
      // a click or tap anywhere: a little puff of snow pops out of that spot,
      // arcs up and out, and falls away (landing on a pile adds to it)
      spray: function (x, y) {
        var size = opts.flakeSize || 1;
        for (var i = 0; i < 18; i++) {
          var a = -Math.PI / 2 + rand(-1.25, 1.25), v = rand(120, 380);
          puff(x + rand(-3, 3), y + rand(-3, 3), Math.cos(a) * v, Math.sin(a) * v, rand(1.1, 2.7) * size, rand(0.8, 1.4));
        }
      },
      click: function (x, y) {
        for (var g = 0; g < groups.length; g++) {
          var gr = groups[g], r = gr.rect;
          if (!r || x < r.left || x > r.right) continue;
          for (var l = 0; l < gr.lines.length; l++) {
            var s = gr.lines[l];
            if (!s.vis || s.maxH < 0.8) continue;
            if (y > s.sy - s.maxH - 16 && y < Math.max(r.bottom, s.sy + 24)) burst(s, 0.9);
          }
        }
        if (ground && ground.maxH > 1 && y > H - ground.maxH - 16) burst(ground, 0.7);
      },
      clear: function () {
        groups.forEach(function (g) { g.lines.forEach(function (s) { s.h.fill(0); s.maxH = 0; }); });
        if (ground) { ground.h.fill(0); ground.maxH = 0; }
        puffs.length = 0;
      },
      fill: function (amount) {
        // pre-load piles (handy for screenshots and demos)
        var all = groups.reduce(function (a, g) { return a.concat(g.lines); }, ground ? [ground] : []);
        all.forEach(function (s) {
          var p1 = rand(0, 6.3), p2 = rand(0, 6.3), f1 = rand(0.05, 0.09), f2 = rand(0.17, 0.27);
          for (var i = 0; i < s.n; i++) {
            var bump = 0.78 + 0.13 * Math.sin(i * f1 + p1) + 0.09 * Math.sin(i * f2 + p2);
            s.h[i] = Math.max(s.h[i], s.caps[i] * amount * bump);
          }
          relax(s);
        });
      },
      stats: function () {
        return { flakes: flakes.length, puffs: puffs.length, surfaces: groups.reduce(function (a, g) { return a + g.lines.length; }, 0) };
      },
      // hooks the snowman uses to sit in, dig out of and fall back into the bank
      groundAt: function (x) {
        if (!ground) return 0;
        return ground.h[clamp(Math.floor(x / COL), 0, ground.n - 1)] || 0;
      },
      moveGround: function (x, w, amt) {
        if (!ground) return;
        var a = Math.floor((x - w / 2) / COL), b = Math.ceil((x + w / 2) / COL);
        for (var i = a; i <= b; i++) {
          if (i < 0 || i >= ground.n) continue;
          var f = 1 - Math.abs((i * COL - x) / (w / 2 + 1));
          if (f <= 0) continue;
          ground.h[i] = clamp(ground.h[i] + amt * f, 0, ground.caps[i]);
        }
      },
      puff: puff
    };
  })();

  // =============================================================== SNOWMAN
  // Stay on the page a while and the snowbank rolls itself up into a snowman
  // in the bottom-right corner, one ball at a time. His eyes and nose follow
  // the pointer, he waves when it comes close, and a click knocks him back
  // into the snow (he rebuilds later).
  var Snowman = (function () {
    var state = 'wait', wait = 0, t = 0, again = false, look = 0, lookY = 0, tilt = 0, tiltV = 0, waveAmt = 0, hit = null, g = null;
    var STICK = '#6B4A2B', COAL = '#1E1B18', CARROT = '#EE7B22', SCARF = '#BE1B34', STRIPE = '#F2C14E';

    function enabled() {
      var sm = opts.snowman;
      if (!sm || !on.snow) return false;
      if (sm === true) return true;
      try { return !!doc.querySelector(sm); } catch (e) { return false; }
    }
    function prog(a, b) { return clamp((t - a) / (b - a), 0, 1); }
    function back(p) { var c1 = 1.9, c3 = c1 + 1; return p <= 0 ? 0 : 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); }

    function geometry() {
      var k = W < 600 ? 1.2 : 1.72;
      var r1 = 24 * k, r2 = 17 * k, r3 = 12.5 * k;
      var x = W - (W < 600 ? 64 : 112);
      var base = H - Snow.groundAt(x) + r1 * 0.32;
      var y1 = base - r1, y2 = y1 - r1 - r2 * 0.62, y3 = y2 - r2 - r3 * 0.68;
      return { k: k, x: x, r1: r1, r2: r2, r3: r3, y1: y1, y2: y2, y3: y3 };
    }

    function ensureHit() {
      if (hit) return;
      hit = doc.createElement('div');
      hit.className = 'snowdrift-snowman';
      hit.setAttribute('aria-hidden', 'true');
      hit.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;display:none;cursor:pointer;background:transparent;z-index:' + opts.zIndex + ';-webkit-tap-highlight-color:transparent;';
      hit.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); knock(); });
      hit.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); });
      doc.body.appendChild(hit);
    }

    function knock() {
      if (state === 'wait' || !g) return;
      var balls = [[g.x, g.y1, g.r1], [g.x, g.y2, g.r2], [g.x, g.y3, g.r3]];
      balls.forEach(function (b) {
        var n = Math.round(b[2] * 1.6);
        for (var i = 0; i < n; i++) {
          var a = rand(0, Math.PI * 2), d = rand(0, b[2]);
          Snow.puff(b[0] + Math.cos(a) * d, b[1] + Math.sin(a) * d, Math.cos(a) * rand(60, 220), -rand(120, 360), rand(1.2, 3));
        }
      });
      Snow.moveGround(g.x, g.r1 * 3.4, 9 * g.k);
      state = 'wait'; wait = 0; t = 0; again = true; waveAmt = 0;
      if (hit) hit.style.display = 'none';
    }

    function update(dt) {
      if (!enabled()) { if (hit) hit.style.display = 'none'; return; }
      if (state === 'wait') {
        // snowmanAfter 0: he's already standing when the page loads (and waves hello)
        if (!again && opts.snowmanAfter <= 0) { state = 'build'; t = 5.5; return; }
        wait += dt;
        if (wait >= (again ? opts.snowmanAgain : opts.snowmanAfter)) { state = 'build'; t = 0; }
        return;
      }
      t += dt;
      g = geometry();
      // the first ball is rolled out of the bank: the snow under him thins out
      if (t < 1.3) Snow.moveGround(g.x, g.r1 * 4, -5 * dt * g.k);
      // eyes and nose follow the pointer, and he waves when it comes close
      var target = pointer.inside ? clamp((pointer.x - g.x) / 260, -1, 1) : 0;
      var targetY = pointer.inside ? clamp((pointer.y - g.y3) / 320, -1, 1) : 0;
      look += (target - look) * Math.min(1, dt * 5);
      lookY += (targetY - lookY) * Math.min(1, dt * 5);
      // the head turns and tilts toward the pointer on a soft spring, so it
      // overshoots a touch and settles, like he's really turning to look
      tiltV += ((look * 0.32 - tilt) * 70 - tiltV * 9) * dt;
      tilt += tiltV * dt;
      var near = pointer.inside && Math.abs(pointer.x - g.x) < 220 && Math.abs(pointer.y - g.y2) < 240;
      var greet = t > 5.6 && t < 7.4;
      waveAmt += ((near || greet ? 1 : 0) - waveAmt) * Math.min(1, dt * 6);
      ensureHit();
      var top = g.y3 - g.r3 - 4, left = g.x - g.r1 - 14;
      hit.style.display = 'block';
      hit.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(top) + 'px)';
      hit.style.width = Math.round(g.r1 * 2 + 28) + 'px';
      hit.style.height = Math.round(g.y1 + g.r1 - top) + 'px';
    }

    function ball(cx, cy, r) {
      if (r <= 0.5) return;
      var gr = ctx.createRadialGradient(cx - r * 0.38, cy - r * 0.42, r * 0.08, cx, cy, r);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.55, '#f1f6fc');
      gr.addColorStop(1, '#c6d6eb');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(105,130,178,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    function dot(x, y, r, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    function arm(x, y, ang, len, side) {
      ctx.strokeStyle = STICK; ctx.lineWidth = 2.4 * g.k; ctx.lineCap = 'round';
      var ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey);
      // two little twig fingers
      var fx = x + Math.cos(ang) * len * 0.72, fy = y + Math.sin(ang) * len * 0.72;
      ctx.moveTo(fx, fy); ctx.lineTo(fx + Math.cos(ang - side * 0.7) * len * 0.3, fy + Math.sin(ang - side * 0.7) * len * 0.3);
      ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(ang + side * 0.5) * len * 0.18, ey + Math.sin(ang + side * 0.5) * len * 0.18);
      ctx.stroke();
    }

    function draw() {
      if (state === 'wait' || !g) return;
      var k = g.k, x = g.x;
      var p1 = back(prog(0, 1.3)), p2 = prog(1.5, 2.4), p3 = prog(2.7, 3.5);
      var pFace = back(prog(3.9, 4.3)), pArms = prog(4.4, 4.9), pScarf = back(prog(4.9, 5.3));
      var y2 = g.y2 - Math.pow(1 - p2, 2) * 46 * k, y3 = g.y3 - Math.pow(1 - p3, 2) * 46 * k;
      ctx.save();
      // soft shadow on the bank
      ctx.fillStyle = 'rgba(20,35,70,0.14)';
      ctx.beginPath(); ctx.ellipse(x + 3, g.y1 + g.r1 * 0.78, g.r1 * 1.15 * p1, g.r1 * 0.22 * p1, 0, 0, Math.PI * 2); ctx.fill();
      // arms go behind the middle ball
      if (pArms > 0) {
        var len = 26 * k * pArms;
        arm(x - g.r2 * 0.8, y2 - g.r2 * 0.05, Math.PI + 0.45, len, -1);
        var wave = -0.55 - waveAmt * (0.55 + Math.sin(time * 11) * 0.42);
        arm(x + g.r2 * 0.8, y2 - g.r2 * 0.05, wave, len, 1);
      }
      ball(x, g.y1, g.r1 * p1);
      if (p2 > 0) ball(x, y2, g.r2 * back(p2));
      if (p3 > 0) {
        ctx.save();
        ctx.translate(x, y3 + g.r3); ctx.rotate(tilt); ctx.translate(-x, -(y3 + g.r3));
        ball(x, y3, g.r3 * back(p3));
        ctx.restore();
      }
      // coal buttons
      if (pFace > 0) {
        var br = 1.9 * k * pFace;
        dot(x, y2 - g.r2 * 0.32, br, COAL); dot(x, y2 + g.r2 * 0.22, br, COAL);
      }
      // scarf: a band at the neck and a tail that sways in the wind
      if (pScarf > 0) {
        var ny = y3 + g.r3 * 0.78, nw = g.r3 * 1.05 * pScarf, nh = 4.6 * k * pScarf;
        ctx.save();
        ctx.translate(x - g.r3 * 0.45, ny);
        ctx.rotate(0.12 + Math.sin(time * 2.1) * 0.08 + (opts.wind || 0) * 0.15);
        ctx.fillStyle = SCARF; ctx.fillRect(-2.6 * k, 0, 5.6 * k * pScarf, 15 * k * pScarf);
        ctx.fillStyle = STRIPE; ctx.fillRect(-2.6 * k, 10 * k * pScarf, 5.6 * k * pScarf, 1.6 * k);
        ctx.restore();
        ctx.fillStyle = SCARF;
        ctx.beginPath(); ctx.ellipse(x, ny, nw, nh, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = STRIPE;
        ctx.fillRect(x - nw * 0.55, ny - 0.8 * k, 2 * k, 1.6 * k);
        ctx.fillRect(x + nw * 0.25, ny - 0.8 * k, 2 * k, 1.6 * k);
      }
      // face: coal eyes, carrot nose, coal smile, all turning toward the pointer
      if (pFace > 0) {
        ctx.save();
        ctx.translate(x, y3 + g.r3); ctx.rotate(tilt); ctx.translate(-x, -(y3 + g.r3));
        // turning: the face slides round the head (and up or down) and the
        // eye on the far side gets a little smaller, like it's going round the curve
        var fx = x + look * g.r3 * 0.4, fy = lookY * g.r3 * 0.18;
        y3 += fy;
        var ey = y3 - g.r3 * 0.2, er = 1.7 * k * pFace;
        var gap = g.r3 * 0.34 * (1 - Math.abs(look) * 0.22);
        dot(fx - gap, ey, er * (1 - Math.max(0, look) * 0.3), COAL); dot(fx + gap, ey, er * (1 + Math.min(0, look) * 0.3), COAL);
        var dir = look < -0.04 ? -1 : 1, nl = g.r3 * (0.5 + 0.55 * Math.abs(look)) * pFace, ny2 = y3 + g.r3 * 0.06;
        ctx.fillStyle = CARROT;
        ctx.beginPath();
        ctx.moveTo(fx, ny2 - 1.9 * k); ctx.lineTo(fx + dir * nl, ny2 + 1.2 * k); ctx.lineTo(fx, ny2 + 1.9 * k);
        ctx.closePath(); ctx.fill();
        // a smile: the middle coal sits lowest and the ends curl up (1.0.7; the
        // old curve had the middle highest, which read as a frown)
        for (var m = -2; m <= 2; m++) dot(fx + m * g.r3 * 0.21 * (1 - Math.abs(look) * 0.2), y3 + g.r3 * (0.17 + (1 - m * m / 4) * 0.2), 1.15 * k * pFace, COAL);
        y3 -= fy;
        ctx.restore();
      }
      ctx.restore();
    }

    return {
      update: update,
      draw: function () { if (enabled()) draw(); },
      hide: function () { if (hit) hit.style.display = 'none'; },
      // where he stands (for the sleigh to hop over), or null while he isn't built
      pos: function () { return (enabled() && state !== 'wait' && g) ? { x: g.x, top: g.y3 - g.r3 - 6, r: g.r1 } : null; },
      knock: knock,
      remove: function () { if (hit) hit.remove(); hit = null; }
    };
  })();


  // ================================================================ SLEIGH
  // Santa and four reindeer fly along the bottom of the screen as a reading-
  // progress indicator: peeking in on the left at the top of the page, across
  // the screen as you scroll, arriving on the right at the end. The reindeer
  // gallop while you scroll and glide when you stop; scroll back up and the
  // sleigh turns around. It hops over the snowman.
  var Sleigh = (function () {
    var x = null, face = 1, faceS = 1, amp = 0, phase = 0, lastY = null, sparks = [], lift = 0, last = null;
    var RED = '#BE1B34', GOLD = '#F2C14E', DEER = '#8A5A33', DEER_D = '#6B4423', ANTLER = '#4A3020';

    function progress() {
      var max = (doc.documentElement.scrollHeight || doc.body.scrollHeight) - H;
      if (max < 200) return -1;
      return clamp((win.scrollY || win.pageYOffset || 0) / max, 0, 1);
    }

    function deer(cx, s, lead, bob) {
      var y = -18 + bob;
      // legs: front pair swings forward, back pair back; tucked when gliding
      ctx.strokeStyle = DEER_D; ctx.lineWidth = 1.9; ctx.lineCap = 'round';
      var tuck = 0.55;
      [[cx + 5.5, tuck + s], [cx + 3, tuck - s * 0.7], [cx - 5.5, -tuck - s], [cx - 3, -tuck + s * 0.7]].forEach(function (L) {
        ctx.beginPath(); ctx.moveTo(L[0], y + 3); ctx.lineTo(L[0] + Math.sin(L[1]) * 9, y + 3 + Math.cos(L[1]) * 9); ctx.stroke();
      });
      // body, neck, head
      ctx.fillStyle = DEER;
      ctx.beginPath(); ctx.ellipse(cx, y, 9.5, 5, -0.08, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(cx + 5, y - 3); ctx.lineTo(cx + 10, y - 10); ctx.lineTo(cx + 13, y - 8); ctx.lineTo(cx + 9, y + 0.5); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 13.5, y - 10, 4.6, 2.8, 0.35, 0, Math.PI * 2); ctx.fill();
      // tail
      ctx.fillStyle = '#F2EEE6';
      ctx.beginPath(); ctx.ellipse(cx - 9.5, y - 2.5, 2.2, 1.5, -0.6, 0, Math.PI * 2); ctx.fill();
      // antlers
      ctx.strokeStyle = ANTLER; ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(cx + 11, y - 12); ctx.lineTo(cx + 9, y - 19); ctx.moveTo(cx + 9.8, y - 15.5); ctx.lineTo(cx + 6.5, y - 17.5);
      ctx.moveTo(cx + 12.5, y - 12.5); ctx.lineTo(cx + 13, y - 19.5); ctx.moveTo(cx + 12.8, y - 16.5); ctx.lineTo(cx + 15.8, y - 18.5);
      ctx.stroke();
      // eye
      ctx.fillStyle = '#1E1B18'; ctx.beginPath(); ctx.arc(cx + 13.6, y - 11, 0.8, 0, Math.PI * 2); ctx.fill();
      // Rudolph
      if (lead) {
        ctx.save(); ctx.shadowColor = '#FF3B4E'; ctx.shadowBlur = 8;
        ctx.fillStyle = '#E3263F'; ctx.beginPath(); ctx.arc(cx + 18, y - 9, 2.1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      // gold harness band
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(cx + 4, y - 4.6); ctx.lineTo(cx + 5.5, y + 4.6); ctx.stroke();
    }

    function sleighBody() {
      // sack
      ctx.fillStyle = '#2E7D4F';
      ctx.beginPath(); ctx.ellipse(-73, -29, 8, 9, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1F5A39'; ctx.fillRect(-76, -39, 5, 3);
      // Santa
      ctx.fillStyle = RED;
      ctx.beginPath(); ctx.ellipse(-60, -28, 8.5, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F2C9A6'; ctx.beginPath(); ctx.arc(-56.5, -39, 4.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.ellipse(-55.5, -33.5, 4.6, 5, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = RED;
      ctx.beginPath(); ctx.moveTo(-61.5, -41.5); ctx.lineTo(-52, -42); ctx.quadraticCurveTo(-58, -52, -66, -47); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-62, -43.5, 10.5, 2.6);
      ctx.beginPath(); ctx.arc(-66.5, -46.5, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1E1B18'; ctx.beginPath(); ctx.arc(-55, -39.6, 0.8, 0, Math.PI * 2); ctx.fill();
      // arm with the reins
      ctx.strokeStyle = RED; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-57, -29); ctx.lineTo(-47, -27); ctx.stroke();
      // sleigh: runner with a curl, struts, body
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-84, -2); ctx.lineTo(-40, -2); ctx.quadraticCurveTo(-31, -2, -32, -9); ctx.quadraticCurveTo(-33, -13, -37, -11); ctx.stroke();
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-76, -2); ctx.lineTo(-76, -9); ctx.moveTo(-50, -2); ctx.lineTo(-50, -9); ctx.stroke();
      ctx.fillStyle = RED;
      ctx.beginPath();
      ctx.moveTo(-86, -30); ctx.quadraticCurveTo(-89, -12, -80, -9); ctx.lineTo(-46, -9);
      ctx.quadraticCurveTo(-38, -10, -38, -20); ctx.quadraticCurveTo(-44, -18, -48, -21); ctx.lineTo(-80, -21);
      ctx.quadraticCurveTo(-82, -27, -86, -30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-84, -15); ctx.quadraticCurveTo(-62, -12, -42, -15); ctx.stroke();
    }

    function draw(cx, cy, k, flip, s, bob) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k * flip, k);
      // a soft light halo so it reads on the dark green blocks too
      ctx.shadowColor = 'rgba(255,255,255,0.45)'; ctx.shadowBlur = 5;
      // reins from Santa's hand to the lead pair
      ctx.strokeStyle = GOLD; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-47, -27); ctx.quadraticCurveTo(10, -12 + bob, 66, -21 + bob); ctx.stroke();
      for (var i = 0; i < 4; i++) deer(-20 + i * 28, Math.sin(phase + i * 0.9) * 0.75 * s, i === 3, Math.sin(phase * 0.5 + i) * 1.4 * s);
      sleighBody();
      ctx.restore();
    }

    function frame(dt) {
      var p = progress();
      if (p < 0) { sparks.length = 0; return; }
      var k = W < 600 ? 0.78 : 1;
      var L = 170 * k;
      // the group's origin is the middle of the train; front is +88k, back -88k
      var x0 = -20 * k, x1 = W - 96 * k;
      var target = x0 + (x1 - x0) * p;
      if (x === null) x = target;
      var dx = target - x;
      x += dx * Math.min(1, dt * 7);
      var vx = dx * 7;
      // which way it faces follows the scroll direction, and turns round smoothly
      var sy = win.scrollY || 0;
      if (lastY !== null && Math.abs(sy - lastY) > 0.5) face = sy > lastY ? 1 : -1;
      lastY = sy;
      faceS += (face - faceS) * Math.min(1, dt * 6);
      // gallop while moving, glide when still
      amp += ((Math.abs(vx) > 6 ? 1 : 0) - amp) * Math.min(1, dt * 4);
      phase += dt * (6 + Math.min(14, Math.abs(vx) / 30));
      // height: above the snow (higher on phones, clear of the toolbar and the
      // snow toggle), plus a hop over the snowman
      var base = H - (W < 600 ? 100 : 72);
      var want = 0, sm = Snowman.pos();
      if (sm) {
        var reach = L * 0.55 + sm.r + 30, d = Math.abs(x - sm.x);
        if (d < reach) {
          var need = Math.max(0, base - (sm.top - 12));
          want = need * Math.pow(Math.cos((d / reach) * Math.PI / 2), 0.6);
        }
      }
      // fly over any bottom bar (a cookie banner) the sleigh would cross
      if (opts.sleighAvoid) {
        var av = null;
        try { av = doc.querySelectorAll(opts.sleighAvoid); } catch (e) { av = []; }
        for (var a2 = 0; a2 < av.length; a2++) {
          var R = av[a2].getBoundingClientRect();
          if (!R.width || !R.height || R.top > base) continue;
          var half = L * 0.55;
          if (x + half > R.left - 20 && x - half < R.right + 20) want = Math.max(want, base - (R.top - 8));
        }
      }
      lift += (want - lift) * Math.min(1, dt * 5);
      last = { x: x, y: base - lift, lift: lift, face: face };
      var cy = base - lift + Math.sin(time * 1.6) * 2.5;
      // sparkle trail behind the sleigh while it moves
      if (Math.abs(vx) > 15) {
        var n = Math.min(4, Math.abs(vx) * dt / 5 + rand(0, 1));
        for (var j = 0; j < n; j++) {
          sparks.push({ x: x - faceS * 86 * k + rand(-4, 4), y: cy - 14 * k + rand(-8, 8), vx: -faceS * rand(10, 40), vy: rand(10, 40), life: rand(0.6, 1.1), t: 0, r: rand(0.8, 2.2), gold: Math.random() < 0.7 });
        }
      }
      if (sparks.length > 160) sparks.splice(0, sparks.length - 160);
      for (var q = sparks.length - 1; q >= 0; q--) {
        var sp = sparks[q];
        sp.t += dt; if (sp.t >= sp.life) { sparks.splice(q, 1); continue; }
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        var a = 1 - sp.t / sp.life, r = sp.r * (0.6 + a * 0.6);
        ctx.globalAlpha = a;
        ctx.fillStyle = sp.gold ? GOLD : '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(sp.x, sp.y - r * 2); ctx.lineTo(sp.x + r * 0.5, sp.y - r * 0.5); ctx.lineTo(sp.x + r * 2, sp.y);
        ctx.lineTo(sp.x + r * 0.5, sp.y + r * 0.5); ctx.lineTo(sp.x, sp.y + r * 2); ctx.lineTo(sp.x - r * 0.5, sp.y + r * 0.5);
        ctx.lineTo(sp.x - r * 2, sp.y); ctx.lineTo(sp.x - r * 0.5, sp.y - r * 0.5); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
      var flip = Math.abs(faceS) < 0.08 ? (faceS < 0 ? -0.08 : 0.08) : faceS;
      draw(x, cy, k, flip, amp, amp);
    }

    return { frame: frame, state: function () { return last; }, reset: function () { x = null; lastY = null; sparks.length = 0; } };
  })();

  // ================================================================ LIGHTS
  var Lights = (function () {
    var pts = [], sticks = [], bulbs = [], swags = [];
    var COLORS = ['#ff3b30', '#ffc531', '#25d366', '#2f9bff', '#ff5fc8', '#ff8a1f'];
    var glow = {};
    var acc = 0, STEP = 1 / 120, mode = 0, modeT = 0, offY = 0, anchorEl = null, anchorCool = 0;

    // lightsAnchor: hang the strings from the bottom edge of a bar instead of the top of the screen
    function anchorOffset() {
      if (!opts.lightsAnchor) return 0;
      if (--anchorCool <= 0 || !anchorEl) { anchorCool = 30; anchorEl = doc.querySelector(opts.lightsAnchor); }
      if (!anchorEl) return 0;
      return Math.max(0, anchorEl.getBoundingClientRect().bottom);
    }

    function glowSprite(color) {
      if (glow[color]) return glow[color];
      var c = makeCanvas(64, 64), x = c.getContext('2d');
      var g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, color);
      g.addColorStop(0.25, color + 'aa');
      g.addColorStop(1, color + '00');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      glow[color] = c;
      return c;
    }

    function point(x, y, pinned) {
      var p = { x: x, y: y, px: x, py: y, pinned: !!pinned };
      pts.push(p);
      return p;
    }

    function build() {
      pts = []; sticks = []; bulbs = []; swags = [];
      var nSwags = Math.max(2, Math.round(W / 330));
      var span = (W + 40) / nSwags;
      var top = -3, seg = 13;
      var anchors = [];
      for (var a = 0; a <= nSwags; a++) anchors.push(point(-20 + a * span, top, true));
      var ci = 0;
      for (var s = 0; s < nSwags; s++) {
        var A = anchors[s], B = anchors[s + 1];
        var n = Math.ceil(span / seg);
        var rest = (span * (opts.lightsSag || 1.09)) / n;
        var chain = [A];
        for (var i = 1; i < n; i++) chain.push(point(A.x + (B.x - A.x) * i / n, top));
        chain.push(B);
        for (var k = 0; k < chain.length - 1; k++) sticks.push({ a: chain[k], b: chain[k + 1], len: rest });
        for (var b = 2; b < chain.length - 1; b += 3) {
          var node = chain[b];
          var bulb = point(node.x, node.y + 9);
          sticks.push({ a: node, b: bulb, len: 9 });
          bulbs.push({ node: node, p: bulb, color: COLORS[ci % COLORS.length], idx: ci,
                       ph: rand(0, 6.28), sp: rand(1.5, 3.2) });
          ci++;
        }
        swags.push(chain);
      }
    }

    function step(dt) {
      var g = 1500 * dt * dt;
      var py0 = pointer.y - offY;
      var push = pointer.inside && py0 > -20 && py0 < 140;
      var kick = clamp(scroll.delta, -60, 60) * 0.06;
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        if (p.pinned) continue;
        var vx = (p.x - p.px) * 0.993, vy = (p.y - p.py) * 0.993;
        p.px = p.x; p.py = p.y;
        p.x += vx;
        p.y += vy + g;
        if (kick) p.y -= kick * rand(0.5, 1);
        if (push) {
          var dx = p.x - pointer.x, dy = p.y - py0, d = Math.sqrt(dx * dx + dy * dy), R = 24;
          if (d < R && d > 0.01) {
            var m = (R - d) / d;
            p.x += dx * m * 0.6; p.y += dy * m * 0.6;
            p.px -= pointer.vx * dt * 0.35; p.py -= pointer.vy * dt * 0.35;
          }
        }
      }
      for (var it = 0; it < 8; it++) {
        for (var s = 0; s < sticks.length; s++) {
          var st = sticks[s], a = st.a, b = st.b;
          var ddx = b.x - a.x, ddy = b.y - a.y, dist = Math.sqrt(ddx * ddx + ddy * ddy) || 0.001;
          var diff = (dist - st.len) / dist;
          if (a.pinned) { b.x -= ddx * diff; b.y -= ddy * diff; }
          else if (b.pinned) { a.x += ddx * diff; a.y += ddy * diff; }
          else {
            a.x += ddx * diff * 0.5; a.y += ddy * diff * 0.5;
            b.x -= ddx * diff * 0.5; b.y -= ddy * diff * 0.5;
          }
        }
      }
    }

    function brightness(b) {
      switch (mode) {
        case 1: // chase
          var c = ((b.idx - time * 7) % 4 + 4) % 4;
          return c < 1.3 ? 1 : 0.25;
        case 2: // alternate
          return ((b.idx + Math.floor(time * 1.6)) % 2) ? 1 : 0.2;
        default: // twinkle
          return 0.6 + 0.4 * Math.sin(time * b.sp + b.ph);
      }
    }

    function draw() {
      ctx.save();
      if (offY) ctx.translate(0, offY);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#2e5238';
      ctx.lineWidth = 2.2;
      for (var s = 0; s < swags.length; s++) {
        var ch = swags[s];
        ctx.beginPath();
        ctx.moveTo(ch[0].x, ch[0].y);
        for (var i = 1; i < ch.length - 1; i++) {
          var mx = (ch[i].x + ch[i + 1].x) / 2, my = (ch[i].y + ch[i + 1].y) / 2;
          ctx.quadraticCurveTo(ch[i].x, ch[i].y, mx, my);
        }
        ctx.lineTo(ch[ch.length - 1].x, ch[ch.length - 1].y);
        ctx.stroke();
      }
      for (var k = 0; k < bulbs.length; k++) {
        var b = bulbs[k], n = b.node, p = b.p;
        var br = brightness(b);
        var ang = Math.atan2(p.y - n.y, p.x - n.x) - Math.PI / 2;
        // halo
        var gs = 30 + br * 22;
        ctx.globalAlpha = 0.18 + br * 0.5;
        ctx.drawImage(glowSprite(b.color), p.x - gs / 2 + Math.sin(-ang) * 4, p.y - gs / 2 + Math.cos(ang) * 4, gs, gs);
        ctx.globalAlpha = 1;
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.rotate(ang);
        // socket
        ctx.fillStyle = '#1f3a28';
        ctx.fillRect(-2.6, 0, 5.2, 5.5);
        // bulb
        ctx.beginPath();
        ctx.moveTo(-3.2, 5);
        ctx.bezierCurveTo(-5.6, 9, -4.6, 15.5, 0, 18);
        ctx.bezierCurveTo(4.6, 15.5, 5.6, 9, 3.2, 5);
        ctx.closePath();
        ctx.fillStyle = b.color;
        ctx.globalAlpha = 0.45 + br * 0.55;
        ctx.fill();
        ctx.globalAlpha = 0.35 + br * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(-1.4, 9.5, 1.1, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
      }
      ctx.restore();
    }

    return {
      sprite: glowSprite,
      init: build,
      resize: build,
      frame: function (dt) {
        modeT += dt;
        if (modeT > 9) { modeT = 0; mode = (mode + 1) % 3; }
        acc += dt;
        var steps = 0;
        while (acc >= STEP && steps < 5) { step(STEP); acc -= STEP; steps++; }
        if (steps === 5) acc = 0;
        offY = anchorOffset();
        draw();
      }
    };
  })();

  // ================================================================= WEAVE
  // A string of lights along each line of a headline. It starts hidden behind
  // the first letter, rests on the tops of a few letters, dips between them
  // (behind one letter, in front of the next) and ends hidden behind the last
  // letter. The "behind" parts are drawn on a canvas under the headline's own
  // text (z-index -1 inside it), so the real glyphs hide the wire and the
  // bulbs back there glow through the gaps.
  var Weave = (function () {
    var COLORS = ['#ff3b30', '#ffc531', '#25d366', '#2f9bff', '#ff5fc8', '#ff8a1f'];
    var el = null, back = null, bctx = null, ox = 0, oy = 0, BW = 0, BH = 0;
    var path = [], bulbs = [], cap = 60, S = 1;
    var measureCool = 0, lastW = -1, wasOn = false, findCool = 0, measurer = null;
    var ALNUM = /[0-9A-Za-zÀ-ɏ]/;

    function find() {
      if (el && el.isConnected) return el;
      if (--findCool > 0) return null;
      findCool = 60;
      try { el = opts.weave ? doc.querySelector(opts.weave) : null; } catch (e) { el = null; }
      if (!el) return null;
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
      el.style.isolation = 'isolate';
      back = doc.createElement('canvas');
      back.className = 'snowdrift-weave';
      back.setAttribute('aria-hidden', 'true');
      back.style.cssText = 'position:absolute;left:0;top:0;z-index:-1;pointer-events:none;';
      el.insertBefore(back, el.firstChild);
      bctx = back.getContext('2d');
      lastW = -1;
      return el;
    }

    function fontMetrics(node) {
      var cs = getComputedStyle(node);
      if (!measurer) measurer = makeCanvas(4, 4).getContext('2d');
      measurer.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var m = measurer.measureText('H'), fs = parseFloat(cs.fontSize) || 16;
      return { asc: m.fontBoundingBoxAscent || fs * 0.9, cap: m.actualBoundingBoxAscent || fs * 0.7, font: measurer.font };
    }

    // every visible character's box, grouped into the lines the browser laid out
    function readLines(er) {
      var walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), node, range = doc.createRange();
      var out = [], cur = null, met = null, metFor = null, space = false;
      while ((node = walker.nextNode())) {
        var txt = node.nodeValue;
        if (node.parentNode !== metFor) { metFor = node.parentNode; met = fontMetrics(metFor); }
        for (var i = 0; i < txt.length; i++) {
          if (/\s/.test(txt[i])) { space = true; continue; }
          range.setStart(node, i); range.setEnd(node, i + 1);
          var r = range.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          var base = r.top - er.top + met.asc, capTop = base - met.cap;
          if (!cur || Math.abs(capTop - cur.capTop) > met.cap * 0.5) {
            cur = { capTop: capTop, base: base, cap: met.cap, letters: [] };
            out.push(cur);
            space = false;
          }
          cur.letters.push({ l: r.left - er.left, r: r.right - er.left, word: space, a: ALNUM.test(txt[i]), back: false, ch: txt[i], font: met.font, cap: met.cap });
          space = false;
        }
      }
      return out.filter(function (ln) { return ln.letters.some(function (L) { return L.a; }); });
    }

    // a point well inside a letter's ink, near its middle, where a wire end
    // can hide (the glyph is drawn and scanned for its widest solid run)
    var inkCache = {};
    function inkPoint(L, ln) {
      var w = L.r - L.l, key = L.ch + L.font;
      if (!inkCache[key]) {
        var best = null;
        try {
          var cw = Math.ceil(w) + 8, ch = Math.ceil(L.cap * 1.6), base = ch - L.cap * 0.3;
          var cv = makeCanvas(cw, ch), x = cv.getContext('2d');
          x.font = L.font; x.textBaseline = 'alphabetic'; x.fillStyle = '#000';
          x.fillText(L.ch, 4, base);
          var data = x.getImageData(0, 0, cw, ch).data;
          [0.55, 0.45, 0.65, 0.35, 0.75].forEach(function (f) {
            var y = Math.round(base - L.cap * f), run = 0, bestRun = 0, bestEnd = 0;
            for (var col = 0; col <= cw; col++) {
              if (col < cw && data[(y * cw + col) * 4 + 3] > 160) run++;
              else { if (run > bestRun) { bestRun = run; bestEnd = col; } run = 0; }
            }
            var cx = bestEnd - bestRun / 2 - 4, score = bestRun - Math.abs(cx - w / 2) * 0.3;
            if (bestRun >= L.cap * 0.14 && (!best || score > best.score)) best = { fx: cx / w, f: f, score: score };
          });
        } catch (e) {}
        inkCache[key] = best || { fx: 0.5, f: 0.5 };
      }
      var b = inkCache[key];
      return { x: L.l + w * b.fx, y: ln.base - ln.cap * b.f };
    }

    function add(x, y, bk, w, kind) { path.push({ x: x, y: y, back: bk, w: w || 0, kind: kind || 0 }); }



    function measure() {
      var er = el.getBoundingClientRect();
      var lines = readLines(er);
      path = []; bulbs = [];
      if (!lines.length) return;
      cap = lines[0].cap;
      S = clamp(cap / 95, 0.5, 1.5);
      var vwL = -er.left + 4, vwR = doc.documentElement.clientWidth - er.left - 4;

      for (var k = 0; k < lines.length; k++) {
        var ln = lines[k], L = ln.letters;
        var A = L.filter(function (x) { return x.a; });
        if (A.length < 2) continue;
        var hook = ln.capTop - 1.2 * S;
        var first = A[0], last = A[A.length - 1];
        // the string starts and ends hidden inside the first and last letters
        // and rests on the tops of a few letters in between
        var spacing = ln.cap * 2.4, hooks = [];
        var pc = (first.l + first.r) / 2;
        for (var i = 1; i < A.length - 1; i++) {
          var c = (A[i].l + A[i].r) / 2;
          if (c - pc >= spacing * (hooks.length ? 1 : 0.55) && (last.l + last.r) / 2 - c >= spacing * 0.45) { hooks.push(A[i]); pc = c; }
        }
        var j = 0;
        for (var q = 0; q < L.length; q++) {
          if (L[q] === first || L[q] === last) { L[q].back = true; j = 1; continue; }
          if (hooks.indexOf(L[q]) >= 0) { L[q].back = false; j = 0; continue; }
          if (L[q].word) j = 0;
          L[q].back = (j % 2) === 0;
          j++;
        }
        var behind = function (x) {
          for (var z = 0; z < L.length; z++) if (x >= L[z].l - 0.5 && x <= L[z].r + 0.5) return L[z].back;
          return false;
        };
        var p0 = inkPoint(first, ln), p1 = inkPoint(last, ln);
        var pts = [p0].concat(hooks.map(function (hk) { return { x: (hk.l + hk.r) / 2, y: hook }; }), [p1]);
        add(p0.x, p0.y, true, 0, 1);
        path[path.length - 1].brk = true;
        for (var h = 0; h < pts.length - 1; h++) {
          var a0 = pts[h], a1 = pts[h + 1], span = a1.x - a0.x;
          var sag = Math.min(ln.cap * 0.3, span * 0.2), steps = Math.max(6, Math.round(span / 3));
          for (var s = 1; s <= steps; s++) {
            var u = s / steps, x = a0.x + span * u, w = 4 * u * (1 - u);
            add(x, a0.y + (a1.y - a0.y) * u + sag * w, behind(x), w, (h === 0 && x < first.r) || (h === pts.length - 2 && x > last.l) ? 1 : 0);
          }
        }
      }

      // bulbs every so often along the wire (not on the tucked ends)
      var gap = cap * 0.85, run = gap * 0.5, idx = 0;
      for (var p = 1; p < path.length; p++) {
        var a0 = path[p - 1], a1 = path[p];
        if (a1.brk) { run = gap * 0.5; continue; }
        run += Math.sqrt((a1.x - a0.x) * (a1.x - a0.x) + (a1.y - a0.y) * (a1.y - a0.y));
        if (a1.brk || a1.kind === 1) { run = gap * 0.5; continue; }
        if (run >= gap) {
          run = 0;
          bulbs.push({ i: p, idx: idx, color: COLORS[idx % COLORS.length], ph: rand(0, 6.28), sp: rand(1.4, 3), ang: 0, av: 0 });
          idx++;
        }
      }
      for (var pp = 0; pp < path.length; pp++) path[pp].ph = pp * 0.02;

      // the back canvas only covers the string (plus glow), never past the screen edge
      var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, m = cap * 0.5 + 24;
      for (var b = 0; b < path.length; b++) {
        minX = Math.min(minX, path[b].x); maxX = Math.max(maxX, path[b].x);
        minY = Math.min(minY, path[b].y); maxY = Math.max(maxY, path[b].y);
      }
      ox = Math.max(vwL - 4, Math.floor(minX - m)); oy = Math.floor(minY - m);
      var right = Math.min(vwR + 4, Math.ceil(maxX + m)), w2 = Math.max(1, right - ox), h2 = Math.ceil(maxY + m + 24 * S) - oy;
      back.style.left = ox + 'px'; back.style.top = oy + 'px';
      if (w2 !== BW || h2 !== BH) {
        BW = w2; BH = h2;
        back.width = Math.round(w2 * DPR); back.height = Math.round(h2 * DPR);
        back.style.width = w2 + 'px'; back.style.height = h2 + 'px';
      }
    }

    function py(p) { return p.y + p.w * cap * 0.035 * Math.sin(time * 1.2 + p.ph); }

    function brightness(b) {
      var mode = Math.floor(time / 9) % 3;
      if (mode === 1) { var c = ((b.idx - time * 7) % 5 + 5) % 5; return c < 1.4 ? 1 : 0.22; }
      if (mode === 2) return ((b.idx + Math.floor(time * 1.6)) % 2) ? 1 : 0.2;
      return 0.6 + 0.4 * Math.sin(time * b.sp + b.ph);
    }

    function strokeRuns(c, wantBack) {
      var open = false;
      c.beginPath();
      for (var i = 0; i < path.length; i++) {
        var p = path[i];
        if (p.brk) open = false;
        if (p.back === wantBack) {
          if (!open) {
            // start from the previous point so runs join without a gap
            var q = i > 0 && !p.brk ? path[i - 1] : p;
            c.moveTo(q.x, py(q)); open = true;
          }
          c.lineTo(p.x, py(p));
        } else if (open) { if (!p.brk) c.lineTo(p.x, py(p)); open = false; }
      }
      c.stroke();
    }

    function drawBulb(c, b, x, y, br) {
      var gs = (34 + br * 26) * S;
      c.globalAlpha = 0.2 + br * 0.55;
      c.drawImage(Lights.sprite(b.color), x - Math.sin(b.ang) * 11 * S - gs / 2, y + Math.cos(b.ang) * 11 * S - gs / 2, gs, gs);
      c.globalAlpha = 1;
      c.save();
      c.translate(x, y);
      c.rotate(b.ang);
      c.scale(S, S);
      c.fillStyle = '#1f3a28';
      c.fillRect(-2.6, 0, 5.2, 5.5);
      c.beginPath();
      c.moveTo(-3.2, 5);
      c.bezierCurveTo(-5.6, 9, -4.6, 15.5, 0, 18);
      c.bezierCurveTo(4.6, 15.5, 5.6, 9, 3.2, 5);
      c.closePath();
      c.fillStyle = b.color;
      c.globalAlpha = 0.5 + br * 0.5;
      c.fill();
      c.globalAlpha = 0.35 + br * 0.5;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.ellipse(-1.4, 9.5, 1.1, 3, 0, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
      c.restore();
    }


    function draw(c, wantBack) {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.strokeStyle = '#1d3626';
      c.lineWidth = Math.max(1.8, 2.3 * S);
      strokeRuns(c, wantBack);
      c.strokeStyle = 'rgba(120,170,130,.55)';
      c.lineWidth = Math.max(0.7, 0.9 * S);
      strokeRuns(c, wantBack);
      for (var k = 0; k < bulbs.length; k++) {
        var b = bulbs[k], p = path[b.i];
        if (p.back !== wantBack) continue;
        drawBulb(c, b, p.x, py(p), brightness(b));
      }
    }

    function swing(dt, er) {
      var px = pointer.x - er.left, pyy = pointer.y - er.top;
      for (var k = 0; k < bulbs.length; k++) {
        var b = bulbs[k], p = path[b.i];
        if (pointer.inside && Math.abs(px - p.x) < 26 * S && pyy > p.y - 10 && pyy < p.y + 30 * S) {
          b.av += clamp(pointer.vx, -1500, 1500) * 0.004 * dt;
        }
        b.av += (-b.ang * 60 - b.av * 3.2) * dt;
        b.ang = clamp(b.ang + b.av * dt, -1.1, 1.1);
      }
    }

    return {
      frame: function (dt) {
        if (!opts.weave || !find()) return;
        var er = el.getBoundingClientRect();
        var visible = er.bottom > -cap * 2 && er.top < H + cap * 2 && er.width > 0;
        if (!visible) {
          if (wasOn) { bctx.setTransform(1, 0, 0, 1, 0, 0); bctx.clearRect(0, 0, back.width, back.height); wasOn = false; }
          return;
        }
        if (--measureCool <= 0 || Math.round(er.width) !== lastW) { measureCool = 45; lastW = Math.round(er.width); measure(); }
        wasOn = true;
        swing(dt, er);
        bctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        bctx.clearRect(0, 0, BW, BH);
        bctx.translate(-ox, -oy);
        draw(bctx, true);
        ctx.save();
        ctx.translate(er.left, er.top);
        draw(ctx, false);
        ctx.restore();
      },
      state: function () { return { n: path.length, bulbs: bulbs.length, head: path.slice(0, 20), ox: ox, oy: oy, BW: BW, BH: BH }; },
      show: function (v) { if (back) back.style.display = v ? '' : 'none'; },
      remove: function () { if (back) back.remove(); back = el = null; path = []; bulbs = []; }
    };
  })();

  // ================================================================= FROST
  var Frost = (function () {
    var frost = null, mask = null, comp = null, mctx = null, cctx = null, brush = null;
    var fade = 0, refreeze = 0, lastX = null, lastY = null, BR = 38;
    var FW = 0, FH = 0, tEl = null, repaintCool = 0, covers = [], coverCool = 0;

    // fixed bars (nav, promo strip) sitting on top: the frost fades out below them
    function coverBottom() {
      coverCool -= 1;
      if (coverCool <= 0) {
        coverCool = 60;
        covers = [];
        var cands = doc.querySelectorAll('header, nav, .w-nav, [data-snowdrift-cover]');
        for (var i = 0; i < cands.length && covers.length < 6; i++) {
          var pos = getComputedStyle(cands[i]).position;
          if (pos === 'fixed' || pos === 'sticky') covers.push(cands[i]);
        }
      }
      // stack them top-down: a promo strip, then the nav right under it
      var rects = covers.map(function (c) { return c.getBoundingClientRect(); })
        .filter(function (r) { return r.height > 0 && r.bottom < H * 0.3; })
        .sort(function (a, b) { return a.top - b.top; });
      var bottom = 0;
      for (var k = 0; k < rects.length; k++) {
        if (rects[k].top <= bottom + 8 && rects[k].bottom > bottom) bottom = rects[k].bottom;
      }
      return bottom;
    }

    // the area that frosts: the elements matching data-frost-target (several
    // matches frost as one block, e.g. a hero plus the section that continues
    // its colour), or the whole screen
    function bounds() {
      if (opts.frostTarget) {
        if (!tEl || !tEl.length || !tEl[0].isConnected) { try { tEl = doc.querySelectorAll(opts.frostTarget); } catch (e) { tEl = null; } }
        if (!tEl || !tEl.length) return null; // the page has no such section: no frost here
        var L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
        for (var i = 0; i < tEl.length; i++) {
          var r = tEl[i].getBoundingClientRect();
          if (!r.width || !r.height) continue;
          L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B = Math.max(B, r.bottom);
        }
        if (R <= L || B <= T) return null;
        return { left: L, top: T, width: R - L, height: B - T, right: R, bottom: B };
      }
      return { left: 0, top: 0, width: W, height: H, right: W, bottom: H };
    }

    function makeBrush() {
      brush = makeCanvas(BR * 2, BR * 2);
      var c = brush.getContext('2d');
      var g = c.createRadialGradient(BR, BR, 0, BR, BR, BR);
      g.addColorStop(0, 'rgba(0,0,0,0.9)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.6)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, BR * 2, BR * 2);
    }

    function paint() {
      var b = bounds() || { width: 1, height: 1 };
      FW = Math.max(1, Math.round(b.width));
      FH = Math.max(1, Math.round(Math.min(b.height, 2400)));
      var W = FW, H = FH; // paint in the frosted area's own coordinates
      frost = makeCanvas(W, H);
      var l = frost.getContext('2d');
      // fog
      l.fillStyle = 'rgba(232,241,251,0.5)';
      l.fillRect(0, 0, W, H);
      // grain
      var specks = Math.min(40000, (W * H) / 45);
      for (var i = 0; i < specks; i++) {
        l.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.55).toFixed(2) + ')';
        var s = Math.random() < 0.85 ? 1 : 2;
        l.fillRect(Math.random() * W, Math.random() * H, s, s);
      }
      // ice ferns: a curved stem with feathery side branches, growing in from the edges
      l.lineCap = 'round';
      var budget = 70000;
      function fern(x, y, a, len, depth, w) {
        var stack = [[x, y, a, len, depth, w, 0.5]];
        while (stack.length && budget > 0) {
          var f = stack.pop();
          var fx = f[0], fy = f[1], fa = f[2], L = f[3], d = f[4], step = 4;
          var steps = Math.max(2, L / step | 0), bend = rand(-0.018, 0.018);
          l.lineWidth = f[5];
          l.strokeStyle = 'rgba(255,255,255,' + f[6].toFixed(2) + ')';
          l.beginPath();
          l.moveTo(fx, fy);
          for (var k = 0; k < steps; k++) {
            fa += bend + (Math.random() - 0.5) * 0.06;
            fx += Math.cos(fa) * step; fy += Math.sin(fa) * step;
            l.lineTo(fx, fy);
            budget--;
            if (d > 0 && k > 1 && k % 2 === 0) {
              var left = L - k * step;
              var bl = left * 0.42 * rand(0.6, 1.05);
              if (bl > 5) {
                var sa = rand(0.9, 1.1);
                stack.push([fx, fy, fa - sa, bl, d - 1, f[5] * 0.65, f[6] * 0.75]);
                stack.push([fx, fy, fa + sa, bl * rand(0.7, 1), d - 1, f[5] * 0.65, f[6] * 0.75]);
              }
            }
          }
          l.stroke();
        }
      }
      var unit = Math.min(W, H);
      var corner = unit * 0.3;
      function reach(px, py) {
        var cd = Math.min(Math.hypot(px, py), Math.hypot(W - px, py), Math.hypot(px, H - py), Math.hypot(W - px, H - py));
        return cd < corner ? rand(0.16, 0.3) * unit : rand(0.05, 0.16) * unit;
      }
      function seedEdge(len, fn) { for (var d = rand(0, 30); d < len; d += rand(28, 60)) fn(d); }
      seedEdge(W, function (d) { fern(d, 0, Math.PI / 2 + rand(-0.8, 0.8), reach(d, 0), 2, 1.2); });
      // no ferns growing up from the bottom edge when that edge melts away
      if (!(opts.frostTarget && opts.frostFadeBottom)) seedEdge(W, function (d) { fern(d, H, -Math.PI / 2 + rand(-0.8, 0.8), reach(d, H), 2, 1.2); });
      seedEdge(H, function (d) { fern(0, d, rand(-0.8, 0.8), reach(0, d), 2, 1.2); });
      seedEdge(H, function (d) { fern(W, d, Math.PI + rand(-0.8, 0.8), reach(W, d), 2, 1.2); });
      // tiny six-point crystals scattered in the frost
      for (var c6 = 0; c6 < (W + H) / 9; c6++) {
        var cx = Math.random() * W, cy = Math.random() * H, cr = rand(1.5, 4.5);
        l.strokeStyle = 'rgba(255,255,255,0.5)';
        l.lineWidth = 0.8;
        l.beginPath();
        for (var arm = 0; arm < 3; arm++) {
          var aa = arm * Math.PI / 3;
          l.moveTo(cx - Math.cos(aa) * cr, cy - Math.sin(aa) * cr);
          l.lineTo(cx + Math.cos(aa) * cr, cy + Math.sin(aa) * cr);
        }
        l.stroke();
      }
      // fade the frost out toward the middle so the content stays readable
      l.globalCompositeOperation = 'destination-in';
      l.save();
      l.translate(W / 2, H / 2);
      l.scale(W / 2, H / 2);
      var g = l.createRadialGradient(0, 0, 0, 0, 0, 1.4142);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.47, 'rgba(0,0,0,0)');
      g.addColorStop(0.6, 'rgba(0,0,0,0.5)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.88)');
      g.addColorStop(1, 'rgba(0,0,0,1)');
      l.fillStyle = g;
      l.fillRect(-1.5, -1.5, 3, 3);
      l.restore();
      l.globalCompositeOperation = 'source-over';

      var oldMask = mask;
      mask = makeCanvas(W, H);
      mctx = mask.getContext('2d');
      if (oldMask) mctx.drawImage(oldMask, 0, 0);
      comp = makeCanvas(W, H);
      cctx = comp.getContext('2d');
    }

    return {
      init: function () { if (!brush) makeBrush(); paint(); fade = 0; },
      resize: paint,
      wipe: function (x, y) {
        if (!mctx) return;
        var b = bounds();
        if (!b) return;
        x -= b.left; y -= b.top;
        if (lastX === null) { lastX = x; lastY = y; }
        var dx = x - lastX, dy = y - lastY, d = Math.sqrt(dx * dx + dy * dy);
        if (d > 300) { lastX = x; lastY = y; dx = dy = d = 0; }
        var n = Math.max(1, Math.ceil(d / 7));
        mctx.globalCompositeOperation = 'source-over';
        for (var i = 1; i <= n; i++) {
          mctx.drawImage(brush, lastX + dx * i / n - BR, lastY + dy * i / n - BR);
        }
        lastX = x; lastY = y;
      },
      lift: function () { lastX = lastY = null; },
      frame: function (dt) {
        var b = bounds();
        if (!b) return;
        repaintCool -= dt;
        if ((Math.abs(b.width - FW) > 4 || Math.abs(Math.min(b.height, 2400) - FH) > 4) && repaintCool <= 0) {
          paint(); repaintCool = 0.5;
        }
        fade = Math.min(1, fade + dt / 3.5);
        refreeze += dt;
        if (refreeze > 0.1) {
          refreeze = 0;
          mctx.globalCompositeOperation = 'destination-out';
          mctx.fillStyle = 'rgba(0,0,0,0.03)';
          mctx.fillRect(0, 0, FW, FH);
        }
        if (b.bottom < 0 || b.top > H || b.right < 0 || b.left > W) return;
        cctx.globalCompositeOperation = 'source-over';
        cctx.clearRect(0, 0, FW, FH);
        cctx.drawImage(frost, 0, 0);
        cctx.globalCompositeOperation = 'destination-out';
        cctx.drawImage(mask, 0, 0);
        if (opts.frostTarget) {
          var cut = coverBottom() - b.top;          // in frost coordinates
          if (cut > -60) {
            var g = cctx.createLinearGradient(0, cut, 0, cut + 70);
            g.addColorStop(0, 'rgba(0,0,0,1)');
            g.addColorStop(1, 'rgba(0,0,0,0)');
            cctx.fillStyle = 'rgba(0,0,0,1)';
            if (cut > 0) cctx.fillRect(0, 0, FW, cut);
            cctx.fillStyle = g;
            cctx.fillRect(0, Math.max(0, cut), FW, 70);
          }
          // melt the bottom edge so the frost never ends in a hard line
          var fb = Math.min(opts.frostFadeBottom || 0, FH * 0.6);
          if (fb > 0) {
            var gb = cctx.createLinearGradient(0, FH - fb, 0, FH);
            gb.addColorStop(0, 'rgba(0,0,0,0)');     // eased, so there is no visible start line
            gb.addColorStop(0.3, 'rgba(0,0,0,0.12)');
            gb.addColorStop(0.55, 'rgba(0,0,0,0.42)');
            gb.addColorStop(0.8, 'rgba(0,0,0,0.82)');
            gb.addColorStop(1, 'rgba(0,0,0,1)');
            cctx.fillStyle = gb;
            cctx.fillRect(0, FH - fb, FW, fb);
          }
        }
        ctx.globalAlpha = fade * fade * (3 - 2 * fade) * (opts.frostStrength == null ? 1 : opts.frostStrength);
        ctx.drawImage(comp, b.left, b.top, FW, FH);
        ctx.globalAlpha = 1;
      }
    };
  })();

  // ============================================================== RUNTIME
  function sizeCanvas() {
    DPR = Math.min(2, win.devicePixelRatio || 1);
    W = win.innerWidth;
    H = win.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
  }

  function onResize() {
    // Phones change only the height while scrolling (the address bar grows
    // and shrinks). Rebuilding everything then made the canvas blink, the
    // lights jump and the frost repaint, so a height-only change just resizes
    // the canvas right before the next frame is drawn.
    if (canvas && win.innerWidth === W) { pendingHeight = true; return; }
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      if (!canvas) return;
      sizeCanvas();
      if (on.snow) Snow.resize();
      if (on.lights) Lights.resize();
      if (on.frost) Frost.resize();
    }, 150);
  }

  function onWheel() { lastWheel = performance.now(); }

  function onMove(e) {
    var now = performance.now();
    var dt = Math.max(8, now - pointer.t) / 1000;
    if (pointer.inside && now - pointer.t < 120) {
      pointer.vx = pointer.vx * 0.4 + ((e.clientX - pointer.x) / dt) * 0.6;
      pointer.vy = pointer.vy * 0.4 + ((e.clientY - pointer.y) / dt) * 0.6;
    } else {
      pointer.vx = pointer.vy = 0;
      if (on.frost) Frost.lift();
    }
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.t = now;
    pointer.inside = true;
    if (running && on.frost) Frost.wipe(e.clientX, e.clientY);
  }

  function onLeave() { pointer.inside = false; if (on.frost) Frost.lift(); }

  function onDown(e) {
    if (!running || !on.snow) return;
    if (toggleBtn && (e.target === toggleBtn)) return;
    Snow.click(e.clientX, e.clientY);
    if (opts.clickPuff) Snow.spray(e.clientX, e.clientY);
  }

  function onVisibility() {
    if (doc.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (running && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    tick(dt);
  }

  function tick(dt) {
    time += dt;
    var now = performance.now();

    if (now - pointer.t > 50) { pointer.vx *= 0.82; pointer.vy *= 0.82; }
    pointer.speed = Math.sqrt(pointer.vx * pointer.vx + pointer.vy * pointer.vy);

    var y = win.scrollY || win.pageYOffset || 0;
    scroll.delta = y - scroll.y;
    scroll.vel = scroll.vel * 0.5 + (scroll.delta / dt) * 0.5;
    scroll.y = y;

    if (pendingHeight) {
      pendingHeight = false;
      if (win.innerHeight !== H) sizeCanvas();   // the snowbank follows H on its own
    }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // anything marked [data-snowdrift-cover] that is open (a dropdown, a
    // popover) is cut out of the effects, so it sits in front of the snow
    var cut = coverRects();
    if (cut.length) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H);
      for (var c = 0; c < cut.length; c++) ctx.rect(cut[c].left, cut[c].top, cut[c].width, cut[c].height);
      ctx.clip('evenodd');
    }
    if (on.frost) Frost.frame(dt);
    if (opts.weave) Weave.frame(dt);
    if (on.snow) { Snowman.update(dt); Snow.frame(dt); }
    if (on.lights) Lights.frame(dt);
    if (opts.sleigh) Sleigh.frame(dt);
    if (cut.length) ctx.restore();
  }

  var coverEls = null, coverAge = 0;
  function coverRects() {
    if (!coverEls || ++coverAge > 120) { coverEls = doc.querySelectorAll('[data-snowdrift-cover]'); coverAge = 0; }
    var out = [];
    for (var i = 0; i < coverEls.length && out.length < 8; i++) {
      var el = coverEls[i], cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
      var r = el.getBoundingClientRect();
      if (r.width && r.height && r.bottom > 0 && r.top < H) out.push({ left: r.left - 2, top: r.top - 2, width: r.width + 14, height: r.height + 14 });
    }
    return out;
  }

  function ensureCanvas() {
    if (canvas) return;
    canvas = doc.createElement('canvas');
    canvas.className = 'snowdrift-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:' + opts.zIndex + ';';
    doc.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    sizeCanvas();
    win.addEventListener('resize', onResize);
    win.addEventListener('wheel', onWheel, { passive: true });
    win.addEventListener('pointermove', onMove, { passive: true });
    win.addEventListener('pointerdown', onDown, { passive: true });
    doc.documentElement.addEventListener('pointerleave', onLeave);
    win.addEventListener('blur', onLeave);
    doc.addEventListener('visibilitychange', onVisibility);
    scroll.y = win.scrollY || 0;
  }

  function ensureToggle() {
    if (!opts.toggle || toggleBtn) return;
    toggleBtn = doc.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'snowdrift-toggle';
    toggleBtn.innerHTML = '<span aria-hidden="true">❄︎</span>';
    toggleBtn.style.cssText = [
      'position:fixed', 'left:16px', 'bottom:16px', 'z-index:' + (opts.zIndex + 1),
      'width:42px', 'height:42px', 'border-radius:50%', 'padding:0', 'margin:0',
      'border:1px solid rgba(255,255,255,.35)', 'background:rgba(16,24,40,.62)',
      '-webkit-backdrop-filter:blur(8px)', 'backdrop-filter:blur(8px)',
      'color:#fff', 'font:20px/40px system-ui,sans-serif', 'text-align:center',
      'cursor:pointer', 'box-shadow:0 6px 18px rgba(0,0,0,.25)',
      'transition:transform .2s ease, opacity .2s ease'
    ].join(';');
    toggleBtn.addEventListener('click', function () {
      if (running) { stop(); if (opts.remember) { try { localStorage.setItem(STORE_KEY, '1'); } catch (e) {} } }
      else { resume(); if (opts.remember) { try { localStorage.removeItem(STORE_KEY); } catch (e) {} } }
    });
    toggleBtn.addEventListener('mouseenter', function () { toggleBtn.style.transform = 'rotate(30deg) scale(1.06)'; });
    toggleBtn.addEventListener('mouseleave', function () { toggleBtn.style.transform = ''; });
    doc.body.appendChild(toggleBtn);
    syncToggle();
  }

  function syncToggle() {
    if (!toggleBtn) return;
    toggleBtn.style.opacity = running ? '1' : '0.55';
    toggleBtn.setAttribute('aria-pressed', running ? 'true' : 'false');
    var label = running ? 'Turn off holiday effects' : 'Turn on holiday effects';
    toggleBtn.setAttribute('aria-label', label);
    toggleBtn.title = label;
  }

  function initModules(prev) {
    if (on.snow && !(prev && prev.snow)) Snow.init();
    if (on.lights && !(prev && prev.lights)) Lights.init();
    if (on.frost && !(prev && prev.frost)) Frost.init();
  }

  function start(userOpts) {
    opts = Object.assign({}, DEFAULTS, readScriptOptions(), userOpts || {});
    if (expired(opts.until)) return api;
    if (!doc.body) { doc.addEventListener('DOMContentLoaded', function () { start(userOpts); }); return api; }
    on = parseEffects(opts.effects);
    ensureCanvas();
    initModules(null);
    if (on.snow && opts.startPile > 0) Snow.fill(opts.startPile);
    ensureToggle();
    started = true;

    var reduce = opts.respectReducedMotion && win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var userOff = false;
    if (opts.remember) { try { userOff = localStorage.getItem(STORE_KEY) === '1'; } catch (e) {} }
    if (reduce || userOff) { stop(); return api; }
    resume();
    return api;
  }

  function resume() {
    if (!started) return start();
    running = true;
    canvas.style.display = '';
    Weave.show(true);
    if (opts.sleigh) { doc.documentElement.classList.add('snowdrift-sleigh'); Sleigh.reset(); }
    if (!raf && !doc.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
    syncToggle();
    return api;
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    raf = 0;
    if (canvas) { canvas.style.display = 'none'; }
    Weave.show(false);
    doc.documentElement.classList.remove('snowdrift-sleigh');
    Snowman.hide();
    syncToggle();
    return api;
  }

  function destroy() {
    stop();
    if (canvas) canvas.remove();
    if (toggleBtn) toggleBtn.remove();
    Snowman.remove();
    Weave.remove();
    canvas = toggleBtn = null;
    started = false;
    win.removeEventListener('resize', onResize);
    win.removeEventListener('wheel', onWheel);
    win.removeEventListener('pointermove', onMove);
    win.removeEventListener('pointerdown', onDown);
    doc.removeEventListener('visibilitychange', onVisibility);
    doc.documentElement.removeEventListener('pointerleave', onLeave);
    win.removeEventListener('blur', onLeave);
  }

  function set(newOpts) {
    var prev = Object.assign({}, on);
    Object.assign(opts, newOpts || {});
    if (newOpts && 'effects' in newOpts) on = parseEffects(opts.effects);
    if (newOpts && ('ground' in newOpts || 'groundHeight' in newOpts) && on.snow) Snow.resize();
    initModules(prev);
    return api;
  }

  var api = {
    version: '1.0.7',
    start: start,
    stop: stop,
    resume: resume,
    destroy: destroy,
    set: set,
    effects: function () { return Object.assign({}, on); },
    isRunning: function () { return running; },
    blizzard: function (seconds) { blizzardUntil = performance.now() + (seconds || 8) * 1000; return api; },
    clear: function () { Snow.clear(); return api; },
    fill: function (amount) { Snow.fill(amount == null ? 0.8 : amount); return api; },
    stats: function () { return Snow.stats(); },
    sleigh: function () { return Sleigh.state(); },
    weave: function () { return Weave.state(); },
    // run the effects forward without waiting for real time (tests, screenshots)
    simulate: function (seconds, fps) {
      if (!running) return api;
      var n = Math.round((seconds || 1) * (fps || 60));
      for (var i = 0; i < n; i++) tick(1 / (fps || 60));
      return api;
    }
  };
  win.Snowdrift = api;

  var initial = readScriptOptions();
  if (initial.autostart !== false) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { start(); });
    else start();
  }
})(window, document);
