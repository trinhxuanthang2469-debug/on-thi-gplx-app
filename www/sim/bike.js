/* Sa hình xe máy hạng A1, A: vòng số 8, đường thẳng, đường có vạch cản, đường gồ ghề.
   Chấm điểm theo quy trình sát hạch A1, A: xuất phát 100 điểm, đạt từ 80; bánh xe đè vạch, chạm vạch cản, chống chân, quá giờ trừ 5;
   làm sai thứ tự, bỏ bài, đổ xe, hai bánh ra ngoài hình là truất quyền. Thời gian 10 phút.
   Tọa độ sân tính bằng mét: x sang phải, y xuống dưới; góc th = 0 hướng sang phải, tăng theo chiều kim đồng hồ. */
import * as THREE from '../lib/three.module.min.js';

const PASS = 80, LIMIT_T = 600, WB = 1.2;                    // WB: chiều dài cơ sở xe máy
const SX0 = -8, SY0 = -5, SW = 38, SH = 18, PPM = 48;       // sân
/* Kích thước theo QCVN 40:2024/BGTVT cho hạng A1: hình số 8 bán kính vòng ngoài 3,0 m, vòng trong 2,3 m, tâm hai vòng trong cách nhau 5,7 m,
   cung chuyển tiếp ở eo có tâm cách mỗi tâm vòng 5,3 m; vạch đường thẳng dài 18 m rộng 0,6 m; đường có vạch cản dài 18 m rộng 3 m,
   vạch cản dài 1,5 m cách nhau 4,5 m; đường gồ ghề dài 15 m, dải gồ ghề dài 0,9 m cách nhau 1,5 m.
   Bố cục theo sơ đồ sát hạch: hình số 8 bên trái (cửa vào góc dưới trái, cửa ra phía trên bên phải), bên phải là ba đường nằm ngang
   xếp từ trên xuống: H2 đường thẳng (đi sang phải), H3 đường có vạch cản (đi sang trái), H4 đường gồ ghề (đi sang phải) rồi kết thúc. */
const C8 = { A: { x: 0, y: 0 }, B: { x: 0, y: 5.7 }, ri: 2.3, ro: 3.0, r: 2.65, hw: 0.35 };
const TR = { x: Math.sqrt(5.3 * 5.3 - 2.85 * 2.85), y: 2.85, r: 2.3 };                     // tâm, bán kính cung chuyển tiếp ở eo
const ENT = { a: 130 * Math.PI / 180, h: -20 * Math.PI / 180, len: 3.4, hw: 0.45, start: 2.6 };   // cửa vào: hành lang chéo ở góc dưới trái vòng dưới, nối vào tim làn tại góc 130°, xe đi vào theo hướng h
const EXI = { x0: 2.35, x1: 4.2, y: -0.75, hw: 0.55 };                                          // cửa ra: hành lang ngang ở phía trên bên phải vòng trên
const STR = { x0: 8, x1: 26, y: -0.75, hw: 0.3 };                                              // H2 vạch đường thẳng
const ZZ = { x0: 8, x1: 26, y0: 2.0, y1: 5.0 };                                                // H3 đường có vạch cản (đi từ phải sang trái)
const BARS = [{ x: 21.5, y0: 2.0, y1: 3.5 }, { x: 17, y0: 3.5, y1: 5.0 }, { x: 12.5, y0: 2.0, y1: 3.5 }];   // vạch cản: trên, dưới, trên
const BUMP = { x0: 8, x1: 23, y: 9.7, hw: 0.5, xs: [9.5, 11, 12.5, 14, 15.5, 17, 18.5, 20, 21.5] };          // H4 đường gồ ghề
const FIN = { x: 24.2, y0: 9.0, y1: 10.4 };                                                    // vạch kết thúc
ENT.px = C8.B.x + Math.cos(ENT.a) * C8.r; ENT.py = C8.B.y + Math.sin(ENT.a) * C8.r;                     // điểm cửa vào chạm tim làn
const START = { x: ENT.px - Math.cos(ENT.h) * 4.4, y: ENT.py - Math.sin(ENT.h) * 4.4, th: ENT.h };

const BAI = [
  { name: 'Đi theo hình số 8', tip: 'Vào CỬA VÀO ở góc dưới bên trái, đi lên theo nửa phải vòng dưới, chéo qua eo đi hết vòng trên, chéo xuống đi hết vòng dưới, rồi đi thẳng lên nửa phải vòng trên ra CỬA RA. Làn chỉ rộng 0,7 m: đi chậm, không để bánh xe đè vạch.' },
  { name: 'Đi đường thẳng', tip: 'Ra khỏi hình số 8 đi sang phải, vào đầu trái vạch đường thẳng (rộng 0,6 m), giữ tay lái thẳng đi hết sang phải.' },
  { name: 'Đi đường có vạch cản', tip: 'Vòng xuống bên phải, vào đầu phải đường có vạch cản, lượn qua 3 vạch cản (trên, dưới, trên) đi sang trái, không chạm vạch.' },
  { name: 'Đi đường gồ ghề', tip: 'Vòng xuống bên trái, vào đầu trái đường gồ ghề, giữ ga đều qua các dải gồ ghề, đi hết sang phải.' },
  { name: 'Kết thúc', tip: 'Đi qua vạch KẾT THÚC ở cuối đường gồ ghề.' }
];

const CSS = `
.bk{position:fixed;inset:0;z-index:60;background:#0b1220;color:#e8eefc;font-family:inherit;display:flex;flex-direction:column;user-select:none;-webkit-user-select:none;touch-action:none}
.bk canvas.gl{position:absolute;inset:0;width:100%;height:100%;display:block}
.bk .view{position:relative;flex:1;min-height:0}
.bk .hud{position:absolute;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));display:flex;gap:8px;align-items:flex-start;pointer-events:none}
.bk .box{background:rgba(10,16,30,.82);border-radius:12px;padding:8px 10px}
.bk .sc b{font-size:22px;display:block;line-height:1;font-variant-numeric:tabular-nums}.bk .sc span{font-size:10px;opacity:.8;display:block}
.bk .bai{flex:1;min-width:0}.bk .bai b{font-size:14px;display:block}.bk .bai span{font-size:12px;opacity:.85;display:block;line-height:1.35}
.bk .map{width:96px;height:96px;border-radius:12px;background:#1f2937}
.bk .toast{position:absolute;left:50%;top:calc(120px + env(safe-area-inset-top));transform:translateX(-50%);background:#1f2937;padding:8px 14px;border-radius:12px;font-weight:700;opacity:0;transition:opacity .2s;max-width:86%;text-align:center}
.bk .toast.on{opacity:1}.bk .toast.bad{background:#b91c1c}
.bk .spd{position:absolute;left:50%;bottom:8px;transform:translateX(-50%);background:rgba(10,16,30,.8);border-radius:12px;padding:4px 14px;text-align:center;pointer-events:none}
.bk .spd b{font-size:26px;font-variant-numeric:tabular-nums}.bk .spd span{font-size:11px;opacity:.75;margin-left:4px}
.bk .ctl{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;padding:10px 12px calc(12px + env(safe-area-inset-bottom));background:#0f172a}
.bk .bar{position:relative;flex:1;max-width:300px;height:110px;border-radius:16px;background:#111827;touch-action:none;overflow:hidden}
.bk .bar svg{position:absolute;left:50%;top:44%;width:230px;height:70px;margin:-35px 0 0 -115px;transform-origin:50% 50%;pointer-events:none}
.bk .bar .lb{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:11px;opacity:.7;pointer-events:none}
.bk .pds{display:flex;gap:10px;align-items:flex-end}
.bk .pd{width:72px;height:96px;border-radius:14px;font-weight:700;font-size:14px;color:#fff;border:0;padding:0;text-align:center;box-shadow:inset 0 -6px 0 rgba(0,0,0,.35);touch-action:none}
.bk .pd.b{background:#b91c1c}.bk .pd.on{filter:brightness(1.35);transform:translateY(2px)}
.bk .ga{position:relative;width:76px;height:110px;border-radius:14px;background:#0f2a1a;border:2px solid #15803d;touch-action:none;overflow:hidden;color:#fff;font-weight:700;font-size:14px}
.bk .ga .lv{position:absolute;left:0;right:0;bottom:0;height:0;background:linear-gradient(#22c55e,#15803d)}
.bk .ga .tx{position:absolute;left:0;right:0;top:8px;text-align:center;pointer-events:none}.bk .ga .sm{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:10px;font-weight:500;opacity:.85;pointer-events:none}
.bk .mini{position:absolute;right:8px;bottom:8px;display:flex;flex-direction:column;gap:6px}
.bk .mini button{background:rgba(10,16,30,.85);color:#e8eefc;border:0;border-radius:10px;padding:8px 10px;font-size:12px;font-weight:600}
.bk .ov{position:absolute;inset:0;background:rgba(8,13,24,.95);display:flex;flex-direction:column;gap:12px;padding:20px;overflow-y:auto;z-index:5}
.bk .ov>*{flex-shrink:0}.bk .ov h2{margin:0;font-size:22px}.bk .ov p{margin:0;font-size:14px;line-height:1.5;color:#c6d0e6}
.bk .ov ul{margin:0;padding-left:18px;font-size:14px;line-height:1.5;color:#c6d0e6}
.bk .ov .go{background:#2563eb;color:#fff;border:0;border-radius:12px;padding:14px;font-weight:700;font-size:16px}
.bk .ov .gh{background:#1c2740;color:#e8eefc;border:0;border-radius:12px;padding:12px;font-weight:600;font-size:15px}
.bk .big{font-size:52px;font-weight:700}.bk .pass{color:#4ade80}.bk .fail{color:#f87171}
.bk .log{list-style:none;padding:0;margin:0}.bk .log li{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid #1f2a40;font-size:14px}
@media (orientation:landscape) and (max-height:520px){.bk{flex-direction:row}.bk .ctl{position:absolute;left:0;right:0;bottom:0;background:none;pointer-events:none}.bk .ctl>*{pointer-events:auto}.bk .bar{max-width:220px;height:84px;background:rgba(17,24,39,.75)}.bk .map{width:80px;height:80px}.bk .spd{bottom:100px}}
`;

export function mount(root, opts = {}) {
  root.hidden = false;
  root.innerHTML = `<style>${CSS}</style><div class="bk"><div class="view"><canvas class="gl"></canvas>
    <div class="hud"><div class="box sc"><b id="bScore">100</b><span>điểm</span><span id="bTime">00:00</span></div><div class="box bai"><b id="bBai"></b><span id="bTip"></span></div><canvas class="map" id="bMap" width="192" height="192"></canvas></div>
    <div class="toast" id="bToast" role="status"></div><div class="spd"><b id="bSpd">0</b><span>km/h</span></div>
    <div class="mini"><button data-t="view">Đổi góc nhìn</button><button data-t="exit">Thoát</button></div>
    <div class="ov" id="bOv"></div></div>
    <div class="ctl"><div class="bar" id="bBar" aria-label="Tay lái: đặt ngón tay rồi kéo sang trái, phải để đánh lái"><svg id="bHb" viewBox="0 0 230 70" aria-hidden="true"><path d="M30 40 Q115 24 200 40" stroke="#9ca3af" stroke-width="9" fill="none" stroke-linecap="round"/><rect x="2" y="29" width="44" height="22" rx="9" fill="#0b0f17"/><rect x="184" y="29" width="44" height="22" rx="9" fill="#0b0f17"/><rect x="100" y="22" width="30" height="20" rx="5" fill="#374151"/><path d="M60 30 L48 6 M170 30 L182 6" stroke="#6b7280" stroke-width="4"/><ellipse cx="44" cy="6" rx="14" ry="6" fill="#111827" stroke="#6b7280"/><ellipse cx="186" cy="6" rx="14" ry="6" fill="#111827" stroke="#6b7280"/></svg><div class="lb">Đặt ngón tay, kéo trái phải để đánh lái</div></div>
    <div class="pds"><button class="pd b" data-p="brk">Phanh</button><div class="ga" id="bGa" aria-label="Tay ga: giữ và vuốt lên để tăng ga"><div class="lv" id="bGaLv"></div><div class="tx">Ga</div><div class="sm">Giữ, vuốt lên<br>để tăng ga</div></div></div></div></div>`;
  const $ = s => root.querySelector(s);
  const glc = $('canvas.gl'), ov = $('#bOv'), view = $('.view');

  /* ----- vẽ sân lên ảnh nền và kiểm tra vùng ----- */
  const tex = document.createElement('canvas'); tex.width = SW * PPM; tex.height = SH * PPM;
  const g = tex.getContext('2d'); const P = v => v * PPM, X = x => (x - SX0) * PPM, Y = y => (y - SY0) * PPM;
  g.fillStyle = '#5b8f4a'; g.fillRect(0, 0, tex.width, tex.height);
  g.fillStyle = '#9aa0a6'; g.fillRect(X(-7.5), Y(-4.5), P(37), P(17));                         // nền bê tông sân
  /* mặt đường = hợp của hình số 8 (hai vòng + eo), hai cửa và ba đường; vạch trắng là đường bao ngoài của cả hợp, nên các vạch liền mạch */
  const LINE = 0.1, mk = () => { const c = document.createElement('canvas'); c.width = tex.width; c.height = tex.height; return c; };
  const ue = [-Math.cos(ENT.h), -Math.sin(ENT.h)], ne = [-ue[1], ue[0]];                                  // ue: từ cửa vào hướng ra ngoài sân
  const entPoly = [[0, -ENT.hw], [ENT.len, -ENT.hw], [ENT.len, ENT.hw], [0, ENT.hw]].map(([r, s]) => [ENT.px + ue[0] * r + ne[0] * s, ENT.py + ue[1] * r + ne[1] * s]);
  const mask = mk(), mg = mask.getContext('2d');
  mg.fillStyle = '#fff';
  [C8.A, C8.B].forEach(c => { mg.beginPath(); mg.arc(X(c.x), Y(c.y), P(C8.ro), 0, 7); mg.fill(); });
  mg.fillRect(X(-2.6), Y(1.55), P(5.2), P(2.6));                                                // eo số 8
  mg.globalCompositeOperation = 'destination-out';
  [-1, 1].forEach(sd => { mg.beginPath(); mg.arc(X(sd * TR.x), Y(TR.y), P(TR.r), 0, 7); mg.fill(); });   // cung chuyển tiếp lõm ở eo
  [C8.A, C8.B].forEach(c => { mg.beginPath(); mg.arc(X(c.x), Y(c.y), P(C8.ri), 0, 7); mg.fill(); });     // hai đảo giữa
  mg.globalCompositeOperation = 'source-over';
  mg.beginPath(); entPoly.forEach(([x, y], i) => i ? mg.lineTo(X(x), Y(y)) : mg.moveTo(X(x), Y(y))); mg.fill();
  [[EXI.x0, EXI.y - EXI.hw, EXI.x1, EXI.y + EXI.hw], [STR.x0, STR.y - STR.hw, STR.x1, STR.y + STR.hw], [ZZ.x0, ZZ.y0, ZZ.x1, ZZ.y1], [BUMP.x0, BUMP.y - BUMP.hw, BUMP.x1, BUMP.y + BUMP.hw]]
    .forEach(([x0, y0, x1, y1]) => mg.fillRect(X(x0), Y(y0), P(x1 - x0), P(y1 - y0)));
  const tint = col => { const c = mk(), t = c.getContext('2d'); t.drawImage(mask, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = col; t.fillRect(0, 0, c.width, c.height); return c; };
  const white = tint('#f5f5f5'), asph = tint('#4b5059'), lw = P(LINE);
  for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; g.drawImage(white, Math.cos(a) * lw, Math.sin(a) * lw); g.drawImage(white, Math.cos(a) * lw * 0.5, Math.sin(a) * lw * 0.5); }
  g.drawImage(asph, 0, 0);
  { const cap = 0.16; g.fillStyle = '#9aa0a6';                                                                     // mở hai đầu cửa và các đường: không kẻ vạch ngang chỗ xe đi vào, đi ra
    [[EXI.x1, EXI.y, EXI.hw, 1], [STR.x0, STR.y, STR.hw, -1], [STR.x1, STR.y, STR.hw, 1], [ZZ.x0, 3.5, 1.5, -1], [ZZ.x1, 3.5, 1.5, 1], [BUMP.x0, BUMP.y, BUMP.hw, -1], [BUMP.x1, BUMP.y, BUMP.hw, 1]]
      .forEach(([x, y, h, d]) => g.fillRect(X(d > 0 ? x : x - cap), Y(y - h + 0.01), P(cap), P(2 * h - 0.02)));
    const e = (r, sd) => [ENT.px + ue[0] * r + ne[0] * sd, ENT.py + ue[1] * r + ne[1] * sd];
    const q = [e(ENT.len, -ENT.hw + 0.01), e(ENT.len + cap, -ENT.hw + 0.01), e(ENT.len + cap, ENT.hw - 0.01), e(ENT.len, ENT.hw - 0.01)];
    g.beginPath(); q.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.fill(); }
  const mdata = mask.getContext('2d').getImageData(0, 0, mask.width, mask.height).data;
  const paved = (x, y) => { const px = Math.floor((x - SX0) * PPM), py = Math.floor((y - SY0) * PPM); return px >= 0 && py >= 0 && px < mask.width && py < mask.height && mdata[(py * mask.width + px) * 4 + 3] > 127; };
  g.fillStyle = '#f5f5f5'; BARS.forEach(b => g.fillRect(X(b.x - 0.05), Y(b.y0), P(0.1), P(b.y1 - b.y0)));   // vạch cản
  BUMP.xs.forEach(x => g.fillRect(X(x - 0.1), Y(BUMP.y - 0.45), P(0.2), P(0.9)));                // dải gồ ghề
  { const a = ENT.px + ue[0] * ENT.start, b = ENT.py + ue[1] * ENT.start; g.strokeStyle = '#f5f5f5'; g.lineWidth = P(0.15); g.beginPath(); g.moveTo(X(a + ne[0] * 0.7), Y(b + ne[1] * 0.7)); g.lineTo(X(a - ne[0] * 0.7), Y(b - ne[1] * 0.7)); g.stroke(); }
  g.fillRect(X(FIN.x - 0.09), Y(FIN.y0), P(0.18), P(FIN.y1 - FIN.y0));
  g.setLineDash([P(0.4), P(0.3)]); g.strokeStyle = 'rgba(56,189,248,.75)'; g.lineWidth = P(0.08);             // đường đi gợi ý giữa các bài
  g.beginPath(); g.moveTo(X(EXI.x1), Y(EXI.y)); g.lineTo(X(STR.x0), Y(STR.y)); g.stroke();
  g.beginPath(); g.arc(X(STR.x1), Y((STR.y + 3.5) / 2), P((3.5 - STR.y) / 2), -Math.PI / 2, Math.PI / 2); g.stroke();
  g.beginPath(); g.arc(X(ZZ.x0), Y((3.5 + BUMP.y) / 2), P((BUMP.y - 3.5) / 2), -Math.PI / 2, Math.PI / 2, true); g.stroke();
  g.setLineDash([]);
  g.font = `bold ${P(0.5)}px sans-serif`; g.textAlign = 'center'; g.fillStyle = '#b91c1c';
  g.fillText('CỬA VÀO', X(START.x - 0.6), Y(START.y + 1.0)); g.fillText('CỬA RA', X(EXI.x1 + 0.2), Y(EXI.y - 0.9)); g.fillText('KẾT THÚC', X(FIN.x + 1.6), Y(FIN.y1 + 0.7));
  g.font = `bold ${P(0.55)}px sans-serif`;
  [['1', 0, -3.8], ['2', STR.x0 - 1.0, STR.y], ['3', ZZ.x1 + 0.9, 3.5], ['4', BUMP.x0 - 1.0, BUMP.y]].forEach(([t, x, y]) => { g.beginPath(); g.fillStyle = '#1d4ed8'; g.arc(X(x), Y(y), P(0.45), 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(t, X(x), Y(y + 0.2)); });

  const inR = (p, r) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;
  const entS = p => { const dx = p.x - ENT.px, dy = p.y - ENT.py; return [dx * ue[0] + dy * ue[1], dx * ne[0] + dy * ne[1]]; };   // toạ độ dọc, ngang hành lang cửa vào
  const in8 = p => paved(p.x, p.y) && p.x < 5;
  const ring = p => Math.min(Math.abs(Math.hypot(p.x - C8.A.x, p.y - C8.A.y) - C8.r), Math.abs(Math.hypot(p.x - C8.B.x, p.y - C8.B.y) - C8.r));
  const near8 = p => ring(p) < C8.hw + 0.9 || (p.y > 1.2 && p.y < 4.5 && Math.abs(p.x) < 3.2) || (entS(p)[0] > -0.5 && Math.abs(entS(p)[1]) < 1.3) || (p.x > 1.8 && Math.abs(p.y - EXI.y) < 1.3);
  const zone8 = p => p.x < 4.6 && p.y > -4.5 && p.y < 12.5;
  const zoneStr = p => p.x > STR.x0 && p.x < STR.x1 && Math.abs(p.y - STR.y) < 1.3;
  const zoneZZ = p => p.x > ZZ.x0 && p.x < ZZ.x1 && p.y > ZZ.y0 - 0.4 && p.y < ZZ.y1 + 0.4;
  const zoneBump = p => p.x > BUMP.x0 && p.x < BUMP.x1 && Math.abs(p.y - BUMP.y) < 1.3;

  /* điểm mốc hình số 8 (theo sơ đồ): vào góc dưới trái vòng dưới (B), lên nửa phải B, chéo qua eo sang vòng trên (A) đi hết vòng A,
     chéo xuống đi hết vòng B, rồi đi thẳng lên nửa phải A ra cửa ra. Góc tính theo màn hình: 0 = phải, 90 = dưới. */
  const deg = d => d * Math.PI / 180, WAIST = { x: 0, y: 2.85 };
  const WP = [];
  const arcWP = (c, list) => list.forEach(a => WP.push({ x: c.x + Math.cos(deg(a)) * C8.r, y: c.y + Math.sin(deg(a)) * C8.r }));
  arcWP(C8.B, [130, 90, 45, 0, -45]); WP.push({ ...WAIST });
  arcWP(C8.A, [135, 180, 225, 270, 315, 360, 405]); WP.push({ ...WAIST });
  arcWP(C8.B, [-135, 180, 135, 90, 45, 0, -45]); WP.push({ x: 1.35, y: 2.85 });                     // lần cuối đi thẳng lên mép phải eo, không chéo
  arcWP(C8.A, [45, 15]); WP.push({ x: EXI.x0 + 0.9, y: EXI.y });

  /* ----- trạng thái ----- */
  const bike = {}, ctl = {}, key = {};
  let st, score, T, log, dq, F, running = false, done = false, viewMode = 0, toastT = 0, raf = 0, last = 0;
  function reset() {
    Object.assign(bike, { x: START.x, y: START.y, th: START.th, v: 0, steer: 0, lean: 0, bob: 0, foot: false });
    Object.assign(ctl, { thrH: false, brkH: false, thr: 0, brk: 0, s: 0, grab: false, gaT: 0 });
    st = 0; score = 100; T = 0; log = []; dq = ''; done = false;
    F = { started: false, wp: 0, out: {}, slowT: 0, bars: {}, bumps: {}, overMin: 0, inside: {} };
  }
  const fwd = () => [Math.cos(bike.th), Math.sin(bike.th)];
  const wheels = () => { const [c, s] = fwd(); return [{ x: bike.x + c * WB / 2, y: bike.y + s * WB / 2 }, { x: bike.x - c * WB / 2, y: bike.y - s * WB / 2 }]; };
  const kmh = () => bike.v * 3.6;
  function toast(t, bad) { const el = $('#bToast'); el.textContent = t; el.className = 'toast on' + (bad ? ' bad' : ''); toastT = 2.6; }
  function pen(p, t) { score = Math.max(0, score - p); log.push({ b: st, t, p, x: +bike.x.toFixed(1), y: +bike.y.toFixed(1) }); toast('Trừ ' + p + ' điểm: ' + t, true); }
  function fail(t) { if (dq) return; dq = t; log.push({ b: st, t: 'Truất quyền: ' + t, p: 0 }); finish(); }
  function finish() { if (done) return; done = true; running = false; showResult(); if (opts.onFinish) opts.onFinish({ score, pass: score >= PASS && !dq }); }

  /* ----- vật lý xe máy ----- */
  function physics(dt) {
    const ramp = (v, h, up, dn) => Math.min(1, Math.max(0, v + (h ? up : -dn) * dt));
    const want = key.ArrowUp ? 0.6 : ctl.gaT;                                       // tay ga: mức mở do ngón tay quyết định
    ctl.thr += Math.max(-4 * dt, Math.min(2.5 * dt, want - ctl.thr)); ctl.brk = ramp(ctl.brk, ctl.brkH || key.ArrowDown || key[' '], 5, 8);
    if (key.ArrowLeft) ctl.s = Math.max(-1, ctl.s - 1.6 * dt); else if (key.ArrowRight) ctl.s = Math.min(1, ctl.s + 1.6 * dt);
    else if (!ctl.grab) ctl.s -= Math.sign(ctl.s) * Math.min(Math.abs(ctl.s), 1.2 * dt);          // thả tay lái thì tự về thẳng
    const maxS = 0.6 - 0.32 * Math.min(1, Math.max(0, (bike.v - 2.5) / 4));                     // đi nhanh thì góc lái tối đa nhỏ lại cho ổn định
    const target = ctl.s * maxS; bike.steer += Math.max(-2.4 * dt, Math.min(2.4 * dt, target - bike.steer));
    let a = ctl.thr * 2.2 - ctl.brk * 4.5 - 0.15 - (1 - ctl.thr) * 0.35 * Math.min(1, bike.v) - 0.02 * bike.v * bike.v;   // nhả ga có phanh động cơ
    if (bike.foot) { if (ctl.thr > 0.3) bike.foot = false; else a = Math.min(a, 0); }
    bike.v = Math.max(0, Math.min(11, bike.v + a * dt));
    const curv = Math.tan(bike.steer) / WB;
    bike.x += bike.v * Math.cos(bike.th) * dt; bike.y += bike.v * Math.sin(bike.th) * dt; bike.th += bike.v * curv * dt;
    const lat = bike.v * bike.v * curv; bike.lean += (Math.atan(lat / 9.8) - bike.lean) * Math.min(1, dt * 8);
    bike.x = Math.max(SX0 + 1, Math.min(SX0 + SW - 1, bike.x)); bike.y = Math.max(SY0 + 1, Math.min(SY0 + SH - 1, bike.y));
    return Math.abs(lat);
  }

  /* ----- chấm điểm ----- */
  function lane(key, isOut, pts, msg) {                                        // bánh xe đè vạch làn: trừ 5 mỗi lần
    const out = pts.some(isOut);
    if (out && !F.out[key]) { F.out[key] = true; pen(5, msg); } else if (!out) F.out[key] = false;
    return pts.every(isOut);
  }
  function step(dt) {
    const lat = physics(dt);
    const p = { x: bike.x, y: bike.y }, W = wheels();
    if (!F.started) { if (entS(bike)[0] < ENT.start) { F.started = true; toast('Bắt đầu tính giờ'); } else return; }
    T += dt;
    if (T > LIMIT_T + 60 * (F.overMin + 1)) { F.overMin++; pen(5, 'Quá thời gian 10 phút'); }
    if (lat > 6.5) { fail('Xe bị đổ do vào cua quá nhanh'); return; }
    const active = (st === 0 && F.in8) || (st === 1 && F.inS) || (st === 2 && F.inZ) || (st === 3 && F.inB);   // chỉ xét chống chân khi đang trong bài
    if (!bike.foot && bike.v < 0.6 && active && ctl.thr < 0.2) { F.slowT += dt; if (F.slowT > 0.7) { bike.foot = true; bike.v = 0; F.slowT = 0; pen(5, 'Chống chân xuống đất'); } } else F.slowT = 0;
    // vào nhầm bài khác
    const zones = [zone8, zoneStr, zoneZZ, zoneBump];
    for (let k = 0; k < 4; k++) if (k > st && zones[k](p) && !(k === 0)) { fail('Thực hiện bài không đúng thứ tự'); return; }
    switch (st) {
      case 0: {
        if (!F.in8) { const [u, n] = entS(p); if (u < ENT.len && Math.abs(n) < ENT.hw + 0.3) F.in8 = true; else if (in8(p)) { fail('Vào hình số 8 không đúng cửa vào'); return; } }
        if (!F.in8) break;
        const free = w => entS(w)[0] > ENT.len - 0.1 || w.x > EXI.x1 - 0.1;                          // phía ngoài hai cửa: không chấm vạch
        const allOut = lane('8', w => !in8(w) && !free(w), W, 'Bánh xe đè vạch hình số 8');
        if (allOut && !near8(p)) { fail('Hai bánh xe đi ra ngoài hình số 8'); return; }
        const w = WP[F.wp]; if (w && Math.hypot(p.x - w.x, p.y - w.y) < 1.0) F.wp++;
        if (p.x > EXI.x1 && Math.abs(p.y - EXI.y) < 1.2 && Math.cos(bike.th) > 0.4) {
          if (F.wp < WP.length) { fail('Không đi đúng, đủ hình số 8'); return; }
          st = 1; toast('Bài 2. Đi đường thẳng');
        }
        break;
      }
      case 1:
        if (!F.inS && zoneStr(p)) { F.inS = true; if (Math.cos(bike.th) < 0) { fail('Đi ngược chiều đường thẳng'); return; } }
        if (F.inS) {
          if (lane('s', w => w.x > STR.x0 && w.x < STR.x1 && Math.abs(w.y - STR.y) > STR.hw, W, 'Bánh xe đè vạch đường thẳng') && Math.abs(p.y - STR.y) > STR.hw + 0.8) { fail('Hai bánh xe đi ra ngoài đường thẳng'); return; }
          if (p.x > STR.x1) { st = 2; toast('Bài 3. Đi đường có vạch cản'); }
        }
        break;
      case 2:
        if (!F.inZ && zoneZZ(p)) { F.inZ = true; if (Math.cos(bike.th) > 0) { fail('Đi ngược chiều đường có vạch cản'); return; } }
        if (F.inZ) {
          if (lane('z', w => w.x > ZZ.x0 && w.x < ZZ.x1 && (w.y < ZZ.y0 || w.y > ZZ.y1), W, 'Bánh xe đè vạch đường có vạch cản') && (p.y < ZZ.y0 - 0.8 || p.y > ZZ.y1 + 0.8)) { fail('Hai bánh xe đi ra ngoài đường có vạch cản'); return; }
          BARS.forEach((b, i) => { const hit = W.some(w => Math.abs(w.x - b.x) < 0.1 && w.y >= b.y0 && w.y <= b.y1); if (hit && !F.bars[i]) { F.bars[i] = true; pen(5, 'Bánh xe chạm vạch cản'); } });
          if (p.x < ZZ.x0) { st = 3; toast('Bài 4. Đi đường gồ ghề'); }
        }
        break;
      case 3:
        if (!F.inB && zoneBump(p)) { F.inB = true; if (Math.cos(bike.th) < 0) { fail('Đi ngược chiều đường gồ ghề'); return; } }
        if (F.inB) {
          if (lane('b', w => w.x > BUMP.x0 && w.x < BUMP.x1 && Math.abs(w.y - BUMP.y) > BUMP.hw, W, 'Bánh xe đè vạch đường gồ ghề') && Math.abs(p.y - BUMP.y) > BUMP.hw + 0.8) { fail('Hai bánh xe đi ra ngoài đường gồ ghề'); return; }
          BUMP.xs.forEach((x, i) => { W.forEach((w, k) => { const id = i * 2 + k; if (Math.abs(w.x - x) < 0.2 && !F.bumps[id]) { F.bumps[id] = true; bike.bob = 0.07; bike.v = Math.max(0, bike.v - 0.35); if (bike.v > 6) { bike.steer += (Math.random() - 0.5) * 0.25; } } }); });
          if (p.x > BUMP.x1) { st = 4; toast('Đi qua vạch kết thúc'); }
        }
        break;
      case 4:
        if (p.x > FIN.x && p.y > FIN.y0 - 0.6 && p.y < FIN.y1 + 0.6) finish();
        break;
    }
    bike.bob = Math.max(0, bike.bob - dt * 0.5);
  }

  /* ----- cảnh 3D ----- */
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true }); renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fd0f5); scene.fog = new THREE.Fog(0x9fd0f5, 40, 120);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 300);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667766, 2.2)); const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(20, 40, 10); scene.add(sun);
  const gt = new THREE.CanvasTexture(tex); gt.colorSpace = THREE.SRGBColorSpace; gt.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.set(SX0 + SW / 2, 0, SY0 + SH / 2); scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x5b8f4a })); far.rotation.x = -Math.PI / 2; far.position.y = -0.02; scene.add(far);
  const bumpMat = new THREE.MeshLambertMaterial({ color: 0xf3f4f6 });
  BUMP.xs.forEach(x => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.9), bumpMat); m.position.set(x, 0.025, BUMP.y); scene.add(m); });
  BARS.forEach(b => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, b.y1 - b.y0), new THREE.MeshLambertMaterial({ color: 0xffffff })); m.position.set(b.x, 0.006, (b.y0 + b.y1) / 2); scene.add(m); });
  const coneG = new THREE.ConeGeometry(0.12, 0.4, 10), coneM = new THREE.MeshLambertMaterial({ color: 0xf97316 });
  [entPoly[1], entPoly[2], [EXI.x1, EXI.y - EXI.hw], [EXI.x1, EXI.y + EXI.hw], [STR.x0, STR.y - STR.hw], [STR.x0, STR.y + STR.hw], [ZZ.x1, ZZ.y0], [ZZ.x1, ZZ.y1], [BUMP.x0, BUMP.y - BUMP.hw], [BUMP.x0, BUMP.y + BUMP.hw]].forEach(([x, y]) => { const c = new THREE.Mesh(coneG, coneM); c.position.set(x, 0.2, y); scene.add(c); });
  const trees = [];
  const treeG = new THREE.ConeGeometry(1.4, 3.6, 7), trunkG = new THREE.CylinderGeometry(0.15, 0.2, 1);
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, r = 22 + (i % 3) * 3; const x = 11 + Math.cos(a) * r * 1.05, z = 4 + Math.sin(a) * r * 0.62;
    const t = new THREE.Mesh(trunkG, new THREE.MeshLambertMaterial({ color: 0x7a5a3a })); t.position.set(x, 0.5, z); scene.add(t); trees.push({ t, x, z });
    const l = new THREE.Mesh(treeG, new THREE.MeshLambertMaterial({ color: i % 2 ? 0x2f7d3a : 0x3c8f45 })); l.position.set(x, 2.6, z); scene.add(l); trees[trees.length - 1].l = l; }
  /* xe máy và người lái dựng bằng khối: trục x của nhóm là hướng đầu xe */
  const moto = new THREE.Group(), body = new THREE.Group(); moto.add(body); scene.add(moto); moto.rotation.order = 'YXZ';
  const M = c => new THREE.MeshLambertMaterial({ color: c });
  const wheelG = new THREE.TorusGeometry(0.28, 0.07, 10, 24);
  const fw = new THREE.Mesh(wheelG, M(0x111111)), rw = new THREE.Mesh(wheelG, M(0x111111)); fw.position.set(0.6, 0.35, 0); rw.position.set(-0.6, 0.35, 0); body.add(fw, rw);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.28, 0.26), M(0xc1121f)); frame.position.set(0, 0.6, 0); body.add(frame);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.28), M(0x111827)); seat.position.set(-0.2, 0.8, 0); body.add(seat);
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), M(0x9ca3af)); fork.position.set(0.55, 0.62, 0); fork.rotation.z = 0.35; body.add(fork);
  const handle = new THREE.Group(); handle.position.set(0.5, 0.95, 0); body.add(handle);
  const hbar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.7), M(0x374151)); handle.add(hbar);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.18), M(0xfff3b0)); lamp.position.set(0.12, -0.05, 0); handle.add(lamp);
  const rider = new THREE.Group(); body.add(rider);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.55, 0.38), M(0x1d4ed8)); torso.position.set(-0.1, 1.15, 0); torso.rotation.z = -0.25; rider.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), M(0xf8fafc)); head.position.set(0.0, 1.55, 0); rider.add(head);   // mũ bảo hiểm
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.2), M(0x111827)); visor.position.set(0.14, 1.55, 0); rider.add(visor);
  [-1, 1].forEach(sd => { const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), M(0x1d4ed8)); arm.position.set(0.25, 1.1, 0.25 * sd); arm.rotation.z = -0.5; rider.add(arm);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.12), M(0x1f2937)); leg.position.set(-0.05, 0.75, 0.2 * sd); leg.rotation.z = 0.6; rider.add(leg); });
  const footDown = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.12), M(0x1f2937)); footDown.position.set(-0.05, 0.35, -0.35); footDown.visible = false; rider.add(footDown);

  /* ----- mô hình Meshy: người lái trên xe máy ----- */
  const procParts = [fw, rw, frame, seat, fork, handle, ...rider.children.filter(o => o !== footDown)];
  let motoMesh = null, mats = [];
  const b64 = (str, T) => { const bin = atob(str), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
  const loadModel = name => fetch(new URL('../models/' + name + '.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(m => {
    const q = b64(m.pos, Int16Array), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] / 32767 * m.ext[i % 3] + m.ctr[i % 3];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(b64(m.nrm, Int8Array), 3, true)); geo.setAttribute('uv', new THREE.BufferAttribute(b64(m.uv, Uint16Array), 2, true)); geo.setIndex(new THREE.BufferAttribute(b64(m.idx, m.idx32 ? Uint32Array : Uint16Array), 1));
    geo.computeBoundingBox();
    return new Promise((ok, bad) => { const map = new THREE.TextureLoader().load(new URL('../models/' + m.tex, import.meta.url).href, () => ok(map), undefined, bad); }).then(map => { map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return { geo, map }; });
  });
  /* xe máy + người lái dựng bằng Tripo AI (ảnh mẫu Grok): mô hình dài theo x, đầu xe về -x, trục trước x −0,351, trục sau x 0,291.
     Quay 180° cho đầu xe về +x, phóng to cho chiều dài cơ sở 1,25 m, tâm hai trục đặt ở gốc nhóm. */
  loadModel('moto').then(({ geo, map }) => {
    if (!root.isConnected) return;
    const mat = new THREE.MeshLambertMaterial({ map }), s = 1.25 / (0.351 + 0.291); mats.push(map);
    motoMesh = new THREE.Mesh(geo, mat); motoMesh.rotation.y = Math.PI; motoMesh.scale.setScalar(s);
    motoMesh.position.set(-(0.351 - 0.291) / 2 * s, -geo.boundingBox.min.y * s, 0); body.add(motoMesh);
    procParts.forEach(o => { o.visible = false; });
  }).catch(() => { });
  /* góc nhìn người lái: nửa trước xe số (tay lái, gương, mặt nạ đèn, yếm, sàn để chân) dựng bằng Tripo AI. Mô hình gốc: đầu xe +z, bên phải -x, sàn y = 0,
     bánh trước chạm đất ở z 0,33. Phần trên y 0,56 (tay lái, đồng hồ, gương, mặt nạ đèn) quay theo tay lái quanh trục cổ lái z 0,10. */
  let hbFix = null, hbTurn = null;
  loadModel('motoHb').then(({ geo, map }) => {
    if (!root.isConnected) return;
    const sx = 1.15, sy = 1.4, P0 = geo.getAttribute('position'), N0 = geo.getAttribute('normal'), n = P0.count, piv = 0.1;
    const X = z => 0.62 + (z - 0.33) * sy;                                                                         // bánh trước nằm đúng trục trước của xe (x 0,62)
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), px = X(piv);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = X(P0.getZ(i)) - px; pos[i * 3 + 1] = P0.getY(i) * sy; pos[i * 3 + 2] = -P0.getX(i) * sx;
      const a = N0.getZ(i) / sy, b = N0.getY(i) / sy, c = -N0.getX(i) / sx, l = Math.hypot(a, b, c) || 1; nrm[i * 3] = a / l; nrm[i * 3 + 1] = b / l; nrm[i * 3 + 2] = c / l;
    }
    const I = geo.getIndex().array, top = [], low = [];
    for (let t = 0; t < I.length; t += 3) { let y = 0; for (let k = 0; k < 3; k++) y += P0.getY(I[t + k]); (y / 3 > 0.56 ? top : low).push(I[t], I[t + 1], I[t + 2]); }
    const mk = idx => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(idx); return g; };
    const mat = new THREE.MeshLambertMaterial({ map }); mats.push(map);
    hbFix = new THREE.Group(); hbFix.position.x = px; body.add(hbFix); hbFix.add(new THREE.Mesh(mk(low), mat));
    hbTurn = new THREE.Group(); hbFix.add(hbTurn); hbTurn.add(new THREE.Mesh(mk(top), mat));
    hbFix.visible = viewMode === 1;
  }).catch(() => { });

  function resize() { const w = view.clientWidth || 390, h = view.clientHeight || 500; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function draw() {
    const [c, s] = fwd();
    moto.position.set(bike.x, Math.sin(performance.now() / 40) * bike.bob, bike.y);
    moto.rotation.set(-bike.lean * (bike.foot ? 0 : 1), -bike.th, 0);
    handle.rotation.y = -bike.steer; footDown.visible = bike.foot;
    if (viewMode === 0) { cam.position.set(bike.x - c * 4.2, 2.9, bike.y - s * 4.2); cam.lookAt(bike.x + c * 3, 0.4, bike.y + s * 3); cam.fov = 62; }
    else if (viewMode === 1) { cam.position.set(bike.x - c * 0.5, 1.62, bike.y - s * 0.5); cam.lookAt(bike.x + c * 4.5, -0.25, bike.y + s * 4.5); cam.fov = 75; }   // mắt người lái nhìn chếch xuống: thấy tay lái, đồng hồ, gương
    else { cam.position.set(bike.x, 13, bike.y + 0.01); cam.up.set(0, 0, -1); cam.lookAt(bike.x, 0, bike.y); cam.fov = 55; }
    if (viewMode !== 2) cam.up.set(0, 1, 0);
    rider.visible = viewMode !== 1;
    if (motoMesh) { motoMesh.visible = viewMode !== 1; handle.visible = viewMode === 1 && !hbFix; lamp.visible = false; }
    if (hbFix) { hbFix.visible = viewMode === 1; hbTurn.rotation.y = -bike.steer; }
    cam.updateProjectionMatrix(); renderer.render(scene, cam);
  }
  const mx = $('#bMap').getContext('2d');
  function drawMap() {
    const span = 16, sc = 192 / span;
    mx.setTransform(1, 0, 0, 1, 0, 0); mx.fillStyle = '#5b8f4a'; mx.fillRect(0, 0, 192, 192);
    mx.drawImage(tex, (bike.x - span / 2 - SX0) * PPM, (bike.y - span / 2 - SY0) * PPM, span * PPM, span * PPM, 0, 0, 192, 192);
    mx.translate(96, 96); mx.rotate(bike.th); mx.fillStyle = '#ef4444'; mx.strokeStyle = '#111'; mx.lineWidth = 1.5;
    mx.fillRect(-0.7 * sc, -0.18 * sc, 1.4 * sc, 0.36 * sc); mx.strokeRect(-0.7 * sc, -0.18 * sc, 1.4 * sc, 0.36 * sc);
  }
  function hud() {
    $('#bScore').textContent = score; $('#bTime').textContent = String(Math.floor(T / 60)).padStart(2, '0') + ':' + String(Math.floor(T % 60)).padStart(2, '0');
    $('#bBai').textContent = (st < 4 ? 'Bài ' + (st + 1) + '. ' : '') + BAI[st].name; $('#bTip').textContent = F.started ? BAI[st].tip : 'Giữ nút Ga để xuất phát. Thời gian tính từ khi qua vạch xuất phát.';
    $('#bSpd').textContent = Math.round(kmh());
    $('#bHb').style.transform = `rotate(${(ctl.s * 24).toFixed(1)}deg)`; $('#bGaLv').style.height = Math.round(ctl.thr * 100) + '%';
    root.querySelectorAll('.pd').forEach(b => b.classList.toggle('on', !!ctl[b.dataset.p + 'H']));
    if (toastT > 0) { toastT -= 1 / 30; if (toastT <= 0) $('#bToast').className = 'toast'; }
  }
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
    if (running) { const n = Math.max(1, Math.round(dt / 0.0167)); for (let i = 0; i < n && running; i++) step(dt / n); }
    draw(); hud(); drawMap();
  }

  /* ----- điều khiển ----- */
  const bar = $('#bBar'); let bx0 = 0;
  bar.addEventListener('pointerdown', e => { ctl.grab = true; bx0 = e.clientX - ctl.s * 110; try { bar.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); });
  bar.addEventListener('pointermove', e => { if (!ctl.grab) return; ctl.s = Math.max(-1, Math.min(1, (e.clientX - bx0) / 110)); });
  const ga = $('#bGa'); let gy0 = 0, gaOn = false;
  const gaSet = e => { ctl.gaT = Math.max(0.3, Math.min(1, 0.3 + (gy0 - e.clientY) / 90)); };            // chạm là mở ga nhẹ, vuốt lên 6 cm là hết ga
  ga.addEventListener('pointerdown', e => { gaOn = true; gy0 = e.clientY; gaSet(e); try { ga.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); });
  ga.addEventListener('pointermove', e => { if (gaOn) gaSet(e); });
  const gaUp = () => { gaOn = false; ctl.gaT = 0; }; ga.addEventListener('pointerup', gaUp); ga.addEventListener('pointercancel', gaUp);
  const barUp = () => { ctl.grab = false; }; bar.addEventListener('pointerup', barUp); bar.addEventListener('pointercancel', barUp);
  const onDown = e => {
    const b = e.target.closest && e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.dataset.p) { ctl[b.dataset.p + 'H'] = true; try { b.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); }
    else if (b.dataset.t === 'view') { viewMode = (viewMode + 1) % 3; toast(['Góc nhìn sau xe', 'Góc nhìn người lái', 'Góc nhìn từ trên xuống'][viewMode]); }
    else if (b.dataset.t === 'exit') exit();
    else if (b.dataset.o) act(b.dataset.o);
  };
  const onUp = e => { const b = e.target.closest && e.target.closest('button'); if (b && b.dataset.p) ctl[b.dataset.p + 'H'] = false; };
  root.addEventListener('pointerdown', onDown); root.addEventListener('pointerup', onUp); root.addEventListener('pointercancel', onUp);
  const onKey = e => { const k = e.key; key[k] = e.type === 'keydown'; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) e.preventDefault(); if (e.type === 'keydown' && k === 'v') { viewMode = (viewMode + 1) % 3; } };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey); window.addEventListener('resize', resize);

  function setup() {
    ov.hidden = false;
    ov.innerHTML = `<h2>Sa hình xe máy hạng A1, A</h2>${opts.note ? '<p style="color:#fde68a"><b>' + opts.note + '</b></p>' : ''}<p>Lần lượt đi 4 bài: hình số 8, đường thẳng, đường có vạch cản, đường gồ ghề, rồi qua vạch kết thúc. Xuất phát 100 điểm, đạt từ 80 điểm, thời gian 10 phút.</p>
      <ul><li>Bánh xe đè vạch, chạm vạch cản, chống chân, mỗi lần trừ 5 điểm. Quá giờ trừ 5 điểm mỗi phút.</li><li>Làm sai thứ tự, bỏ bài, đổ xe, hai bánh đi ra ngoài hình: truất quyền.</li><li>Đi quá chậm xe mất thăng bằng, phải chống chân; vào cua quá nhanh xe đổ.</li></ul>
      <p><b>Tay lái</b> (bên trái): đặt ngón tay rồi kéo sang trái, phải; nhấc tay ra tay lái tự về thẳng. <b>Tay ga</b> (bên phải): chạm giữ là mở ga nhẹ, vuốt lên để tăng ga, nhả ra là xe tự giảm tốc. <b>Phanh</b>: giữ để phanh. Đi chậm đều tay, khoảng 5 đến 8 km/h. Trên máy tính dùng các phím mũi tên. Bản đồ nhỏ góc phải giúp căn xe.</p>
      <button class="go" data-o="start">Bắt đầu</button><button class="gh" data-o="exit">Thoát</button>`;
  }
  function showResult() {
    const pass = score >= PASS && !dq; ov.hidden = false;
    ov.innerHTML = `<h2>Kết quả sa hình xe máy</h2><div class="big ${pass ? 'pass' : 'fail'}">${score}<span style="font-size:18px"> / 100</span></div>
      <p><b class="${pass ? 'pass' : 'fail'}" style="font-size:20px">${pass ? 'Đạt' : 'Không đạt'}</b>${dq ? '<br>Bị truất quyền: ' + dq + '.' : pass ? '' : '<br>Cần đạt từ ' + PASS + ' điểm.'}<br>Thời gian: ${Math.floor(T / 60)} phút ${Math.floor(T % 60)} giây</p>
      ${log.length ? '<ul class="log">' + log.map(l => `<li><span>${l.b < 4 ? 'Bài ' + (l.b + 1) : 'Kết thúc'}: ${l.t}</span>${l.p ? '<b>−' + l.p + '</b>' : ''}</li>`).join('') + '</ul>' : '<p>Không bị trừ điểm nào.</p>'}
      <button class="go" data-o="again">Thi lại</button><button class="gh" data-o="exit">Thoát</button>`;
  }
  function act(o) { if (o === 'start' || o === 'again') { reset(); ov.hidden = true; ov.innerHTML = ''; running = true; toast('Bài 1. Đi theo hình số 8'); } else if (o === 'exit') exit(); }
  function exit() { unmount(); if (opts.onExit) opts.onExit(); }
  function unmount() {
    cancelAnimationFrame(raf); running = false;
    window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('resize', resize);
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); gt.dispose(); mats.forEach(m => m.dispose()); renderer.dispose();
    root.innerHTML = ''; root.hidden = true; if (window.__bike && window.__bike.root === root) delete window.__bike;
  }
  reset(); resize(); setup(); raf = requestAnimationFrame(loop);
  window.__bike = { tex, root, bike, ctl, WP, BARS, BUMP, STR, ZZ, C8, FIN, EXI, START, get st() { return st; }, get score() { return score; }, get log() { return log; }, get dq() { return dq; }, get done() { return done; }, get T() { return T; }, get hb() { return { hbFix, hbTurn }; },
    begin() { reset(); ov.hidden = true; running = false; }, run(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n && !done; i++) step(1 / 60); }, setView(v) { viewMode = v; } };
  return unmount;
}
