/* Kịch bản bấm tự động để quay video cho Apple xem (chỉ dùng khi quay trên máy mô phỏng, không có trong bản phát hành).
   Một chấm tròn mờ hiện chỗ ngón tay chạm để người xem thấy thao tác. */
(function () {
  'use strict';
  var LOG = [];
  function log(m) { LOG.push(Math.round(performance.now() / 100) / 10 + 's ' + m); try { console.log('[tour] ' + m); } catch (_) { } }
  window.__tourLog = LOG;
  var dot = document.createElement('div');
  dot.style.cssText = 'position:fixed;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;' +
    'background:rgba(120,120,120,.38);border:2px solid rgba(255,255,255,.85);box-shadow:0 0 0 1px rgba(0,0,0,.25),0 2px 8px rgba(0,0,0,.3);' +
    'z-index:2147483647;pointer-events:none;opacity:0;transition:transform .5s cubic-bezier(.3,.7,.3,1),opacity .25s;transform:translate(50vw,110vh)';
  var dx = innerWidth / 2, dy = innerHeight + 60, scale = 1;
  function place() { dot.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')'; }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function q(sel) { return typeof sel === 'string' ? document.querySelector(sel) : sel; }
  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function waitFor(sel, ms) {
    var t0 = Date.now();
    return new Promise(function (res, rej) {
      (function tick() { var el = typeof sel === 'function' ? sel() : q(sel); if (el && (el === true || visible(el))) return res(el); if (Date.now() - t0 > (ms || 20000)) return rej(new Error('không thấy ' + sel)); setTimeout(tick, 150); })();
    });
  }
  function scroller(el) { var p = el.parentElement; while (p && p !== document.body) { var s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 4) return p; p = p.parentElement; } return document.scrollingElement; }
  function smoothTo(box, top, ms) {
    var a = box.scrollTop, t0 = performance.now(); ms = ms || 700;
    return new Promise(function (res) { (function f(now) { var k = Math.min(1, (now - t0) / ms); k = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; box.scrollTop = a + (top - a) * k; if (k < 1) requestAnimationFrame(f); else res(); })(t0); });
  }
  async function reveal(el) {
    var r = el.getBoundingClientRect(), top = 90, bot = innerHeight - 110;
    if (r.top >= top && r.bottom <= bot) return;
    var box = scroller(el); var br = box === document.scrollingElement ? { top: 0 } : box.getBoundingClientRect();
    var target = box.scrollTop + (r.top - br.top) - (innerHeight * 0.4);
    await smoothTo(box, Math.max(0, target), 800); await wait(300);
  }
  async function moveTo(el) {
    var r = el.getBoundingClientRect(); dx = r.left + r.width / 2; dy = r.top + r.height / 2; scale = 1;
    dot.style.opacity = '1'; place(); await wait(550);
  }
  async function press(ms) { scale = .72; place(); await wait(ms || 160); scale = 1; place(); }
  async function tap(sel, opt) {
    opt = opt || {};
    var el = await waitFor(sel, opt.timeout);
    if (!opt.noScroll) await reveal(el);
    await moveTo(el); await press();
    if (opt.pointer) ptr(el, 'pointerdown'), await wait(60), ptr(el, 'pointerup');
    else el.click();
    log('bấm ' + (typeof sel === 'string' ? sel : el.className));
    await wait(opt.after == null ? 900 : opt.after);
    return el;
  }
  function ptr(el, type, y) {
    var r = el.getBoundingClientRect();
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: r.left + r.width / 2, clientY: y != null ? y : r.top + r.height / 2 }));
  }
  async function hold(sel, ms, frac) {
    var el = await waitFor(sel); await moveTo(el);
    var r = el.getBoundingClientRect(), y = r.top + r.height * (frac == null ? .5 : frac);
    dy = y; scale = .72; place();
    ptr(el, 'pointerdown', y); log('giữ ' + sel + ' ' + ms + 'ms');
    await wait(ms);
    ptr(el, 'pointerup', y); scale = 1; place(); await wait(300);
  }
  async function scrollView(px, ms) { var box = document.getElementById('view'); await smoothTo(box, Math.max(0, box.scrollTop + px), ms || 1200); await wait(500); }
  async function scrollTop() { var box = document.getElementById('view'); await smoothTo(box, 0, 900); await wait(400); }
  async function hideDot() { dot.style.opacity = '0'; await wait(250); }

  async function run() {
    document.body.appendChild(dot);
    await waitFor('.welcome .hang-opt', 30000); await wait(2500);
    log('1 chọn hạng B');
    await tap('.welcome .hang-opt[data-id="B"]', { after: 3500 });

    log('2 trang chính');
    await hideDot(); await scrollView(520, 1600); await wait(1200); await scrollView(420, 1400); await wait(1200); await scrollTop(); await wait(800);

    log('3 thi thử');
    await tap('.func-card[data-v="thi-thu"]', { after: 1800 });
    await tap('[data-act="exam-start"]', { after: 1800 });
    for (var k = 0; k < 3; k++) {
      var id = U.exam.ids[U.exam.i], c = qById(id).c;
      await tap('.answer[data-i="' + c + '"]', { after: 1300 });
      await tap('[data-act="exam-next"]', { after: 1500 });
    }
    await tap('[data-act="submit-ask"]', { after: 1300 });
    await tap('#scrim [data-act="submit"]', { after: 3000 });
    await hideDot(); await scrollView(500, 1500); await wait(1500);

    log('4 học theo chương');
    await tap('a.nav-item[data-v="hoc"]', { after: 1800, noScroll: true });
    await tap('[data-act="chapter"]', { after: 1800 });
    var pid = U.practice.ids[U.practice.i];
    await tap('.answer[data-i="' + qById(pid).c + '"]', { after: 2200 });
    await hideDot(); await scrollView(400, 1200); await wait(1800);
    await tap('[data-act="back"]', { after: 1500 });

    log('5 sa hình');
    await tap('a.nav-item[data-v="home"]', { after: 1500, noScroll: true });
    await tap('.func-card[data-act="sim-open"]', { after: 500 });
    await waitFor('.sim .ov .go', 60000); await wait(1800);
    await tap('.sim [data-o="mode"][data-v="auto"]', { pointer: true, after: 900 });
    await tap('.sim .ov [data-o="start"]', { pointer: true, after: 2500, noScroll: true });
    await tap('.sim [data-t="belt"]', { pointer: true, after: 900, noScroll: true });
    await tap('.sim [data-t="sigL"]', { pointer: true, after: 900, noScroll: true });
    await tap('.sim [data-t="hand"]', { pointer: true, after: 900, noScroll: true });
    await gearD();
    await hold('.sim .pd.gas', 3600, .6);
    await wait(1500);
    await hold('.sim .pd.brk', 1800);
    await wait(1500);
    await tap('.sim [data-t="exit"]', { pointer: true, after: 1500, noScroll: true });

    log('6 120 tình huống');
    await tap('.func-card[data-act="mp-open"]', { after: 500 });
    await waitFor('.mp-ch', 20000); await wait(1800);
    await tap('.mp-it[data-v="1"]', { after: 500 });
    await waitFor(function () { var v = document.querySelector('.mpp video'); return v && !v.paused && v.currentTime >= 6.6 ? true : null; }, 40000);
    await moveTo(q('[data-p="press"]'));
    await waitFor(function () { var v = document.querySelector('.mpp video'); return v && v.currentTime >= 7.3 ? true : null; }, 20000);
    await press(); ptr(q('[data-p="press"]'), 'pointerdown'); await wait(80); ptr(q('[data-p="press"]'), 'pointerup'); log('bấm khi thấy nguy hiểm');
    await waitFor('.mpp-res', 40000); await wait(3000);
    await tap('[data-p="close"][aria-label="Đóng"]', { after: 1800, noScroll: true });
    await tap('[data-a="exit"][aria-label="Quay lại"]', { after: 1500, noScroll: true });

    log('7 biển báo');
    await tap('a.nav-item[data-v="bien"]', { after: 1800, noScroll: true });
    await tap('[data-act="sign"]', { after: 2600 });
    await tap('#scrim [data-act="sheet-close"]', { after: 1200, noScroll: true });

    log('8 tiến độ');
    await tap('a.nav-item[data-v="tiendo"]', { after: 1800, noScroll: true });
    await hideDot(); await scrollView(700, 1800); await wait(1200); await scrollView(2000, 2200); await wait(2500);
    log('xong');
    window.__tourDone = true;
  }
  async function gearD() {
    var sh = await waitFor('.sim .shifter'); var lb = [].filter.call(sh.querySelectorAll('.lb'), function (e) { return e.textContent.trim() === 'D'; })[0];
    var kn = sh.querySelector('.knob') || sh;
    await moveTo(kn); scale = .8; place();
    var a = kn.getBoundingClientRect(), b = (lb || sh).getBoundingClientRect();
    var x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, x1 = b.left + b.width / 2, y1 = b.top + b.height / 2;
    function ev(t, x, y) { sh.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })); }
    ev('pointerdown', x0, y0);
    for (var i = 1; i <= 12; i++) { var x = x0 + (x1 - x0) * i / 12, y = y0 + (y1 - y0) * i / 12; ev('pointermove', x, y); dx = x; dy = y; place(); await wait(40); }
    ev('pointerup', x1, y1); scale = 1; place(); log('vào số D'); await wait(900);
  }
  function go() { run().catch(function (e) { log('LỖI ' + e.message); window.__tourDone = 'error'; }); }
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
})();
