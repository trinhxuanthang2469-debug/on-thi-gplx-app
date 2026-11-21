/* 120 tình huống mô phỏng: ôn tập + thi thử.
   Mốc điểm đo từ phần mềm ôn tập của Cục Đường bộ (thời gian tính từ lúc hình xuất hiện, sau đếm ngược). */
var BASE = new URL('../', import.meta.url).href;
var CH = [
  { id: 1, name: 'Giao thông trong đô thị', from: 1, to: 29, pick: 2 },
  { id: 2, name: 'Giao thông trên đường nông thôn', from: 30, to: 43, pick: 1 },
  { id: 3, name: 'Giao thông trên đường cao tốc', from: 44, to: 63, pick: 2 },
  { id: 4, name: 'Giao thông trên đường đèo núi', from: 64, to: 73, pick: 1 },
  { id: 5, name: 'Giao thông trên quốc lộ', from: 74, to: 90, pick: 2 },
  { id: 6, name: 'Tình huống tai nạn thực tế', from: 91, to: 120, pick: 2 }
];
var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
var ZC = ['#1B7F3B', '#4ADE80', '#E5D400', '#FB8A12', '#F00000'];
var KEY = 'gplx_mp_v1';

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
function store(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var TOUCH = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
function pad(n) { return (n < 100 ? (n < 10 ? '00' : '0') : '') + n; }
function vurl(id) { return BASE + 'videos/th' + pad(id) + '.mp4'; }
export function scoreAt(sit, t) {
  var m = sit.m;
  if (t == null || t < m[0] || t >= m[5]) return 0;
  for (var k = 0; k < 5; k++) if (t < m[k + 1]) return 5 - k;
  return 0;
}
function fmt(t) { t = Math.max(0, t); var s = Math.floor(t); return (s < 600 ? '0' : '') + Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }

var CSS = `
.mp{position:fixed;inset:0;z-index:40;background:var(--bg);color:var(--text);display:flex;flex-direction:column;font-family:var(--font,system-ui)}
.mp *{box-sizing:border-box}
.mp-top{display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 10px max(12px,env(safe-area-inset-left));border-bottom:1px solid var(--border);background:var(--card)}
.mp-top h1{font-size:17px;margin:0;flex:1;line-height:1.3}
.mp-ib{min-width:44px;min-height:44px;border:0;background:none;color:inherit;display:grid;place-items:center;border-radius:10px;cursor:pointer;font:inherit}
.mp-ib:active{background:var(--border)}
.mp-body{flex:1;overflow:auto;padding:12px max(14px,env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));max-width:720px;width:100%;margin:0 auto}
.mp-seg{display:flex;gap:6px;background:var(--border);padding:4px;border-radius:12px;margin-bottom:14px}
.mp-seg button{flex:1;text-align:center;min-height:40px;border:0;border-radius:9px;background:none;color:var(--text-secondary);font:inherit;font-weight:600;cursor:pointer}
.mp-seg button[aria-pressed=true]{background:var(--card);color:var(--text);box-shadow:0 1px 2px rgba(0,0,0,.12)}
.mp-sum{display:flex;gap:10px;margin-bottom:14px}
.mp-sum div{flex:1;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:10px 12px}
.mp-sum b{display:block;font-size:20px}
.mp-sum span{font-size:13px;color:var(--text-secondary)}
.mp-ch{background:var(--card);border:1px solid var(--border);border-radius:14px;margin-bottom:10px;overflow:hidden}
.mp-ch>button{width:100%;display:flex;align-items:center;gap:10px;padding:14px;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:56px}
.mp-ch>button .n{font-weight:600}
.mp-ch>button .c{font-size:13px;color:var(--text-secondary)}
.mp-ch>button .r{margin-left:auto;font-size:13px;color:var(--text-secondary);white-space:nowrap}
.mp-it{display:flex;gap:10px;align-items:flex-start;width:100%;padding:11px 14px;border:0;border-top:1px solid var(--border);background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:52px}
.mp-it .no{font-weight:700;min-width:46px;color:var(--primary)}
.mp-it .tt{flex:1;font-size:15px;line-height:1.4}
.mp-sc{min-width:34px;height:26px;border-radius:13px;font-size:13px;font-weight:700;display:grid;place-items:center;background:var(--border);color:var(--text-secondary)}
.mp-sc.s5{background:#1B7F3B;color:#fff}.mp-sc.s4{background:#4ADE80;color:#063}.mp-sc.s3{background:#E5D400;color:#3a3300}.mp-sc.s2{background:#FB8A12;color:#3b1d00}.mp-sc.s1{background:#F00000;color:#fff}.mp-sc.s0{background:var(--danger-light);color:var(--danger)}
.mp-card{background:var(--card);border:1px solid var(--border);border-radius:14px;padding:14px;margin-bottom:12px}
.mp-card p{margin:6px 0 0;color:var(--text-secondary);font-size:14px}
.mp-btn{text-align:center;min-height:48px;border-radius:12px;border:0;padding:0 18px;font:inherit;font-weight:600;cursor:pointer;background:var(--primary);color:#fff;width:100%}
.mp-btn.ol{background:none;border:1.5px solid var(--border);color:var(--text)}
.mp-row{display:flex;gap:10px;margin-top:12px}
.mp-row .mp-btn{flex:1}
.mp-hist{display:flex;justify-content:space-between;padding:8px 0;border-top:1px solid var(--border);font-size:14px}
.mp-pass{color:var(--success);font-weight:700}.mp-fail{color:var(--danger);font-weight:700}
/* player */
.mpp{position:fixed;inset:0;z-index:45;background:#05080f;color:#fff;display:flex;flex-direction:column;user-select:none;-webkit-user-select:none;touch-action:manipulation}
.mpp-top{display:flex;align-items:center;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 10px 8px;min-height:52px}
.mpp-top .ttl{flex:1;font-size:14px;line-height:1.35;color:#dbe4f0}
.mpp-top .ttl b{color:#fff;font-size:15px}
.mpp-stage{flex:1;position:relative;display:flex;align-items:center;justify-content:center;min-height:0}
.mpp video{width:100%;max-height:100%;aspect-ratio:16/9;background:#000;display:block}
.mpp-ov{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
.mpp-cd{width:120px;height:120px;border-radius:50%;border:8px solid #2f8fe0;display:grid;place-items:center;font-size:56px;font-weight:800;color:#2f8fe0;background:rgba(0,0,0,.55)}
.mpp-msg{background:rgba(0,0,0,.65);padding:10px 16px;border-radius:12px;font-weight:600}
.mpp-flag{position:absolute;bottom:12px;left:12px;background:#e11d48;color:#fff;font-weight:700;padding:6px 12px;border-radius:20px;font-size:14px}
.mpp-bot{padding:8px 12px calc(14px + env(safe-area-inset-bottom));max-width:1100px;width:100%;margin:0 auto}
.mpp-tip{margin:6px 0;font-size:14px;line-height:1.45;color:#fde68a}.mpp-tip b{color:#fbbf24}
.mpp-tl{position:relative;height:22px;margin:4px 0 8px}
.mpp-tl .trk{position:absolute;left:0;right:0;top:9px;height:4px;background:#2a3446;border-radius:2px}
.mpp-tl .fill{position:absolute;left:0;top:9px;height:4px;background:#3b82f6;border-radius:2px}
.mpp-tl .z{position:absolute;top:5px;height:12px}
.mpp-tl .fl{position:absolute;top:-2px;width:2px;height:26px;background:#fff}
.mpp-tl .fl:after{content:'';position:absolute;left:2px;top:0;border-left:12px solid #ef4444;border-top:6px solid transparent;border-bottom:6px solid transparent}
.mpp-tm{display:flex;justify-content:space-between;font-size:12px;color:#9fb0c8;margin:0 0 6px}
.mpp-press{text-align:center;width:100%;min-height:64px;border-radius:16px;border:0;background:#e11d48;color:#fff;font:inherit;font-size:18px;font-weight:800;letter-spacing:.3px;cursor:pointer;box-shadow:0 4px 0 #9f1239}
.mpp-press:active,.mpp-press.on{transform:translateY(3px);box-shadow:0 1px 0 #9f1239}
.mpp-press:disabled{background:#3a4458;box-shadow:none;color:#9fb0c8}
.mpp-res{background:#101827;border:1px solid #243049;border-radius:14px;padding:12px 14px}
.mpp-res .big{font-size:26px;font-weight:800}
.mpp-res p{margin:4px 0 0;color:#b6c3d8;font-size:14px}
.mpp-acts{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.mpp-acts button{text-align:center;flex:1;min-width:120px;min-height:46px;border-radius:12px;border:1.5px solid #33415c;background:none;color:#fff;font:inherit;font-weight:600;cursor:pointer}
.mpp-acts button.pr{background:#2563eb;border-color:#2563eb}
.mpp-hint{display:flex;align-items:center;gap:8px;font-size:13px;color:#b6c3d8;margin-bottom:6px;min-height:32px}
.mpp-hint input{width:20px;height:20px}
.mpp-zm{position:relative;height:46px;margin:10px 0 2px;background:#1b2538;border-radius:8px}
.mpp-zm .z{position:absolute;top:8px;height:18px}
.mpp-zm .fl{position:absolute;top:2px;width:2px;height:30px;background:#fff}
.mpp-zm .fl:after{content:'';position:absolute;left:2px;top:0;border-left:12px solid #ef4444;border-top:6px solid transparent;border-bottom:6px solid transparent}
.mpp-zm .lb{position:absolute;bottom:2px;font-size:11px;color:#9fb0c8;transform:translateX(-50%);white-space:nowrap}
.mpp-leg{display:flex;gap:10px;flex-wrap:wrap;font-size:12px;color:#b6c3d8;margin-top:6px}
.mpp-leg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:4px;vertical-align:-2px}
@media (orientation:landscape) and (max-height:560px){
 .mpp{flex-direction:row;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)}
 .mpp-top{position:absolute;left:env(safe-area-inset-left);top:0;z-index:2;background:linear-gradient(#000a,#0000);width:calc(100% - 270px - env(safe-area-inset-left) - env(safe-area-inset-right))}
 .mpp-stage{flex:1}
 .mpp video{height:100%;width:auto;max-width:100%}
 .mpp-bot{width:270px;flex:none;display:flex;flex-direction:column;padding:12px 10px calc(10px + env(safe-area-inset-bottom));overflow:auto}
 .mpp-bot>:first-child{margin-top:auto}
 .mpp-press{min-height:96px}
}
`;

export function mount(root, opts) {
  opts = opts || {};
  var st = load(); st.best = st.best || {}; st.exams = st.exams || [];
  var DATA = null, view = { tab: 'on', open: 1 }, player = null;
  if (!document.getElementById('mp-css')) { var s = document.createElement('style'); s.id = 'mp-css'; s.textContent = CSS; document.head.appendChild(s); }
  root.innerHTML = '<div class="mp" role="dialog" aria-label="120 tình huống mô phỏng"><div class="mpp-msg" style="margin:auto;background:none;color:var(--text)">Đang tải…</div></div>';
  var wrap = root.firstChild;

  fetch(BASE + 'data/sims.json').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) { DATA = d; draw(); })
    .catch(function () { wrap.innerHTML = '<div class="mp-body"><p>Không tải được dữ liệu tình huống. Kiểm tra kết nối mạng rồi thử lại.</p><button class="mp-btn" data-a="exit">Đóng</button></div>'; });

  function sit(id) { return DATA[id - 1]; }
  function sc(v) { return v == null ? '<span class="mp-sc" aria-label="Chưa làm">–</span>' : '<span class="mp-sc s' + v + '" aria-label="' + v + ' điểm">' + v + '</span>'; }
  function totals() { var n = 0, s = 0, f = 0; for (var k in st.best) { n++; s += st.best[k]; if (st.best[k] === 5) f++; } return { n: n, s: s, f: f }; }

  function draw() {
    var h = '<div class="mp-top"><button class="mp-ib" data-a="exit" aria-label="Quay lại"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg></button><h1>120 tình huống mô phỏng</h1></div><div class="mp-body">';
    h += '<div class="mp-seg" role="group" aria-label="Chế độ"><button data-a="tab" data-v="on" aria-pressed="' + (view.tab === 'on') + '">Ôn tập</button><button data-a="tab" data-v="thi" aria-pressed="' + (view.tab === 'thi') + '">Thi thử</button></div>';
    if (view.tab === 'on') {
      var t = totals();
      h += '<div class="mp-sum"><div><b>' + t.n + '/120</b><span>Đã làm</span></div><div><b>' + t.f + '</b><span>Đạt 5 điểm</span></div></div>';
      h += '<div class="mp-card" style="padding:12px 14px"><p style="margin:0">Xem video và bấm <b>Gắn cờ</b> ' + (TOUCH ? '(hoặc chạm vào video)' : '(hoặc phím Space, hoặc chạm vào video)') + ' ngay khi thấy dấu hiệu nguy hiểm. Bấm càng sớm trong khoảng tính điểm thì điểm càng cao, tối đa 5. Bấm sớm hơn hoặc muộn hơn khoảng đó được 0 điểm. Mỗi tình huống chỉ tính lần bấm đầu tiên.</p></div>';
      CH.forEach(function (c) {
        var done = 0; for (var i = c.from; i <= c.to; i++) if (st.best[i] != null) done++;
        var open = view.open === c.id;
        h += '<div class="mp-ch"><button data-a="ch" data-v="' + c.id + '" aria-expanded="' + open + '"><div><div class="n">Chương ' + ROMAN[c.id - 1] + '. ' + esc(c.name) + '</div><div class="c">Tình huống ' + c.from + '–' + c.to + '</div></div><span class="r">' + done + '/' + (c.to - c.from + 1) + '</span></button>';
        if (open) for (var j = c.from; j <= c.to; j++) h += '<button class="mp-it" data-a="play" data-v="' + j + '"><span class="no">TH ' + j + '</span><span class="tt">' + esc(sit(j).t) + '</span>' + sc(st.best[j]) + '</button>';
        h += '</div>';
      });
    } else {
      h += '<div class="mp-card"><div style="font-weight:600">Bài thi thử</div><p>10 tình huống chọn ngẫu nhiên theo đúng cấu trúc đề: chương I 2 câu, II 1 câu, III 2 câu, IV 1 câu, V 2 câu, VI 2 câu. Mỗi tình huống tối đa 5 điểm. Đạt khi được từ 35/50 điểm trở lên. Khi thi không hiện tên tình huống và mốc điểm.</p><p>Từ 1/7/2026 kỳ sát hạch không còn bài thi mô phỏng (Thông tư 108/2026/TT-BCA). Bài thi thử này giữ cấu trúc cũ để bạn luyện phát hiện nguy hiểm sớm.</p><div class="mp-row"><button class="mp-btn" data-a="exam">Bắt đầu thi</button></div></div>';
      if (st.exams.length) {
        h += '<div class="mp-card"><div style="font-weight:600;margin-bottom:4px">Lịch sử thi thử</div>';
        st.exams.slice(0, 10).forEach(function (e) { var d = new Date(e.t); h += '<div class="mp-hist"><span>' + d.toLocaleDateString('vi-VN') + ' ' + d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + '</span><span class="' + (e.pass ? 'mp-pass' : 'mp-fail') + '">' + e.score + '/50 ' + (e.pass ? 'Đạt' : 'Không đạt') + '</span></div>'; });
        h += '</div>';
      }
    }
    h += '<p style="font-size:12px;color:var(--text-secondary);margin-top:16px">Video và mốc tính điểm lấy từ Phần mềm ôn tập mô phỏng các tình huống giao thông của Cục Đường bộ Việt Nam. Mốc điểm có sai số khoảng ±0,03 giây.</p></div>';
    wrap.innerHTML = h;
  }

  wrap.addEventListener('click', function (e) {
    var b = e.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v');
    if (a === 'exit') { cleanup(); if (opts.onExit) opts.onExit(); return; }
    if (a === 'tab') { view.tab = v; draw(); return; }
    if (a === 'ch') { view.open = view.open === +v ? 0 : +v; draw(); return; }
    if (a === 'play') { practice(+v); return; }
    if (a === 'exam') { exam(); return; }
  });

  function cleanup() { if (player) player.destroy(); root.innerHTML = ''; }

  /* ---------- ôn tập ---------- */
  function practice(id) {
    var hint = !!st.hint;
    openPlayer({
      list: [id], mode: 'on', hint: hint,
      onScore: function (sid, s) { if (st.best[sid] == null || s > st.best[sid]) st.best[sid] = s; st.last = sid; store(st); },
      onNext: function (sid) { return sid < 120 ? sid + 1 : null; },
      onHint: function (v) { st.hint = v; store(st); },
      onClose: function () { draw(); }
    });
  }
  /* ---------- thi thử ---------- */
  function exam() {
    var ids = [];
    CH.forEach(function (c) {
      var pool = []; for (var i = c.from; i <= c.to; i++) pool.push(i);
      for (var k = 0; k < c.pick; k++) ids.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    });
    var res = {};
    openPlayer({
      list: ids, mode: 'thi', hint: false,
      onScore: function (sid, s) { res[sid] = s; },
      onDone: function () {
        var tot = 0; ids.forEach(function (i) { tot += res[i] || 0; });
        var pass = tot >= 35;
        st.exams.unshift({ t: Date.now(), score: tot, pass: pass, ids: ids, res: res }); st.exams = st.exams.slice(0, 30); store(st);
        if (opts.onFinish) opts.onFinish({ score: tot, pass: pass });
        return { tot: tot, pass: pass, res: res, ids: ids };
      },
      onClose: function () { view.tab = 'thi'; draw(); }
    });
  }

  /* ---------- trình phát ---------- */
  function openPlayer(o) {
    var el = document.createElement('div'); el.className = 'mpp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Trình phát tình huống');
    root.appendChild(el);
    var idx = 0, s = null, flag = null, phase = 'load', cdTimer = null, raf = 0, review = false, hint = o.hint;
    el.innerHTML = '<div class="mpp-top"><button class="mp-ib" data-p="close" aria-label="Đóng"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="ttl"></div></div>' +
      '<div class="mpp-stage"><video playsinline webkit-playsinline preload="auto" muted disablepictureinpicture></video><div class="mpp-ov"></div></div>' +
      '<div class="mpp-bot"></div>';
    var V = el.querySelector('video'), OV = el.querySelector('.mpp-ov'), BOT = el.querySelector('.mpp-bot'), TTL = el.querySelector('.ttl');

    function cur() { return sit(o.list[idx]); }
    function head() {
      var c = cur();
      TTL.innerHTML = o.mode === 'thi' ? '<b>Tình huống ' + (idx + 1) + '/' + o.list.length + '</b>' : '<b>TH ' + c.id + '</b> · ' + esc(c.t);
    }
    function zonesHtml(c, D) {
      var z = ''; for (var k = 0; k < 5; k++) z += '<div class="z" style="left:' + (c.m[k] / D * 100) + '%;width:' + ((c.m[k + 1] - c.m[k]) / D * 100) + '%;background:' + ZC[k] + '"></div>';
      return z;
    }
    function bottom() {
      var c = cur(), D = c.dur, h = '';
      var showZ = (hint && o.mode === 'on') || phase === 'end';
      if (o.mode === 'on' && phase !== 'end') h += '<label class="mpp-hint"><input type="checkbox" data-p="hint"' + (hint ? ' checked' : '') + '> Hiện mốc tính điểm khi xem</label>';
      if (o.mode === 'on' && phase !== 'end' && hint && c.tip) h += '<p class="mpp-tip"><b>Mẹo:</b> ' + esc(c.tip) + '</p>';
      h += '<div class="mpp-tl" aria-hidden="true"><div class="trk"></div>' + (showZ ? zonesHtml(c, D) : '') + '<div class="fill"></div>' + (flag != null && (phase === 'end' || o.mode === 'on') ? '<div class="fl" style="left:' + (flag / D * 100) + '%"></div>' : '') + '</div><div class="mpp-tm"><span class="ct">0:00</span><span>' + fmt(D) + '</span></div>';
      if (phase === 'end') {
        var p = scoreAt(c, flag);
        h += '<div class="mpp-res" role="status"><div class="big">' + p + '/5 điểm</div><p>' + resultText(c, flag, p) + '</p>' + (c.tip ? '<p class="mpp-tip"><b>Mẹo:</b> ' + esc(c.tip) + '</p>' : '') + zoomHtml(c, flag) +
          '<div class="mpp-leg"><span><i style="background:' + ZC[0] + '"></i>5</span><span><i style="background:' + ZC[1] + '"></i>4</span><span><i style="background:' + ZC[2] + '"></i>3</span><span><i style="background:' + ZC[3] + '"></i>2</span><span><i style="background:' + ZC[4] + '"></i>1</span></div>';
        h += '<div class="mpp-acts">';
        if (o.mode === 'on') {
          h += '<button data-p="again">Làm lại</button><button data-p="watch">Xem có mốc điểm</button>';
          var nx = o.onNext(c.id); if (nx) h += '<button class="pr" data-p="next">Tình huống tiếp</button>';
        } else {
          h += idx < o.list.length - 1 ? '<button class="pr" data-p="next">Tình huống tiếp</button>' : '<button class="pr" data-p="finish">Xem kết quả</button>';
        }
        h += '</div></div>';
      } else {
        h += '<button class="mpp-press" data-p="press"' + (phase !== 'play' || flag != null || review ? ' disabled' : '') + '>' + (review ? 'Đang xem lại' : flag != null ? 'Đã gắn cờ' : (TOUCH ? 'Gắn cờ' : 'Gắn cờ (Space)')) + '</button>';
      }
      BOT.innerHTML = h;
    }
    function zoomHtml(c, f) {
      var a = Math.max(0, c.m[0] - 1), b = Math.min(c.dur, c.m[5] + 1);
      if (f != null) { a = Math.max(0, Math.min(a, f - 0.4)); b = Math.min(c.dur, Math.max(b, f + 0.4)); }
      var W = b - a, h = '<div class="mpp-zm" aria-hidden="true">';
      for (var k = 0; k < 5; k++) h += '<div class="z" style="left:' + ((c.m[k] - a) / W * 100) + '%;width:' + ((c.m[k + 1] - c.m[k]) / W * 100) + '%;background:' + ZC[k] + '"></div>';
      h += '<span class="lb" style="left:' + ((c.m[0] - a) / W * 100) + '%">' + c.m[0].toFixed(2) + 's</span><span class="lb" style="left:' + ((c.m[5] - a) / W * 100) + '%">' + c.m[5].toFixed(2) + 's</span>';
      if (f != null) h += '<div class="fl" style="left:' + ((f - a) / W * 100) + '%"></div>';
      return h + '</div>';
    }
    function resultText(c, f, p) {
      if (f == null) return 'Bạn chưa gắn cờ. Khoảng tính điểm từ giây ' + c.m[0].toFixed(2) + ' đến ' + c.m[5].toFixed(2) + '.';
      var t = 'Bạn gắn cờ ở giây ' + f.toFixed(2) + '. ';
      if (f < c.m[0]) return t + 'Sớm hơn mốc 5 điểm ' + (c.m[0] - f).toFixed(2) + ' giây (mốc bắt đầu ở giây ' + c.m[0].toFixed(2) + ').';
      if (f >= c.m[5]) return t + 'Muộn hơn mốc cuối ' + (f - c.m[5]).toFixed(2) + ' giây (hết khoảng tính điểm ở giây ' + c.m[5].toFixed(2) + ').';
      return t + (p === 5 ? 'Đúng thời điểm tốt nhất.' : 'Nếu bấm sớm hơn ' + (f - c.m[0]).toFixed(2) + ' giây sẽ được 5 điểm.');
    }
    function tick() {
      var c = cur(), D = c.dur, t = V.currentTime;
      var fill = BOT.querySelector('.fill'), ct = BOT.querySelector('.ct');
      if (fill) fill.style.width = Math.min(100, t / D * 100) + '%';
      if (ct) ct.textContent = fmt(t);
      if (phase === 'play') raf = requestAnimationFrame(tick);
    }
    function loadCur() {
      cancelAnimationFrame(raf); clearInterval(cdTimer);
      flag = null; phase = 'load'; review = false; head(); bottom();
      OV.innerHTML = '<div class="mpp-msg">Đang tải video…</div>';
      V.src = vurl(cur().id); V.currentTime = 0;
      var started = false;
      function ready() { if (started) return; started = true; countdown(); }
      V.oncanplaythrough = ready; V.onloadeddata = function () { setTimeout(ready, 800); };
      V.onerror = function () { OV.innerHTML = '<div class="mpp-msg">Không tải được video. Kiểm tra mạng rồi bấm Làm lại.</div>'; };
      V.load();
    }
    function countdown() {
      phase = 'cd'; bottom(); var n = o.mode === 'thi' ? 5 : 3;
      OV.innerHTML = '<div class="mpp-cd" aria-live="polite">' + n + '</div>';
      cdTimer = setInterval(function () {
        n--; if (n > 0) { OV.firstChild.textContent = n; return; }
        clearInterval(cdTimer); OV.innerHTML = ''; phase = 'play'; bottom();
        var pr = V.play(); if (pr && pr.catch) pr.catch(function () { OV.innerHTML = '<div class="mpp-msg">Chạm vào video để phát</div>'; phase = 'wait'; });
        raf = requestAnimationFrame(tick);
      }, 1000);
    }
    V.onended = function () { cancelAnimationFrame(raf); OV.innerHTML = ''; if (review) { phase = 'end'; bottom(); tick(); return; } phase = 'end'; var c = cur(); var p = scoreAt(c, flag); o.onScore(c.id, p); bottom(); tick(); };
    function press(ev) {
      if (phase === 'wait') { phase = 'play'; OV.innerHTML = ''; V.play(); raf = requestAnimationFrame(tick); bottom(); return; }
      if (phase !== 'play' || flag != null || review || V.paused) return;
      var lag = ev && ev.timeStamp ? Math.max(0, Math.min(0.15, (performance.now() - ev.timeStamp) / 1000)) : 0;
      flag = Math.max(0, V.currentTime - lag);
      OV.innerHTML = '<div class="mpp-flag">Đã gắn cờ ' + flag.toFixed(2) + ' s</div>';
      var b = BOT.querySelector('.mpp-press'); if (b) { b.classList.add('on'); }
      bottom(); tick();
      if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {}
    }
    function finish() {
      var r = o.onDone();
      cancelAnimationFrame(raf); V.removeAttribute('src'); V.load();
      var h = '<div class="mpp-res" style="margin:auto;max-width:560px;width:calc(100% - 24px)"><div class="big ' + '">' + r.tot + '/50 điểm</div><p style="font-size:16px;color:' + (r.pass ? '#34d399' : '#f87171') + ';font-weight:700">' + (r.pass ? 'Đạt' : 'Không đạt') + ' (cần từ 35 điểm)</p>';
      r.ids.forEach(function (id, i) { var c = sit(id), p = r.res[id] || 0; h += '<div class="mp-hist" style="border-color:#243049;align-items:center;gap:8px"><span style="flex:1;color:#dbe4f0">' + (i + 1) + '. TH ' + id + ' · ' + esc(c.t) + '</span>' + sc(p) + '</div>'; });
      h += '<div class="mpp-acts"><button data-p="close">Về danh sách</button><button class="pr" data-p="reexam">Thi lại</button></div></div>';
      el.innerHTML = '<div style="flex:1;overflow:auto;display:flex;padding:16px 0">' + h + '</div>';
    }
    el.addEventListener('pointerdown', function (e) {
      var b = e.target.closest('[data-p]');
      if ((b && b.getAttribute('data-p') === 'press') || (!b && e.target.closest('.mpp-stage'))) { e.preventDefault(); press(e); }
    });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-p]');
      if (!b) return;
      var p = b.getAttribute('data-p');
      if (p === 'press') return;
      else if (p === 'close') { destroy(); o.onClose && o.onClose(); }
      else if (p === 'again') loadCur();
      else if (p === 'watch') { flagKeep = flag; reviewPlay(); }
      else if (p === 'next') { if (o.mode === 'on') { var nx = o.onNext(cur().id); o.list = [nx]; idx = 0; } else idx++; loadCur(); }
      else if (p === 'finish') finish();
      else if (p === 'reexam') { destroy(); exam(); }
    });
    el.addEventListener('change', function (e) { if (e.target.getAttribute('data-p') === 'hint') { hint = e.target.checked; o.onHint && o.onHint(hint); bottom(); tick(); } });
    var flagKeep = null;
    function reviewPlay() {
      review = true; flag = flagKeep; phase = 'play'; hint = true; V.currentTime = 0; OV.innerHTML = ''; bottom();
      V.play(); raf = requestAnimationFrame(tick);
    }
    function onKey(e) {
      if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); if (!e.repeat) press(e); }
      else if (e.key === 'Escape') { destroy(); o.onClose && o.onClose(); }
    }
    document.addEventListener('keydown', onKey);
    function destroy() { cancelAnimationFrame(raf); clearInterval(cdTimer); document.removeEventListener('keydown', onKey); try { V.pause(); V.removeAttribute('src'); V.load(); } catch (e) {} el.remove(); player = null; }
    player = { destroy: destroy };
    loadCur();
  }
  return { destroy: cleanup };
}
