/* Mô phỏng lái xe sa hình: buồng lái 3D, số tự động và số sàn, 11 bài, chấm điểm.
   Tọa độ sân tính bằng mét: x sang phải (đông), y xuống dưới (nam). Góc th = 0 là hướng đông, tăng dần theo chiều kim đồng hồ. */
import * as THREE from '../lib/three.module.min.js';
import { R, ROAD_BAI, drivableRoad, buildRoad, QA, QA_NOTE, COMMON_ERRORS } from './road.js';
import { YW, YH, YPPM, Y, LANES, L4X, L6Y, SLOTS, paintYard, laneAt, laneOf, slotOf, vetY } from './yard.js';
import { TAP_BAI, HILL, hillAt, STOP_X, tapWarnings } from './tap.js';
import { LESSON, COMMON, stepText, LEGS, legsOf, firstLeg, startPose, tracker, pilot } from './guide.js';

const W = 124, H = 100, PPM = 12, L = 2.6, OV = 0.9, HALF = 0.75;
const RATIO = { 1: 450, 2: 240, 3: 164, 4: 120, 5: 95, R: 450 };
const FORCE = { 1: 3.0, 2: 2.0, 3: 1.4, 4: 1.0, 5: 0.8, R: 2.6 };
const LIMIT = 24, TOTAL = 18 * 60, PASS = 80;
const BAI = [
  { n: 1, name: 'Xuất phát', tip: 'Thắt dây an toàn, bật xi nhan trái rồi cho xe qua vạch xuất phát trong 20 giây; qua vạch thì tắt xi nhan.' },
  { n: 2, name: 'Dừng xe nhường đường cho người đi bộ', tip: 'Dừng trước vạch dừng, đầu xe cách vạch không quá 50 cm, giữ xe đứng yên rồi đi tiếp.' },
  { n: 3, name: 'Dừng và khởi hành xe ngang dốc', tip: 'Dừng trước vạch trên dốc, rồi khởi hành trong 30 giây, không để xe tụt quá 50 cm.' },
  { n: 4, name: 'Qua vệt bánh xe và đường vòng vuông góc', tip: 'Rẽ trái lên đường bên phải, rồi rẽ trái vào đúng hình chữ Z của hạng mình (chữ ở đầu hình). Cho hai bánh bên phải đi trên vệt vàng, qua hai góc vuông không đè vạch, ra đường trục thì rẽ phải.' },
  { n: 5, name: 'Qua ngã tư có tín hiệu điều khiển giao thông', tip: 'Đi thẳng qua ngã tư. Đèn đỏ thì dừng trước vạch dừng, đèn xanh mới đi.' },
  { n: 6, name: 'Qua đường vòng quanh co', tip: 'Tới đường trên rẽ phải, rồi rẽ phải vào đúng hình chữ S của hạng mình. Vào cua trái ôm phải, vào cua phải ôm trái; ra đường giữa thì rẽ trái.' },
  { n: 7, name: 'Ghép xe dọc vào nơi đỗ', tip: 'Chạy quá chuồng ở bên phải, đánh lái phải khi thân người ngang giữa đường, lùi chậm cho cả xe nằm gọn trong chuồng rồi dừng hẳn; tiến ra, rẽ phải đi tiếp.' },
  { n: 8, name: 'Tạm dừng ở chỗ có đường sắt chạy qua', tip: 'Hết đường giữa rẽ trái lên đường bên phải. Dừng trước vạch dừng, đầu xe cách vạch không quá 50 cm.' },
  { n: 9, name: 'Thay đổi số trên đường bằng', tip: 'Lên đường trên rẽ trái. Tăng tốc trên 24 km/h trước biển thứ hai (số sàn: lên số 2). Sau đó giảm dưới 24 km/h trước biển thứ ba (số sàn: về số 1).' },
  { n: 10, name: 'Ghép xe ngang vào nơi đỗ', tip: 'Rẽ trái xuống đường bên trái. Chạy quá ô đỗ bên phải, thân xe song song vạch cách khoảng 0,5 m; lùi chéo khoảng 45 độ, đánh lái trái khi bánh trái gần vạch, cho cả xe nằm gọn trong ô rồi dừng hẳn.' },
  { n: 11, name: 'Kết thúc', tip: 'Trả thẳng lái, bật xi nhan phải rồi cho xe qua vạch kết thúc.' }
];
const B7 = { x0: 38.6, x1: 41.4, y0: 27.25, y1: 33.45 }, B10 = { x0: 74, x1: 81.5, y0: 65.5, y1: 68.25 };
const BN = { x0: 33, x1: 40.5, y0: 30.75, y1: 33.5 };                                                          // ô ghép xe ngang của xe tải, xe khách (bên phải đường, sau đường vòng quanh co)
/* Xe sát hạch hạng C1, C, D1, D2, D (Thông tư 12/2025/TT-BCA): 10 bài liên hoàn; bài 7 ghép xe dọc với C1, ghép xe ngang với C, D1, D2, D;
   tốc độ trong hình không quá 20 km/h với C1, C, D và 24 km/h với D1, D2. Sân của hạng lớn rộng hơn: toạ độ bài thi nhân hệ số K (mét = K × đơn vị sân hạng B).
   wb: chiều dài cơ sở, foh: đầu xe nhô trước trục trước, eye: mắt tài xế (tính từ trục sau: tới, cao, ngang), sc: tỉ lệ buồng lái so với xe con. */
export const HEAVY = {
  C1: { id: 'C1', kind: 'truck', name: 'Xe tải hạng C1', len: 6.2, wid: 2.1, wb: 3.4, foh: 1.15, steer: 0.7, K: 1.3, limit: 20, park: 'doc', eye: [3.72, 2.15, -0.5], sc: 1.2, color: 0x1d4ed8, box: 0xd8dde6 },
  C: { id: 'C', kind: 'truck', name: 'Xe tải hạng C', len: 7.6, wid: 2.4, wb: 4.2, foh: 1.3, steer: 0.72, K: 1.5, limit: 20, park: 'ngang', eye: [4.62, 2.35, -0.6], sc: 1.3, color: 0x0f766e, box: 0xe5e7eb },
  D: { id: 'D', kind: 'bus', name: 'Xe khách hạng D (trên 29 chỗ)', len: 8.6, wid: 2.4, wb: 4.3, foh: 2.0, steer: 0.72, K: 1.5, limit: 20, park: 'ngang', eye: [5.0, 2.05, -0.62], sc: 1.3, color: 0xf59e0b },
  D2: { id: 'D2', kind: 'bus', name: 'Xe khách hạng D1, D2 (đến 29 chỗ)', len: 7.0, wid: 2.2, wb: 3.8, foh: 1.6, steer: 0.72, K: 1.5, limit: 24, park: 'ngang', eye: [4.1, 1.95, -0.56], sc: 1.22, color: 0x0ea5e9 },
  /* hạng E (BE, C1E, CE…): đầu kéo + sơ-mi rơ-moóc. trailer: hitch = chốt kéo tính từ trục sau đầu kéo, lt = chốt kéo → tâm cụm trục rơ-moóc, rear = đuôi sau tâm cụm trục, front = đầu thùng trước chốt kéo */
  E: { id: 'E', kind: 'truck', name: 'Đầu kéo sơ-mi rơ-moóc (hạng CE)', semi: true, len: 11.6, wid: 2.5, wb: 3.0, foh: 1.18, steer: 0.72, K: 1.5, limit: 20, park: 'ngang', eye: [3.32, 2.45, -0.62], sc: 1.3, color: 0xf3f4f6, box: 0xeef0f3, trailer: { hitch: 0.25, lt: 5.2, rear: 2.4, front: 0.6, wr: 0.5, gap: 1.3 } },
  /* rơ-moóc kéo bằng móc kéo sau đuôi xe (hitch âm: sau trục sau). front âm: thùng bắt đầu sau móc kéo một đoạn càng kéo.
     model: mô hình Meshy của rơ-moóc; wr: bán kính bánh; gap: khoảng cách hai trục của cụm trục; total: dài cả đoàn xe (để hiện cho người học) */
  BE: { id: 'BE', car: true, name: 'Ô tô con kéo rơ-moóc (hạng BE)', len: 4.4, total: 8.9, wid: 1.8, K: 1, limit: 24, park: 'ngang', trailer: { hitch: -1.25, lt: 2.9, rear: 1.27, front: -1.0, wid: 1.9, wr: 0.3, gap: 0.72, model: 'trl1' } },
  C1E: { id: 'C1E', kind: 'truck', name: 'Xe tải C1 kéo rơ-moóc (hạng C1E)', len: 6.2, total: 12.2, wid: 2.1, wb: 3.4, foh: 1.15, steer: 0.7, K: 1.3, limit: 20, park: 'ngang', eye: [3.72, 2.15, -0.5], sc: 1.2, color: 0x1d4ed8, box: 0xd6d9de, trailer: { hitch: -1.95, lt: 4.2, rear: 1.45, front: -1.2, wid: 2.2, wr: 0.45, gap: 0.68, model: 'trl2' } },
  D1E: { id: 'D1E', kind: 'bus', name: 'Xe khách D1 kéo rơ-moóc (hạng D1E)', len: 7.0, total: 11.5, wid: 2.2, wb: 3.8, foh: 1.6, steer: 0.72, K: 1.5, limit: 24, park: 'ngang', eye: [4.1, 1.95, -0.56], sc: 1.22, color: 0x0ea5e9, trailer: { hitch: -1.9, lt: 2.9, rear: 1.27, front: -1.0, wid: 1.9, wr: 0.3, gap: 0.72, model: 'trl1' } },
  D2E: { id: 'D2E', kind: 'bus', name: 'Xe khách D2 kéo rơ-moóc (hạng D2E)', len: 7.0, total: 11.5, wid: 2.2, wb: 3.8, foh: 1.6, steer: 0.72, K: 1.5, limit: 24, park: 'ngang', eye: [4.1, 1.95, -0.56], sc: 1.22, color: 0x0ea5e9, trailer: { hitch: -1.9, lt: 2.9, rear: 1.27, front: -1.0, wid: 1.9, wr: 0.3, gap: 0.72, model: 'trl1' } },
  DE: { id: 'DE', kind: 'bus', name: 'Xe khách D kéo rơ-moóc (hạng DE)', len: 8.6, total: 13.1, wid: 2.4, wb: 4.3, foh: 2.0, steer: 0.72, K: 1.5, limit: 20, park: 'ngang', eye: [5.0, 2.05, -0.62], sc: 1.3, color: 0x2563eb, trailer: { hitch: -2.6, lt: 2.9, rear: 1.27, front: -1.0, wid: 1.9, wr: 0.3, gap: 0.72, model: 'trl1' } }
};
function heavyBai(VP) {
  const lim = VP.limit, doc = VP.park === 'doc';
  return [BAI[0], BAI[1], BAI[2], BAI[3], BAI[4], BAI[5],
    { n: 7, name: doc ? 'Ghép xe dọc vào nơi đỗ' : 'Ghép xe ngang vào nơi đỗ', tip: doc ? 'Ra đường giữa rẽ trái. Chạy quá chuồng C1 ở bên phải (xe dài nên chạy quá xa hơn xe con), lùi cho cả xe nằm gọn trong chuồng rồi dừng hẳn.' : 'Ra đường giữa rẽ trái. Chạy quá ô đỗ của hạng mình ở bên phải, lùi chéo vào rồi trả lái cho cả xe nằm gọn trong ô dọc lề đường, dừng hẳn.' },
    { n: 8, name: BAI[7].name, tip: BAI[7].tip },
    { n: 9, name: BAI[8].name, tip: 'Tăng tốc trên ' + lim + ' km/h và lên số 2 trước biển thứ hai. Sau đó giảm dưới ' + lim + ' km/h và về số 1 trước biển thứ ba.' },
    { n: 0, name: '', tip: '', skip: true },
    { n: 10, name: BAI[10].name, tip: BAI[10].tip }];
}
const ROADS = [
  [3.5, 'round', c => { c.moveTo(4, 90); c.lineTo(100, 90); c.arc(100, 82, 8, Math.PI / 2, 0, true); c.lineTo(108, 66); }],
  [3.4, 'miter', c => { c.moveTo(108, 67); c.lineTo(108, 60); c.lineTo(98, 60); c.lineTo(98, 52); }],
  [3.5, 'round', c => { c.moveTo(98, 53); c.lineTo(98, 26); }],
  [3.5, 'round', c => { c.moveTo(106, 35); c.lineTo(88, 35); c.bezierCurveTo(82, 35, 81, 27, 75, 27); c.bezierCurveTo(69, 27, 68, 43, 61, 43); c.bezierCurveTo(55, 43, 54, 35, 48, 35); c.lineTo(20, 35); }],
  [3.5, 'round', c => { c.moveTo(20, 35); c.lineTo(20, 64); }],
  [3.5, 'round', c => { c.moveTo(20, 64); c.lineTo(92, 64); }],
  [3.5, 'round', c => { c.moveTo(92, 64); c.lineTo(92, 92); }]
];
const AREAS = [[94.5, 31.5, 7, 7], [16.5, 31.5, 7, 7], [16.5, 60.5, 7, 7], [88.5, 60.5, 7, 7], [31, 36.5, 18, 5], [38.6, 27.25, 2.8, 6.2], [74, 65.5, 7.5, 2.75]];
const areasFor = hv => !hv ? AREAS : AREAS.slice(0, 5).concat(hv.park === 'doc' ? [[38.6, 27.25, 2.8, 6.2]] : [[BN.x0, BN.y0, BN.x1 - BN.x0, BN.y1 - BN.y0]]);

function paint(ctx, visual, hv) {
  const areas = areasFor(hv);
  ctx.setTransform(PPM, 0, 0, PPM, 0, 0);
  ctx.fillStyle = visual ? '#5d9c4e' : '#000'; ctx.fillRect(0, 0, W, H);
  const pass = (color, extra) => {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'butt';
    for (const [w, join, fn] of ROADS) { ctx.lineWidth = w + extra; ctx.lineJoin = join; ctx.miterLimit = 10; ctx.beginPath(); fn(ctx); ctx.stroke(); }
    for (const [x, y, w, h] of areas) ctx.fillRect(x - extra / 2, y - extra / 2, w + extra, h + extra);
  };
  if (!visual) { pass('#fff', 0); return; }
  pass('#f1f3f5', 0.4); pass('#474d59', 0);
  const line = (x0, y0, x1, y1, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  const rectLine = (r) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.14; ctx.strokeRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); };
  line(16, 88.25, 16, 91.75, '#fff', 0.3);
  ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) ctx.fillRect(36.6, 88.45 + i * 0.56, 3, 0.3);
  line(36, 88.25, 36, 91.75, '#fff', 0.25);
  ctx.fillStyle = 'rgba(255,196,0,.22)'; ctx.fillRect(52, 88.25, 16, 3.5);
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 0.15;
  for (let x = 53; x < 68; x += 2.5) { ctx.beginPath(); ctx.moveTo(x, 89); ctx.lineTo(x + 1, 90); ctx.lineTo(x, 91); ctx.stroke(); }
  line(62, 88.25, 62, 91.75, '#fff', 0.25);
  ctx.fillStyle = '#ffd21f'; ctx.fillRect(108.9, 72, 0.6, 6);
  line(96.25, 37.6, 99.75, 37.6, '#fff', 0.25);
  if (!hv) { rectLine(B7); rectLine(B10); } else rectLine(hv.park === 'doc' ? B7 : BN);
  ctx.fillStyle = '#6a5848'; ctx.fillRect(18.25, 46.9, 3.5, 1.8);
  line(18.25, 47.25, 21.75, 47.25, '#d5d9de', 0.12); line(18.25, 48.35, 21.75, 48.35, '#d5d9de', 0.12);
  line(18.25, 45, 21.75, 45, '#fff', 0.25);
  for (const x of [28, 48, 68]) line(x, 62.25, x, 65.75, '#ffd21f', 0.2);
  for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(90.25 + i * 0.5, 80, 0.5, 0.5); ctx.fillStyle = i % 2 ? '#fff' : '#111'; ctx.fillRect(90.25 + i * 0.5, 80.5, 0.5, 0.5); }
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.font = 'bold 2.2px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  (hv ? [[1, 20, 90], [2, 31, 90], [3, 48, 90], [4, 108, 82], [5, 98, 47], [6, 85, 35], hv.park === 'doc' ? [7, 45, 39] : [7, 36.75, 29], [8, 20, 41], [9, 24, 64], [10, 92, 72]]
    : [[1, 20, 90], [2, 31, 90], [3, 48, 90], [4, 108, 82], [5, 98, 47], [6, 85, 35], [7, 45, 39], [8, 20, 41], [9, 24, 64], [10, 71, 64], [11, 92, 72]]).forEach(([n, x, y]) => ctx.fillText(String(n), x, y));
}

const CSS = `
.sim{position:fixed;inset:0;z-index:30;background:#0b1220;color:#e8eefc;display:flex;justify-content:center;font-family:"Be Vietnam Pro",system-ui,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}
.sim *{box-sizing:border-box}
.sim-col{width:100%;max-width:480px;height:100%;display:flex;flex-direction:column;position:relative;background:#0b1220}
.sim-view{flex:1;min-height:180px;position:relative;overflow:hidden;background:#8fc7f2}
.sim-view canvas.gl{position:absolute;inset:0;width:100%;height:100%;display:block}
.hud-top{position:absolute;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));display:flex;gap:8px;align-items:flex-start;pointer-events:none}
.hud-box{background:rgba(11,18,32,.78);border-radius:12px;padding:6px 10px}
.hud-score b{font-size:22px;font-weight:700;line-height:1;display:block;font-variant-numeric:tabular-nums}
.hud-score span{font-size:10px;opacity:.8;display:block;font-variant-numeric:tabular-nums}
.hud-bai{flex:1;min-width:0}
.hud-bai b{font-size:13px;font-weight:700;display:block;line-height:1.25}
.hud-bai span{font-size:11.5px;opacity:.9;display:block;line-height:1.3;margin-top:2px}
.hud-bai i{font-style:normal;font-size:12px;font-weight:700;color:#ffd21f;display:block;margin-top:2px}
.hud-map{width:96px;height:96px;border-radius:12px;border:2px solid rgba(255,255,255,.7);background:#333;flex:none}
.hud-toast{position:absolute;left:50%;top:44%;transform:translateX(-50%);background:rgba(11,18,32,.88);border-radius:12px;padding:8px 14px;font-size:14px;font-weight:600;max-width:88%;text-align:center;pointer-events:none;opacity:0;transition:opacity .2s}
.hud-toast.on{opacity:1}
.hud-toast.bad{background:rgba(200,30,40,.92)}
.dash{position:absolute;left:0;right:0;bottom:0;height:62px;background:linear-gradient(180deg,rgba(15,22,38,.0),#0f1626 38%);display:flex;align-items:flex-end;justify-content:space-between;padding:0 10px 6px;gap:8px;pointer-events:none}
.dash .sig{font-size:22px;line-height:1;color:#3a455c;width:26px;text-align:center}
.dash .sig.on{color:#39e27a}
.dash .spd{text-align:center;min-width:76px}
.dash .spd b{font-size:26px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.dash .spd span{font-size:10px;opacity:.75;display:block}
.dash .mid{flex:1;display:flex;flex-direction:column;gap:3px;align-items:center}
.rpm{width:100%;max-width:150px;height:7px;border-radius:4px;background:#26314a;overflow:hidden}
.rpm i{display:block;height:100%;width:20%;background:#39e27a}
.rpm i.hot{background:#ff5d5d}
.lamps{display:flex;gap:6px;font-size:10px;font-weight:700}
.lamps span{padding:1px 6px;border-radius:6px;background:#26314a;color:#7f8aa3}
.lamps span.on{background:#ffb020;color:#1a1300}
.lamps span.ok{background:#1f9d57;color:#fff}
.lamps span.red{background:#e0333b;color:#fff}
.dash .gear{min-width:44px;text-align:center}
.dash .gear b{font-size:26px;font-weight:700;line-height:1}
.dash .gear span{font-size:10px;opacity:.75;display:block;font-variant-numeric:tabular-nums}
.sim-ctl{flex:none;padding:8px 10px calc(10px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px;background:#0f1626}
.sim button{font-family:inherit;color:inherit;border:0;cursor:pointer;touch-action:none}
.tg-row{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
/* nút bấm dạng phím 3D: nhấn thì lún xuống, nhả thì bật lên */
.key{--k1:#33415f;--k2:#1d2740;--ks:#0a0f1c;position:relative;border-radius:11px;background:linear-gradient(180deg,var(--k1),var(--k2));box-shadow:0 4px 0 var(--ks),0 7px 10px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.16),inset 0 -2px 0 rgba(0,0,0,.25);transition:transform .07s,box-shadow .07s,filter .07s;text-shadow:0 1px 0 rgba(0,0,0,.45)}
.key.press{transform:translateY(3px);box-shadow:0 1px 0 var(--ks),0 2px 4px rgba(0,0,0,.4),inset 0 2px 6px rgba(0,0,0,.45);filter:brightness(.92)}
.key.on{--k1:#3f7bff;--k2:#1d4fd6;--ks:#0f2c7a}
.key.sig.on{--k1:#2fcf76;--k2:#168a4a;--ks:#0b4d28}
.gr.key.on{--k1:#ffbf3d;--k2:#e0870b;--ks:#7a4500;color:#1a1300;text-shadow:none}
.key.on::after{content:"";position:absolute;left:50%;top:4px;width:16px;height:3px;margin-left:-8px;border-radius:2px;background:rgba(255,255,255,.85);box-shadow:0 0 6px rgba(255,255,255,.8)}
.tg{padding:8px 2px;font-size:11px;font-weight:600;text-align:center;line-height:1.2;min-height:40px}
.gr{padding:9px 0;font-weight:700;font-size:15px;text-align:center}
.mini{padding:8px 0;font-size:12px;font-weight:600;text-align:center}
/* bàn đạp: tấm kim loại có gân cao su, đạp thì nghiêng xuống */
.pd-row{display:flex;gap:12px;align-items:flex-end;justify-content:center;perspective:520px;padding-top:6px}
.pd{position:relative;flex:none;width:96px;height:86px;border-radius:16px 16px 12px 12px;padding:0;transform-origin:50% 100%;transform:rotateX(14deg);
 background:linear-gradient(180deg,rgba(255,255,255,.22),rgba(255,255,255,0) 30%,rgba(0,0,0,.25)),repeating-linear-gradient(180deg,#30353e 0 8px,#1b1e24 8px 13px);
 box-shadow:inset 0 0 0 3px #9aa1ac,inset 0 0 0 5px #4b515b,0 9px 0 #0a0d12,0 14px 18px rgba(0,0,0,.55);transition:transform .08s,box-shadow .08s}
.pd::before{content:"";position:absolute;left:50%;bottom:-16px;width:16px;height:18px;margin-left:-8px;background:linear-gradient(90deg,#3a3f48,#8d949e,#3a3f48);border-radius:0 0 4px 4px;z-index:-1}
.pd span{position:absolute;left:0;right:0;bottom:6px;text-align:center;font-size:12px;font-weight:700;letter-spacing:.02em;color:#e8eefc;text-shadow:0 1px 2px #000}
.pd.gas{width:66px;height:128px;border-radius:12px}
.pd .cg{position:absolute;left:8px;top:9px;bottom:24px;width:8px;border-radius:4px;background:rgba(0,0,0,.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.15)}
.pd .cg b{position:absolute;left:0;right:0;bottom:0;border-radius:4px;background:#8ec5ff}
.pd .cg i{position:absolute;left:-3px;right:-3px;bottom:25%;height:60%;border:2px solid #ffcf3a;border-radius:4px}
.pd.bite .cg b{background:#ffcf3a}
.pd.gas .cg b{background:#4ff28f}
.ov .opt.done b::after{content:" ✓";color:#4ff28f}
.ov .warn{margin:0;padding-left:18px;color:#ffd58a;font-size:14px;line-height:1.5}
.ov .learn{background:#16264d;border-radius:12px;padding:12px;font-size:14px;line-height:1.5;color:#dbe4f7}
.pd.brk span{color:#ff8b92}.pd.gas span{color:#7dffb1}
.pd.held{transform:rotateX(38deg) translateY(5px) scale(.97);box-shadow:inset 0 0 0 3px #c8ced6,inset 0 0 0 5px #4b515b,0 2px 0 #0a0d12,0 4px 6px rgba(0,0,0,.5)}
.pd.brk.held{box-shadow:inset 0 0 0 3px #ff6b74,inset 0 0 0 5px #4b515b,0 2px 0 #0a0d12,0 0 16px rgba(255,80,90,.6)}
.pd.gas.held{box-shadow:inset 0 0 0 3px #4ff28f,inset 0 0 0 5px #4b515b,0 2px 0 #0a0d12,0 0 16px rgba(60,240,140,.55)}
.mid-row{display:flex;gap:10px;align-items:center;justify-content:space-between}
.wheel{width:168px;height:168px;flex:none;touch-action:none;cursor:grab}
.wheel svg{width:100%;height:100%;display:block}
.side{flex:1;display:flex;flex-direction:column;gap:6px;min-width:0}
.gears{display:grid;gap:5px}
.gears.auto{grid-template-columns:repeat(4,1fr)}
.gears.manual{grid-template-columns:repeat(3,1fr)}
.mini-row{display:grid;grid-template-columns:1fr 1fr;gap:6px}
/* cần số: kéo núm theo rãnh, thả ra thì núm tự khớp vào số gần nhất */
.shifter{position:relative;height:128px;border-radius:16px;touch-action:none;cursor:grab;
 background:radial-gradient(120% 90% at 50% 20%,#2a2f39,#14171d 70%);box-shadow:inset 0 2px 0 rgba(255,255,255,.08),inset 0 -3px 8px rgba(0,0,0,.6),0 4px 10px rgba(0,0,0,.45)}
.shifter svg.gate{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.shifter .lb{position:absolute;transform:translate(-50%,-50%);font-size:12px;font-weight:700;color:#7d8699;pointer-events:none;text-shadow:0 1px 0 #000}
.shifter .lb.on{color:#ffd21f;text-shadow:0 0 6px rgba(255,210,31,.7)}
.shifter .boot{position:absolute;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:radial-gradient(circle at 50% 45%,#0c0e12 30%,#1b1e25 31%,#0c0e12 33%,#1b1e25 45%,#0c0e12 47%,#16191f 60%,transparent 72%);pointer-events:none}
.shifter .shaft{position:absolute;height:12px;margin-top:-6px;border-radius:6px;transform-origin:0 50%;background:linear-gradient(180deg,#9aa1ac,#4b515b 55%,#2a2e35);pointer-events:none}
.shifter .knob{position:absolute;left:0;top:0;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;pointer-events:none;
 background:radial-gradient(circle at 35% 30%,#6b7280,#2a2e36 45%,#0f1115 80%);box-shadow:0 6px 10px rgba(0,0,0,.65),inset 0 -3px 5px rgba(0,0,0,.6),inset 0 2px 2px rgba(255,255,255,.25);
 display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;color:#ffd21f;text-shadow:0 0 6px rgba(255,210,31,.6)}
.shifter.anim .knob{transition:transform .14s cubic-bezier(.3,1.4,.6,1)}
.shifter.drag .knob{transform:scale(1.08)}
.shifter.drag{cursor:grabbing}
.ov{position:absolute;inset:0;background:rgba(8,13,24,.94);display:flex;flex-direction:column;justify-content:center;gap:12px;padding:20px;overflow-y:auto;z-index:5;touch-action:pan-y}
.ov h2{font-size:22px;font-weight:700;margin:0}
.ov>*{flex-shrink:0}
.ov p{margin:0;font-size:14px;line-height:1.5;color:#c6d0e6}
.ov .opt{background:#1c2740;border:2px solid transparent;border-radius:14px;padding:14px;text-align:left}
.sim .seg-v{display:flex;flex-direction:column;gap:8px;flex-shrink:0}
.ov .opt b{display:block;font-size:16px}
.ov .opt span{font-size:13px;color:#aeb9d3}
.ov .opt.on{border-color:#2563eb;background:#16264d}
.ov .go{background:linear-gradient(135deg,#2563eb,#1d4ed8);border-radius:12px;padding:14px;font-weight:700;font-size:16px;text-align:center}
.ov .ghost{background:#1c2740;border-radius:12px;padding:12px;font-weight:600;font-size:15px;text-align:center}
.ov .big{font-size:54px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}
.ov .pass{color:#39e27a}.ov .fail{color:#ff6b70}
.ov ul{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px;max-height:34vh;overflow-y:auto}
.ov li{background:#131c30;border-radius:10px;padding:8px 10px;font-size:13px;display:flex;justify-content:space-between;gap:10px}
.ov li b{color:#ff8a8e;white-space:nowrap}
.ov details{background:#131c30;border-radius:10px;padding:10px 12px}
.ov details summary{font-weight:700;font-size:14px;cursor:pointer;list-style-position:inside}
.ov dl{margin:8px 0 0}.ov dt{font-weight:600;font-size:13.5px;margin-top:8px;color:#e8eefc}.ov dd{margin:2px 0 0;font-size:13px;color:#aeb9d3;line-height:1.45}
.ov .err{margin:6px 0 0;padding-left:18px;font-size:13px;color:#c6d0e6;line-height:1.5}
.tg-row.road{grid-template-columns:repeat(6,1fr)}
/* xem mẫu, luyện từng bài, chế độ dễ */
.demo-bar{position:absolute;left:8px;right:8px;bottom:70px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
.demo-bar[hidden]{display:none}
.demo-bar button{background:rgba(11,18,32,.84);border-radius:10px;padding:8px 12px;font-size:12.5px;font-weight:700;min-width:54px}
.demo-bar button.pri{background:#2563eb}
.hud-bai em{font-style:normal;font-size:11px;font-weight:700;color:#39e27a;display:block;margin-bottom:1px}
.hud-bai i.hint{color:#8ec5ff}
.wheel{position:relative}
.wl{position:absolute;left:0;right:0;bottom:-4px;font-size:11px;font-weight:700;color:#c6d0e6;text-align:center;white-space:nowrap;pointer-events:none}
.ez-row{display:grid;grid-template-columns:1fr 1fr 68px 1fr 1fr;gap:8px;align-items:stretch}
.ez-row[hidden]{display:none}
.ez{min-height:88px;font-size:16px;font-weight:800;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.ez small{font-size:11px;font-weight:600;opacity:.85}
.ez.go{--k1:#2fcf76;--k2:#168a4a;--ks:#0b4d28}
.ez.brk{--k1:#e0464e;--k2:#a3222a;--ks:#5c0e13}
.ez-w{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px}
.ez-w svg{width:56px;height:56px}
.ez-w span{font-size:11px;font-weight:700;color:#c6d0e6;white-space:nowrap}
.sim.easy .mid-row,.sim.easy .pd-row,.sim.easy .tg-row .key[data-t=belt],.sim.easy .tg-row .key[data-t=eng],.sim.easy .tg-row .key[data-t=hand]{display:none}
.sim.easy .tg-row{grid-template-columns:1fr 1fr}
.ov .ls-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.ov .ls-head span{font-size:12px;font-weight:700;color:#8fa0c4}
.ov canvas.ls-map{width:100%;border-radius:14px;background:#5d9c4e;display:block}
.ov .blk{background:#131c30;border-radius:12px;padding:12px}
.ov .blk h3{margin:0 0 6px;font-size:13px;color:#8fa0c4;font-weight:700}
.ov .blk p{color:#dbe4f7}
.ov ol{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:14px;line-height:1.45;color:#dbe4f7}
.ov .blk ul{max-height:none}
.ov .blk li{background:#0f1729}
.ov .row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.ov .opt.sm{padding:10px 14px}
.ov .opt.sm b{font-size:14px}
.ov .opt.done em{color:#39e27a;font-style:normal;font-weight:700;font-size:13px;float:right}
.ov .go2{background:#16264d;border:2px solid #2563eb;border-radius:12px;padding:12px;font-weight:700;font-size:16px;text-align:center}
.cmd{position:absolute;left:50%;top:calc(118px + env(safe-area-inset-top));transform:translateX(-50%);background:#ffd21f;color:#1a1300;border-radius:12px;padding:6px 12px;font-weight:800;font-size:14px;max-width:90%;text-align:center;pointer-events:none;opacity:0;transition:opacity .2s;box-shadow:0 6px 16px rgba(0,0,0,.4)}
.cmd.on{opacity:1}
/* xoay ngang: khung 3D phủ kín màn hình, nút bấm nằm đè lên như game lái xe */
@media (orientation:landscape) and (max-height:620px){
.sim-col{max-width:none}
.sim-view{position:absolute;inset:0}
.sim-ctl{position:absolute;inset:0;background:none;padding:0;display:block;pointer-events:none}
.sim-ctl button,.sim-ctl .wheel,.sim-ctl .shifter{pointer-events:auto}
.tg-row{position:absolute;left:calc(176px + env(safe-area-inset-left));right:calc(252px + env(safe-area-inset-right));bottom:62px;gap:5px}
.tg{min-height:34px;padding:5px 2px;font-size:10.5px}
.key{opacity:.93}
.wheel{position:absolute;left:calc(12px + env(safe-area-inset-left));bottom:10px;width:156px;height:156px}
.side{position:static}
.shifter{position:absolute;right:calc(10px + env(safe-area-inset-right));bottom:158px;width:96px;height:130px}
.shifter.manual{width:112px}
.shifter .knob,.shifter .boot{width:34px;height:34px;margin:-17px 0 0 -17px}
.mini-row{position:absolute;left:calc(8px + env(safe-area-inset-left));top:86px;width:92px;grid-template-columns:1fr;gap:6px}
.pd.gas{height:118px}.pd{height:80px}
.mini{padding:6px 0;font-size:12px}
.pd-row{position:absolute;right:calc(10px + env(safe-area-inset-right));bottom:18px;width:232px;justify-content:flex-end}
.pd-row.manual .pd:not(.gas){width:70px}
.dash{left:calc(176px + env(safe-area-inset-left));right:calc(252px + env(safe-area-inset-right));height:58px;background:linear-gradient(180deg,rgba(15,22,38,0),rgba(15,22,38,.85) 45%);border-radius:12px 12px 0 0}
.hud-map{width:84px;height:84px}
.hud-bai{max-width:52%;flex:0 1 auto}
.hud-top{justify-content:space-between}
.ez-row{position:absolute;left:calc(10px + env(safe-area-inset-left));right:calc(10px + env(safe-area-inset-right));bottom:12px;grid-template-columns:104px 104px 1fr 104px 104px;pointer-events:none}
.ez-row .ez{pointer-events:auto;min-height:74px;opacity:.93}
.ez-row .ez.brk{grid-column:4}.ez-row .ez.go{grid-column:5}
.ez-w{position:absolute;left:76px;bottom:84px;width:64px}
.sim.easy .tg-row{left:calc(240px + env(safe-area-inset-left));right:calc(240px + env(safe-area-inset-right));bottom:96px}
.sim.easy .dash{left:calc(240px + env(safe-area-inset-left));right:calc(240px + env(safe-area-inset-right))}
.demo-bar{left:calc(176px + env(safe-area-inset-left));right:calc(252px + env(safe-area-inset-right));bottom:104px}
}
`;

export function mount(root, opts = {}) {
  root.hidden = false;
  root.innerHTML = `<style>${CSS}</style><div class="sim"><div class="sim-col">
  <div class="sim-view"><canvas class="gl"></canvas>
    <div class="hud-top"><div class="hud-box hud-score"><b id="sScore">100</b><span id="sScoreL">điểm</span><span id="sTime">00:00</span></div>
      <div class="hud-box hud-bai"><b id="sBai"></b><span id="sTip"></span><i id="sDist"></i></div><canvas class="hud-map" id="sMap" width="192" height="192"></canvas></div>
    <div class="demo-bar" id="sDemo" hidden><button data-d="pause">Tạm dừng</button><button data-d="speed">1×</button><button data-d="take" class="pri">Tự lái từ đây</button><button data-d="stop">Dừng</button></div>
    <div class="hud-toast" id="sToast" role="status"></div><div class="cmd" id="sCmd" role="status" aria-live="assertive"></div>
    <div class="dash"><div class="sig" id="sL">◀</div><div class="spd"><b id="sSpd">0</b><span>km/h</span></div>
      <div class="mid"><div class="rpm"><i id="sRpm"></i></div><div class="lamps"><span id="lBelt">Dây an toàn</span><span id="lHand">Phanh tay</span><span id="lEng">Máy</span></div></div>
      <div class="gear"><b id="sGear">N</b><span id="sRpmN">800</span></div><div class="sig" id="sR">▶</div></div>
  </div>
  <div class="sim-ctl">
    <div class="tg-row${opts.course === 'road' ? ' road' : ''}"><button class="tg key sig" data-t="sigL">◀ Xi nhan<br>trái</button><button class="tg key" data-t="belt">Dây<br>an toàn</button><button class="tg key" data-t="eng">Đề máy</button><button class="tg key" data-t="hand">Phanh<br>tay</button><button class="tg key sig" data-t="sigR">Xi nhan<br>phải ▶</button>${opts.course === 'road' ? '<button class="tg key" data-t="horn">Còi</button>' : ''}</div>
    <div class="mid-row"><div class="wheel" id="sWheel" aria-label="Vô lăng"><svg viewBox="0 0 200 200"><g id="sWheelG"><circle cx="100" cy="100" r="86" fill="none" stroke="#2b3550" stroke-width="20"/><circle cx="100" cy="100" r="86" fill="none" stroke="#3d4a6b" stroke-width="12"/><path d="M100 100 20 92M100 100 180 92M100 100v84" stroke="#3d4a6b" stroke-width="16" stroke-linecap="round"/><circle cx="100" cy="100" r="26" fill="#2b3550" stroke="#566489" stroke-width="3"/><rect x="94" y="6" width="12" height="18" rx="3" fill="#ffd21f"/></g></svg><div class="wl" id="sWl"></div></div>
      <div class="side"><div class="shifter" id="sShift" aria-label="Cần số"></div><div class="mini-row"><button class="mini key" data-t="view">Đổi góc nhìn</button><button class="mini key" data-t="exit">Thoát</button></div></div></div>
    <div class="pd-row" id="sPedals"></div>
    <div class="ez-row" id="sEasy" hidden><button class="ez key" data-e="L" aria-label="Đánh lái trái">◀<small>Trái</small></button><button class="ez key" data-e="R" aria-label="Đánh lái phải">▶<small>Phải</small></button>
      <div class="ez-w"><svg viewBox="0 0 200 200"><g id="sWheelE"><circle cx="100" cy="100" r="80" fill="none" stroke="#3d4a6b" stroke-width="22"/><path d="M100 100 24 92M100 100 176 92M100 100v80" stroke="#3d4a6b" stroke-width="18" stroke-linecap="round"/><circle cx="100" cy="100" r="24" fill="#2b3550"/><rect x="93" y="8" width="14" height="22" rx="4" fill="#ffd21f"/></g></svg><span id="sWlE">Thẳng</span></div>
      <button class="ez key brk" data-e="brk" aria-label="Phanh">PHANH</button><button class="ez key go" data-e="go" aria-label="Đi">ĐI<small id="sEzDir">tiến</small></button></div>
  </div>
  <div class="ov" id="sOv"></div>
  </div></div>`;
  const $ = s => root.querySelector(s);
  const view = $('.sim-view'), glc = $('canvas.gl'), ov = $('#sOv');

  /* ----- sân và mặt nạ ----- */
  const TAP = opts.course === 'tap', ROAD = opts.course === 'road' || TAP;
  const PROF = !TAP && opts.heavy ? HEAVY[opts.heavy] || null : null;                                // hồ sơ xe theo hạng (cả ô tô con kéo rơ-moóc hạng BE)
  const VP = PROF && !PROF.car ? PROF : null, K = 1;                                                // xe tải, xe khách, đầu kéo: dùng cả ở sa hình và đường trường
  const BL = TAP ? TAP_BAI : ROAD ? ROAD_BAI : PROF ? heavyBai(PROF) : BAI;
  const GUIDE = !ROAD && !TAP && !PROF;                                                                         // hạng B: có đường mẫu, xe mẫu, luyện từng bài
  const WB = VP ? VP.wb : L, FOH = VP ? VP.foh : OV, HWH = VP ? VP.wid / 2 - 0.12 : HALF, CEN = WB / 2, LIM = PROF ? PROF.limit : LIMIT, STEER = VP ? VP.steer : 0.6;
  const EX = VP ? VP.eye[0] : 1.2, EY = VP ? VP.eye[1] : 1.27, EZ = VP ? VP.eye[2] : -0.37, TR = PROF && PROF.trailer, SEMI = !!(PROF && PROF.semi), CH = TR ? (VP ? 2.1 : 1.6) : VP ? 1.55 : 1;
  const cu = p => p;
  const LANE = PROF ? laneOf(PROF.id) : 'B', SLOT7 = slotOf(PROF ? PROF.id : 'B');                                        // hình riêng của hạng xe trên sân chung                                                     // mét → đơn vị sân hạng B (để chấm điểm theo hình)
  const HL = TAP ? HILL : ROAD ? R.HILL : null, hillH = x => HL ? hillAt(HL, x) : 0;                        // đoạn dốc (bài tập số sàn và thi đường trường)
  let tex = null, drivable = drivableRoad;
  if (!ROAD) {
    tex = document.createElement('canvas'); tex.width = YW * YPPM; tex.height = YH * YPPM; paintYard(tex.getContext('2d'), true, LANE);
    const mk = document.createElement('canvas'); mk.width = YW * YPPM; mk.height = YH * YPPM;
    const mctx = mk.getContext('2d', { willReadFrequently: true }); paintYard(mctx, false, LANE);
    const mdata = mctx.getImageData(0, 0, mk.width, mk.height).data;
    drivable = (x, y) => { const px = Math.floor(x * YPPM), py = Math.floor(y * YPPM); return px >= 0 && py >= 0 && px < mk.width && py < mk.height && mdata[(py * mk.width + px) * 4] > 127; };
  }

  /* ----- trạng thái ----- */
  const MANUAL_ONLY = !!PROF || !!opts.manualOnly;                                                              // xe tải, xe khách, đầu kéo (C, D, E) chỉ có số sàn
  let mode = TAP || MANUAL_ONLY ? 'manual' : opts.mode || 'auto', running = false, raf = 0, last = 0, viewMode = 0, frame = 0;
  const car = {}, ctl = {}, key = {};
  let st, score, T, stageT, log, dqReason, F, offLine, offT, outT, ovT, prev, toastT = 0, done = false, cmdT = 0, road = null, lesson = 0, tap = null, cluDrag = null, thrDrag = null;
  /* luyện sa hình hạng B: practice = bài đang luyện (null: thi liên hoàn), demo = xe mẫu đang tự lái, easy = chế độ dễ 4 nút, showPath = vẽ đường mẫu */
  let practice = null, demo = false, demoAll = false, easy = false, showPath = true, paused = false, speedX = 1, pil = null, pick = 0;
  const trk = tracker(), ez = { L: false, R: false, go: false, brk: false };
  function reset() {
    Object.assign(car, ROAD ? { x: 1, y: 5.3, th: 0, v: 0, wheel: 0, steer: 0, rpm: 0, engine: false, gear: mode === 'auto' ? 'P' : 'N', pitch: 0 } : { x: Y.START - WB - FOH - 2, y: Y.R1, th: 0, v: 0, wheel: 0, steer: 0, rpm: 800, engine: true, gear: mode === 'auto' ? 'P' : 'N', pitch: 0 });
    Object.assign(ctl, { thr: 0, brk: 0, clu: 0, cluT: 1, thrH: false, brkH: false, cluH: false, hand: true, belt: false, sig: 0, grab: false }); car.shake = 0; car.tax = undefined; trailerSync();
    st = 0; score = 100; T = 0; stageT = 0; log = []; dqReason = ''; F = {}; offLine = false; offT = 0; outT = 0; ovT = 0; prev = null; done = false;
    ctl.hornT = -99; cmdT = 0; if (road) roadReset();
    if (TAP) {                                                                                                   // tư thế xuất phát riêng của từng bài tập
      const L0 = TAP_BAI[lesson].start; st = lesson;
      Object.assign(car, { x: L0.x, y: 5.3, th: 0, v: L0.v, engine: L0.engine, gear: L0.gear });
      car.rpm = L0.engine ? Math.max(800, Math.abs(L0.v) * (RATIO[L0.gear] || 0)) : 0; ctl.hand = L0.hand; ctl.belt = L0.belt;
      tap = { step: 0, warns: [], fail: '', x0: at(1.3).x, t0: 0, stopD: null, ok: false };
    }
    if (GUIDE) {
      trk.set(practice ? firstLeg(practice) : 0);
      if (practice) { const P0 = startPose(practice); Object.assign(car, { x: P0.x, y: P0.y, th: P0.th, engine: true, rpm: 800, gear: mode === 'auto' ? (easy ? 'D' : 'P') : 'N' }); st = practice; ctl.belt = true; ctl.hand = false; }
      if (easy) { ctl.belt = true; ctl.hand = false; if (!practice) car.gear = 'D'; }
      Object.assign(ez, { L: false, R: false, go: false, brk: false });
    }
  }
  const fwd = () => [Math.cos(car.th), Math.sin(car.th)];
  const at = (d, s = 0) => { const [c, sn] = fwd(); return { x: car.x + c * d - sn * s, y: car.y + sn * d + c * s }; };
  /* rơ-moóc (hạng E): cụm trục rơ-moóc bị chốt kéo kéo lê theo (đường tractrix), tiến hay lùi đều đúng; gập quá 70° thì giữ ở 70° */
  function trailerSync() { if (!TR) return; const h = at(TR.hitch); if (car.tax === undefined || Math.abs(Math.hypot(h.x - car.tax, h.y - car.tay) - TR.lt) > 0.5) { car.tph = car.th; car.tax = h.x - Math.cos(car.th) * TR.lt; car.tay = h.y - Math.sin(car.th) * TR.lt; } }
  function trailerStep() {
    if (!TR) return; trailerSync(); const h = at(TR.hitch); let ph = Math.atan2(h.y - car.tay, h.x - car.tax), d = Math.atan2(Math.sin(ph - car.th), Math.cos(ph - car.th));
    if (Math.abs(d) > 1.22) ph = car.th + Math.sign(d) * 1.22;
    car.tph = ph; car.tax = h.x - Math.cos(ph) * TR.lt; car.tay = h.y - Math.sin(ph) * TR.lt;
  }
  const tAt = (d, s = 0) => { const c = Math.cos(car.tph), sn = Math.sin(car.tph); return { x: car.tax + c * d - sn * s, y: car.tay + sn * d + c * s }; };
  const pts = () => Object.assign({ b: cu(at(WB + FOH)), c: cu(at(CEN)), fl: cu(at(WB, -HWH)), fr: cu(at(WB, HWH)), rl: cu(at(0, -HWH)), rr: cu(at(0, HWH)) }, TR ? { tl: tAt(0, -HWH), tr: tAt(0, HWH), te: tAt(-TR.rear) } : {});
  const wheelsOf = p => TR ? [p.fl, p.fr, p.rl, p.rr, p.tl, p.tr] : [p.fl, p.fr, p.rl, p.rr];
  const kmh = () => Math.abs(car.v) * 3.6;
  const light = () => { const t = T % 24; return t < 9 ? 'green' : t < 12 ? 'yellow' : 'red'; };
  const inRect = (p, r) => p.x >= r.x0 && p.x <= r.x1 && p.y >= r.y0 && p.y <= r.y1;

  function toast(text, bad) { const el = $('#sToast'); if (!el) return; el.textContent = text; el.className = 'hud-toast on' + (bad ? ' bad' : ''); toastT = 3; }
  function pen(points, text) { score = Math.max(0, score - points); log.push({ bai: BL[st].n, text, points }); toast('Trừ ' + points + ' điểm: ' + text, true); }
  function dq(text) { if (!dqReason) dqReason = text; log.push({ bai: BL[st].n, text: 'Truất quyền: ' + text, points: 0 }); toast('Truất quyền: ' + text, true); }
  function next() { if (practice != null && st === practice) { finish(); return; } if (st < BL.length - 1) { st++; while (BL[st].skip && st < BL.length - 1) st++; stageT = 0; F.over2 = 0; if (!ROAD) toast('Bài ' + BL[st].n + '. ' + BL[st].name); } }
  function stall() { car.engine = false; car.rpm = 0; if (TAP) { F.stall = true; return; } pen(5, 'Xe bị chết máy'); }

  function stopTrack(k, d) {
    d *= K;                                                                                                       // khoảng cách theo mét
    const f = F[k] || (F[k] = { ok: false, early: false, over: false, fin: false });
    if (f.fin) return f;
    if (Math.abs(car.v) < 0.03) {
      if (d >= 0 && d <= 0.5) { if (!f.ok) { f.ok = true; toast('Dừng đúng vị trí'); } }
      else if (d > 0.5 && d < 5) f.early = true;
      else if (d < 0 && d > -2.5) f.over = true;
    }
    if (d < -2.5) { f.fin = true; if (!f.ok) pen(5, f.over ? 'Dừng xe quá vạch dừng' : f.early ? 'Dừng xe chưa đến vạch dừng' : 'Không dừng xe ở vạch dừng'); }
    return f;
  }

  /* ----- vật lý ----- */
  function physics(dt) {
    const ramp = (v, held, up, down) => Math.min(1, Math.max(0, v + (held ? up : -down) * dt));
    if (key.ArrowUp) ctl.thr = ramp(ctl.thr, true, 2.5, 4);
    else if (ctl.thrH) { const tg = ctl.thrT == null ? 1 : ctl.thrT; ctl.thr += Math.max(-4 * dt, Math.min(2.5 * dt, tg - ctl.thr)); }
    else ctl.thr = ramp(ctl.thr, false, 2.5, 4);
    ctl.brk = ramp(ctl.brk, ctl.brkH || key.ArrowDown || key[' '], 5, 8);
    if (mode !== 'manual') ctl.clu = 0;
    else if (key.Shift || key.c) ctl.clu = ramp(ctl.clu, true, 8, 0);
    else if (ctl.cluH) { const tg = ctl.cluT == null ? 1 : ctl.cluT; ctl.clu += Math.max(-2.5 * dt, Math.min(8 * dt, tg - ctl.clu)); }
    else ctl.clu = ramp(ctl.clu, false, 8, 1.1);
    if (key.ArrowLeft) car.wheel -= 300 * dt; else if (key.ArrowRight) car.wheel += 300 * dt;
    else if (!ctl.grab && Math.abs(car.v) > 0.3) { const back = 200 * Math.min(1, Math.abs(car.v) / 3) * dt; car.wheel = Math.abs(car.wheel) <= back ? 0 : car.wheel - Math.sign(car.wheel) * back; }
    car.wheel = Math.max(-450, Math.min(450, car.wheel)); car.steer = car.wheel / 450 * STEER;
    let a = 0; const sgn = Math.sign(car.v), thr = car.engine ? ctl.thr : 0;
    if (mode === 'auto') {
      if (car.engine) {
        if (car.gear === 'D') { a += thr * 3; if (thr < 0.05 && car.v < 1.6) a += 1.05; car.rpm = 800 + thr * 1500 + Math.min(12, Math.abs(car.v)) * 100; }
        else if (car.gear === 'R') { a -= thr * 2.2; if (thr < 0.05 && car.v > -1.2) a -= 0.95; car.rpm = 800 + thr * 1500 + Math.min(12, Math.abs(car.v)) * 100; }
        else car.rpm += (800 + thr * 3600 - car.rpm) * Math.min(1, dt * 6);
      } else car.rpm = 0;
    } else {
      const g = car.gear;
      if (!car.engine) { car.rpm = 0; if (g !== 'N' && ctl.clu < 0.25) a -= sgn * 1.5; }
      else if (g === 'N' || ctl.clu > 0.9) car.rpm += (800 + thr * 3400 - car.rpm) * Math.min(1, dt * 6);
      else {
        const dir = g === 'R' ? -1 : 1, sr = Math.abs(car.v) * RATIO[g];
        if (ctl.clu > 0.25) { const e = 1 - ctl.clu; a += dir * e * FORCE[g] * (0.35 + 0.65 * thr); car.rpm += (Math.max(sr, 800 + thr * 2600 - e * 400) - car.rpm) * Math.min(1, dt * 6); }
        else if (sr < (450 - Math.min(450, thr * 900)) * 0.67 || car.v * dir < -0.4 || ((F.lugT = sr < 450 - Math.min(450, thr * 900) ? (F.lugT || 0) + dt : 0) > 0.3)) stall();   // ga càng ít, vòng tua bị ghì càng dễ tắt máy
        else { car.rpm = Math.max(sr, 750); a += dir * (thr * FORCE[g] + (sr < 800 ? 0.9 : 0)); if (thr < 0.05 && sr > 900) a -= sgn * 0.6; }
      }
    }
    if (VP) a *= 0.8; else if (TR) a *= 0.9;                                                                                              // xe nặng: tăng tốc chậm hơn
    const c = cu(at(CEN)), onSlope = !ROAD && c.x > Y.HILL.x0 && c.x < Y.HILL.stop + 0.4 && Math.abs(c.y - Y.R1) < 3;
    if (HL) { const gr = (hillH(at(WB).x) - hillH(car.x)) / WB; a -= 9.8 * gr; car.pitch = Math.atan(gr); }
    else { if (onSlope) a -= 0.98 * Math.cos(car.th); car.pitch += ((onSlope ? 0.1 : 0) - car.pitch) * Math.min(1, dt * 3); }
    { const g = car.gear, sr = Math.abs(car.v) * (RATIO[g] || 0);                                               // máy ì (vòng tua thấp mà côn đã ăn): xe rung
      car.shake = mode === 'manual' && car.engine && g !== 'N' && ctl.clu < 0.3 && sr < 700 ? (700 - sr) / 700 : 0; }
    const hold = ctl.brk * 8 + (ctl.hand ? 3.5 : 0) + 0.12;
    if (mode === 'auto' && car.gear === 'P') car.v = 0;
    else if (Math.abs(car.v) < 1e-3) { car.v = Math.abs(a) <= hold ? 0 : (a - Math.sign(a) * hold) * dt; }
    else { car.v += a * dt; const dec = (hold + 0.015 * Math.abs(car.v)) * dt; car.v = Math.abs(car.v) <= dec ? 0 : car.v - Math.sign(car.v) * dec; }
    car.v = Math.max(-6, Math.min(22, car.v));
    car.x += car.v * Math.cos(car.th) * dt; car.y += car.v * Math.sin(car.th) * dt; car.th += car.v / WB * Math.tan(car.steer) * dt;
    trailerStep();
  }

  /* ----- chấm điểm ----- */
  function rules(dt) {
    if (TAP) return tapRules(dt);
    if (ROAD) return roadRules(dt);
    const p = pts(), q = prev || p; T += dt; stageT += dt; let dist = '';
    const onLine = wheelsOf(p).map(w => !drivable(w.x, w.y)), nOff = onLine.filter(Boolean).length;
    if (nOff) { if (!offLine) { offLine = true; offT = 0; pen(5, 'Bánh xe đè vạch'); } else { offT += dt; if (offT >= 5) { offT -= 5; pen(5, 'Bánh xe đè vạch quá 5 giây'); } } } else offLine = false;
    if (nOff === onLine.length) { outT += dt; if (outT > 2 && !F.out) { F.out = true; dq('Xe đi ra ngoài hình sát hạch'); } } else outT = 0;
    if (st !== 8 && kmh() > LIM) { ovT += dt; if (ovT >= 3) { ovT -= 3; pen(1, 'Chạy quá ' + LIM + ' km/h'); } } else ovT = 0;
    if (car.rpm > 4000) { if (!F.rev) { F.rev = true; pen(5, 'Tốc độ động cơ quá 4000 vòng/phút'); } } else if (car.rpm < 3500) F.rev = false;
    if (stageT > 120 * ((F.over2 || 0) + 1)) { F.over2 = (F.over2 || 0) + 1; pen(5, 'Thực hiện bài quá 2 phút'); }
    if (T > TOTAL) { F.lateT = (F.lateT || 0) + dt; if (F.lateT >= 3) { F.lateT -= 3; pen(1, 'Quá tổng thời gian 18 phút'); } }
    const stopDist = d => { if (d > 0 && d < 15) dist = 'Cách vạch dừng ' + d.toFixed(1).replace('.', ',') + ' m'; };
    const wl = laneAt(p.c.x, p.c.y);
    if (wl && wl.k !== LANE && !F.wrongLane) { F.wrongLane = true; dq('Đi không đúng hình của hạng xe (vào hình ' + wl.k + ')'); finish(); prev = p; return ''; }
    const parkedIn = r => Math.abs(car.v) < 0.05 && wheelsOf(p).every(w => inRect(w, r));
    switch (st) {
      case 0:
        if (q.b.x < Y.START && p.b.x >= Y.START) { if (!ctl.belt) pen(5, 'Không thắt dây an toàn'); if (ctl.sig !== -1) pen(5, 'Không bật xi nhan trái khi xuất phát'); if (T > 20) pen(5, 'Quá 20 giây mới xuất phát'); }
        if (p.b.x > Y.START + 8) { if (ctl.sig === -1) pen(5, 'Không tắt xi nhan trái sau khi xuất phát'); next(); }
        break;
      case 1: stopTrack('s2', Y.CROSS - p.b.x); stopDist(Y.CROSS - p.b.x); if (p.b.x > Y.CROSS + 9) next(); break;
      case 2: {
        const f = stopTrack('s3', Y.HILL.stop - p.b.x); stopDist(Y.HILL.stop - p.b.x);
        if (f.ok && !F.hill) F.hill = { x: car.x, t: T };
        if (F.hill && !F.hillEnd) {
          if (car.x < F.hill.x - 0.5) { F.hillEnd = true; dq('Xe tụt dốc quá 50 cm'); }
          else if (p.b.x > Y.HILL.stop + 0.3) F.hillEnd = true;
          else if (T - F.hill.t > 30 && !F.hillLate) { F.hillLate = true; pen(5, 'Khởi hành ngang dốc quá 30 giây'); }
        }
        if (p.c.x > Y.R2 - 4 && p.c.y < Y.R1 - 8) next(); break;
      }
      case 3: {                                                                                                   // bài 4: chữ Z của hạng xe
        const a = LANES[LANE].L4, vy = vetY(LANE);
        if (!F.in4 && p.c.x < L4X.in - 2 && Math.abs(p.c.y - a.y) < a.w) F.in4 = true;
        if (!F.in4 && p.c.x > Y.R2 - 4 && p.c.y < a.y - 9) { dq('Không vào hình bài 4 của hạng xe'); next(); break; }
        if (q.fr.x > L4X.vet && p.fr.x <= L4X.vet) F.vF = Math.abs(p.fr.y - vy) <= 0.4;
        if (q.rr.x > L4X.vet && p.rr.x <= L4X.vet) F.vR = Math.abs(p.rr.y - vy) <= 0.4;
        if (F.in4 && p.c.x < Y.R5 + 1) { if (!(F.vF && F.vR)) dq('Bánh xe bên phải không đi qua vệt bánh xe'); next(); }
        break;
      }
      case 4:                                                                                                     // bài 5: ngã tư, đi thẳng
        stopDist(p.b.y - Y.LIGHT);
        if (q.b.y > Y.LIGHT && p.b.y <= Y.LIGHT && light() === 'red') pen(10, 'Vượt đèn đỏ');
        if (p.c.y < Y.R6 - 6) next();
        break;
      case 5: {                                                                                                   // bài 6: chữ S của hạng xe
        const s6 = LANES[LANE].L6;
        if (!F.in6 && wl && wl.k === LANE && wl.ex === 6) F.in6 = true;
        if (!F.in6 && p.c.y < Y.R7 + 6 && p.c.x > s6.x + s6.w + 5) { dq('Không vào hình quanh co của hạng xe'); next(); break; }
        if (F.in6 && p.c.y > Y.R6 - 1) next();
        break;
      }
      case 6:                                                                                                     // bài 7: ghép xe (dọc với B, C1; ngang với C, D)
        if (!F.p7 && parkedIn(SLOT7)) { F.p7 = true; toast('Đã ghép xe vào nơi đỗ'); }
        if (p.c.x > Math.min(SLOT7.x1 + 14, 186)) { if (!F.p7) dq(SLOT7.kind === 'doc' ? 'Không ghép được xe dọc vào nơi đỗ' : 'Không ghép được xe ngang vào nơi đỗ'); next(); }
        break;
      case 7: stopTrack('s8', p.b.y - Y.RAIL.stop); stopDist(p.b.y - Y.RAIL.stop); if (p.c.y < Y.R7 + 8) next(); break;
      case 8:                                                                                                     // bài 9: thay số, đi về bên trái trên đường trên
        if (q.b.x > Y.GEAR.s2 && p.b.x <= Y.GEAR.s2 && (kmh() <= LIM || (mode === 'manual' && (car.gear === '1' || car.gear === 'N' || car.gear === 'R')))) pen(5, mode === 'manual' ? 'Chưa lên số 2 và đạt trên ' + LIM + ' km/h trước biển thứ hai' : 'Chưa đạt trên ' + LIM + ' km/h trước biển thứ hai');
        if (q.b.x > Y.GEAR.s3 && p.b.x <= Y.GEAR.s3 && (kmh() >= LIM || (mode === 'manual' && car.gear !== '1'))) pen(5, mode === 'manual' ? 'Chưa về số 1 và giảm dưới ' + LIM + ' km/h trước biển thứ ba' : 'Chưa giảm dưới ' + LIM + ' km/h trước biển thứ ba');
        if (p.c.x < Y.R5 - 5) next();
        break;
      case 9:                                                                                                     // bài 10: ghép xe ngang (hạng B)
        if (!F.p10 && parkedIn(SLOTS.B10)) { F.p10 = true; toast('Đã ghép xe vào nơi đỗ'); }
        if (p.c.y > SLOTS.B10.y1 + 8) { if (!F.p10) dq('Không ghép được xe ngang vào nơi đỗ'); next(); }
        break;
      case 10:
        if (q.b.y < Y.FIN && p.b.y >= Y.FIN) { if (ctl.sig !== 1) pen(5, 'Không bật xi nhan phải khi kết thúc'); finish(); }
        break;
    }
    prev = p; return dist;
  }
  function step(dt) {
    if (GUIDE) {
      if (pil) { pil.update(dt); if (pil.P.done && Math.abs(car.v) < 0.02 && !done) finish(); }
      else if (easy) easyAssist(dt);
    }
    physics(dt); return rules(dt);
  }
  const papi = { car, ctl, mode: () => mode, gear: g => { car.gear = g; }, light: () => light(), T: () => T, get STEER() { return STEER; } };
  const shDone = () => { try { return JSON.parse(localStorage.getItem('gplx_sh_v1') || '{}'); } catch (_) { return {}; } };
  /* chế độ dễ: người học giữ nút trái/phải để đánh lái (thả ra bánh tự trả thẳng), giữ ĐI để xe chạy theo tốc độ của đường mẫu, thả ĐI hoặc giữ PHANH để dừng; app tự vào số tiến/lùi theo đường mẫu */
  function easyAssist(dt) {
    ctl.grab = ez.L || ez.R;
    if (ez.L && !ez.R) car.wheel -= 270 * dt; else if (ez.R && !ez.L) car.wheel += 270 * dt;
    const L = LEGS[trk.li], v = Math.abs(car.v), want = L.dir < 0 ? 'R' : 'D';
    if (car.gear !== want) { ctl.thrH = false; ctl.brkH = true; if (v < 0.05) { car.gear = want; toast(want === 'R' ? 'Đã vào số lùi R' : 'Đã vào số tiến D'); } return; }
    if (ez.brk || !ez.go) { ctl.thrH = false; ctl.brkH = true; return; }
    const tv = L.v > 5 ? L.v : Math.min(L.v, 2.2);
    ctl.brkH = v > tv + 0.25; ctl.thrH = tv >= 1.2 && v < tv - 0.08; ctl.thrT = Math.max(0.12, Math.min(0.85, 0.12 + (tv - v) * 0.35));
  }
  function finish() { if (done) return; done = true; running = false; ov.scrollTop = 0;
    if (GUIDE && practice != null && !demo) { try { const d = shDone(), n = practice + 1, ok = score >= PASS && !dqReason, o = d[n] || {}; d[n] = { best: Math.max(o.best || 0, dqReason ? 0 : score), pass: !!(o.pass || ok) }; localStorage.setItem('gplx_sh_v1', JSON.stringify(d)); } catch (_) { } }
    showResult(); if (GUIDE && (demo || practice != null)) return; if (opts.onFinish) opts.onFinish(TAP ? { lesson: lesson + 1, ok: tap.ok, warns: tap.warns.length } : { score, pass: score >= PASS && !dqReason, mode }); }


  /* ----- tập lái số sàn: kiểm tra từng bước, nhắc lỗi, đánh giá ----- */
  function tapState() { const p = pts(); return { car, ctl, kmh: kmh(), c: p.c, b: p.b, sr: Math.abs(car.v) * (RATIO[car.gear] || 0), F, x0: tap.x0 }; }
  function tapFail(text) { if (done) return; tap.fail = text; finish(); }
  function tapRules(dt) {
    const Ls = TAP_BAI[lesson], s = tapState(); T += dt; stageT += dt;
    if (F.stall) { tapFail('Xe bị chết máy'); return ''; }
    if (Math.abs(s.c.y) > 6.6) { tapFail('Xe đi ra khỏi phần đường'); return ''; }
    tapWarnings(s, dt, (k, text) => { if (tap.warns.some(w => w.k === k)) return; tap.warns.push({ k, text }); toast(text, true); });
    if (Ls.start.hill && s.c.x < tap.x0 - 0.5) { tapFail('Xe tụt dốc quá 50 cm'); return ''; }
    if (lesson === 4) {
      if (s.b.x > STOP_X + 0.3) { tapFail('Xe vượt qua vạch dừng'); return ''; }
      if (tap.stopD == null && Math.abs(car.v) < 0.03 && STOP_X - s.b.x < 12) { tap.stopD = STOP_X - s.b.x; if (tap.stopD > 1) { tap.warns.push({ k: 'far', text: 'Dừng cách vạch ' + m1(tap.stopD) + ' m, nên dừng cách vạch không quá 1 m.' }); } }
    }
    const stp = Ls.steps[tap.step];
    if (stp && stp.ok(s, dt)) {
      beep(880, 0.12, 0.08); tap.step++;
      if (tap.step >= Ls.steps.length) { tap.ok = true; finish(); return ''; }
      say(Ls.steps[tap.step].t.split('.')[0]);
    }
    const bite = ctl.clu > 0.25 && ctl.clu < 0.85;
    let hint = 'Côn ' + Math.round(ctl.clu * 100) + '%' + (bite ? ' (nửa côn)' : '') + ' · ' + Math.round(car.rpm / 50) * 50 + ' v/ph';
    if (lesson === 4 && STOP_X - s.b.x > 0 && STOP_X - s.b.x < 40) hint += ' · cách vạch ' + m1(STOP_X - s.b.x) + ' m';
    if (Ls.start.hill) hint += ' · ' + (s.c.x < HILL.x0 + HILL.up ? 'còn ' + m1(HILL.x0 + HILL.up - s.c.x) + ' m tới đỉnh dốc' : 'đã lên đỉnh dốc');
    if (car.shake > 0.3 && car.v >= 0) hint = 'Máy ì, xe rung: đạp côn hoặc thêm ga · ' + hint;
    return hint;
  }

  /* ----- thi đường trường: giao thông, hiệu lệnh, chấm điểm ----- */
  let audio = null;
  function beep(f, dur, vol) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const o = audio.createOscillator(), g = audio.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.value = vol || 0.15;
      o.connect(g); g.connect(audio.destination); o.start(); g.gain.setTargetAtTime(0, audio.currentTime + dur * 0.8, 0.03); o.stop(audio.currentTime + dur);
    } catch (_) { }
  }
  function say(text) {
    try { const u = new SpeechSynthesisUtterance(text); u.lang = 'vi-VN'; u.rate = 1.05; const v = speechSynthesis.getVoices().find(x => /^vi/i.test(x.lang)); if (v) u.voice = v; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (_) { }
  }
  function command(text) { const el = $('#sCmd'); if (el) { el.textContent = 'Sát hạch viên: ' + text; el.className = 'cmd on'; } cmdT = 5; say(text); }
  const rank = g => mode === 'manual' ? ({ 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 })[g] || 0 : 0;
  const m1 = x => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
  const DIRA = { E: 0, W: Math.PI, S: Math.PI / 2, N: -Math.PI / 2 };
  function box2(cx, cy, a, hl, hw) { const c = Math.cos(a), s = Math.sin(a); return { cx, cy, ax: [[c, s], [-s, c]], h: [hl, hw] }; }
  function overlap(A, B) {
    for (const ax of A.ax.concat(B.ax)) {
      const d = Math.abs((B.cx - A.cx) * ax[0] + (B.cy - A.cy) * ax[1]);
      const r = o => o.h[0] * Math.abs(o.ax[0][0] * ax[0] + o.ax[0][1] * ax[1]) + o.h[1] * Math.abs(o.ax[1][0] * ax[0] + o.ax[1][1] * ax[1]);
      if (d > r(A) + r(B)) return false;
    }
    return true;
  }
  function light1() { if (F.l1 == null) return 'green'; const t = T - F.l1; return t < 3 ? 'yellow' : t < 16 ? 'red' : 'green'; }
  function roadReset() {
    const r = road; if (!r) return;
    if (TAP) { r.ents.forEach(e => { e.on = false; r.place(e); }); return; }
    r.ents.forEach((e, i) => { if (e.k === 'opp') { e.on = true; e.x = 60 + i * 95 + (i % 2) * 30; } });
    r.cross.forEach((e, i) => { e.on = false; e.y = i ? 70 : -60; });
    r.truck.on = r.pass.on = r.amb.on = false; r.ped.on = true; r.ped.y = -9.5; r.ped.v = 0;
    r.ents.forEach(e => r.place(e));
  }
  /* xe khác: giữ khoảng cách với xe phía trước cùng làn (kể cả xe mình), dừng đèn đỏ, nhường người đi bộ */
  function roadTraffic(dt) {
    const r = road, c = at(1.3), lt = light1(), ped = r.ped;
    const pedOnRoad = ped.on && ped.y > -7.5 && ped.y < 7.5;
    if (!F.pedGo && c.x > R.CW.x0 - 55) { F.pedGo = true; ped.v = 1.3; }
    if (ped.v) { ped.y += ped.v * dt; if (ped.y > 9.6) { ped.v = 0; ped.y = 9.6; } }
    const fR = VP ? WB + FOH - CEN : 2.2, rR = TR ? CEN - (TR.hitch - TR.lt - TR.rear) : !VP ? 2.2 : VP.len - fR;   // khoảng từ tâm xe tới mũi xe và tới đuôi xe (kể cả rơ-moóc)
    const me = { x: c.x + (fR - rR) / 2, y: c.y, len: fR + rR };
    for (const e of r.ents) {
      if (!e.on || e.k === 'ped') continue;
      if (e.dir === 'E' || e.dir === 'W') {
        const s = e.dir === 'E' ? 1 : -1, front = e.x + s * e.len / 2;
        let want = e.vt != null ? e.vt : e.v;
        const lead = [me].concat(r.ents.filter(o => o !== e && o.on && o.dir === e.dir)).filter(o => Math.abs(o.y - e.y) < 2.2 && (o.x - e.x) * s > 0)
          .sort((a, b) => (a.x - b.x) * s)[0];
        if (lead) { const gap = (lead.x - e.x) * s - (lead.len + e.len) / 2; if (gap < 7) want = Math.min(want, lead === me ? Math.max(0, car.v) : lead.v || 0) * Math.max(0, (gap - 3) / 4); }
        if (e.dir === 'E' && pedOnRoad && front < R.CW.x0 - 1 && R.CW.x0 - 1 - front < 14) want = Math.min(want, Math.max(0, (R.CW.x0 - 2 - front) / 3));
        const stopL = e.dir === 'E' ? R.I1.stop : R.I1.x1 + 7;
        if (lt !== 'green' && (stopL - front) * s > 0 && (stopL - front) * s < 25) want = Math.min(want, Math.max(0, (stopL - front) * s - 1) / 3);
        e.v += Math.max(-6 * dt, Math.min(2.5 * dt, want - e.v)); if (e.v < 0) e.v = 0;
        e.x += s * e.v * dt;
        if (e.k === 'opp' && e.x < c.x - 90) { e.x = c.x + 220 + Math.random() * 120; e.v = e.vt = 10 + Math.random() * 3; }
        if (e.k !== 'opp' && (e.x > c.x + 260 || e.x > R.LEN + 30)) e.on = false;
      } else {
        const s = e.dir === 'S' ? 1 : -1;
        if (lt === 'red' && T - F.l1 > 4) e.y += s * e.v * dt;
        if (Math.abs(e.y) > 90) e.on = false;
      }
    }
    if (lt === 'red' && !F.crossOn) { F.crossOn = true; r.cross.forEach((e, i) => { e.on = true; e.y = i ? 70 : -60; }); }
  }
  function hitAny() {
    const bs = [];
    if (!VP) { const c = at(1.3); bs.push(box2(c.x, c.y, car.th, 2.2, 0.88)); }
    else {                                                                                                        // xe tải, xe khách: khung theo đúng chiều dài; đầu kéo: thêm khung rơ-moóc quay theo góc rơ-moóc
      const fr = WB + FOH, rr = SEMI ? -1.0 : fr - VP.len, c = at((fr + rr) / 2); bs.push(box2(c.x, c.y, car.th, (fr - rr) / 2, VP.wid / 2));
    }
    if (TR) { const t = tAt((TR.lt + TR.front - TR.rear) / 2); bs.push(box2(t.x, t.y, car.tph, (TR.lt + TR.front + TR.rear) / 2, (TR.wid || VP.wid) / 2)); }
    for (const e of road.ents) if (e.on) { const B = box2(e.x, e.y, DIRA[e.dir], e.len / 2, e.wid / 2); if (bs.some(A => overlap(A, B))) return e; }
    return null;
  }
  function roadRules(dt) {
    const p = pts(), q = prev || p, c = p.c, sp = kmh(); T += dt; stageT += dt; let dist = '';
    roadTraffic(dt);
    const e = hitAny();
    if (e) { dq(e.k === 'ped' ? 'Gây tai nạn với người đi bộ' : 'Xử lý tình huống không hợp lý gây tai nạn'); finish(); prev = p; return ''; }
    const wheels = wheelsOf(p), inX = c.x > R.I1.x0 - 1 && c.x < R.I1.x1 + 1;
    if (!inX) {
      if (wheels.some(w => Math.abs(w.y) > R.HW)) { if (!F.curb) { F.curb = true; pen(10, 'Bánh xe va chạm vỉa hè'); } } else F.curb = false;
      if (Math.abs(c.y) > R.HW + 0.5) { dq('Lái xe lên vỉa hè'); finish(); prev = p; return ''; }
    } else if (Math.abs(c.y) > R.HW + 2.5) { dq('Đi sai lộ trình sát hạch'); finish(); prev = p; return ''; }
    if (c.x > R.START && wheels.some(w => w.y < 0)) { if (!F.center) { F.center = true; pen(10, 'Lấn sang phần đường ngược chiều'); } } else if (wheels.every(w => w.y > 0.3)) F.center = false;
    const lane = c.y < R.LANE ? 'L' : 'R';
    if (F.lane && lane !== F.lane && c.x > R.START + 3) {
      const need = lane === 'L' ? -1 : 1;
      if (ctl.sig !== need) pen(10, 'Chuyển làn không bật xi nhan ' + (need < 0 ? 'trái' : 'phải'));
      if ((c.x > 216 && c.x < R.I1.stop) || (c.x > 590 && c.x < 650)) pen(10, 'Chuyển làn qua vạch liền');
    }
    F.lane = lane;
    if (sp > R.LIMIT) { F.ovT = (F.ovT || 0) + dt; if (F.ovT >= 3 && !F.ovPen) { F.ovPen = true; pen(10, 'Chạy quá tốc độ quy định ' + R.LIMIT + ' km/h'); } } else { F.ovT = 0; if (sp < R.LIMIT - 5) F.ovPen = false; }
    if (car.rpm > 4000) { if (!F.rev) { F.rev = true; pen(5, 'Tốc độ động cơ quá 4000 vòng/phút'); } } else if (car.rpm < 3500) F.rev = false;
    if (mode === 'manual' && car.engine && rank(car.gear) >= 3 && sp < 20 && st > 0) { F.lgT = (F.lgT || 0) + dt; if (F.lgT >= 3) { F.lgT -= 3; pen(2, 'Dùng số 3 trở lên khi tốc độ dưới 20 km/h'); } } else F.lgT = 0;
    { const ahead = road.ents.filter(o => o.on && o.dir === 'E' && Math.abs(o.y - c.y) < 2 && o.x > c.x).sort((a, b) => a.x - b.x)[0];
      if (ahead) { const gap = ahead.x - ahead.len / 2 - (c.x + (VP ? WB + FOH - CEN : 2.2)), need = Math.max(6, car.v * 1.5);
        if (sp > 12 && gap < need && car.v > ahead.v - 0.5) { F.gapT = (F.gapT || 0) + dt; if (F.gapT >= 3 && !F.gapPen) { F.gapPen = true; pen(10, 'Không giữ khoảng cách an toàn với xe phía trước'); } }
        else { F.gapT = 0; if (gap > need * 2) F.gapPen = false; }
        if (gap < 25 && sp > 5) dist = 'Cách xe phía trước ' + m1(Math.max(0, gap)) + ' m'; } }
    if (q.b.x < R.I1.stop && p.b.x >= R.I1.stop && light1() === 'red') pen(10, 'Vượt đèn đỏ');
    if (q.b.x < R.CW.x0 && p.b.x >= R.CW.x0 && road.ped.on && road.ped.y > -3.5 && road.ped.y < 8.5) pen(10, 'Không nhường đường cho người đi bộ');
    switch (st) {
      case 0:
        if (!F.moved && Math.abs(car.v) > 0.3) { F.moved = true; if (ctl.hand) pen(5, 'Không nhả hết phanh tay khi khởi hành'); }
        if (F.x0 == null) {
          dist = 'Cách vạch xuất phát ' + m1(Math.max(0, R.START - p.b.x)) + ' m';
          if (q.b.x < R.START && p.b.x >= R.START) { F.x0 = car.x; if (!ctl.belt) pen(5, 'Không thắt dây an toàn'); if (ctl.sig !== -1) pen(5, 'Không bật xi nhan trái khi xuất phát'); }
          else if (T > 30 && !F.late) { F.late = true; dq('Quá 30 giây không xuất phát'); }
        } else if (mode === 'manual' && !F.g3) { if (rank(car.gear) >= 3) F.g3 = true; else if (car.x - F.x0 > 15) { F.g3 = true; pen(5, 'Không tăng từ số 1 lên số 3 trong khoảng 15 m'); } }
        if (p.b.x > 45) next();
        break;
      case 1: {
        const H = R.HILL, d = H.stop - p.b.x, f = stopTrack('sHill', d);
        if (!F.hillCmd && c.x > H.x0 - 45) { F.hillCmd = true; command('Dừng xe và khởi hành ngang dốc'); }
        if (!F.hill && Math.abs(car.v) < 0.03 && d < 5 && d > -2.5) F.hill = { x: car.x, t: T };
        if (F.hill && !F.hillEnd) {
          if (car.x < F.hill.x - 0.5) { F.hillEnd = true; dq('Xe tụt dốc quá 50 cm'); finish(); prev = p; return ''; }
          if (p.b.x > H.stop + 0.3) F.hillEnd = true;
          else if (T - F.hill.t > 30 && !F.hillLate) { F.hillLate = true; pen(5, 'Khởi hành ngang dốc quá 30 giây'); }
          dist = 'Khởi hành, không để xe tụt dốc · ' + Math.max(0, Math.ceil(30 - (T - F.hill.t))) + ' giây';
        } else if (d > 0 && d < 45) dist = 'Cách vạch dừng trên dốc ' + m1(d) + ' m';
        if (c.x > H.x0 + H.up + H.top + H.down + 4) next();
        break;
      }
      case 2: {
        if (F.l1 == null && c.x > 175) F.l1 = T;
        const d = R.I1.stop - p.b.x;
        if (d > 0 && d < 90) dist = 'Đèn ' + ({ green: 'xanh', yellow: 'vàng', red: 'đỏ' })[light1()] + ' · cách vạch dừng ' + m1(d) + ' m';
        if (c.x > R.I1.x1 + 12) next();
        break;
      }
      case 3:
        if (!F.up) { if (c.x >= R.CMD_UP) { F.up = { x: c.x, g: rank(car.gear), v: sp }; command('Tăng số, tăng tốc độ'); } else dist = 'Còn ' + Math.round(R.CMD_UP - c.x) + ' m tới điểm nhận lệnh'; }
        else {
          const ok = sp >= F.up.v + 5 && (mode !== 'manual' || rank(car.gear) > F.up.g);
          dist = 'Còn ' + Math.max(0, Math.round(100 - (c.x - F.up.x))) + ' m · ' + (mode === 'manual' ? 'lên số ' + (F.up.g + 1) + ', ' : '') + 'đạt từ ' + Math.round(F.up.v + 5) + ' km/h';
          if (ok) { toast('Đã tăng số, tăng tốc độ'); next(); } else if (c.x - F.up.x > 100) { pen(5, 'Không tăng số, tăng tốc độ trong khoảng 100 m'); next(); }
        }
        break;
      case 4: {
        const tr = road.truck;
        if (!F.truck) { F.truck = true; tr.on = true; tr.x = Math.max(c.x + 75, 400); tr.y = 5.25; tr.v = tr.vt = 5; command('Phía trước có xe tải chạy chậm'); }
        if (tr.on && tr.x + tr.len / 2 < c.x - 2.2 - 2 && lane === 'R') { toast('Đã vượt xe tải an toàn'); next(); }
        else if (c.x > 580) next();
        break;
      }
      case 5: {
        const ps = road.pass;
        if (!F.pass) { F.pass = true; ps.on = true; ps.x = c.x - 45; ps.y = 1.75; ps.vt = Math.max(car.v + 5, 12); ps.v = ps.vt; beep(380, 0.5, 0.18); command('Xe phía sau xin vượt'); }
        const behind = c.x - ps.x;
        if (ps.on && behind > 0 && behind < 22 && lane === 'L') { F.blockT = (F.blockT || 0) + dt; if (F.blockT > 3 && !F.blockPen) { F.blockPen = true; pen(10, 'Không nhường đường cho xe xin vượt'); } if (Math.floor(T * 2) % 3 === 0 && !F.hk) { F.hk = true; beep(380, 0.3, 0.15); } else if (Math.floor(T * 2) % 3) F.hk = false; }
        if (behind > 0 && behind < 30) dist = 'Xe xin vượt cách ' + m1(behind) + ' m phía sau';
        if (!ps.on || ps.x - c.x > 15 || stageT > 35) next();
        break;
      }
      case 6:
        if (road.ped.v) dist = 'Người đi bộ đang sang đường';
        else if (R.CW.x0 - p.b.x > 0 && R.CW.x0 - p.b.x < 80) dist = 'Cách vạch người đi bộ ' + m1(R.CW.x0 - p.b.x) + ' m';
        if (c.x > R.CW.x1 + 8) next();
        break;
      case 7:
        if (!F.dn) { if (c.x >= R.CMD_DOWN) { F.dn = { x: c.x, g: rank(car.gear), v: sp }; command('Giảm số, giảm tốc độ'); } else dist = 'Còn ' + Math.round(R.CMD_DOWN - c.x) + ' m tới điểm nhận lệnh'; }
        else {
          const ok = sp <= F.dn.v - 5 && (mode !== 'manual' || (rank(car.gear) < F.dn.g && rank(car.gear) > 0));
          dist = 'Còn ' + Math.max(0, Math.round(100 - (c.x - F.dn.x))) + ' m · ' + (mode === 'manual' ? 'về số ' + Math.max(1, F.dn.g - 1) + ', ' : '') + 'giảm xuống ' + Math.max(0, Math.round(F.dn.v - 5)) + ' km/h';
          if (ok) { toast('Đã giảm số, giảm tốc độ'); next(); } else if (c.x - F.dn.x > 100) { pen(5, 'Không giảm số, giảm tốc độ trong khoảng 100 m'); next(); }
        }
        break;
      case 8: {
        const a = road.amb;
        if (!F.amb) { F.amb = true; a.on = true; a.x = c.x - 70; a.y = 1.75; a.vt = Math.max(16, car.v + 6); a.v = a.vt; command('Xe cứu thương phía sau, nhường đường'); }
        const behind = c.x - a.x;
        if (a.on && behind > 0) { if (Math.floor(T * 3) % 2 !== F.sir) { F.sir = Math.floor(T * 3) % 2; if (behind < 120) beep(F.sir ? 960 : 720, 0.3, 0.06); } }
        if (a.on && behind > 0 && behind < 35 && lane === 'L') { F.ambT = (F.ambT || 0) + dt; if (F.ambT > 2 && !F.ambPen) { F.ambPen = true; pen(10, 'Không nhường đường cho xe ưu tiên'); } }
        if (behind > 0 && behind < 60) dist = 'Xe cứu thương cách ' + m1(behind) + ' m phía sau';
        if (!a.on || a.x - c.x > 20 || stageT > 45) next();
        break;
      }
      case 9:
        if (F.horn == null) { F.horn = T; command('Bấm còi'); }
        if (ctl.hornT >= F.horn) { toast('Đã bấm còi'); next(); }
        else if (T - F.horn > 5) { dq('Không thực hiện hiệu lệnh bấm còi của sát hạch viên'); next(); }
        else dist = 'Bấm nút Còi trong ' + Math.ceil(5 - (T - F.horn)) + ' giây';
        break;
      case 10: {
        if (!F.end) { if (c.x >= R.END) { F.end = { x: c.x }; command('Kết thúc. Bật xi nhan phải, dừng xe sát lề phải'); } else { dist = 'Còn ' + Math.round(R.END - c.x) + ' m tới điểm kết thúc'; break; } }
        if (!F.endSig) { if (ctl.sig === 1) F.endSig = 'ok'; else if (c.x - F.end.x > 5) { F.endSig = 'late'; pen(5, 'Không bật xi nhan phải khi có lệnh kết thúc'); } }
        const stopped = Math.abs(car.v) < 0.05;
        F.stopT = stopped ? (F.stopT || 0) + dt : 0;
        const okGear = car.gear === (mode === 'manual' ? 'N' : 'P');
        dist = stopped ? (okGear ? '' : 'Về số ' + (mode === 'manual' ? 'N' : 'P') + ', ') + (ctl.hand ? '' : 'kéo phanh tay') : 'Dừng xe sát lề phải';
        if (stopped && ((okGear && ctl.hand) || F.stopT > 8)) {
          if (c.y < 4.9) pen(5, 'Dừng xe không sát lề đường bên phải');
          if (!okGear) pen(5, 'Không về số ' + (mode === 'manual' ? 'N' : 'P') + ' khi dừng xe');
          if (!ctl.hand) pen(5, 'Không kéo phanh tay khi dừng xe');
          finish();
        } else if (c.x > R.LEN - 10) { pen(5, 'Không dừng xe ở điểm kết thúc'); finish(); }
        break;
      }
    }
    prev = p; return dist;
  }
  function roadDraw() {
    const lt = light1(); road.lamps.forEach(L => { L.red.material.color.set(lt === 'red' ? 0xff2a2a : 0x441111); L.yellow.material.color.set(lt === 'yellow' ? 0xffd21f : 0x443a11); L.green.material.color.set(lt === 'green' ? 0x2dff7a : 0x114422); });
    road.ents.forEach(e => { road.place(e); if (e.on && HL) e.mesh.position.y = hillH(e.x); });
    const u = road.amb.mesh.userData, f = Math.floor(performance.now() / 180) % 2; u.bar1.material.color.set(f ? 0xff2020 : 0x330000); u.bar2.material.color.set(f ? 0x000833 : 0x2050ff);
  }
  function roadMap() {
    const span = VP ? 90 : 70, sc = 192 / span, c = at(VP ? CEN : 1.3), X = x => 96 + (x - c.x) * sc, Y = y => 96 + (y - c.y) * sc;
    mx.setTransform(1, 0, 0, 1, 0, 0); mx.fillStyle = '#6fa35c'; mx.fillRect(0, 0, 192, 192);
    mx.fillStyle = '#c9c3b6'; mx.fillRect(0, Y(-10), 192, 20 * sc); mx.fillRect(X(R.I1.x0 - 3), 0, 20 * sc, 192);
    mx.fillStyle = '#4a505b'; mx.fillRect(0, Y(-7), 192, 14 * sc); mx.fillRect(X(R.I1.x0), 0, 14 * sc, 192);
    if (HL) { mx.fillStyle = '#8a6d4a'; mx.fillRect(X(HL.x0), Y(-7), (HL.up + HL.top + HL.down) * sc, 14 * sc); mx.fillStyle = '#a5845a'; mx.fillRect(X(HL.x0 + HL.up), Y(-7), HL.top * sc, 14 * sc); if (HL.stop) { mx.fillStyle = '#f4f6f8'; mx.fillRect(X(HL.stop), Y(0), 2, 7 * sc); } }
    mx.fillStyle = '#f2c230'; mx.fillRect(0, Y(-0.15), 192, 1.5);
    mx.strokeStyle = '#f4f6f8'; mx.lineWidth = 1; mx.setLineDash([3 * sc, 3 * sc]); mx.beginPath(); mx.moveTo(0, Y(3.5)); mx.lineTo(192, Y(3.5)); mx.moveTo(0, Y(-3.5)); mx.lineTo(192, Y(-3.5)); mx.stroke(); mx.setLineDash([]);
    mx.fillStyle = '#f4f6f8'; mx.fillRect(X(R.I1.stop), Y(0), 2, 7 * sc);
    for (let y = -7; y < 7; y += 2) { mx.fillRect(X(R.CW.x0), Y(y), 4 * sc, sc); mx.fillRect(X(247.5), Y(y), 4 * sc, sc); }
    const lt = light1(); mx.fillStyle = { green: '#2dff7a', yellow: '#ffd21f', red: '#ff2a2a' }[lt]; mx.beginPath(); mx.arc(X(R.I1.stop + 1.5), Y(8.2), 4, 0, 7); mx.fill();
    road.ents.forEach(e => { if (!e.on) return; mx.fillStyle = e.k === 'ped' ? '#ffd21f' : e.k === 'amb' ? '#ff3b3b' : e.k === 'truck' ? '#1f5fb8' : '#e9ecf1'; const h = e.dir === 'E' || e.dir === 'W'; const w = (h ? e.len : e.wid) * sc, hh = (h ? e.wid : e.len) * sc; mx.fillRect(X(e.x) - w / 2, Y(e.y) - hh / 2, w, hh); });
    mx.translate(96, 96); mx.rotate(car.th); mx.fillStyle = '#39e27a'; mx.strokeStyle = '#111'; mx.lineWidth = 1.5;
    const VL = (SEMI ? WB + FOH + 1.0 : VP ? VP.len : 4.4) * sc, VW = (VP ? VP.wid : 1.75) * sc, fx = (WB + FOH - CEN) * sc;
    if (TR) { const TW = (TR.wid || VP.wid) * sc; mx.save(); mx.translate((TR.hitch - CEN) * sc, 0); mx.rotate(car.tph - car.th); const tl = (TR.lt + TR.rear + TR.front) * sc; mx.fillRect(TR.front * sc - tl, -TW / 2, tl, TW); mx.strokeRect(TR.front * sc - tl, -TW / 2, tl, TW); mx.restore(); }
    mx.fillRect(fx - VL, -VW / 2, VL, VW); mx.strokeRect(fx - VL, -VW / 2, VL, VW);
  }

  /* ----- cảnh 3D ----- */
  const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x8fc7f2); scene.fog = new THREE.Fog(0x8fc7f2, 70, 240);
  const cam = new THREE.PerspectiveCamera(78, 1, 0.1, 500);
  const mat = c => new THREE.MeshBasicMaterial({ color: c });
  const add = (geo, color, x, y, z, parent) => { const m = new THREE.Mesh(geo, typeof color === 'number' ? mat(color) : color); m.position.set(x, y, z); (parent || scene).add(m); return m; };
  const grass = ROAD ? add(new THREE.PlaneGeometry(1400, 700), 0x6fa35c, R.LEN / 2, -0.03, 0) : add(new THREE.PlaneGeometry(900, 900), 0x5d9c4e, YW / 2, -0.03, YH / 2); grass.rotation.x = -Math.PI / 2;
  const disposables = [];
  if (!ROAD) {
    const gtex = new THREE.CanvasTexture(tex); gtex.colorSpace = THREE.SRGBColorSpace; gtex.anisotropy = renderer.capabilities.getMaxAnisotropy(); disposables.push(gtex);
    const ground = add(new THREE.PlaneGeometry(YW, YH), new THREE.MeshBasicMaterial({ map: gtex }), YW / 2, 0, YH / 2); ground.rotation.x = -Math.PI / 2;
  }
  function board(text, bg, fg) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fill(); x.fillStyle = fg; x.font = 'bold ' + (text.length > 1 ? 56 : 72) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 64, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; disposables.push(t); return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }); }
  function sign(text, x, y, th, bg = '#1557b0', fg = '#fff', off = 2.7) { const px = (x - Math.sin(th) * off) * K, pz = (y + Math.cos(th) * off) * K; add(new THREE.CylinderGeometry(0.05, 0.05, 2.2), 0xdfe6f5, px, 1.1, pz); const b = add(new THREE.PlaneGeometry(1, 1), board(text, bg, fg), px, 2.5, pz); b.rotation.y = Math.atan2(-Math.cos(th), -Math.sin(th)); }
  const N = -Math.PI / 2, S = Math.PI / 2, WE = Math.PI;
  let lamps = null;
  if (ROAD) { road = buildRoad({ THREE, scene, add, sign, board, disposables, renderer }); scene.fog = new THREE.Fog(0x9fcdf0, 90, 300); }
  else {
  const a4 = LANES[LANE].L4, s6 = LANES[LANE].L6, R7S = Y.R7W / 2 + 0.8;
  [[1, Y.START - 3, Y.R1, 0], [2, Y.CROSS - 4, Y.R1, 0], [3, Y.HILL.x0 - 3, Y.R1, 0], [4, Y.R2, a4.y + 7, N], [5, Y.R5, Y.LIGHT + 6, N], [6, s6.x - 12, Y.R7, 0, R7S], [7, SLOT7.x0 - 4, Y.R6, 0],
   [8, Y.R2, Y.RAIL.stop + 6, N], [9, Y.GEAR.s1 + 2, Y.R7, WE, R7S], [10, Y.R8, SLOTS.B10.y0 - 5, S], [11, Y.R8, Y.FIN - 4, S]].forEach(([n, x, y, th, off]) => { if (n === 10 && PROF) return; sign(String(VP && n === 11 ? 10 : n), x, y, th, '#1557b0', '#fff', off || 3.6); });
  sign(String(LIM), Y.GEAR.s2, Y.R7, WE, '#ffffff', '#c8102e', R7S); sign(String(LIM), Y.GEAR.s3, Y.R7, WE, '#ffffff', '#c8102e', R7S);
  const coneG = new THREE.ConeGeometry(0.18, 0.55, 10);
  Object.values(SLOTS).forEach(r => [[r.x0, r.y0], [r.x1, r.y0], [r.x0, r.y1], [r.x1, r.y1]].forEach(([x, y]) => { if (y > r.y0 + 0.1 || r === SLOTS.B10) add(coneG, 0xff7a1a, x, 0.28, y); }));
  const lx = Y.R5 + 3.2, lz = Y.LIGHT - 0.6;                                                                    // đèn tín hiệu cho hướng đi lên
  add(new THREE.CylinderGeometry(0.07, 0.07, 3.2), 0x444b5a, lx, 1.6, lz);
  add(new THREE.BoxGeometry(0.3, 1.4, 0.5), 0x15203a, lx, 3.4, lz);
  const lampG = new THREE.SphereGeometry(0.18, 12, 8); lamps = { red: add(lampG, 0x441111, lx - 0.2, 3.85, lz), yellow: add(lampG, 0x443a11, lx - 0.2, 3.4, lz), green: add(lampG, 0x114422, lx - 0.2, 2.95, lz) };
  const railM = new THREE.MeshLambertMaterial({ color: 0x6b7280 });                                             // đường sắt cắt ngang đường bên phải
  [Y.RAIL.y0 + 0.4, Y.RAIL.y1 - 0.4].forEach(z => { const r = new THREE.Mesh(new THREE.BoxGeometry(12, 0.08, 0.1), railM); r.position.set(Y.R2, 0.04, z); scene.add(r); });
  [-1, 1].forEach(sd => { add(new THREE.CylinderGeometry(0.08, 0.08, 2.6), 0xffffff, Y.R2 + sd * 3.3, 1.3, Y.RAIL.stop - 0.6); add(new THREE.BoxGeometry(0.5, 0.5, 0.06), 0xc8102e, Y.R2 + sd * 3.3, 2.4, Y.RAIL.stop - 0.6); });
  const treeG = new THREE.ConeGeometry(1.6, 4.5, 7), trunkG = new THREE.CylinderGeometry(0.2, 0.25, 1.2);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 160; i++) { const x = -25 + rnd() * (YW + 50), y = -25 + rnd() * (YH + 50); let clear = true; for (let dx = -4; dx <= 4 && clear; dx += 2) for (let dy = -4; dy <= 4; dy += 2) if (drivable(x + dx, y + dy)) { clear = false; break; } if (!clear) continue; add(trunkG, 0x7a5a3a, x, 0.6, y); add(treeG, i % 3 ? 0x2f7d3a : 0x3f9448, x, 3.3, y); }
  }

  if (HL) {                                                                                                      // đoạn dốc cho bài khởi hành ngang dốc
    const X0 = HL.x0, X1 = HL.x0 + HL.up + HL.top + HL.down, N = 60, HWD = R.HW + 0.02;
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = '#7b7f86'; g.fillRect(0, 0, 1024, 256);
    for (let i = 0; i < 900; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.08)'; g.fillRect(Math.random() * 1024, Math.random() * 256, 3, 3); }
    const vz = z => (z + HWD) / (2 * HWD) * 256;
    g.fillStyle = '#f2c230'; g.fillRect(0, vz(-0.12), 1024, 3); g.fillRect(0, vz(0.12) - 3, 1024, 3);
    g.fillStyle = '#f4f6f8'; for (let u = 0; u < 1024; u += 70) { g.fillRect(u, vz(-R.LANE) - 2, 40, 4); g.fillRect(u, vz(R.LANE) - 2, 40, 4); }
    g.fillRect(0, vz(-R.HW + 0.2) - 2, 1024, 4); g.fillRect(0, vz(R.HW - 0.2) - 2, 1024, 4);
    if (HL.stop) { const u = (HL.stop - X0) / (X1 - X0) * 1024; g.fillStyle = '#f4f6f8'; g.fillRect(u, vz(0.2), 0.45 / (X1 - X0) * 1024, vz(R.HW - 0.3) - vz(0.2)); }   // vạch dừng trên dốc
    const ht = new THREE.CanvasTexture(cv); ht.colorSpace = THREE.SRGBColorSpace; ht.anisotropy = 4; disposables.push(ht);
    const pos = [], uv = [], idx = [], wall = [], widx = [];
    for (let i = 0; i <= N; i++) { const x = X0 + (X1 - X0) * i / N, y = hillH(x) + 0.03; pos.push(x, y, -HWD, x, y, HWD); uv.push(i / N, 1, i / N, 0);
      wall.push(x, y, -HWD, x, 0, -HWD, x, y, HWD, x, 0, HWD);
      if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); const w = (i - 1) * 4; widx.push(w, w + 4, w + 1, w + 1, w + 4, w + 5, w + 2, w + 3, w + 6, w + 3, w + 7, w + 6); } }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hg.setIndex(idx);
    scene.add(new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ map: ht, side: THREE.DoubleSide })));
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wall, 3)); wg.setIndex(widx);
    scene.add(new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: 0x9a9488, side: THREE.DoubleSide })));
    sign('Dốc', X0 - 14, 7.6, 0, '#ffffff', '#c8102e');
  }
  const carG = new THREE.Group(); scene.add(carG); carG.rotation.order = 'YZX';
  const body = add(new THREE.BoxGeometry(4.4, 0.62, 1.75), 0xf4f6f8, 1.3, 0.62, 0, carG);
  const cabin = add(new THREE.BoxGeometry(2.3, 0.6, 1.6), 0xcfd6de, 0.9, 1.22, 0, carG);
  const hood = add(new THREE.BoxGeometry(1.4, 0.5, 1.62), 0xe3e7ec, 2.95, 0.68, 0, carG);

  /* ----- buồng lái + xe ngoài -----
     Mô hình Meshy xuất bằng tools/export-model.mjs thành models/<tên>.json + <tên>.jpg:
     dash = táp-lô (chỉ hiện ở góc buồng lái), car = vỏ xe ngoài (mọi góc nhìn; trong buồng lái chỉ thấy nắp ca-pô vì mặt quay vào trong bị ẩn).
     Vô lăng, trụ kính, gương dựng bằng hình khối. Chưa tải được mô hình thì dùng khối hộp thay thế. */
  const CK = { x: 1.6, y: 0.72, z: 0, s: 0.8 }, EYE = new THREE.Vector3(EX, EY, EZ);   // số đo do Grok gợi ý: mắt cao 1,15 m; vô lăng (+0,40; −0,22); gương trong (+0,48; +0,17); trần +0,22; mép kính −0,20
  const cabG = new THREE.Group(); carG.add(cabG);                                                                 // buồng lái: xe con giữ nguyên; xe tải, xe khách phóng to và đặt cao lên theo ghế tài xế
  const cockpit = new THREE.Group(); cockpit.visible = false; cabG.add(cockpit);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7d828c, 2.4)); const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(40, 80, 30); scene.add(sun);
  const trim = new THREE.MeshLambertMaterial({ color: 0x23262d }), trim2 = new THREE.MeshLambertMaterial({ color: 0x3a3f49 });
  const UPV = new THREE.Vector3(0, 1, 0);
  function bar(a, b, w, d, m, parent) { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), dir = vb.clone().sub(va), len = dir.length(); const o = new THREE.Mesh(new THREE.BoxGeometry(w, len, d), m || trim); o.position.copy(va).add(vb).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UPV, dir.normalize()); (parent || cockpit).add(o); return o; }
  const fabric = new THREE.MeshLambertMaterial({ color: 0x4a4f58 }); const shell0 = cockpit.children.length;
  [-1, 1].forEach(sd => {
    bar([2.16, 0.97, 0.8 * sd], [1.6, 1.38, 0.69 * sd], 0.075, 0.07);                                             // trụ A
    bar([1.6, 1.39, 0.7 * sd], [0.55, 1.42, 0.72 * sd], 0.06, 0.07);                                              // mép trên khung cửa
    bar([0.62, 0.95, 0.82 * sd], [0.58, 1.41, 0.74 * sd], 0.12, 0.06);                                            // trụ B
  });
  bar([1.6, 1.39, -0.7], [1.6, 1.39, 0.7], 0.07, 0.08);                                                           // mép trần trên kính lái
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 1.44), fabric); roof.position.set(1.04, 1.43, 0); cockpit.add(roof);   // trần nỉ
  const doorFallback = [-1, 1].map(sd => { const d = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.62, 0.08), trim); d.position.set(1.35, 0.66, 0.84 * sd); cockpit.add(d);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.12), trim2); sill.position.set(1.35, 0.97, 0.8 * sd); cockpit.add(sill); return [d, sill]; });   // tấm cửa + mép kính, thay bằng mô hình Meshy khi có
  const shellFallback = cockpit.children.slice(shell0); shellFallback.forEach(o => { o.visible = false; });   // khung cũ dạng hộp: bỏ, thay bằng cabFrame
  /* khung nội thất liền mạch, đo theo kính của xe Meshy: kính lái chân (x 2,32; cao 1,03) → đỉnh (x 1,74; cao 1,43);
     kính hông cao 1,00–1,37; trụ B ở x 0,50–0,62; trần cao 1,43 */
  const cabFrame = new THREE.Group(); cabG.add(cabFrame);
  /* số đo lấy từ vỏ xe ngoài (sedan Tripo, dài 4,44 m, cao 1,59 m): chân kính lái x 2,35 cao 1,09; mép trên kính lái x 1,72 cao 1,48; mép dưới kính hông 1,10.
     Mắt tài xế (1,20; 1,27; −0,37): nhìn thấy chân kính lái dưới đường chân trời 9°, mép trên kính 22° phía trên, trụ A bên trái rộng chừng 7° như xe thật. */
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x77736c, side: THREE.DoubleSide });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x9a968d, side: THREE.DoubleSide });
  const WS = { bx: 2.35, by: 1.09, tx: 1.72, ty: 1.48, hw: 0.8 };
  {                                                                                                               // tấm khung kính lái nghiêng, khoét lỗ kính
    const dx = WS.tx - WS.bx, dy = WS.ty - WS.by, L2 = Math.hypot(dx, dy), hw = WS.hw, pw = 0.06;              // pw: bề rộng trụ A
    const sh = new THREE.Shape(); sh.moveTo(-hw, -0.02); sh.lineTo(hw, -0.02); sh.lineTo(hw, L2 + 0.03); sh.lineTo(-hw, L2 + 0.03); sh.lineTo(-hw, -0.02);
    const hole = new THREE.Path(), r = 0.06, x0 = -hw + pw, x1 = hw - pw, y0 = 0.035, y1 = L2 - 0.045;
    hole.moveTo(x0 + r, y0); hole.lineTo(x1 - r, y0); hole.quadraticCurveTo(x1, y0, x1, y0 + r); hole.lineTo(x1 - 0.04, y1 - r); hole.quadraticCurveTo(x1 - 0.04, y1, x1 - 0.04 - r, y1);
    hole.lineTo(x0 + 0.04 + r, y1); hole.quadraticCurveTo(x0 + 0.04, y1, x0 + 0.04, y1 - r); hole.lineTo(x0, y0 + r); hole.quadraticCurveTo(x0, y0, x0 + r, y0); sh.holes.push(hole);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), frameMat);                                         // hệ toạ độ tấm: x = ngang xe, y = dọc theo dốc kính
    const ax = new THREE.Vector3(0, 0, 1), ay = new THREE.Vector3(dx, dy, 0).normalize(), az = new THREE.Vector3().crossVectors(ax, ay);
    m.matrixAutoUpdate = false; m.matrix.makeBasis(ax, ay, az).setPosition(WS.bx, WS.by, 0); cabFrame.add(m);
  }
  { const carpet = new THREE.MeshLambertMaterial({ color: 0x25272c });                                             // sàn xe và vách ngăn khoang máy (dưới táp-lô)
    const fl = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.02, 1.6), carpet); fl.position.set(1.0, 0.31, 0); cabFrame.add(fl);
    const fw = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 1.6), carpet); fw.position.set(WS.bx + 0.02, 0.6, 0); cabFrame.add(fw); }
  const sills = [], BELT = 1.10;                                                                                // mép dưới kính hông, ngang chân kính lái khi nhìn từ ghế lái
  const sidePanel = sd => {                                                                                       // tấm cửa + trụ A + trụ B một bên, khoét 2 lỗ kính
    const top = WS.ty - 0.06, px = y => WS.bx + (WS.tx - WS.bx) * (y - WS.by) / (WS.ty - WS.by) - 0.1;          // mép sau trụ A: song song kính lái, lùi 0,10 m
    const sh = new THREE.Shape(); sh.moveTo(-0.35, 0.4); sh.lineTo(WS.bx + 0.12, 0.4); sh.lineTo(WS.bx + 0.12, WS.by - 0.02); sh.lineTo(WS.tx - 0.02, WS.ty + 0.02); sh.lineTo(-0.35, WS.ty + 0.02); sh.lineTo(-0.35, 0.4);
    const fw = new THREE.Path(); fw.moveTo(0.66, BELT); fw.lineTo(px(BELT) - 0.03, BELT); fw.quadraticCurveTo(px(BELT), BELT, px(BELT + 0.03), BELT + 0.03); fw.lineTo(px(top - 0.03), top - 0.03); fw.quadraticCurveTo(px(top), top, px(top) - 0.05, top);
    fw.lineTo(0.72, top); fw.quadraticCurveTo(0.66, top, 0.66, top - 0.06); fw.lineTo(0.66, BELT); sh.holes.push(fw);
    const rw = new THREE.Path(); rw.moveTo(-0.1, BELT + 0.02); rw.lineTo(0.52, BELT + 0.02); rw.lineTo(0.52, top - 0.04); rw.quadraticCurveTo(0.52, top, 0.47, top); rw.lineTo(0.05, top); rw.quadraticCurveTo(-0.08, top - 0.01, -0.1, top - 0.12); rw.lineTo(-0.1, BELT + 0.02); sh.holes.push(rw);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 8), frameMat); m.position.z = 0.8 * sd; cabFrame.add(m);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.035, 0.07), frameMat); sills.push(sill); sill.position.set(1.15, BELT - 0.015, 0.78 * sd); cabFrame.add(sill);   // gờ mép kính, áp sát tấm cửa
  };
  sidePanel(-1); sidePanel(1);
  { const roof = new THREE.Mesh(new THREE.PlaneGeometry(WS.tx + 0.35, 1.6), roofMat); roof.rotation.x = Math.PI / 2; roof.position.set((WS.tx - 0.35) / 2, WS.ty + 0.015, 0); cabFrame.add(roof); }
  const dashFallback = bar([2.0, 0.9, -0.78], [2.0, 0.9, 0.78], 0.5, 0.2);                                       // táp-lô tạm khi chưa tải xong mô hình
  const swTilt = new THREE.Group(); swTilt.position.set(EX + 0.45, EY - 0.30, EZ);   /* vô lăng: trước mắt 0,45 m, dưới mắt 0,30 m, nghiêng 24°: mép trên vành nằm dưới tầm mắt 14° */ swTilt.rotation.set(0, -Math.PI / 2, -0.42, 'ZYX'); cockpit.add(swTilt);
  const swSpin = new THREE.Group(); swTilt.add(swSpin);
  const sw0 = swSpin.children.length; swSpin.add(new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.019, 10, 40), trim));
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.05, 20), trim2); hub.rotation.x = Math.PI / 2; swSpin.add(hub);
  [[-0.105, 0.012, 0.17, 0.034], [0.105, 0.012, 0.17, 0.034], [0, -0.105, 0.04, 0.17]].forEach(([x, y, w, h]) => { const sp = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.022), trim2); sp.position.set(x, y, -0.004); swSpin.add(sp); });
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.3, 12), trim); col.rotation.x = Math.PI / 2; col.position.z = -0.16; swTilt.add(col);

  /* ----- gương chiếu hậu: camera nhìn ra sau vẽ vào texture, gắn lên mặt gương (lật ngang như gương thật) ----- */
  const mirrors = [], ML = 1;                                                                                     // ML: lớp riêng của vỏ + mặt gương, camera gương không chụp lớp này
  cam.layers.enable(ML);
  carG.updateMatrixWorld(true);
  function rrect(w, h, r, slant) {                                                                                // khung bo góc; slant > 0 làm cạnh ngoài cao hơn (dáng gương bên)
    const sh = new THREE.Shape(), x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2, t = slant || 0;
    sh.moveTo(x0 + r, y0); sh.lineTo(x1 - r, y0); sh.quadraticCurveTo(x1, y0, x1, y0 + r); sh.lineTo(x1, y1 - r + t); sh.quadraticCurveTo(x1, y1 + t, x1 - r, y1 + t);
    sh.lineTo(x0 + r, y1); sh.quadraticCurveTo(x0, y1, x0, y1 - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0); return sh;
  }
  function rearFrame() {                                                                                          // khung kính hậu vẽ đè lên gương trong (cột C, mép trần, cốp)
    const c = document.createElement('canvas'); c.width = 512; c.height = 150; const x = c.getContext('2d');
    x.fillStyle = 'rgba(28,30,36,0.96)'; x.fillRect(0, 0, 512, 150);
    x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(70, 26); x.lineTo(442, 26); x.quadraticCurveTo(470, 28, 486, 112); x.lineTo(26, 112); x.quadraticCurveTo(42, 28, 70, 26); x.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; disposables.push(t); return t;
  }
  /* pos: tâm mặt kính; back: hướng gương nhìn ra sau; mount: điểm gắn chân gương vào xe (toạ độ xe) */
  function mirror(name, pos, w, h, back, fov, rw, rh, mount, opt = {}) {
    const C = new THREE.Vector3(...pos), B = new THREE.Vector3(...back).normalize(), toEye = EYE.clone().sub(C).normalize();
    const N = toEye.clone().add(B).normalize();                                                                   // pháp tuyến = phân giác (về mắt, ra sau) ⇒ tài xế nhìn thấy đúng phía sau
    const g = new THREE.Group(); g.position.copy(C); cabG.add(g); g.lookAt(cabG.localToWorld(C.clone().add(N)));
    const rt = new THREE.WebGLRenderTarget(rw, rh); rt.texture.colorSpace = THREE.SRGBColorSpace; disposables.push(rt);
    const r = Math.min(w, h) * (opt.round || 0.3), sl = opt.slant || 0;
    const geo = new THREE.ShapeGeometry(rrect(w, h, r, sl), 6); geo.computeBoundingBox(); const bb = geo.boundingBox, P = geo.attributes.position, uv = geo.attributes.uv;
    for (let k = 0; k < P.count; k++) uv.setXY(k, 1 - (P.getX(k) - bb.min.x) / (bb.max.x - bb.min.x), (P.getY(k) - bb.min.y) / (bb.max.y - bb.min.y));   // lật ngang như gương thật
    const glass = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false, color: 0xe8eef5 })); glass.position.z = 0.004; g.add(glass);
    if (opt.frame) { const fr = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: opt.frame, transparent: true, depthWrite: false })); fr.position.z = 0.006; g.add(fr); }
    const housing = new THREE.Mesh(new THREE.ExtrudeGeometry(rrect(w + 0.024, h + 0.024, r + 0.012, sl), { depth: opt.depth || 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2, curveSegments: 6 }), opt.mat || trim);
    housing.position.z = -(opt.depth || 0.07) - 0.014; g.add(housing);                                     // phần vát mép dày 0,012 m: lùi thêm để mặt trước vỏ nằm sau mặt kính                                                    // vỏ nằm hoàn toàn phía sau mặt kính
    const stemFrom = C.clone().sub(N.clone().multiplyScalar((opt.depth || 0.07) * 0.6));                          // chân gương mọc từ lưng vỏ, không đi qua mặt kính
    /* arms: các tay đỡ [lệch cao so với tâm gương, điểm gắn vào xe]; mặc định một chân ở giữa lưng vỏ.
       Tay đỡ mọc từ mép trên, mép dưới của lưng vỏ nên từ chỗ tài xế nhìn không vắt ngang qua mặt kính. */
    const stems = (opt.arms || [[0, mount]]).map(([dy, mt]) => bar(stemFrom.clone().add(new THREE.Vector3(0, dy, 0)).toArray(), mt, opt.stemW || 0.035, opt.stemD || 0.05, opt.baseMat || opt.mat || trim, cabG));
    let foot = null;
    if (opt.foot) { foot = new THREE.Mesh(new THREE.BoxGeometry(...opt.foot), opt.baseMat || opt.mat || trim); foot.position.set(...mount); cabG.add(foot); foot.layers.set(ML); }
    [glass, housing, ...stems].forEach(o => o.layers.set(ML)); g.children.forEach(o => o.layers.set(ML));
    const cam2 = new THREE.PerspectiveCamera(fov, rw / rh, 0.3, 240); cam2.position.copy(C); cabG.add(cam2); cam2.lookAt(cabG.localToWorld(C.clone().add(B)));
    const m = { name, g, rt, glass, cam: cam2, wing: !!opt.wing, B, w, h, parts: [housing, ...stems].concat(foot ? [foot] : []) }; mirrors.push(m); return m;
  }
  const mirMat = new THREE.MeshLambertMaterial({ color: 0x17191e }), bodyMat = new THREE.MeshLambertMaterial({ color: 0xe9ecf0 });
  if (!VP) {
  mirror('trong', [1.73, 1.42, 0.03], 0.25, 0.072, [-1, -0.02, 0], 24, 448, 128, [1.76, 1.485, 0.03], { round: 0.42, depth: 0.035, stemW: 0.025, stemD: 0.025, frame: rearFrame(), foot: [0.07, 0.015, 0.05], mat: mirMat });
  mirror('trái', [2.0, 1.15, -1.02], 0.19, 0.115, [-1, -0.04, -0.1], 30, 256, 180, [2.1, 1.12, -0.86], { round: 0.38, slant: 0.025, wing: true, depth: 0.09, stemW: 0.05, stemD: 0.07, foot: [0.12, 0.07, 0.04], mat: mirMat });
  mirror('phải', [2.0, 1.15, 1.02], 0.19, 0.115, [-1, -0.04, 0.1], 30, 256, 180, [2.1, 1.12, 0.86], { round: 0.38, slant: 0.025, wing: true, depth: 0.09, stemW: 0.05, stemD: 0.07, foot: [0.12, 0.07, 0.04], mat: mirMat });
  } else {
    const fr = WB + FOH, hw = VP.wid / 2, bus = VP.kind === 'bus';
    [-1, 1].forEach(sd => {
      const name = sd < 0 ? 'trái' : 'phải';
      /* xe khách: gương tai thỏ treo trước góc kính lái, đủ xa về phía trước để trụ A không che; tay đỡ mọc từ đỉnh vỏ vươn lên mép trần */
      if (bus) mirror(name, [fr + 0.6, EY + 0.1, sd * (hw - 0.02)], 0.25, 0.38, [-1, -0.1, sd * 0.09], 32, 192, 300, null, { round: 0.2, wing: true, depth: 0.08, stemW: 0.035, stemD: 0.035, mat: mirMat, arms: [[0.17, [fr + 0.02, EY + 0.78, sd * (hw - 0.3)]]] });   // gương tai thỏ
      /* gương xe tải, xe khách đặt cao hơn mắt tài xế: chúc xuống (thành phần y của hướng nhìn sau) để thấy mặt đường và hông xe phía sau, không chỉ thấy trời */
      /* xe tải, đầu kéo: gương đứng ngoài cửa sổ hông, ngang tầm mắt, sau trụ A nên tài xế nhìn qua kính cửa */
      else mirror(name, [fr - 0.38, EY + 0.02, sd * (hw + 0.3)], 0.2, 0.38, [-1, -0.07, sd * 0.07], 32, 192, 360, null, { round: 0.2, wing: true, depth: 0.07, stemW: 0.028, stemD: 0.028, mat: mirMat,
        arms: [[0.16, [fr - 0.13, EY + 0.2, sd * (hw - 0.04)]], [-0.16, [fr - 0.13, EY - 0.14, sd * (hw - 0.04)]]] });   // hai tay đỡ chạy chéo từ lưng gương về trụ A (ngang tầm mắt, ngoài cửa sổ hông)
    });
  }
  let mirrorTurn = 0; const extMirs = [];
  function drawMirrors() {                                                                                         // mỗi khung hình cập nhật 1 gương cho nhẹ máy
    const m = mirrors[mirrorTurn++ % mirrors.length];
    const keep = [cockpit.visible, body.visible, cabin.visible, hood.visible, extOut && extOut.visible, extIn && extIn.visible, cabFrame.visible];
    cabFrame.visible = false; if (extIn) extIn.visible = false;
    cockpit.visible = false;                                                                                       // gương không thấy nội thất phía trước
    if (m.wing) { if (extOut) extOut.visible = true; else { body.visible = true; cabin.visible = true; } hood.visible = false; }   // gương bên thấy hông xe mình
    else { body.visible = cabin.visible = hood.visible = false; if (extOut) extOut.visible = false; }               // gương trong nhìn xuyên kính hậu
    if (hv) hv.visible = m.wing; const hk = hcab && hcab.visible; if (hcab) hcab.visible = false;
    extMirs.forEach(o => { o.visible = false; });                                                                  // gương của mô hình vỏ xe nằm sát camera gương: không vẽ vào ảnh phản chiếu
    renderer.setRenderTarget(m.rt); renderer.render(scene, m.cam); renderer.setRenderTarget(null);
    extMirs.forEach(o => { o.visible = true; });
    if (hv) hv.visible = false; if (hcab) hcab.visible = hk;
    [cockpit.visible, body.visible, cabin.visible, hood.visible] = keep; if (extOut) { extOut.visible = keep[4]; extIn.visible = keep[5]; } cabFrame.visible = keep[6];
  }

  /* ----- vuốt để quay đầu nhìn trái/phải, chạm đúp để nhìn thẳng -----
     Góc nhìn sau xe (1) và ngoài xe (3): vuốt ngang để xoay máy quay quanh xe (góc tính theo hướng xe nên xe rẽ thì máy quay rẽ theo),
     vuốt dọc để nâng/hạ máy quay (nâng hết cỡ là nhìn gần thẳng từ trên xuống, dễ căn bánh xe với vạch); chạm đúp để về vị trí ban đầu. */
  const look = { yaw: 0, pitch: 0, ty: 0, tp: 0, drag: null, lastTap: 0, touched: false };
  glc.style.touchAction = 'none';
  const lookDown = e => { if (viewMode === 2) return; look.touched = true; look.drag = { x: e.clientX, y: e.clientY, yaw: look.ty, pitch: look.tp, moved: 0 }; try { glc.setPointerCapture(e.pointerId); } catch (_) { } };
  const lookMove = e => { const d = look.drag; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.moved = Math.max(d.moved, Math.abs(dx) + Math.abs(dy));
    if (viewMode === 3) { look.ty = d.yaw - dx * 0.008; look.tp = Math.max(-0.2, Math.min(1.6, d.pitch + dy * 0.004)); return; }
    if (viewMode === 1) { look.ty = d.yaw - dx * 0.008; look.tp = Math.max(-0.5, Math.min(1, d.pitch + dy * 0.004)); return; }
    look.ty = Math.max(-1.4, Math.min(1.4, d.yaw - dx * 0.0062)); look.tp = Math.max(-0.4, Math.min(0.3, d.pitch + dy * 0.004)); };
  const lookUp = () => { const d = look.drag; look.drag = null; if (!d || d.moved > 8) return; const now = performance.now(); if (now - look.lastTap < 320) { look.ty = viewMode === 0 ? 0 : Math.round(look.ty / (2 * Math.PI)) * 2 * Math.PI; look.tp = 0; look.lastTap = 0; } else look.lastTap = now; };
  glc.addEventListener('pointerdown', lookDown); glc.addEventListener('pointermove', lookMove); glc.addEventListener('pointerup', lookUp); glc.addEventListener('pointercancel', lookUp);

  /* ----- nạp mô hình Meshy ----- */
  const b64 = (str, T) => { const bin = atob(str), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
  const loadModel = name => fetch(new URL('../models/' + name + '.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(m => {
    const q = b64(m.pos, Int16Array), pos = new Float32Array(q.length); for (let i = 0; i < q.length; i++) pos[i] = q[i] / 32767 * m.ext[i % 3] + m.ctr[i % 3];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(b64(m.nrm, Int8Array), 3, true)); geo.setAttribute('uv', new THREE.BufferAttribute(b64(m.uv, Uint16Array), 2, true)); geo.setIndex(new THREE.BufferAttribute(b64(m.idx, m.idx32 ? Uint32Array : Uint16Array), 1));
    return new Promise((ok, bad) => { const map = new THREE.TextureLoader().load(new URL('../models/' + m.tex, import.meta.url).href, () => ok(map), undefined, bad); }).then(map => {
    map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; disposables.push(map);
    let ggeo = null; if (m.gidx) { const gi = b64(m.gidx, m.idx32 ? Uint32Array : Uint16Array); if (gi.length) { ggeo = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach(k => ggeo.setAttribute(k, geo.getAttribute(k))); ggeo.setIndex(new THREE.BufferAttribute(gi, 1)); } }
    let igeo = null; if (m.iidx) { igeo = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach(k => igeo.setAttribute(k, geo.getAttribute(k))); igeo.setIndex(new THREE.BufferAttribute(b64(m.iidx, m.idx32 ? Uint32Array : Uint16Array), 1)); }
    return { geo, ggeo, igeo, map, fit: m.fit || null };
  }); });
  /* táp-lô ô tô con dựng bằng Tripo AI từ ảnh mẫu Grok: cụm đồng hồ sau vô lăng (bên trái), màn hình và cửa gió ở giữa, hộc đồ bên phải, hai màu đen – be.
     Mô hình gốc: rộng theo x (−0,489…0,489), mặt hướng tài xế +z, mép trước −0,208, mặt trên cao 0,28, ụ đồng hồ quanh x −0,22 cao 0,33.
     Phóng đều 1,58/0,978 (bề ngang lòng xe 1,58 m); mép trước chui dưới chân kính lái, mặt trên thấp hơn chân kính 3 cm, ụ đồng hồ thẳng trước mặt tài xế. */
  let carCabOn = false, dashMesh = null;
  if (!VP) loadModel('dashB').then(({ geo, map }) => {
    if (!root.isConnected) return;
    const P0 = geo.getAttribute('position'), N0 = geo.getAttribute('normal'), n = P0.count, k = 1.58 / 0.978, topM = 0.28, frontM = -0.208, xc = -0.22;
    let y0 = 1e9; for (let i = 0; i < n; i++) y0 = Math.min(y0, P0.getY(i));
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = WS.bx + 0.03 - (P0.getZ(i) - frontM) * k; pos[i * 3 + 1] = WS.by - 0.03 + (P0.getY(i) - y0 - topM) * k; pos[i * 3 + 2] = EZ + (P0.getX(i) - xc) * k;
      nrm[i * 3] = -N0.getZ(i); nrm[i * 3 + 1] = N0.getY(i); nrm[i * 3 + 2] = N0.getX(i);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(geo.getIndex());
    const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); disposables.push(g, mat);
    dashMesh = new THREE.Mesh(g, mat); cockpit.add(dashMesh); dashFallback.visible = false;
  }).catch(() => { });
  /* vô lăng ba chấu dựng bằng Tripo AI (ảnh mẫu Grok): mặt hướng +z (về phía tài xế trong swSpin), đường kính 0,37 m */
  if (!VP) loadModel('wheelB').then(({ geo, map }) => {
    if (!root.isConnected) return;
    geo.computeBoundingBox(); const bb = geo.boundingBox, sc = 0.37 / (bb.max.x - bb.min.x);
    const w = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map })); w.scale.setScalar(sc); w.position.set(-(bb.min.x + bb.max.x) / 2 * sc, -(bb.min.y + bb.max.y) / 2 * sc, 0.01);
    swSpin.children.slice(sw0).forEach(o => { o.visible = false; }); swSpin.add(w);
  }).catch(() => { });
  /* tấm cửa Meshy (cửa trái nhìn từ trong): đầu cửa −x, mặt trong −z trong mô hình gốc.
     Quay 180° rồi co giãn để: mép kính cao 1,00 m, đỉnh khung kính 1,39 m, đuôi cửa ở trụ B (x 0,62), mép ngoài sát vỏ (z ±0,80).
     Cửa phải là bản đối xứng. */
  /* tấm cửa trước trong xe (hai bên): đế nhựa tối, gờ mép kính bọc mềm, ô nỉ, tay vịn, tay nắm mạ, loa, hộc cửa.
     Mặt trong cửa nằm ở z ±0,79; cửa chạy từ trụ B (x 0,62) tới chân táp-lô (x 2,25), cao từ sàn 0,38 tới mép kính 1,00. */
  const door0 = cabFrame.children.length;
  {
    const mP = new THREE.MeshLambertMaterial({ color: 0x2b2e35 }), mT = new THREE.MeshLambertMaterial({ color: 0x1c1e23 }),
      mF = new THREE.MeshLambertMaterial({ color: 0x575c66 }), mC = new THREE.MeshLambertMaterial({ color: 0x8e949d }), mS = new THREE.MeshLambertMaterial({ color: 0x121317 });
    const boxAt = (x0, x1, y0, y1, zIn, depth, m, sd) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, depth), m); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, sd * (0.8 - zIn - depth / 2)); cabFrame.add(o); return o; };
    [-1, 1].forEach(sd => {
      const sh = new THREE.Shape(); sh.moveTo(0.62, 0.38); sh.lineTo(2.05, 0.38); sh.quadraticCurveTo(2.25, 0.5, 2.25, 0.8); sh.lineTo(2.25, BELT); sh.lineTo(0.62, BELT); sh.lineTo(0.62, 0.38);
      const base = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false, curveSegments: 6 }), mP);
      base.position.z = sd * 0.785 - (sd > 0 ? 0.03 : 0); cabFrame.add(base);                                   // đế cửa
      const belt = boxAt(0.62, 2.2, BELT - 0.045, BELT + 0.005, 0.015, 0.075, mT, sd);                                          // gờ mép kính
      belt.geometry.translate(0, 0, 0);
      boxAt(0.75, 1.95, 0.74, 0.92, 0.03, 0.02, mF, sd);                                                           // ô nỉ
      boxAt(0.72, 1.5, 0.64, 0.71, 0.04, 0.085, mT, sd);                                                           // tay vịn
      boxAt(1.0, 1.42, 0.71, 0.725, 0.07, 0.04, mS, sd);                                                           // cụm nút kính
      boxAt(1.64, 1.73, 0.855, 0.875, 0.05, 0.015, mC, sd);                                                           // tay nắm mở cửa
      boxAt(0.9, 1.75, 0.42, 0.55, 0.04, 0.06, mT, sd);                                                            // hộc cửa
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.012, 24), mS); sp.rotation.x = Math.PI / 2; sp.position.set(1.9, 0.56, sd * 0.745); cabFrame.add(sp);   // loa
      const tri = new THREE.Shape(); tri.moveTo(1.96, BELT); tri.lineTo(2.14, BELT); tri.lineTo(1.98, BELT + 0.15); tri.lineTo(1.96, BELT);          // tam giác nhựa đen ở góc kính, chân gương bên ngoài
      const tm = new THREE.Mesh(new THREE.ShapeGeometry(tri), new THREE.MeshLambertMaterial({ color: 0x15171b, side: THREE.DoubleSide })); tm.position.z = sd * 0.79; cabFrame.add(tm);
    });
    sills.forEach(o => { o.visible = false; });
  }
  const doorParts = cabFrame.children.slice(door0);
  /* ghế Meshy (mặt trước +z): xoay 90° cho hướng về đầu xe; cao 1,1 m từ sàn 0,30 m, rộng 0,6 m, sâu 0,85 m. Ghế lái và ghế phụ. */
  if (!VP) loadModel('seat').then(({ geo, map }) => {
    if (!root.isConnected) return;
    const mat = new THREE.MeshLambertMaterial({ map });
    [-0.38, 0.38].forEach(z => { const st = new THREE.Mesh(geo, mat); st.rotation.y = Math.PI / 2; st.scale.set(0.6, 0.58, 0.5); st.position.set(1.02, 0.85, z); carG.add(st); });
  }).catch(() => { });
  /* nội thất xe con dựng bằng Tripo AI từ ảnh mẫu Grok (một khối: táp-lô, cụm đồng hồ, bảng điều khiển giữa, hai tấm cửa đóng).
     Mô hình gốc: phía trước -z, bên phải +x, sàn y = 0; kính lái để trống, trụ A và mép trần của mô hình bị bỏ (dùng khung kính dựng sẵn khớp với vỏ xe ngoài),
     gương của mô hình cũng bỏ (dùng gương phản chiếu thật). Căn dọc hai đoạn: chân kính lái (z −0,33) → x 2,32, đầu trụ lái (z 0,06) → x 1,62 (chỗ vô lăng),
     mép sau cửa (z 0,324) → trụ B x 0,62; cao: sàn 0,30 m, hệ số 1,75; ngang: thành cửa (±0,47) → ±0,80. */
  if (!VP) loadModel('cabB').then(({ geo, map }) => {
    if (!root.isConnected) return;
    const P0 = geo.getAttribute('position'), N0 = geo.getAttribute('normal'), n = P0.count, ky = 1.75, kz = 0.8 / 0.47, k1 = (2.32 - 1.62) / 0.39, k2 = (1.62 - 0.62) / 0.264;
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = P0.getX(i), y = P0.getY(i), z = P0.getZ(i), kx = z <= 0.06 ? k1 : k2;
      pos[i * 3] = 1.62 - (z - 0.06) * kx; pos[i * 3 + 1] = 0.3 + y * ky; pos[i * 3 + 2] = x * kz;
      const a = -N0.getZ(i) / kx, b = N0.getY(i) / ky, c = N0.getX(i) / kz, l = Math.hypot(a, b, c) || 1; nrm[i * 3] = a / l; nrm[i * 3 + 1] = b / l; nrm[i * 3 + 2] = c / l;
    }
    const I = geo.getIndex().array, keep = [];
    for (let t = 0; t < I.length; t += 3) {
      let drop = false;
      for (let k = 0; k < 3; k++) { const x = P0.getX(I[t + k]), y = P0.getY(I[t + k]);
        if (y > 0.455 || (Math.abs(x) > 0.395 && y > 0.38 && P0.getZ(I[t + k]) < 0.04)) drop = true; }
      { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += Math.abs(P0.getX(I[t + k])); y += P0.getY(I[t + k]); z += P0.getZ(I[t + k]); } if (z / 3 < 0.035 && x / 3 < 0.4 && y / 3 > 0.06) drop = true; }   // táp-lô của mô hình này: bỏ, dùng táp-lô dashB                                    // trên mặt táp-lô: trụ A, mép trần; gương của mô hình
      if (!drop) keep.push(I[t], I[t + 1], I[t + 2]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(keep);
    const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); disposables.push(g, mat);
    carCabOn = true; doorParts.forEach(o => { o.visible = false; });
    cockpit.add(new THREE.Mesh(g, mat));
  }).catch(() => { });
  let extCar = null, extOut = null, extIn = null;
  /* xe Meshy nguyên khối: một vỏ dùng cho cả ngoài lẫn trong.
     - mặt ngoài (FrontSide, có màu) cho góc nhìn ngoài xe, nắp ca-pô và gương thấy qua kính;
     - mặt trong của chính vỏ đó (BackSide, màu nỉ xám) thành trụ kính, trần, cửa khi ngồi trong xe;
     - kính (gidx) chỉ vẽ từ bên ngoài, từ trong nhìn xuyên ra được. */
  if (!VP) loadModel('car').then(({ geo, ggeo, igeo, map, fit }) => {
    if (!root.isConnected) return;
    const f = Object.assign({ rotY: 0, len: 4.44, cx: 1.3, y0: 0 }, fit || {});
    const place = g => { g.rotateY(f.rotY); };
    place(geo); geo.computeBoundingBox(); const bb = geo.boundingBox.clone(), k = f.len / (bb.max.x - bb.min.x);
    const fitG = g => { if (g !== geo) place(g); g.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2); g.scale(k, k, k); g.translate(f.cx, f.y0, 0); };
    fitG(geo);
    if (ggeo) { ggeo = ggeo.clone(); ggeo.setAttribute('position', geo.getAttribute('position')); ggeo.setAttribute('normal', geo.getAttribute('normal')); }   // dùng chung đỉnh đã căn
    extCar = new THREE.Group(); carG.add(extCar);
    extOut = new THREE.Group(); extIn = new THREE.Group(); extCar.add(extOut, extIn);
    const paint = new THREE.MeshLambertMaterial({ map });
    {                                                                                                             // toàn bộ xe: chỉ dùng khi nhìn từ ngoài; tách riêng hai gương chiếu hậu của mô hình
      const P = geo.getAttribute('position'), I = geo.getIndex().array, a = [], b = [];
      for (let t = 0; t < I.length; t += 3) { let y = 0, z = 0; for (let k = 0; k < 3; k++) { y += P.getY(I[t + k]); z += Math.abs(P.getZ(I[t + k])); } (z / 3 > 0.96 && y / 3 > 0.8 ? b : a).push(I[t], I[t + 1], I[t + 2]); }
      const sub = idx => { const g = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach(k => g.setAttribute(k, geo.getAttribute(k))); g.setIndex(idx); disposables.push(g); return g; };
      extOut.add(new THREE.Mesh(sub(a), paint)); const mm = new THREE.Mesh(sub(b), paint); extOut.add(mm); extMirs.push(mm);
    }
    extOut.add(new THREE.Mesh(igeo || geo, new THREE.MeshLambertMaterial({ color: 0x2c2f35, side: THREE.BackSide })));   // lòng xe tối khi nhìn qua kính từ ngoài
    if (ggeo) extOut.add(new THREE.Mesh(ggeo, new THREE.MeshLambertMaterial({ map, color: 0x9fb3c8, transparent: true, opacity: 0.55, depthWrite: false })));
    {                                                                                                             // từ trong xe chỉ thấy: mũi xe (trước chân kính lái) và hai gương
      const P = geo.getAttribute('position'), I = geo.getIndex().array, keep = [];
      for (let t = 0; t < I.length; t += 3) {
        let x = 0, y = 0, z = 0; for (let k2 = 0; k2 < 3; k2++) { x += P.getX(I[t + k2]); y += P.getY(I[t + k2]); z += P.getZ(I[t + k2]); } x /= 3; y /= 3; z /= 3;
        const nose = x > 2.34 && y < 1.13;
        if (nose) keep.push(I[t], I[t + 1], I[t + 2]);
      }
      const hg = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach(k2 => hg.setAttribute(k2, geo.getAttribute(k2))); hg.setIndex(keep);
      extIn.add(new THREE.Mesh(hg, paint));
    }
    body.visible = cabin.visible = hood.visible = false; wheelBoxes.forEach(w => { w.visible = false; }); shellFallback.forEach(o => { o.visible = false; });
    if (road) road.useCarModel(geo, map);
  }).catch(() => { });
  /* ----- buồng lái riêng của xe tải (cabin đầu bằng) và xe khách: táp-lô phẳng, vô lăng lớn đặt nghiêng, kính lái rộng, đồng hồ có kim ----- */
  let hcab = null, hSpin = null, hNeedle = null;
  function gaugeTex(bus) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#0b0d11'; x.fillRect(0, 0, 512, 256);
    const dial = (cx, label, max, step, red) => {
      x.strokeStyle = '#2b3240'; x.lineWidth = 6; x.beginPath(); x.arc(cx, 128, 104, 0, 7); x.stroke();
      for (let v = 0; v <= max; v += step / 2) { const a = Math.PI * 0.75 + v / max * Math.PI * 1.5, big = v % step === 0, r0 = big ? 80 : 88;
        x.strokeStyle = red && v >= red ? '#ef4444' : '#e5e7eb'; x.lineWidth = big ? 4 : 2; x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, 128 + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * 98, 128 + Math.sin(a) * 98); x.stroke();
        if (big) { x.fillStyle = '#e5e7eb'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(red ? v / 1000 : v), cx + Math.cos(a) * 62, 128 + Math.sin(a) * 62); } }
      x.fillStyle = '#9ca3af'; x.font = '16px sans-serif'; x.fillText(label, cx, 196);
    };
    dial(128, 'km/h', 100, 20, 0); dial(384, 'x1000 v/ph', 4000, 1000, 3000);
    x.fillStyle = bus ? '#f59e0b' : '#22c55e'; x.fillRect(236, 30, 40, 10); x.fillStyle = '#3b82f6'; x.fillRect(236, 216, 40, 10);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; disposables.push(t); return t;
  }
  function buildHeavyCab() {
    const bus = VP.kind === 'bus', fr = WB + FOH, hw = VP.wid / 2, E = new THREE.Vector3(EX, EY, EZ);
    const C = bus ? { dash: 0x3a3f47, panel: 0x4b515b, roof: 0xd6d9de, wall: 0xb9bec6, floor: 0x2b2f36, seat: 0x1e40af } : { dash: 0x272b31, panel: 0x363b44, roof: 0x6b7280, wall: 0x4b5563, floor: 0x1f2329, seat: 0x374151 };
    const lm = c => new THREE.MeshLambertMaterial({ color: c }), M = { dash: lm(C.dash), panel: lm(C.panel), roof: lm(C.roof), wall: lm(C.wall), floor: lm(C.floor), seat: lm(C.seat), pillar: lm(0x1c1f24), rail: lm(0xf2b705), glassFrame: lm(0x111318) };
    hcab = new THREE.Group(); hcab.visible = false; carG.add(hcab);
    const box = (w, h, d, m, x, y, z, rz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); if (rz) o.rotation.z = rz; hcab.add(o); return o; };
    const bar2 = (a, b, r, m) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va); const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 10), m); o.position.copy(va).add(vb).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); hcab.add(o); return o; };
    const floorY = EY - (bus ? 1.3 : 1.2), roofY = EY + (bus ? 0.72 : 0.55), dashTop = EY - (bus ? 0.36 : 0.6), back = bus ? fr - 9 : fr - 1.8;
    const winBot = bus ? EY - 1.0 : dashTop;                                                                      // mép dưới kính lái
    // sàn, trần, kính lái (khung), trụ A, thanh ngang
    box(fr - back, 0.04, VP.wid - 0.1, M.floor, (fr + back) / 2, floorY, 0);
    box(fr - back, 0.04, VP.wid - 0.1, M.roof, (fr + back) / 2, roofY + 0.02, 0);
    const keepBox = hcab.children.slice();                                                                        // sàn, trần: giữ lại khi đã có cabin liền khối
    box(bus ? 0.22 : 0.12, bus ? 0.22 : 0.12, VP.wid - 0.1, M.pillar, fr - (bus ? 0.14 : 0.1), roofY - (bus ? 0.1 : 0.05), 0);   // mép trên kính lái
    [-1, 1].forEach(sd => { bar2([fr - 0.06, winBot, sd * (hw - 0.07)], [fr - (bus ? 0.12 : 0.24), roofY, sd * (hw - 0.09)], 0.045, M.pillar); });
    if (bus) bar2([fr - 0.06, winBot, 0.45], [fr - 0.1, roofY, 0.45], 0.025, M.glassFrame);                         // nẹp giữa kính lái xe khách
    // táp-lô
    const iDash0 = hcab.children.length;
    const dashD = bus ? 0.75 : 0.62;
    box(dashD, dashTop - floorY, VP.wid - 0.14, M.dash, fr - 0.06 - dashD / 2, (dashTop + floorY) / 2, 0);
    if (bus) box(0.55, 0.18, VP.wid - 0.14, M.panel, fr - 0.36, winBot + 0.02, 0);
    const hoodX = EX + 0.6;                                                                                       // ụ đồng hồ trước mặt tài xế
    box(0.32, 0.17, 0.62, M.dash, hoodX + 0.08, dashTop + 0.08, EZ);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshBasicMaterial({ map: gaugeTex(bus) }));
    const fg = new THREE.Group(); fg.position.set(hoodX - 0.075, dashTop + 0.04, EZ); hcab.add(fg); fg.lookAt(E.clone().add(new THREE.Vector3(0, -0.15, 0))); fg.add(face);
    hNeedle = [-0.125, 0.125].map(x => { const n = new THREE.Group(); n.position.set(x, 0, 0.004); const m = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.006), new THREE.MeshBasicMaterial({ color: 0xff4d2e })); m.position.x = 0.042; n.add(m); fg.add(n); return n; });
    box(0.03, 0.18, 0.36, M.panel, fr - dashD + 0.02, dashTop - 0.12, EZ + 0.62);                                 // cụm điều hoà, radio
    for (let i = 0; i < 6; i++) box(0.01, 0.025, 0.05, lm(i % 3 ? 0x64748b : 0x22c55e), fr - dashD + 0.003, dashTop - 0.06 - Math.floor(i / 3) * 0.06, EZ + 0.52 + (i % 3) * 0.1);
    const procDash = hcab.children.slice(iDash0);
    // vô lăng lớn, gần nằm ngang (xe tải nghiêng khoảng 35°, xe khách khoảng 30° so với mặt phẳng ngang)
    const tilt = (bus ? 30 : 36) * Math.PI / 180, P = new THREE.Vector3(EX + (bus ? 0.45 : 0.42), EY - (bus ? 0.6 : 0.46), EZ), N = new THREE.Vector3(-Math.sin(tilt), Math.cos(tilt), 0);
    const sw = new THREE.Group(); sw.position.copy(P); hcab.add(sw); sw.lookAt(P.clone().add(N)); hSpin = new THREE.Group(); sw.add(hSpin);
    const R = bus ? 0.25 : 0.235;
    hSpin.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.024, 10, 40), lm(0x15171b)));
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.05, 20), lm(0x23262c)); hub.rotation.x = Math.PI / 2; hSpin.add(hub);
    [0, 2.2, 4.1].forEach(a => { const sp = new THREE.Mesh(new THREE.BoxGeometry(R - 0.06, 0.03, 0.02), lm(0x2a2e35)); sp.position.set(Math.cos(a) * (R / 2 + 0.03), Math.sin(a) * (R / 2 + 0.03), 0); sp.rotation.z = a; hSpin.add(sp); });
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 10), lm(0xd1d5db)); knob.rotation.x = Math.PI / 2; knob.position.set(R * 0.7, -R * 0.7, 0.04); if (!bus) hSpin.add(knob);   // núm trợ lái
    bar2(P.toArray(), [P.x + 0.32, P.y - 0.32, P.z], 0.045, M.pillar);                                             // trụ lái
    // cửa, kính bên: thành cửa thấp để nhìn rộng
    const belt = bus ? EY - 0.4 : EY - 0.42, doorX0 = bus ? fr - 1.6 : fr - 1.5; let procSeats0 = [];
    box(fr - 0.1 - doorX0, belt - floorY, 0.05, M.wall, (fr - 0.1 + doorX0) / 2, (belt + floorY) / 2, -(hw - 0.04));
    if (!bus) box(fr - 0.1 - doorX0, belt - floorY, 0.05, M.wall, (fr - 0.1 + doorX0) / 2, (belt + floorY) / 2, hw - 0.04);
    [-1, 1].forEach(sd => { box(0.06, roofY - belt, 0.06, M.pillar, doorX0, (roofY + belt) / 2, sd * (hw - 0.05)); if (!bus || sd < 0) box(fr - doorX0, 0.04, 0.05, M.pillar, (fr + doorX0) / 2, belt, sd * (hw - 0.04)); });   // xe khách: bên phải là cửa lên xuống, không có nẹp ngang
    if (bus) [-1, 1].forEach(sd => box(fr - back, 0.14, 0.06, M.pillar, (fr + back) / 2, roofY - 0.07, sd * (hw - 0.05)));   // ray mép trên cửa sổ hông
    if (bus) box(0.06, roofY - belt, 0.06, M.pillar, EX - 0.1, (roofY + belt) / 2, -(hw - 0.05));                  // nẹp giữa kính trượt bên tài xế
    if (bus) {                                                                                                    // bệ công tắc bên trái tài xế (dưới cửa sổ), như xe khách thật
      box(fr - 0.25 - (EX - 0.45), 0.05, 0.3, M.dash, (fr - 0.25 + EX - 0.45) / 2, belt - 0.2, -(hw - 0.2));
      box(fr - 0.25 - (EX - 0.45), belt - 0.22 - floorY, 0.28, M.panel, (fr - 0.25 + EX - 0.45) / 2, (belt - 0.22 + floorY) / 2, -(hw - 0.19));
      for (let i = 0; i < 5; i++) box(0.05, 0.012, 0.035, lm(i === 1 ? 0xf59e0b : i === 3 ? 0x22c55e : 0x1f2937), EX + 0.05 + i * 0.11, belt - 0.17, -(hw - 0.2));
      const hb = bar2([EX + 0.02, belt - 0.17, -(hw - 0.3)], [EX - 0.06, belt - 0.02, -(hw - 0.3)], 0.014, M.pillar); void hb;   // cần phanh tay hơi
    }
    if (!bus) box(0.16, 0.08, 0.04, M.panel, fr - 0.6, belt - 0.12, -(hw - 0.08));                                          // tay nắm cửa
    box(0.045, 0.22, 0.55, bus ? M.dash : M.roof, fr - (bus ? 0.4 : 0.32), roofY - (bus ? 0.3 : 0.13), EZ, 0.25);                                            // tấm che nắng
    if (bus) {
      const dx0 = fr - 1.35, dx1 = fr - 0.3;                                                                       // cửa lên xuống bên phải: kính đến sát sàn
      [dx0, (dx0 + dx1) / 2, dx1].forEach(x => box(0.05, roofY - floorY, 0.05, M.glassFrame, x, (roofY + floorY) / 2, hw - 0.05));
      box(dx1 - dx0, 0.04, 0.05, M.glassFrame, (dx0 + dx1) / 2, floorY + 0.5, hw - 0.05);
      bar2([dx0 - 0.15, floorY, hw - 0.35], [dx0 - 0.15, roofY, hw - 0.35], 0.022, M.rail); bar2([EX - 0.5, roofY - 0.25, -0.2], [back + 1, roofY - 0.25, -0.2], 0.018, M.rail); bar2([EX - 0.5, roofY - 0.25, 0.4], [back + 1, roofY - 0.25, 0.4], 0.018, M.rail);
      const iS0 = hcab.children.length;
      for (let x = fr - 2.2; x > back + 0.8; x -= 0.85) [-1, 1].forEach(sd => { box(0.45, 0.12, 0.85, M.seat, x, floorY + 0.45, sd * (hw - 0.55)); box(0.1, 0.6, 0.85, M.seat, x - 0.25, floorY + 0.75, sd * (hw - 0.55)); });
      procSeats0 = hcab.children.slice(iS0);
      box(0.06, roofY - floorY, VP.wid - 0.1, M.wall, back, (roofY + floorY) / 2, 0);
      box(0.02, 0.9, VP.wid * 0.7, lm(0x0f172a), back + 0.04, EY - 0.1, 0);                                       // kính sau
      for (let x = fr - 2.2; x > back + 0.6; x -= 1.4) [-1, 1].forEach(sd => box(0.06, roofY - belt - 0.15, 0.05, M.pillar, x, (roofY + belt) / 2, sd * (hw - 0.04)));
      box(fr - 1.6 - back, belt - floorY, 0.05, M.wall, (fr - 1.6 + back) / 2, (belt + floorY) / 2, -(hw - 0.04)); box(dx0 - back, belt - floorY, 0.05, M.wall, (dx0 + back) / 2, (belt + floorY) / 2, hw - 0.04);
    } else {
      box(0.06, roofY - floorY, VP.wid - 0.1, M.wall, back, (roofY + floorY) / 2, 0);                              // vách sau cabin
      box(0.02, 0.35, 0.8, lm(0x0f172a), back + 0.04, EY - 0.05, 0);                                               // ô kính nhỏ nhìn ra thùng
      box(0.8, 0.42, 0.7, M.panel, fr - 1.05, floorY + 0.21, 0.12);                                                // ụ máy giữa cabin (xe đầu bằng)
      bar2([EX + 0.05, floorY + 0.42, EZ + 0.48], [EX - 0.05, EY - 0.62, EZ + 0.5], 0.012, lm(0x9ca3af));         // cần số
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), lm(0x111318)); ball.position.set(EX - 0.05, EY - 0.62, EZ + 0.5); hcab.add(ball);
      const iS0 = hcab.children.length;
      box(0.45, 0.12, 0.55, M.seat, EX - 0.1, floorY + 0.5, hw - 0.42); box(0.12, 0.65, 0.55, M.seat, EX - 0.35, floorY + 0.85, hw - 0.42);   // ghế phụ
      procSeats0 = hcab.children.slice(iS0);
    }
    /* nội thất Meshy theo hạng (ảnh mẫu vẽ bằng Grok): táp-lô riêng C, D, E; vô lăng lớn; ghế lái đệm hơi; ghế đôi hành khách xe khách.
       Mô hình gốc: táp-lô mặt hướng tài xế là +z, rộng theo x; ghế mặt trước +z; vô lăng nằm ngang, mặt trước +y. */
    const place = (geo, map, o) => {
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map })); m.rotation.set(o.rx || 0, o.ry || 0, 0, 'YXZ'); m.scale.set(o.s, o.s, o.sz || o.s);
      const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3());
      m.position.set(o.xMax !== undefined ? o.xMax - bb.max.x : o.x - c.x, o.yMax !== undefined ? o.yMax - bb.max.y : o.y0 - bb.min.y, o.z - c.z); return m;
    };
    let procSeats = procSeats0; const procAll = hcab.children.slice();                                               // mọi khối dựng tạm (trước khi nạp mô hình)
    /* cabin liền khối dựng bằng Tripo AI từ ảnh mẫu Grok (đã giảm lưới bằng Retopology): táp-lô, ghế, cửa, trụ A, khung kính, gương
       là một khối; riêng vô lăng vẫn là mô hình rời để quay theo tay lái. Cabin không có mui nên giữ tấm trần dựng bằng khối.
       Mô hình gốc (cả hai): phía trước là -z, bên phải là +x, sàn ở y = 0; xe khách có bậc lên xuống ở bên phải.
       Căn theo ghế lái: tâm đệm ghế lái (seat: [tới trước, sang phải]) nằm sau mắt tài xế 0,2 m, mép trước cabin (front) nhô trước mũi xe fx
       (khung kính lái nằm trong vỏ xe, từ trong nhìn không thấy) để táp-lô cách mắt chừng 0,55 m; đỉnh khung kính (top) chạm trần,
       bề ngang (half: nửa bề rộng thân) bằng thân xe. */
    const CABFIT = { cabC: { f: (x, y, z) => -z, r: (x, y, z) => x, front: 0.442, seat: [-0.18, -0.225], top: 0.53, half: 0.43, fx: 0.15, dy: -0.08, mir: [0.39, 0.11, 0.22, 0.385, 0.505], pad: [-0.35, -0.115, 0.17, 0.33, -0.205, -0.06] } };
    /* seat: tâm ghế lái trong mô hình [tới trước, sang phải] (sang phải lấy đúng trục cổ lái để vô lăng thẳng trước mặt tài xế);
       dy: hạ cả cabin so với mắt tài xế để mép ụ đồng hồ nằm dưới tầm mắt khoảng 16°, mặt táp-lô khoảng 21° như xe tải đầu bằng thật;
       mir: vùng [|x| lớn hơn, tới trước từ, đến, cao từ, đến] chứa hai gương của mô hình (đặt sát nóc, cao hơn mắt 18°): bỏ, dùng gương phản chiếu ngang tầm mắt; pad: hộp [x0, x1, y0, y1, z0, z1] (toạ độ mô hình) chứa đầu cổ lái và cần gạt
       có sẵn trong mô hình, bỏ đi vì đã có vô lăng quay được. Xe khách không dùng cabin liền khối (xem táp-lô dashBus). */   // gương: phần |r| > mr, f trong mf, cao trên my·top
    let cabinOn = false;
    const cabName = 'cabC';
    if (!bus) loadModel(cabName).then(({ geo, map }) => {
      if (!root.isConnected) return;
      const F = CABFIT[cabName], P0 = geo.getAttribute('position'), N0 = geo.getAttribute('normal'), n = P0.count;
      let y0 = 1e9, fMin = 1e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, P0.getY(i)); fMin = Math.min(fMin, F.f(P0.getX(i), P0.getY(i), P0.getZ(i))); }
      const fX = fr + F.fx, kx = (fX - (EX - 0.2)) / (F.front - F.seat[0]), ky = (roofY - floorY) / F.top, kz = (hw - 0.04) / F.half, rc = F.seat[1] - EZ / kz;
      const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const x = P0.getX(i), y = P0.getY(i), z = P0.getZ(i);
        pos[i * 3] = fX - (F.front - F.f(x, y, z)) * kx + (F.dx || 0); pos[i * 3 + 1] = floorY + (y - y0) * ky + (F.dy || 0); pos[i * 3 + 2] = EZ + (F.r(x, y, z) - F.seat[1]) * kz;
        const nx = N0.getX(i), ny = N0.getY(i), nz = N0.getZ(i), a = F.f(nx, ny, nz) / kx, b = ny / ky, c = F.r(nx, ny, nz) / kz, l = Math.hypot(a, b, c) || 1;
        nrm[i * 3] = a / l; nrm[i * 3 + 1] = b / l; nrm[i * 3 + 2] = c / l;
      }
      let idx = geo.getIndex();
      if (F.pad) { const I = idx.array, keep = [], b = F.pad;
        for (let t = 0; t < I.length; t += 3) { let X = 0, Y = 0, Z = 0; for (let k = 0; k < 3; k++) { X += P0.getX(I[t + k]); Y += P0.getY(I[t + k]) - y0; Z += P0.getZ(I[t + k]); } X /= 3; Y /= 3; Z /= 3;
          const mir = Math.abs(X) > F.mir[0] && -Z > F.mir[1] && -Z < F.mir[2] && Y > F.mir[3] && Y < F.mir[4];           // gương của mô hình (đặt sát nóc, quá cao): bỏ, dùng gương phản chiếu gắn vào trụ A
          if (!(X > b[0] && X < b[1] && Y > b[2] && Y < b[3] && Z > b[4] && Z < b[5]) && !mir) keep.push(I[t], I[t + 1], I[t + 2]); }
        idx = keep; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(idx);
      const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); disposables.push(g, mat);
      const rearX = fX - (F.front - fMin) * kx + (F.dx || 0);
      hcab.children.forEach(o => { if (o !== sw && !keepBox.includes(o) && o.position.x > rearX - 0.1) o.visible = false; });   // bỏ khối dựng tạm nằm trong vùng cabin
      keepBox[0].position.y -= 0.03 - (F.dy || 0); keepBox[1].position.y += F.dy || 0;                                                                              // sàn khối hạ thấp, tránh nhấp nháy với sàn cabin
      cabinOn = true; hcab.add(new THREE.Mesh(g, mat));
      [-1, 1].forEach(sd => box(fX - rearX, belt + 0.06 + (F.dy || 0) - floorY, 0.02, M.wall, (fX + rearX) / 2, (belt + 0.06 + (F.dy || 0) + floorY) / 2, sd * (hw - 0.01)));   // tấm lót ngoài cửa: che các lỗ hộc tay nắm của mô hình
    }).catch(() => { });
    /* khung cabin xe khách dựng bằng Tripo AI từ ảnh mẫu Grok (một khối): vách trước với khung kính lái lớn, hai trụ A, mép trần có tấm che nắng, trần;
       vách trái có cửa sổ tài xế và bệ công tắc + cần phanh tay; vách phải có cửa lên xuống hai cánh kính và bậc thang; sàn.
       Mô hình gốc: phía trước −z (mặt ngoài vách trước −0,336), bên phải +x (rộng ±0,489), sàn chỗ tài xế cao 0,13, mặt dưới trần 0,685, đuôi hở ở z 0,336.
       Căn: mặt ngoài vách trước trùng mũi xe, dài 2,0 m (tới sau lưng tài xế), bề ngang bằng thân xe, sàn tài xế → sàn xe, trần → trần xe.
       Từ mắt tài xế: bậu kính lái thấp hơn tầm mắt (táp-lô che), mép trên kính cao hơn 25°, bậu cửa sổ trái thấp hơn mắt 0,37 m. */
    if (bus) loadModel('cabBus').then(({ geo, map }) => {
      if (!root.isConnected) return;
      const P0 = geo.getAttribute('position'), N0 = geo.getAttribute('normal'), n = P0.count, zF = -0.336, yFl = 0.13, yRf = 0.685, depth = 2.0;
      let y0 = 1e9; for (let i = 0; i < n; i++) y0 = Math.min(y0, P0.getY(i));
      const kx = depth / 0.672, ky = (roofY - floorY) / (yRf - yFl), kz = VP.wid / 0.978, rearX = fr - depth;
      const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = fr - (P0.getZ(i) - zF) * kx; pos[i * 3 + 1] = floorY + (P0.getY(i) - y0 - yFl) * ky; pos[i * 3 + 2] = P0.getX(i) * kz;
        const a = -N0.getZ(i) / kx, b = N0.getY(i) / ky, c = N0.getX(i) / kz, l = Math.hypot(a, b, c) || 1; nrm[i * 3] = a / l; nrm[i * 3 + 1] = b / l; nrm[i * 3 + 2] = c / l;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(geo.getIndex());
      const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); disposables.push(g, mat);
      procAll.forEach(o => { if (o !== sw && !keepBox.includes(o) && o.position.x > rearX - 0.05) o.visible = false; });   // bỏ khung, trụ, bệ công tắc, cửa dựng bằng khối trong vùng cabin
      const fl = keepBox[0], L0 = fr - back; fl.scale.x = (rearX - back) / L0; fl.position.x = (rearX + back) / 2;      // sàn khối chỉ còn ở khoang khách; cabin dùng sàn và bậc thang của mô hình
      hcab.add(new THREE.Mesh(g, mat));
    }).catch(() => { });
    /* táp-lô xe khách dựng bằng Tripo AI từ ảnh mẫu Grok (một khối: ụ đồng hồ trước mặt tài xế, các bảng công tắc, hộc giữa).
       Mô hình gốc: rộng theo x (−0,489…0,489), mặt hướng tài xế +z, mép trước −0,233, cao 0…0,343; trụ lái ở x −0,247, mặt đồng hồ ở z 0,09.
       Căn: trụ lái đúng trước mặt tài xế (z = EZ), bề ngang bằng lòng xe, mép trước sát chân kính lái, mặt đồng hồ cách mắt 0,75 m;
       trụ lái ngắn của mô hình bị bỏ (dùng trụ lái dựng sẵn nối vào vô lăng). */
    if (bus) loadModel('dashBus').then(({ geo, map }) => {
      if (!root.isConnected) return;
      const P0 = geo.getAttribute('position'), N0 = geo.getAttribute('normal'), n = P0.count, xc = -0.247, front = -0.233, face = 0.09;
      let y0 = 1e9; for (let i = 0; i < n; i++) y0 = Math.min(y0, P0.getY(i));
      const kz = (VP.wid - 0.1) / 0.978, ky = (dashTop - floorY) / 0.343, fX = fr - 0.05, kx = (fX - (EX + 0.75)) / (face - front);
      const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = fX - (P0.getZ(i) - front) * kx; pos[i * 3 + 1] = floorY + (P0.getY(i) - y0) * ky; pos[i * 3 + 2] = EZ + (P0.getX(i) - xc) * kz;
        const a = -N0.getZ(i) / kx, b = N0.getY(i) / ky, c = N0.getX(i) / kz, l = Math.hypot(a, b, c) || 1; nrm[i * 3] = a / l; nrm[i * 3 + 1] = b / l; nrm[i * 3 + 2] = c / l;
      }
      const I = geo.getIndex().array, keep = [];
      for (let t = 0; t < I.length; t += 3) { let cut = true;
        for (let k = 0; k < 3; k++) { const v = I[t + k], x = P0.getX(v), y = P0.getY(v) - y0, z = P0.getZ(v); if (!(x > -0.37 && x < -0.12 && z > 0.1 && y < 0.245)) cut = false; }
        if (!cut) keep.push(I[t], I[t + 1], I[t + 2]); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(keep);
      const mat = new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide }); disposables.push(g, mat);
      procDash.forEach(o => { o.visible = false; }); hcab.add(new THREE.Mesh(g, mat));
    }).catch(() => { });
    const dashName = SEMI ? 'dashE' : 'dashC';
    if (!bus) loadModel(dashName).then(({ geo, map }) => {
      if (!root.isConnected || cabinOn) return; geo.computeBoundingBox(); const w = geo.boundingBox.max.x - geo.boundingBox.min.x;
      procDash.forEach(o => { o.visible = false; });
      const sw = (VP.wid - 0.14) / w, dep = geo.boundingBox.max.z - geo.boundingBox.min.z;
      hcab.add(place(geo, map, { ry: -Math.PI / 2, s: sw, sz: Math.min(sw, (bus ? 0.8 : 0.66) / dep), xMax: fr - 0.05, yMax: dashTop + (bus ? 0.06 : 0.1), z: 0 }));
    }).catch(() => { });
    loadModel('hwheel').then(({ geo, map }) => {
      if (!root.isConnected) return; geo.computeBoundingBox(); const d = geo.boundingBox.max.x - geo.boundingBox.min.x;
      const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map })); m.rotation.x = Math.PI / 2; m.scale.setScalar((2 * R + 0.05) / d);
      hSpin.children.forEach(o => { o.visible = false; }); hSpin.add(m);
    }).catch(() => { });
    loadModel('hseat').then(({ geo, map }) => {
      if (!root.isConnected || cabinOn) return; geo.computeBoundingBox(); const h = geo.boundingBox.max.y - geo.boundingBox.min.y, s = (bus ? 1.3 : 1.22) / h;
      hcab.add(place(geo, map, { ry: Math.PI / 2, s, x: EX - 0.3, y0: floorY + 0.02, z: EZ }));                       // ghế lái
      if (!bus) { procSeats.forEach(o => { o.visible = false; }); hcab.add(place(geo, map, { ry: Math.PI / 2, s: s * 0.95, x: EX - 0.15, y0: floorY + 0.02, z: hw - 0.42 })); }   // ghế phụ
    }).catch(() => { });
    if (bus) loadModel('bseat').then(({ geo, map }) => {
      if (!root.isConnected) return; geo.computeBoundingBox(); const wd = geo.boundingBox.max.x - geo.boundingBox.min.x, s = 0.98 / wd;
      procSeats.forEach(o => { o.visible = false; });
      for (let x = fr - 2.2; x > back + 0.8; x -= 0.85) [-1, 1].forEach(sd => hcab.add(place(geo, map, { ry: Math.PI / 2, s, x: x - 0.1, y0: floorY + 0.02, z: sd * (hw - 0.58) })));
    }).catch(() => { });
  }
  /* thân xe tải, xe khách dựng bằng khối (toạ độ xe: x tới trước tính từ trục sau, z sang phải) */
  let hv = null, trG = null;
  if (VP) {
    hv = new THREE.Group(); carG.add(hv); buildHeavyCab();
    const lm = c => new THREE.MeshLambertMaterial({ color: c }), box = (w, h, d, c, x, y, z, par) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? lm(c) : c); m.position.set(x, y, z); (par || hv).add(m); return m; };
    const front = WB + FOH, rear = SEMI ? -1.0 : front - VP.len, Wd = VP.wid, glass = lm(0x1f2b38), dark = lm(0x1b1d22), paintM = lm(VP.color), tyre = lm(0x15171c), rim = lm(0xb8bec8);
    const wheelT = new THREE.CylinderGeometry(0.5, 0.5, 0.3, 20), hubT = new THREE.CylinderGeometry(0.26, 0.26, 0.32, 12);
    const wheel = (x, z) => { const t = new THREE.Mesh(wheelT, tyre); t.rotation.x = Math.PI / 2; t.position.set(x, 0.5, z); hv.add(t); const h = new THREE.Mesh(hubT, rim); h.rotation.x = Math.PI / 2; h.position.set(x, 0.5, z + Math.sign(z) * 0.01); hv.add(h); };
    const tz = Wd / 2 - 0.2; [-1, 1].forEach(sd => { wheel(WB, sd * tz); wheel(0, sd * tz); if (VP.kind === 'truck') wheel(0, sd * (tz - 0.32)); });
    if (VP.kind === 'truck') {
      const cabL = 1.75, cx = front - cabL / 2;
      box(VP.len - 0.3, 0.25, 0.9, dark, (front + rear) / 2, 0.75, 0);                                            // khung gầm
      box(cabL, 1.45, Wd, paintM, cx, 1.65, 0);                                                                     // cabin
      box(cabL - 0.2, 0.75, Wd - 0.02, glass, cx + 0.1, 2.1, 0).scale.set(1, 1, 1.01);                              // kính quanh cabin
      box(0.06, 0.8, Wd - 0.3, glass, front + 0.01, 2.08, 0);                                                       // kính lái
      box(0.25, 0.32, Wd, dark, front + 0.02, 0.85, 0);                                                             // cản trước
      [-1, 1].forEach(sd => { box(0.05, 0.16, 0.34, lm(0xfff4c2), front + 0.03, 1.12, sd * (Wd / 2 - 0.3)); });
      box(cabL - 0.1, 0.12, Wd - 0.06, lm(0xf3f4f6), cx, 2.42, 0);
      const bx0 = rear, bx1 = front - cabL - 0.12;                                                                  // thùng hàng
      if (!SEMI) {
      box(bx1 - bx0, 2.15, Wd, lm(VP.box), (bx0 + bx1) / 2, 2.12, 0);
      box(bx1 - bx0 + 0.02, 0.12, Wd + 0.02, lm(0x9ca3af), (bx0 + bx1) / 2, 1.06, 0);
      box(0.04, 2.0, Wd - 0.2, lm(0xc7ccd4), bx0 - 0.01, 2.12, 0);
      [-1, 1].forEach(sd => box(bx1 - bx0 - 0.4, 0.4, 0.02, paintM, (bx0 + bx1) / 2, 2.6, sd * (Wd / 2 + 0.01)));
      [-1, 1].forEach(sd => box(0.06, 0.2, 0.3, lm(0xd02020), bx0 - 0.03, 0.9, sd * (Wd / 2 - 0.25)));
      }
    } else {
      const H0 = 0.45, H1 = 3.15;
      box(VP.len, H1 - H0, Wd, lm(0xf5f5f4), (front + rear) / 2, (H0 + H1) / 2, 0);                                // thân xe khách
      box(VP.len + 0.01, 0.35, Wd + 0.01, paintM, (front + rear) / 2, 1.0, 0);                                       // sọc sơn
      box(VP.len - 1.0, 0.95, Wd + 0.02, glass, (front + rear) / 2 - 0.3, 2.25, 0);                                 // dải cửa sổ
      box(0.06, 1.3, Wd - 0.2, glass, front + 0.01, 2.15, 0);                                                       // kính lái
      box(0.06, 0.7, Wd - 0.4, glass, rear - 0.01, 2.35, 0);                                                        // kính sau
      box(0.9, 1.9, 0.03, lm(0x334155), front - 0.7, 1.45, Wd / 2 + 0.01);                                          // cửa lên xuống bên phải
      box(0.3, 0.35, Wd, dark, front + 0.05, 0.6, 0);
      [-1, 1].forEach(sd => { box(0.05, 0.16, 0.36, lm(0xfff4c2), front + 0.03, 0.95, sd * (Wd / 2 - 0.3)); box(0.06, 0.2, 0.3, lm(0xd02020), rear - 0.03, 1.0, sd * (Wd / 2 - 0.25)); });
    }
  }
  /* rơ-moóc dựng bằng khối (dự phòng khi chưa tải được mô hình): nhóm riêng, gốc tại móc kéo hoặc chốt kéo, quay theo góc rơ-moóc */
  if (TR) {
    trG = new THREE.Group(); scene.add(trG);
    const lm2 = c => new THREE.MeshLambertMaterial({ color: c }), tb = (w, h, d, c, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lm2(c)); m.position.set(x, y, z); trG.add(m); return m; };
    const TW = TR.wid || VP.wid, wr = TR.wr || 0.5, L0 = -(TR.lt + TR.rear), L1 = TR.front, bh = SEMI ? 2.6 : TW * 0.95, by = SEMI ? 2.55 : wr * 2 + 0.2 + bh / 2;
    tb(L1 - L0, bh, TW, (VP && VP.box) || 0xeef0f3, (L0 + L1) / 2, by, 0);
    if (SEMI) tb(L1 - L0 - 0.4, 0.3, 1.0, 0x1b1d22, (L0 + L1) / 2, 1.1, 0); else tb(-L1, 0.08, 0.1, 0x1b1d22, L1 / 2, wr + 0.15, 0);   // khung gầm / càng kéo
    const wg = new THREE.CylinderGeometry(wr, wr, 0.25, 18), tz = TW / 2 - 0.2, gp = TR.gap || 1.3; disposables.push(wg);
    [-TR.lt - gp / 2, -TR.lt + gp / 2].forEach(x => [-1, 1].forEach(sd => { const t = new THREE.Mesh(wg, lm2(0x15171c)); t.rotation.x = Math.PI / 2; t.position.set(x, wr, sd * tz); trG.add(t); }));
    [-1, 1].forEach(sd => tb(0.06, 0.2, 0.3, 0xd02020, L0 - 0.03, wr * 2 + 0.1, sd * (TW / 2 - 0.25)));
  }
  /* rơ-moóc Meshy (ảnh mẫu vẽ bằng Grok): mô hình gốc có càng kéo ở -x, đầu càng (tip) đặt vào móc kéo, tâm cụm trục (ax) đặt cách móc kéo đúng lt;
     bề ngang kéo đúng TR.wid; chiều cao lấy trung bình hai hệ số. trl1: rơ-moóc thùng nhỏ (BE, D1E, D2E, DE); trl2: rơ-moóc hai trục có càng kéo (C1E). */
  const TFIT = { trl1: { tip: -0.949, ax: 0.37, w: 0.88 }, trl2: { tip: -0.951, ax: 0.465, w: 0.62 } };
  if (TR && TR.model && TFIT[TR.model]) loadModel(TR.model).then(({ geo, map }) => {
    if (!root.isConnected || !trG) return; const f = TFIT[TR.model], P = geo.getAttribute('position'), N = geo.getAttribute('normal'), n = P.count;
    let y0 = 1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, P.getY(i)); z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); }
    const kx = TR.lt / (f.ax - f.tip), kz = (TR.wid || 2) / f.w, ky = (kx + kz) / 2, zc = (z0 + z1) / 2, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = -(P.getX(i) - f.tip) * kx; pos[i * 3 + 1] = (P.getY(i) - y0) * ky; pos[i * 3 + 2] = -(P.getZ(i) - zc) * kz;
      const a = -N.getX(i) / kx, b = N.getY(i) / ky, c = -N.getZ(i) / kz, l = Math.hypot(a, b, c) || 1; nrm[i * 3] = a / l; nrm[i * 3 + 1] = b / l; nrm[i * 3 + 2] = c / l;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(geo.getIndex());
    const mat = new THREE.MeshLambertMaterial({ map }); disposables.push(g, mat);
    trG.children.forEach(o => { o.visible = false; }); trG.add(new THREE.Mesh(g, mat));
  }).catch(() => { });
  /* thân xe tải, xe khách, đầu kéo, sơ-mi rơ-moóc dựng bằng Tripo AI từ ảnh mẫu Grok (đã giảm lưới bằng Retopology).
     Mô hình gốc: mũi xe hướng +z, bên phải xe là -x, đáy ở y = 0. fa, ra: toạ độ z của trục trước và trục sau (tâm cụm trục kép); w: bề ngang thân (không tính gương).
     Căn theo trục bánh: trục sau → x = 0, trục trước → x = WB; bề ngang kéo đúng bằng xe; chiều cao theo tỉ lệ dọc (xe khách nâng tối thiểu hMin).
     Đầu kéo (semiT) và sơ-mi rơ-moóc (semiTr) là hai mô hình riêng. */
  const MFIT = { truckC1: { fa: 0.305, ra: -0.259, w: 0.35 }, truckC: { fa: 0.34, ra: -0.197, w: 0.34 }, busD2: { fa: 0.273, ra: -0.215, w: 0.32, hMin: 2.9 },
    busD: { fa: 0.284, ra: -0.204, w: 0.304, hMin: 3.1 }, semiT: { fa: 0.282, ra: -0.287, w: 0.4 } };
  if (VP) { const mname = SEMI ? 'semiT' : VP.kind === 'bus' ? (VP.len >= 8 ? 'busD' : 'busD2') : (VP.len >= 7 ? 'truckC' : 'truckC1'), f = MFIT[mname];
    loadModel(mname).then(({ geo, map }) => {
      if (!root.isConnected || !hv) return;
      const P = geo.getAttribute('position'), N = geo.getAttribute('normal'), n = P.count; let y0 = 1e9, y1 = -1e9;
      for (let i = 0; i < n; i++) { y0 = Math.min(y0, P.getY(i)); y1 = Math.max(y1, P.getY(i)); }
      const kx = WB / (f.fa - f.ra), kz = VP.wid / f.w, ky = Math.max(kx, (f.hMin || 0) / (y1 - y0));
      const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (P.getZ(i) - f.ra) * kx; pos[i * 3 + 1] = (P.getY(i) - y0) * ky; pos[i * 3 + 2] = -P.getX(i) * kz;
        const a = N.getZ(i) / kx, b = N.getY(i) / ky, c = -N.getX(i) / kz, l = Math.hypot(a, b, c) || 1; nrm[i * 3] = a / l; nrm[i * 3 + 1] = b / l; nrm[i * 3 + 2] = c / l;
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(geo.getIndex());
      const mat = new THREE.MeshLambertMaterial({ map }); disposables.push(g, mat);
      { const I = geo.getIndex().array, a = [], b = [], fr0 = WB + FOH;                                            // tách gương chiếu hậu của mô hình: phần nhô ra ngoài thành cabin, ở đầu xe, trên cao
        let cab = 0; for (let i = 0; i < n; i++) { const X = pos[i * 3], Y = pos[i * 3 + 1]; if (X > fr0 - 1.3 && X < fr0 - 0.1 && Y > 0.9 && Y < 1.5) cab = Math.max(cab, Math.abs(pos[i * 3 + 2])); }   // nửa bề ngang cabin ở ngang cửa
        for (let t = 0; t < I.length; t += 3) { let X = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { X += pos[I[t + k] * 3]; y += pos[I[t + k] * 3 + 1]; z += Math.abs(pos[I[t + k] * 3 + 2]); } X /= 3; y /= 3; z /= 3;
          (X > fr0 - 2.0 && z > cab + 0.04 && y > 1.3 ? b : a).push(I[t], I[t + 1], I[t + 2]); }
        g.setIndex(a); const gm = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach(k => gm.setAttribute(k, g.getAttribute(k))); gm.setIndex(b); disposables.push(gm);
        hv.children.forEach(o => { o.visible = false; }); hv.add(new THREE.Mesh(g, mat)); const mm = new THREE.Mesh(gm, mat); hv.add(mm); extMirs.push(mm); }
    }).catch(() => { });
  }
  /* sơ-mi rơ-moóc Tripo: đầu thùng hướng +x (front), tâm cụm 3 trục ở ax, bên phải +z. Chốt kéo đặt sau đầu thùng đúng TR.front;
     tỉ lệ dọc lấy theo khoảng đầu thùng → tâm cụm trục (TR.front + TR.lt); cao theo cùng tỉ lệ để sàn thùng khớp mâm kéo. */
  if (SEMI && trG) loadModel('semiTr').then(({ geo, map }) => {
    if (!root.isConnected || !trG) return; const f = { front: 0.489, ax: -0.27, w: 0.312 }, P = geo.getAttribute('position'), N = geo.getAttribute('normal'), n = P.count;
    let y0 = 1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, P.getY(i)); z0 = Math.min(z0, P.getZ(i)); z1 = Math.max(z1, P.getZ(i)); }
    const k = (TR.front + TR.lt) / (f.front - f.ax), xk = f.front - TR.front / k, kz = (TR.wid || VP.wid) / f.w, zc = (z0 + z1) / 2, pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (P.getX(i) - xk) * k; pos[i * 3 + 1] = (P.getY(i) - y0) * k; pos[i * 3 + 2] = (P.getZ(i) - zc) * kz;
      const a = N.getX(i) / k, b = N.getY(i) / k, c = N.getZ(i) / kz, l = Math.hypot(a, b, c) || 1; nrm[i * 3] = a / l; nrm[i * 3 + 1] = b / l; nrm[i * 3 + 2] = c / l;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); g.setAttribute('uv', geo.getAttribute('uv')); g.setIndex(geo.getIndex());
    const mat = new THREE.MeshLambertMaterial({ map }); disposables.push(g, mat);
    trG.children.forEach(o => { o.visible = false; }); trG.add(new THREE.Mesh(g, mat));
  }).catch(() => { });
  const wheelG = new THREE.BoxGeometry(0.62, 0.62, 0.22);
  const wheelBoxes = [[0, -0.78], [0, 0.78], [L, -0.78], [L, 0.78]].map(([x, z]) => add(wheelG, 0x15171c, x, 0.31, z, carG));
  if (VP) { body.visible = cabin.visible = hood.visible = false; wheelBoxes.forEach(w => { w.visible = false; }); shellFallback.forEach(o => { o.visible = false; }); [body, cabin, hood, ...wheelBoxes].forEach(o => carG.remove(o));
    const mi = mirrors.findIndex(m => m.name === 'trong'); if (mi >= 0) { const m = mirrors[mi]; m.g.visible = false; m.parts.forEach(o => { o.visible = false; }); mirrors.splice(mi, 1); } }   // thùng hàng che kín phía sau: không dùng gương trong

  function resize() { const w = view.clientWidth || 390, h = view.clientHeight || 400; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  function draw() {
    const hz = HL ? hillH(car.x) : 0; carG.position.set(car.x, hz, car.y); carG.rotation.y = -car.th; carG.rotation.z = HL ? car.pitch : 0;
    if (trG) { trailerSync(); const h = at(TR.hitch); trG.position.set(h.x, hz, h.y); trG.rotation.y = -car.tph; }
    const [c, s] = fwd(), inCab = viewMode === 0, hy = hz + (HL ? 1.2 * Math.tan(car.pitch) : 0), sh = car.shake ? (Math.random() - 0.5) * 0.012 * car.shake : 0;
    cockpit.visible = !VP && (inCab || !!extCar); swSpin.rotation.z = -car.wheel * Math.PI / 180; if (hv) hv.visible = !inCab;
    if (hcab) { hcab.visible = inCab; hSpin.rotation.z = -car.wheel * Math.PI / 180; hNeedle[0].rotation.z = -(Math.PI * 0.75 + Math.min(1, kmh() / 100) * Math.PI * 1.5); hNeedle[1].rotation.z = -(Math.PI * 0.75 + Math.min(1, car.rpm / 4000) * Math.PI * 1.5); }
    if (!extCar) { cabin.visible = body.visible = !inCab; hood.visible = inCab; } else { extOut.visible = !inCab; extIn.visible = inCab; }
    cabFrame.visible = inCab && !VP;
    if (viewMode === 3 && !look.touched) look.ty += 0.0025;                                                     // góc ngoài xe: tự xoay chậm cho tới khi người dùng chạm vào để tự xoay
    mirrors.forEach(m => { if (m.wing) { const on = inCab || (!extCar && !VP); m.glass.visible = on; m.parts.forEach(o => { o.visible = on; }); }   /* xe tải, xe khách: gương phản chiếu chỉ hiện khi ngồi trong cabin (ngoài xe đã có gương của vỏ xe) */
      else { m.g.visible = inCab; m.parts.forEach(o => { o.visible = inCab; }); } });
    look.yaw += (look.ty - look.yaw) * 0.35; look.pitch += (look.tp - look.pitch) * 0.35;
    if (inCab) { cam.fov = cam.aspect > 1.3 ? 60 : 80; cam.position.set(car.x + c * EX - s * EZ, EY + hy + sh, car.y + s * EX + c * EZ); cam.up.set(0, 1, 0); const hc = Math.cos(car.th + look.yaw), hs = Math.sin(car.th + look.yaw); cam.lookAt(cam.position.x + hc * 10, EY - (VP ? 1.3 : 0.4) + hy + sh + (car.pitch - look.pitch) * 10, cam.position.z + hs * 10); }
    else if (viewMode === 3) { const a = car.th + Math.PI + 0.7 + look.yaw, cx0 = car.x + c * CEN, cz0 = car.y + s * CEN; cam.fov = cam.aspect > 1.3 ? 42 : 58; cam.position.set(cx0 + Math.cos(a) * 7.2 * CH, 1.9 * CH + hz + look.pitch * 6, cz0 + Math.sin(a) * 7.2 * CH); cam.up.set(0, 1, 0); cam.lookAt(cx0, 0.75 + hz, cz0); }
    else if (viewMode === 1) { const a = car.th + look.yaw, ca = Math.cos(a), sa = Math.sin(a), p = look.pitch, up = Math.max(0, p);   // sau xe: xoay quanh xe theo look.yaw, nâng/hạ theo look.pitch
      const D = 7.5 * CH * (1 - 0.55 * up), Lk = 4 * CH * (1 - 0.8 * up), Hc = 4.2 * CH * (1 + (p > 0 ? 1.6 : 1.4) * p), px = car.x + c * CEN * Math.min(1, Math.abs(look.yaw)), pz = car.y + s * CEN * Math.min(1, Math.abs(look.yaw));
      cam.fov = 62; cam.position.set(px - ca * D, Hc + hillH(px - ca * D) + hz * 0.5, pz - sa * D); cam.up.set(0, 1, 0); cam.lookAt(px + ca * Lk, 0.8 + hz, pz + sa * Lk); }
    else { cam.fov = 55; cam.position.set(car.x + c * CEN, 24 * K, car.y + s * CEN); cam.up.set(c, 0, s); cam.lookAt(car.x + c * CEN, 0, car.y + s * CEN); }
    cam.updateProjectionMatrix();
    if (lamps) { const lt = light(); lamps.red.material.color.set(lt === 'red' ? 0xff2a2a : 0x441111); lamps.yellow.material.color.set(lt === 'yellow' ? 0xffd21f : 0x443a11); lamps.green.material.color.set(lt === 'green' ? 0x2dff7a : 0x114422); }
    if (road) roadDraw();
    if (inCab) drawMirrors();
    renderer.render(scene, cam);
  }
  const mapC = $('#sMap'), mx = mapC.getContext('2d');
  function drawMap() {
    if (ROAD) { roadMap(); return; }
    const span = PROF ? 46 : 34, sc = 192 / span, c = cu(at(CEN));
    mx.setTransform(1, 0, 0, 1, 0, 0); mx.fillStyle = '#5d9c4e'; mx.fillRect(0, 0, 192, 192);
    mx.drawImage(tex, (c.x - span / 2) * YPPM, (c.y - span / 2) * YPPM, span * YPPM, span * YPPM, 0, 0, 192, 192);
    mx.translate(96, 96); mx.rotate(car.th); mx.fillStyle = '#ffffff'; mx.strokeStyle = '#111'; mx.lineWidth = 1.5;
    { const VL = (SEMI ? WB + FOH + 1.0 : VP ? VP.len : 4.4) / K * sc, VW = (VP ? VP.wid : 1.75) / K * sc, fx = (WB + FOH - CEN) / K * sc;
      if (TR) { const VW = (TR.wid || VP.wid) * sc; mx.save(); mx.translate((TR.hitch - CEN) * sc, 0); mx.rotate(car.tph - car.th); const tl = (TR.lt + TR.rear + TR.front) * sc; mx.fillRect(TR.front * sc - tl, -VW / 2, tl, VW); mx.strokeRect(TR.front * sc - tl, -VW / 2, tl, VW); mx.restore(); }
      mx.fillRect(fx - VL, -VW / 2, VL, VW); mx.strokeRect(fx - VL, -VW / 2, VL, VW); }
    mx.fillStyle = '#111'; mx.fillRect(1.2 * sc, -0.7 * sc, 0.6 * sc, 1.4 * sc);
  }
  function hud(dist) {
    $('#sScore').textContent = TAP ? Math.min(tap.step + 1, BL[st].steps.length) + '/' + BL[st].steps.length : score; $('#sScoreL').textContent = TAP ? 'bước' : 'điểm'; $('#sTime').textContent = String(Math.floor(T / 60)).padStart(2, '0') + ':' + String(Math.floor(T % 60)).padStart(2, '0');
    $('#sBai').textContent = (TAP ? 'Bài tập ' : ROAD ? 'Tình huống ' : 'Bài ') + BL[st].n + '. ' + BL[st].name; $('#sTip').textContent = TAP ? (BL[st].steps[tap.step] || BL[st].steps[BL[st].steps.length - 1]).t : BL[st].tip; $('#sDist').textContent = dist || (!ROAD && st === 4 ? 'Đèn ' + ({ green: 'xanh', yellow: 'vàng', red: 'đỏ' })[light()] : '');
    if (GUIDE && (demo || practice != null || easy)) {                                                                // khung hướng dẫn từng bước
      const c = coach(); $('#sBai').innerHTML = '<em>Bước ' + (c.k + 1) + '/' + c.n + (demo ? ' · Đang xem mẫu' : '') + '</em>' + 'Bài ' + BL[st].n + '. ' + BL[st].name; $('#sTip').textContent = c.text;
      const di = $('#sDist'); if (demo && pil) { di.textContent = pil.hint(); di.className = 'hint'; } else di.className = '';
    }
    { const w = car.wheel, t = Math.abs(w) < 15 ? 'Thẳng' : (w > 0 ? 'Phải ' : 'Trái ') + (Math.abs(w) / 360).toFixed(1).replace('.', ',') + ' vòng'; const a = $('#sWl'), b = $('#sWlE'); if (a) a.textContent = t; if (b) b.textContent = t; const g = $('#sWheelE'); if (g) g.setAttribute('transform', 'rotate(' + w.toFixed(1) + ' 100 100)'); const d = $('#sEzDir'); if (d) d.textContent = car.gear === 'R' ? 'lùi' : 'tiến'; }
    if (cmdT > 0) { cmdT -= 1 / 30; if (cmdT <= 0) $('#sCmd').className = 'cmd'; }
    $('#sSpd').textContent = Math.round(kmh()); $('#sGear').textContent = car.gear; $('#sRpmN').textContent = Math.round(car.rpm / 10) * 10 + ' v/ph';
    const r = $('#sRpm'); r.style.width = Math.min(100, car.rpm / 50) + '%'; r.className = car.rpm > 4000 ? 'hot' : '';
    const blink = Math.floor(T * 2.5) % 2 === 0; $('#sL').className = 'sig' + (ctl.sig === -1 && blink ? ' on' : ''); $('#sR').className = 'sig' + (ctl.sig === 1 && blink ? ' on' : '');
    $('#lBelt').className = ctl.belt ? 'ok' : 'red'; $('#lHand').className = ctl.hand ? 'on' : ''; $('#lEng').className = car.engine ? 'ok' : 'red';
    $('#sWheelG').setAttribute('transform', 'rotate(' + car.wheel.toFixed(1) + ' 100 100)');
    root.querySelectorAll('.tg').forEach(b => { const t = b.dataset.t; b.classList.toggle('on', (t === 'sigL' && ctl.sig === -1) || (t === 'sigR' && ctl.sig === 1) || (t === 'belt' && ctl.belt) || (t === 'hand' && ctl.hand) || (t === 'eng' && car.engine)); });
    shifter.frame();
    root.querySelectorAll('.pd').forEach(b => b.classList.toggle('held', !!ctl[b.dataset.p + 'H']));
    const tg = $('#sTg'); if (tg) tg.style.height = (ctl.thr * 100).toFixed(1) + '%';
    const cg = $('#sCg'); if (cg) { cg.style.height = (ctl.clu * 100).toFixed(1) + '%'; cg.parentNode.parentNode.classList.toggle('bite', ctl.clu > 0.25 && ctl.clu < 0.85); }
    if (toastT > 0) { toastT -= 1 / 30; if (toastT <= 0) $('#sToast').className = 'hud-toast'; }
  }
  function loop(t) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t; let dist = '';
    if (running && !paused) { const n = Math.max(1, Math.round(dt / 0.0167)) * speedX; for (let i = 0; i < n && running; i++) dist = step(dt / n * speedX); }
    if (GUIDE && running) guideFrame();
    draw(); if (++frame % 2 === 0) { hud(dist); drawMap(); }
  }

  /* ----- điều khiển ----- */
  function setGear(g) {
    if (!running) return;
    if (mode === 'manual') { if (g !== 'N' && ctl.clu < 0.7) { toast('Đạp hết côn rồi mới vào số'); return; } car.gear = g; }
    else { if ((g === 'D' || g === 'R' || g === 'P') && Math.abs(car.v) > 0.6 && g !== car.gear) { toast('Dừng xe rồi mới chuyển số'); return; } car.gear = g; }
  }
  function toggle(t) {
    if (t === 'exit') { exit(); return; }
    if (t === 'view') { viewMode = (viewMode + 1) % 4; look.ty = look.tp = look.yaw = look.pitch = 0; look.touched = false; toast(['Góc nhìn buồng lái · vuốt ngang để nhìn gương', 'Góc nhìn sau xe · vuốt để xoay quanh xe, vuốt xuống để nhìn từ trên cao', 'Góc nhìn từ trên xuống', 'Góc nhìn ngoài xe · vuốt để xoay quanh xe, vuốt xuống để nhìn từ trên cao'][viewMode]); return; }
    if (!running) return;
    if (t === 'horn') { ctl.hornT = T; beep(420, 0.35, 0.22); beep(530, 0.35, 0.16); return; }
    if (t === 'sigL') ctl.sig = ctl.sig === -1 ? 0 : -1; else if (t === 'sigR') ctl.sig = ctl.sig === 1 ? 0 : 1;
    else if (t === 'belt') ctl.belt = !ctl.belt; else if (t === 'hand') ctl.hand = !ctl.hand;
    else if (t === 'eng') { if (car.engine) return; if (mode === 'manual' && car.gear !== 'N' && ctl.clu < 0.7) { toast('Về số N hoặc đạp côn rồi mới đề máy'); return; } car.engine = true; car.rpm = 800; toast('Đã nổ máy'); }
  }
  function buildControls() {
    $('.sim').classList.toggle('easy', GUIDE && easy); $('#sEasy').hidden = !(GUIDE && easy);
    const p = $('#sPedals');
    if (mode === 'auto') { p.className = 'pd-row auto'; p.innerHTML = '<button class="pd brk" data-p="brk" aria-label="Phanh"><span>Phanh</span></button><button class="pd gas" data-p="thr" aria-label="Ga"><span>Ga</span></button>'; }
    else { p.className = 'pd-row manual'; p.innerHTML = '<button class="pd" data-p="clu" aria-label="Côn, giữ để đạp, vuốt lên để nhả từ từ"><div class="cg"><i></i><b id="sCg"></b></div><span>Côn</span></button><button class="pd brk" data-p="brk" aria-label="Phanh"><span>Phanh</span></button><button class="pd gas" data-p="thr" aria-label="Ga"><span>Ga</span></button>'; }
    const gp = p.querySelector('.pd.gas'); gp.insertAdjacentHTML('afterbegin', '<div class="cg"><b id="sTg"></b></div>'); gp.setAttribute('aria-label', 'Ga, chạm phần trên để đệm ga nhẹ, phần dưới để ga mạnh');
    shifter.build();
  }

  /* ----- cần số kéo được -----
     Số tự động: rãnh dọc P–R–N–D. Số sàn: rãnh chữ H (1 3 5 ở trên, 2 4 R ở dưới, hàng giữa là số mo).
     Thả tay thì núm khớp vào số gần nhất; nếu không vào được (chưa đạp côn, xe đang chạy) núm bật về số cũ. */
  const shifter = (() => {
    const el = $('#sShift'); let S = [], knob, shaft, boot, labels = {}, W = 0, H = 0, pos = { x: 0, y: 0 }, drag = null, shown = null;
    const AUTO = [['P', .42, .13], ['R', .42, .38], ['N', .42, .63], ['D', .42, .88]];
    const COLS = [.2, .5, .8], TOP = .16, MID = .5, BOT = .84;
    const MAN = [['1', 0, TOP], ['2', 0, BOT], ['3', 1, TOP], ['4', 1, BOT], ['5', 2, TOP], ['R', 2, BOT]].map(([g, c, y]) => [g, COLS[c], y]);
    function measure() { const r = el.getBoundingClientRect(); W = r.width || 180; H = r.height || 128; }
    const px = (x, y) => ({ x: x * W, y: y * H });
    function slotOf(g) { if (mode === 'manual' && g === 'N') return px(.5, MID); const s = S.find(o => o[0] === g); return s ? px(s[1], s[2]) : px(.5, .5); }
    function build() {
      el.className = 'shifter ' + mode; measure(); S = mode === 'auto' ? AUTO : MAN;
      let path;
      if (mode === 'auto') path = `M${AUTO[0][1] * W} ${AUTO[0][2] * H}V${AUTO[3][2] * H}`;
      else path = `M${COLS[0] * W} ${MID * H}H${COLS[2] * W}` + COLS.map(c => `M${c * W} ${TOP * H}V${BOT * H}`).join('');
      const lb = mode === 'auto' ? AUTO.map(([g, x, y]) => [g, x + .3, y]) : MAN.map(([g, x, y]) => [g, x, y < .5 ? y - .105 : y + .105]).concat([['N', .5 + .12, MID - .1]]);
      el.innerHTML = `<svg class="gate" viewBox="0 0 ${W} ${H}"><path d="${path}" stroke="#05070b" stroke-width="16" stroke-linecap="round" fill="none"/><path d="${path}" stroke="#2c313b" stroke-width="16" stroke-linecap="round" fill="none" transform="translate(0 1.5)" opacity=".5"/><path d="${path}" stroke="#000" stroke-width="10" stroke-linecap="round" fill="none"/></svg>`
        + lb.map(([g, x, y]) => `<span class="lb" data-lg="${g}" style="left:${x * 100}%;top:${y * 100}%">${g}</span>`).join('')
        + '<div class="boot"></div><div class="shaft"></div><div class="knob"></div>';
      knob = el.querySelector('.knob'); shaft = el.querySelector('.shaft'); boot = el.querySelector('.boot'); labels = {};
      el.querySelectorAll('.lb').forEach(o => { labels[o.dataset.lg] = o; });
      const b = mode === 'auto' ? px(.42, .5) : px(.5, MID); boot.style.left = b.x + 'px'; boot.style.top = b.y + 'px';
      shown = null; drag = null; place(slotOf(car.gear), false); sync();
    }
    function place(p, anim) {
      pos = { x: p.x, y: p.y }; el.classList.toggle('anim', !!anim);
      knob.style.transform = `translate(${p.x}px,${p.y}px)` + (drag ? ' scale(1.08)' : '');
      const b = mode === 'auto' ? px(.42, .5) : px(.5, MID), dx = p.x - b.x, dy = p.y - b.y, len = Math.hypot(dx, dy);   // cần nối từ ủng cao su tới núm
      shaft.style.left = b.x + 'px'; shaft.style.top = b.y + 'px'; shaft.style.width = len + 'px'; shaft.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`; shaft.style.opacity = len > 3 ? 1 : 0;
      if (anim) { shaft.style.transition = 'width .14s, transform .14s'; } else shaft.style.transition = 'none';
    }
    function constrain(x, y) {
      if (mode === 'auto') { const c = px(.42, 0).x; return { x: c, y: Math.max(AUTO[0][2] * H, Math.min(AUTO[3][2] * H, y)) }; }
      const mid = MID * H, cols = COLS.map(c => c * W), inRow = Math.abs(pos.y - mid) < 3;
      if (inRow) {                                                                                                // đang ở hàng số mo: trượt ngang được
        const nx = Math.max(cols[0], Math.min(cols[2], x)), near = cols.reduce((a, c) => Math.abs(c - nx) < Math.abs(a - nx) ? c : a);
        if (Math.abs(near - nx) < W * .09 && Math.abs(y - mid) > 6) return { x: near, y: Math.max(TOP * H, Math.min(BOT * H, y)) };   // tới đầu rãnh dọc thì vào được
        return { x: nx, y: mid };
      }
      let ny = Math.max(TOP * H, Math.min(BOT * H, y));                                                            // đang trong rãnh dọc: chỉ lên xuống
      if ((pos.y < mid && ny > mid) || (pos.y > mid && ny < mid) || Math.abs(ny - mid) < 3) ny = mid;               // qua hàng giữa thì dừng ở số mo
      return { x: pos.x, y: ny };
    }
    function pick() {
      if (mode === 'auto') return AUTO.reduce((a, o) => Math.abs(o[2] * H - pos.y) < Math.abs(a[2] * H - pos.y) ? o : a)[0];
      const mid = MID * H; if (Math.abs(pos.y - mid) < (BOT - MID) * H * .45) return 'N';
      const c = COLS.reduce((a, cc, k) => Math.abs(cc * W - pos.x) < Math.abs(COLS[a] * W - pos.x) ? k : a, 0);
      return MAN.find(o => o[1] === COLS[c] && (pos.y < mid ? o[2] < MID : o[2] > MID))[0];
    }
    function nearestTap(x, y) {                                                                                 // chạm vào đầu rãnh hoặc vào chữ số
      const all = S.map(o => [o[0], o[1] * W, o[2] * H]).concat(mode === 'manual' ? [['N', .5 * W, MID * H]] : []);
      Object.entries(labels).forEach(([g, o]) => all.push([g, parseFloat(o.style.left) / 100 * W, parseFloat(o.style.top) / 100 * H]));
      let best = null, bd = 26; all.forEach(([g, sx, sy]) => { const d = Math.hypot(sx - x, sy - y); if (d < bd) { bd = d; best = g; } }); return best; }
    function engage(g) {
      const before = car.gear; if (g !== before) setGear(g);
      if (car.gear !== before) { try { navigator.vibrate && navigator.vibrate(18); } catch (_) { } }
      place(slotOf(car.gear), true); sync();
    }
    function sync() { if (shown === car.gear) return; shown = car.gear; knob.textContent = car.gear; Object.entries(labels).forEach(([g, o]) => o.classList.toggle('on', g === car.gear)); }
    const rel = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    el.addEventListener('pointerdown', e => {
      if (demo) return; measure(); const p = rel(e), onKnob = Math.hypot(p.x - pos.x, p.y - pos.y) < 30;
      drag = { ox: pos.x - p.x, oy: pos.y - p.y, sx: p.x, sy: p.y, onKnob, moved: 0 }; el.classList.add('drag'); el.classList.remove('anim');
      try { el.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); e.stopPropagation();
    });
    el.addEventListener('pointermove', e => { if (!drag) return; const p = rel(e); drag.moved = Math.max(drag.moved, Math.hypot(p.x - drag.sx, p.y - drag.sy));
      let q = constrain(p.x + drag.ox, p.y + drag.oy);                                                              // chạy constrain nhiều bước nhỏ để không nhảy rãnh
      for (let k = 0; k < 3; k++) { place(q, false); q = constrain(p.x + drag.ox, p.y + drag.oy); } place(q, false); });
    const up = e => { if (!drag) return; const d = drag; drag = null; el.classList.remove('drag');
      if (d.moved < 6 && !d.onKnob) { const g = nearestTap(d.sx, d.sy); if (g) { engage(g); return; } }       // chạm thẳng vào tên số cũng được
      engage(pick()); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return { build, frame() { if (!drag && knob && shown !== car.gear) { place(slotOf(car.gear), true); sync(); } }, relayout() { if (knob) build(); }, pickAt(x, y) { measure(); pos = { x: x * W, y: y * H }; return pick(); } };
  })();
  const onShiftResize = () => shifter.relayout(); window.addEventListener('resize', onShiftResize);

  const pressed = new Set(); const release = () => { pressed.forEach(b => { b.classList.remove('press'); if (b.dataset.e) ez[b.dataset.e] = false; }); pressed.clear(); };
  const onDown = e => {
    const b = e.target.closest && e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.dataset.d) { demoAct(b.dataset.d); return; }
    if (demo && (b.dataset.p || b.dataset.g || b.dataset.e || (b.dataset.t && b.dataset.t !== 'view' && b.dataset.t !== 'exit'))) return;
    if (b.dataset.e) { ez[b.dataset.e] = true; b.classList.add('press'); pressed.add(b); try { b.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); return; }
    if (b.classList.contains('key')) { b.classList.add('press'); pressed.add(b); }
    try { navigator.vibrate && navigator.vibrate(b.dataset.p ? 14 : 8); } catch (_) { }
    if (b.dataset.p) { ctl[b.dataset.p + 'H'] = true; if (b.dataset.p === 'clu') { ctl.cluT = 1; cluDrag = { y0: e.clientY, h: b.getBoundingClientRect().height || 86 }; } if (b.dataset.p === 'thr') { thrDrag = b.getBoundingClientRect(); ctl.thrT = gasAt(e.clientY); } try { b.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); }
    else if (b.dataset.g) setGear(b.dataset.g); else if (b.dataset.t) toggle(b.dataset.t); else if (b.dataset.o) overlayAct(b.dataset.o, b.dataset.v);
  };
  const onUp = e => { release(); const b = e.target.closest && e.target.closest('button'); if (b && b.dataset.e) ez[b.dataset.e] = false; if (b && b.dataset.p) { ctl[b.dataset.p + 'H'] = false; if (b.dataset.p === 'clu') cluDrag = null; if (b.dataset.p === 'thr') { thrDrag = null; ctl.thrT = null; } } };
  const gasAt = y => { const r = thrDrag; if (!r || !r.height) return 1; return Math.max(0.12, Math.min(1, 0.12 + 0.88 * (y - r.top) / r.height * 1.15)); };
  const onCluMove = e => { if (thrDrag && ctl.thrH) ctl.thrT = gasAt(e.clientY); if (!cluDrag || !ctl.cluH) return; ctl.cluT = Math.max(0, Math.min(1, 1 - (cluDrag.y0 - e.clientY) / (cluDrag.h * 1.1))); };
  root.addEventListener('pointermove', onCluMove);
  root.addEventListener('pointerdown', onDown); root.addEventListener('pointerup', onUp); root.addEventListener('pointercancel', onUp); window.addEventListener('pointerup', release); window.addEventListener('blur', release);
  const wheelEl = $('#sWheel'); let wAng = 0;
  const ang = e => { const r = wheelEl.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  wheelEl.addEventListener('pointerdown', e => { if (demo) return; ctl.grab = true; wAng = ang(e); try { wheelEl.setPointerCapture(e.pointerId); } catch (_) { } e.preventDefault(); });
  wheelEl.addEventListener('pointermove', e => { if (!ctl.grab) return; const a = ang(e); let d = a - wAng; if (d > 180) d -= 360; if (d < -180) d += 360; wAng = a; car.wheel = Math.max(-450, Math.min(450, car.wheel + d)); });
  const wUp = () => { ctl.grab = false; }; wheelEl.addEventListener('pointerup', wUp); wheelEl.addEventListener('pointercancel', wUp);
  const onKey = e => {
    const down = e.type === 'keydown', k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (demo) { key[k] = false; return; } key[k] = down;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) e.preventDefault();
    if (!down || e.repeat) return;
    if (k === 'q') toggle('sigL'); else if (k === 'e') toggle('sigR'); else if (k === 'b') toggle('belt'); else if (k === 'h') toggle('hand'); else if (k === 'v') toggle('view'); else if (k === 'Enter') toggle('eng'); else if (k === 'k') toggle('horn');
    else if (mode === 'manual' && '12345rn'.includes(k)) setGear(k.toUpperCase()); else if (mode === 'auto' && 'prnd'.includes(k)) setGear(k.toUpperCase());
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey); window.addEventListener('resize', resize);

  /* ----- màn chọn xe và kết quả ----- */
  function tapDone() { try { return JSON.parse(localStorage.getItem('gplx_tap_v1') || '{}'); } catch (_) { return {}; } }
  function showTapList() {
    ov.hidden = false; ov.style.justifyContent = 'flex-start'; const dn = tapDone();
    ov.innerHTML = `<h2>Tập lái xe số sàn</h2><p>7 bài tập có hướng dẫn từng bước. Làm đúng bước nào, bước sau hiện ra ở khung phía trên màn hình.</p>
      <p class="learn"><b>Cách đạp côn:</b> giữ nút Côn là đạp hết côn. Vẫn giữ ngón tay và vuốt dần lên trên để nhả côn từ từ. Thước trên nút cho biết độ đạp; khung vàng là vùng nửa côn (ăn côn). Thả tay ra là nhả côn nhanh.<br><b>Cách đạp ga:</b> chạm phần trên nút Ga là đệm ga nhẹ, phần dưới là ga mạnh; vuốt lên xuống để chỉnh. Thước xanh trên nút cho biết độ đạp ga.<br>Trên máy tính: giữ Shift để đạp côn, phím 1–5, R, N để vào số.</p>`
      + TAP_BAI.map((L0, i) => `<button class="opt${dn[L0.n] ? ' done' : ''}" data-o="lesson" data-v="${i}"><b>Bài ${L0.n}. ${L0.name}</b><span>${L0.tip}</span></button>`).join('')
      + `<button class="ghost" data-o="exit">Thoát</button>`;
  }
  function tapResult() {
    const L0 = TAP_BAI[lesson], ok = tap.ok;
    if (ok) { try { const d = tapDone(); d[L0.n] = (d[L0.n] || 0) + 1; localStorage.setItem('gplx_tap_v1', JSON.stringify(d)); } catch (_) { } }
    ov.hidden = false; ov.style.justifyContent = 'flex-start';
    const warns = tap.warns.length ? `<p>Cần chú ý:</p><ul class="warn">${tap.warns.map(w => `<li>${w.text}</li>`).join('')}</ul>` : '';
    ov.innerHTML = `<h2>Bài tập ${L0.n}. ${L0.name}</h2>
      <p><b class="${ok ? 'pass' : 'fail'}" style="font-size:20px">${ok ? (tap.warns.length ? 'Hoàn thành' : 'Hoàn thành tốt') : 'Chưa đạt'}</b>${ok ? '' : '<br>' + tap.fail + ' ở bước ' + (tap.step + 1) + ': ' + L0.steps[tap.step].t.split('.')[0].toLowerCase() + '.'}<br>Thời gian: ${Math.floor(T / 60)} phút ${Math.floor(T % 60)} giây</p>
      ${ok ? '' : `<p class="learn"><b>Cách sửa:</b> ${tap.fail === 'Xe bị chết máy' ? L0.stallTip : tap.fail === 'Xe tụt dốc quá 50 cm' ? 'Chỉ nhả phanh tay khi côn đã ăn (vòng tua tụt, đầu xe gồng lên) và vẫn đang giữ ga.' : tap.fail === 'Xe vượt qua vạch dừng' ? 'Giảm tốc sớm hơn, đạp côn khi dưới 10 km/h rồi phanh đều cho xe dừng trước vạch.' : 'Giữ vô lăng thẳng, xe đi giữa làn bên phải.'}</p>`}
      ${warns}<p class="learn"><b>Ghi nhớ:</b> ${L0.learn}</p>
      ${ok && lesson < TAP_BAI.length - 1 ? '<button class="go" data-o="lesson" data-v="' + (lesson + 1) + '">Bài tập tiếp theo</button>' : ''}
      <button class="${ok && lesson < TAP_BAI.length - 1 ? 'ghost' : 'go'}" data-o="lesson" data-v="${lesson}">Tập lại</button><button class="ghost" data-o="list">Chọn bài khác</button><button class="ghost" data-o="exit">Thoát</button>`;
  }
  function startLesson(i) {
    lesson = i; reset(); buildControls(); ov.hidden = true; ov.innerHTML = ''; running = true;
    const L0 = TAP_BAI[i], cm = $('#sCmd'); cm.textContent = 'Bài tập ' + L0.n + ': ' + L0.name; cm.className = 'cmd on'; cmdT = 4; say(L0.name); setTimeout(() => { if (running && tap && tap.step === 0) say(L0.steps[0].t.split('.')[0]); }, 1600);
  }
  function showSetup() {
    if (TAP) { showTapList(); return; }
    if (GUIDE) { guideSetup(); return; }
    ov.hidden = false; ov.style.justifyContent = '';
    ov.innerHTML = (ROAD ? `<h2>Thi đường trường mô phỏng</h2><p>Lái xe trên đường phố 4 làn, xử lý 11 tình huống liên tiếp theo hiệu lệnh của sát hạch viên. Xuất phát 100 điểm, đạt từ 80 điểm. Vi phạm quy tắc giao thông trừ 10 điểm. Gây va chạm, lên vỉa hè hoặc không làm theo hiệu lệnh của sát hạch viên thì bị truất quyền.${PROF ? ' Xe thi hạng ' + (opts.label || '') + ': ' + PROF.name.replace(/ \(.*\)$/, '').toLowerCase() + ', dài ' + String(PROF.total || PROF.len).replace('.', ',') + ' m' + (TR ? ' kể cả rơ-moóc' : '') + '. Giữ xe giữa làn, chú ý khoảng cách vì xe dài và phanh chậm hơn xe con.' + (TR ? ' Khi rẽ, rơ-moóc đi vào phía trong vệt bánh xe kéo nên phải ôm cua rộng.' : '') : ''}</p><button class="ghost" data-o="qa">Hỏi đáp đường trường và lỗi hay gặp</button>` : `<h2>Thi sa hình mô phỏng</h2><p>${PROF ? PROF.name + ': dài ' + String(PROF.total || PROF.len).replace('.', ',') + ' m' + (TR ? ' kể cả rơ-moóc' : '') + ', rộng ' + String(TR ? Math.max(PROF.wid, TR.wid || 0) : PROF.wid).replace('.', ',') + ' m. Lái xe qua ' + BL.filter(b => !b.skip).length + ' bài liên hoàn trong 18 phút, tốc độ trong hình không quá ' + LIM + ' km/h. ' + (TR ? 'Rơ-moóc đi vào phía trong vệt bánh xe kéo khi rẽ nên phải ôm cua rộng; khi lùi, đánh lái ngược chiều muốn rơ-moóc đi và chỉnh từng chút một.' : 'Xe dài nên vào cua phải đi rộng, chú ý đuôi xe quét vào trong khi rẽ.') : 'Lái xe qua 11 bài liên hoàn trong 18 phút.'} Xuất phát 100 điểm, đạt từ 80 điểm.</p>`) + `
      ${VP && VP.kind === 'bus' && opts.onSwitch ? `<div class="seg-v">${['D', 'D2'].map(id => `<button class="opt${VP.id === id ? ' on' : ''}" data-o="veh" data-v="${id}"><b>${HEAVY[id].name}</b><span>Dài ${String(HEAVY[id].len).replace('.', ',')} m, tối đa ${HEAVY[id].limit} km/h trong hình</span></button>`).join('')}</div>` : ''}
      ${MANUAL_ONLY ? `<div class="opt on"><b>Số sàn</b><span>${opts.label ? 'Xe hạng ' + opts.label : PROF ? 'Xe hạng ' + (TR ? 'CE' : VP.kind === 'bus' ? 'D' : 'C') : 'Xe tải, xe khách, đầu kéo'} thi bằng xe số sàn: có chân côn và cần số 1 đến 5. Nhả côn quá nhanh mà không đệm ga thì xe chết máy.</span></div>` : `
      <button class="opt${mode === 'auto' ? ' on' : ''}" data-o="mode" data-v="auto"><b>Số tự động</b><span>Vô lăng, ga, phanh và cần số P, R, N, D.</span></button>
      <button class="opt${mode === 'manual' ? ' on' : ''}" data-o="mode" data-v="manual"><b>Số sàn</b><span>Thêm chân côn và cần số 1 đến 5. Nhả côn quá nhanh mà không đệm ga thì xe chết máy.</span></button>`}
      <p>Kéo vô lăng để đánh lái, giữ nút Ga hoặc Phanh để đạp. Chạm phần trên nút Ga là đệm ga nhẹ, phần dưới là ga mạnh; vuốt lên xuống để chỉnh. Số sàn: giữ nút Côn là đạp hết côn, vẫn giữ và vuốt lên để nhả côn từ từ. Vuốt ngang trên màn hình để quay đầu xem gương chiếu hậu trái, phải, chạm đúp để nhìn thẳng lại. Bản đồ nhỏ góc phải giúp căn xe khi lùi; nút Đổi góc nhìn chuyển sang nhìn từ sau xe hoặc từ trên xuống. Trên máy tính dùng phím mũi tên.</p>
      <button class="go" data-o="start">Bắt đầu</button><button class="ghost" data-o="exit">Thoát</button>`;
  }
  function showQA() {
    ov.hidden = false;
    ov.style.justifyContent = 'flex-start';
    ov.innerHTML = `<h2>Hỏi đáp đường trường</h2><p>${QA_NOTE}</p>`
      + QA.map((g, i) => `<details${i === 0 ? ' open' : ''}><summary>${g.h}</summary><dl>${g.items.map(([q, a]) => `<dt>${q}</dt><dd>${a}</dd>`).join('')}</dl></details>`).join('')
      + `<details><summary>Lỗi bị trừ điểm nhiều nhất</summary><ul class="err">${COMMON_ERRORS.map(e => `<li style="display:list-item;background:none;padding:0">${e}</li>`).join('')}</ul></details>`
      + `<button class="go" data-o="back">Quay lại</button>`;
  }
  function showResult() {
    if (TAP) { tapResult(); return; }
    if (GUIDE && (demo || practice != null)) { guideResult(); return; }
    const pass = score >= PASS && !dqReason;
    ov.hidden = false; ov.style.justifyContent = '';
    ov.innerHTML = `<h2>Kết quả ${ROAD ? 'đường trường' : 'sa hình'}</h2><div class="big ${pass ? 'pass' : 'fail'}">${score}<span style="font-size:18px"> / 100</span></div>
      <p><b class="${pass ? 'pass' : 'fail'}" style="font-size:20px">${pass ? 'Đạt' : 'Không đạt'}</b>${dqReason ? '<br>Bị truất quyền: ' + dqReason + '.' : pass ? '' : '<br>Cần đạt từ ' + PASS + ' điểm.'}<br>Thời gian: ${Math.floor(T / 60)} phút ${Math.floor(T % 60)} giây.</p>
      ${log.length ? '<ul>' + log.map(l => `<li><span>${ROAD ? BL[l.bai - 1].name : 'Bài ' + l.bai}: ${l.text}</span>${l.points ? '<b>−' + l.points + '</b>' : ''}</li>`).join('') + '</ul>' : '<p>Không bị trừ điểm nào.</p>'}
      <button class="go" data-o="again">Lái lại</button><button class="ghost" data-o="exit">Thoát</button>`;
  }
  function overlayAct(o, v) {
    ov.scrollTop = 0;
    if (GUIDE && guideAct(o, v)) return;
    if (o === 'lesson') { startLesson(+v); return; }
    if (o === 'list') { showTapList(); return; }
    if (o === 'mode') { if (!MANUAL_ONLY) mode = v; showSetup(); }
    else if (o === 'veh') { if (VP && v !== VP.id) { const sw = opts.onSwitch, m0 = mode; unmount(); sw(v, m0); } }
    else if (o === 'qa') showQA();
    else if (o === 'back') showSetup();
    else if (o === 'start' || o === 'again') { if (o === 'again') { showSetup(); return; } reset(); buildControls(); ov.hidden = true; ov.innerHTML = ''; running = true; if (ROAD) command('Thắt dây an toàn, nổ máy, bật xi nhan trái rồi xuất phát'); else toast('Bài 1. Xuất phát'); }
    else if (o === 'exit') exit();
  }
  /* ----- luyện sa hình hạng B: đường mẫu trên sân, vệt bánh dự đoán, xe mẫu, màn hướng dẫn ----- */
  let gMesh = null, gFor = -1;
  function legBox(ls, m) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ls.forEach(l => l.pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); })); return { x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m }; }
  /* vẽ các chặng lên canvas 2D: px = (x − ox) × sc. Xanh lá: xe tiến. Vàng nét đứt: xe lùi. Khung trắng nét đứt: chỗ xe đỗ sau khi lùi. */
  function drawLegs(g, ls, sc, ox, oy, thick) {
    const P = (x, y) => [(x - ox) * sc, (y - oy) * sc];
    const line = l => { g.beginPath(); l.pts.forEach(([x, y], i) => { const [u, v] = P(x, y); i ? g.lineTo(u, v) : g.moveTo(u, v); }); };
    g.lineJoin = 'round'; g.lineCap = 'round';
    ls.forEach(l => { if (l.pts.length < 2) return; g.setLineDash([]); g.strokeStyle = 'rgba(11,18,32,.5)'; g.lineWidth = (thick + 0.18) * sc; line(l); g.stroke(); });
    ls.slice().sort((p, q) => p.dir - q.dir).reverse().forEach(l => {                                                 // đường lùi vẽ sau cùng để nổi lên trên đường tiến trùng chỗ
      if (l.pts.length < 2) return;
      g.strokeStyle = l.dir < 0 ? '#ffd21f' : '#39e27a'; g.lineWidth = thick * sc; g.setLineDash(l.dir < 0 ? [0.9 * sc, 0.55 * sc] : []); line(l); g.stroke(); g.setLineDash([]);
      g.fillStyle = l.dir < 0 ? '#ffd21f' : '#39e27a';
      for (let s = 1.6; s < l.len - 0.5; s += 3.2) {                                                               // mũi tên theo chiều xe chạy
        let j = 1; while (j < l.pts.length - 1 && l.cum[j] < s) j++;
        const a = l.pts[j - 1], b = l.pts[j], [u, v] = P(b[0], b[1]), an = Math.atan2(b[1] - a[1], b[0] - a[0]), r = Math.max(4, thick * 1.7 * sc);
        g.save(); g.translate(u, v); g.rotate(an); g.beginPath(); g.moveTo(r, 0); g.lineTo(-r * 0.7, r * 0.75); g.lineTo(-r * 0.7, -r * 0.75); g.closePath(); g.strokeStyle = 'rgba(11,18,32,.6)'; g.lineWidth = Math.max(1, 0.06 * sc); g.stroke(); g.fill(); g.restore();
      }
      if (l.dir < 0 && l.stop) {                                                                                  // tư thế xe khi đã đỗ xong
        const n = l.pts.length, e = l.pts[n - 1], b = l.pts[n - 3], hd = Math.atan2(b[1] - e[1], b[0] - e[0]), c = Math.cos(hd), s2 = Math.sin(hd);
        const cor = [[-0.9, -0.875], [WB + FOH, -0.875], [WB + FOH, 0.875], [-0.9, 0.875]].map(([d, w]) => P(e[0] + c * d - s2 * w, e[1] + s2 * d + c * w));
        g.setLineDash([0.5 * sc, 0.35 * sc]); g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.5, 0.12 * sc); g.beginPath(); cor.forEach(([u, v], i) => i ? g.lineTo(u, v) : g.moveTo(u, v)); g.closePath(); g.stroke(); g.setLineDash([]);
      }
    });
  }
  function buildGuideLayer(stI) {
    gFor = stI;
    if (gMesh) { scene.remove(gMesh); gMesh.geometry.dispose(); gMesh.material.map.dispose(); gMesh.material.dispose(); gMesh = null; }
    const ls = legsOf(stI); if (!ls.length) return;
    const b = legBox(ls, 2), bw = b.x1 - b.x0, bh = b.y1 - b.y0, sc = Math.min(14, 2048 / bw, 2048 / bh);
    const c = document.createElement('canvas'); c.width = Math.ceil(bw * sc); c.height = Math.ceil(bh * sc);
    drawLegs(c.getContext('2d'), ls, sc, b.x0, b.y0, 0.32);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    gMesh = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    gMesh.rotation.x = -Math.PI / 2; gMesh.position.set((b.x0 + b.x1) / 2, 0.025, (b.y0 + b.y1) / 2); gMesh.renderOrder = 2; scene.add(gMesh);
  }
  /* vệt bánh dự đoán: 6 m quãng đường bánh trước (khi tiến) hoặc bánh sau (khi lùi) sẽ lăn qua với góc lái hiện tại */
  const NTK = 25, tkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  const tkMesh = [0, 1].map(() => { const g = new THREE.BufferGeometry(), idx = []; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NTK * 6), 3)); for (let i = 0; i < NTK - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx); const m = new THREE.Mesh(g, tkMat); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; scene.add(m); return m; });
  function updTracks(vis) {
    tkMesh.forEach(m => { m.visible = vis; }); if (!vis) return;
    const back = car.gear === 'R', ds = back ? -0.25 : 0.25, k = Math.tan(car.steer) / WB, lon = back ? 0 : WB;
    [-HWH, HWH].forEach((w, side) => {
      const a = tkMesh[side].geometry.attributes.position; let x = car.x, y = car.y, th = car.th;
      for (let i = 0; i < NTK; i++) {
        const c = Math.cos(th), s = Math.sin(th), px = x + c * lon - s * w, py = y + s * lon + c * w;
        a.setXYZ(i * 2, px - s * 0.05, 0.035, py + c * 0.05); a.setXYZ(i * 2 + 1, px + s * 0.05, 0.035, py - c * 0.05);
        x += c * ds; y += s * ds; th += ds * k;
      }
      a.needsUpdate = true;
    });
  }
  function guideFrame() {
    if (demo && pil) trk.set(pil.P.li, pil.P.idx);
    else {
      trk.update(car.x, car.y, easy ? 0 : car.gear === 'R' ? -1 : 1);
      const L = LEGS[trk.li], N = LEGS[trk.li + 1];                                                                // tới cuối chặng, xe đứng yên mà chặng sau đổi chiều: chuyển sang chặng sau
      if (N && N.dir !== L.dir && trk.idx >= L.pts.length - 7 && Math.abs(car.v) < 0.05 && (easy || (N.dir < 0) === (car.gear === 'R'))) trk.set(trk.li + 1, 0);
    }
    if (gFor !== st) buildGuideLayer(st);
    const learn = demo || practice != null || easy;
    if (gMesh) gMesh.visible = learn && (showPath || demo);
    updTracks(learn && (showPath || demo));
  }
  function coach() {
    const n = LESSON[st].steps.length, L = demo && pil ? pil.leg : LEGS[trk.li], md = easy ? 'auto' : mode;
    if (!L || L.bai < st) return { k: 0, n, text: stepText(st, 0, md) };
    if (L.bai > st) return { k: n - 1, n, text: stepText(st, n - 1, md) };
    let k = L.step;
    const idx = demo && pil ? pil.P.idx : trk.idx, still = Math.abs(car.v) < 0.05;
    if (L.dir < 0 && L.stop && still && idx >= L.pts.length - 3) k = L.step + 1;                                  // đã lùi xong: bước "dừng hẳn"
    return { k, n, text: stepText(st, k, md) };
  }
  function refreshBar() {
    const b = $('#sDemo'); b.hidden = !demo;
    b.querySelector('[data-d=pause]').textContent = paused ? 'Tiếp tục' : 'Tạm dừng';
    b.querySelector('[data-d=speed]').textContent = speedX + '×';
  }
  function stopDemo() { demo = false; pil = null; paused = false; speedX = 1; Object.assign(ctl, { grab: false, thrH: false, brkH: false, cluH: false }); refreshBar(); }
  function demoAct(d) {
    if (!demo) return;
    if (d === 'pause') paused = !paused;
    else if (d === 'speed') speedX = speedX === 1 ? 2 : 1;
    else if (d === 'take') { stopDemo(); toast(easy ? 'Bạn tự lái tiếp: giữ ĐI để chạy' : 'Bạn tự lái tiếp từ đây'); return; }
    else if (d === 'stop') { const p0 = practice; stopDemo(); running = false; if (p0 != null) showLesson(p0); else guideSetup(); return; }
    refreshBar();
  }
  function startGuide(o) {
    practice = o.bai == null ? null : o.bai; demo = !!o.demo; demoAll = demo && practice == null;
    if (easy) mode = 'auto';
    reset(); buildControls(); ov.hidden = true; ov.innerHTML = ''; running = true; paused = false; speedX = 1; done = false;
    viewMode = demo || practice != null || easy ? 1 : 0; look.ty = look.tp = look.yaw = look.pitch = 0; look.touched = false;
    pil = demo ? pilot(papi, practice == null ? 0 : firstLeg(practice)) : null; if (!demo) ctl.grab = false;
    gFor = -1; refreshBar();
    const nm = practice == null ? '' : 'Bài ' + BL[practice].n + '. ' + BL[practice].name;
    toast(demo ? 'Xem mẫu: ' + (nm || 'cả 11 bài') : easy ? 'Giữ ĐI để chạy, thả ra hoặc giữ PHANH để dừng' : nm || 'Bài 1. Xuất phát');
    return true;
  }
  const HELP_REAL = 'Kéo vô lăng để đánh lái, giữ nút Ga hoặc Phanh để đạp. Chạm phần trên nút Ga là đệm ga nhẹ, phần dưới là ga mạnh. Số sàn: giữ nút Côn là đạp hết côn, vẫn giữ và vuốt lên để nhả côn từ từ. Vuốt ngang trên màn hình để nhìn gương; nút Đổi góc nhìn chuyển giữa buồng lái, sau xe và trên cao. Trên máy tính: phím mũi tên để lái, ga, phanh.';
  function guideSetup() {
    running = false; ov.hidden = false; ov.style.justifyContent = 'flex-start';
    const d = shDone(), nOk = Object.values(d).filter(x => x && x.pass).length;
    ov.innerHTML = `<h2>Thi sa hình mô phỏng</h2><p>Hạng B: 11 bài liên hoàn trong 18 phút, xuất phát 100 điểm, đạt từ 80 điểm. Bài nào cũng có xe mẫu lái trước cho bạn xem rồi làm theo.</p>
      <div class="seg-v"><button class="opt${easy ? ' on' : ''}" data-o="drv" data-v="easy"><b>Chế độ dễ</b><span>4 nút: trái, phải, đi, phanh. App tự vào số tiến, lùi; có đường mẫu vẽ trên sân.</span></button>
      <button class="opt${easy ? '' : ' on'}" data-o="drv" data-v="real"><b>Lái như thi thật</b><span>Vô lăng, cần số, ga, phanh, xi nhan, dây an toàn, phanh tay.</span></button></div>
      ${easy ? '' : `<div class="row2"><button class="opt sm${mode === 'auto' ? ' on' : ''}" data-o="mode" data-v="auto"><b>Số tự động</b></button><button class="opt sm${mode === 'manual' ? ' on' : ''}" data-o="mode" data-v="manual"><b>Số sàn</b></button></div>`}
      <button class="go" data-o="list">Luyện từng bài${nOk ? ' · đã đạt ' + nOk + '/11' : ''}</button>
      <button class="go2" data-o="start">Thi liên hoàn 11 bài</button>
      <button class="ghost" data-o="demofull">Xem xe mẫu chạy cả 11 bài</button>
      ${easy ? '' : '<p>' + HELP_REAL + '</p>'}
      <button class="ghost" data-o="exit">Thoát</button>`;
  }
  function guideList() {
    running = false; ov.hidden = false; ov.style.justifyContent = 'flex-start'; const d = shDone();
    ov.innerHTML = `<h2>Luyện từng bài</h2><p>Chọn một bài để xem mục tiêu, cách làm và xe mẫu, rồi tự lái. Mỗi bài chấm riêng, đạt từ 80 điểm.</p>`
      + BL.map((b, i) => { const r = d[i + 1]; return `<button class="opt sm${r && r.pass ? ' done' : ''}" data-o="bai" data-v="${i}"><b>Bài ${b.n}. ${b.name}${r ? '<em>' + (r.pass ? 'Đạt' : 'Chưa đạt') + ' · cao nhất ' + r.best + '</em>' : ''}</b></button>`; }).join('')
      + `<button class="ghost" data-o="setup">Quay lại</button>`;
  }
  function showLesson(i) {
    pick = i = Math.max(0, Math.min(BL.length - 1, i)); running = false; ov.hidden = false; ov.style.justifyContent = 'flex-start';
    const L0 = LESSON[i], md = easy ? 'auto' : mode;
    ov.innerHTML = `<div class="ls-head"><span>Bài ${i + 1}/11 · ${easy ? 'chế độ dễ' : mode === 'manual' ? 'số sàn' : 'số tự động'}</span></div><h2>${BL[i].name}</h2>
      <canvas class="ls-map" id="sLsMap"></canvas>
      <div class="blk"><h3>Mục tiêu</h3><p>${L0.goal}</p></div>
      <div class="blk"><h3>Cách làm</h3><ol>${L0.steps.map((_, k) => '<li>' + stepText(i, k, md) + '</li>').join('')}</ol></div>
      <div class="blk"><h3>Lỗi bị trừ điểm</h3><ul>${L0.pen.map(([t, p]) => `<li><span>${t}</span><b>−${p}</b></li>`).join('')}</ul><p style="font-size:12.5px;margin-top:8px;color:#8fa0c4">Lỗi chung ở mọi bài: ${COMMON.pen.map(([t, p]) => t.charAt(0).toLowerCase() + t.slice(1) + ' (−' + p + ')').join('; ')}.</p></div>
      <div class="blk"><h3>Trượt ngay</h3><p>${L0.dq.concat(COMMON.dq).join('; ')}.</p></div>
      <p>Đường xanh là chỗ xe tiến, đường vàng nét đứt là chỗ xe lùi, khung trắng nét đứt là chỗ xe đỗ.</p>
      <button class="go" data-o="demo">Xem mẫu</button>
      <button class="go2" data-o="self">Tự lái${easy ? ' (chế độ dễ)' : ''}</button>
      <button class="opt sm${showPath ? ' on' : ''}" data-o="path"><b>Đường mẫu trên sân khi tự lái: ${showPath ? 'bật' : 'tắt'}</b></button>
      <div class="row2">${i > 0 ? `<button class="ghost" data-o="bai" data-v="${i - 1}">‹ Bài ${i}</button>` : '<span></span>'}${i < BL.length - 1 ? `<button class="ghost" data-o="bai" data-v="${i + 1}">Bài ${i + 2} ›</button>` : ''}</div>
      <button class="ghost" data-o="list">Chọn bài khác</button>`;
    drawLessonMap(i);
  }
  function drawLessonMap(i) {
    const c = $('#sLsMap'); if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), Wc = c.clientWidth || 340, ls = legsOf(i);
    const trim = (l, from, to) => Object.assign({}, l, { pts: l.pts.filter((_, j) => l.cum[j] >= from && l.cum[j] <= to) });
    let fl = ls.filter(l => l.pts.length > 1).map((l, k, A) => k === A.length - 1 && A.length > 1 ? trim(l, 0, 14) : k === 0 && A.length > 1 ? trim(l, l.len - 14, l.len) : l);
    const rv = fl.findIndex(l => l.dir < 0);                                                                           // bài ghép xe: phóng to quanh chỗ lùi
    if (rv > 0) { const last = fl.map(l => l.dir).lastIndexOf(-1); fl = [trim(fl[rv - 1], fl[rv - 1].len - 7, fl[rv - 1].len)].concat(fl.slice(rv, last + 1), fl[last + 1] ? [trim(fl[last + 1], 0, 6)] : []); }
    const b = legBox(fl.length ? fl : ls, 5);
    let bw = b.x1 - b.x0, bh = b.y1 - b.y0; const Hc = Math.max(150, Math.min(260, Wc * bh / bw)), asp = Wc / Hc;
    if (bw / bh < asp) { const nw = bh * asp; b.x0 -= (nw - bw) / 2; bw = nw; } else { const nh = bw / asp; b.y0 -= (nh - bh) / 2; bh = nh; }
    c.style.height = Hc + 'px'; c.width = Math.round(Wc * dpr); c.height = Math.round(Hc * dpr);
    const g = c.getContext('2d'), sc = c.width / bw;
    g.fillStyle = '#5d9c4e'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(tex, b.x0 * YPPM, b.y0 * YPPM, bw * YPPM, bh * YPPM, 0, 0, c.width, c.height);
    const f0 = fl[0] && fl[0].pts.length > 1 ? fl[0] : null, P0 = f0 ? { x: f0.pts[0][0], y: f0.pts[0][1], th: Math.atan2(f0.pts[1][1] - f0.pts[0][1], f0.pts[1][0] - f0.pts[0][0]) } : startPose(i), cs = Math.cos(P0.th), sn = Math.sin(P0.th);   // xe ở đầu đoạn đường mẫu trên sơ đồ
    const cor = [[-0.9, -0.875], [WB + FOH, -0.875], [WB + FOH, 0.875], [-0.9, 0.875]].map(([d, w]) => [(P0.x + cs * d - sn * w - b.x0) * sc, (P0.y + sn * d + cs * w - b.y0) * sc]);
    g.globalAlpha = 0.8; g.fillStyle = '#2563eb'; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5 * dpr; g.beginPath(); cor.forEach(([u, v], k) => k ? g.lineTo(u, v) : g.moveTo(u, v)); g.closePath(); g.fill(); g.stroke(); g.globalAlpha = 1;
    drawLegs(g, ls, sc, b.x0, b.y0, Math.max(0.28, 3.2 * dpr / sc));                                              // đường mẫu vẽ đè lên xe
  }
  function guideResult() {
    ov.hidden = false; ov.style.justifyContent = 'flex-start';
    const pass = score >= PASS && !dqReason, n = practice, tm = Math.floor(T / 60) + ' phút ' + Math.floor(T % 60) + ' giây';
    const logs = log.length ? '<ul>' + log.map(l => `<li><span>${n == null ? 'Bài ' + l.bai + ': ' : ''}${l.text}</span>${l.points ? '<b>−' + l.points + '</b>' : ''}</li>`).join('') + '</ul>' : '<p>Không bị trừ điểm nào.</p>';
    if (demo) {
      ov.innerHTML = `<h2>${n != null ? 'Đã xem mẫu bài ' + (n + 1) : 'Đã xem mẫu cả 11 bài'}</h2>
        <p>${n != null ? 'Bài ' + BL[n].n + '. ' + BL[n].name + '. ' : ''}Xe mẫu ${dqReason ? 'bị truất quyền: ' + dqReason : 'được ' + score + '/100 điểm'}, mất ${tm}.</p>${log.length ? logs : ''}
        <button class="go" data-o="self2">Tự lái ${n != null ? 'bài này' : 'cả 11 bài'}</button><button class="ghost" data-o="redemo">Xem lại</button>
        <button class="ghost" data-o="list">Chọn bài khác</button><button class="ghost" data-o="exit">Thoát</button>`;
      return;
    }
    ov.innerHTML = `<h2>Bài ${BL[n].n}. ${BL[n].name}</h2><div class="big ${pass ? 'pass' : 'fail'}">${score}<span style="font-size:18px"> / 100</span></div>
      <p><b class="${pass ? 'pass' : 'fail'}" style="font-size:20px">${pass ? 'Đạt' : 'Không đạt'}</b>${dqReason ? '<br>Bị truất quyền: ' + dqReason + '.' : pass ? '' : '<br>Cần đạt từ ' + PASS + ' điểm.'}<br>Thời gian: ${tm}.</p>${logs}
      ${pass && n < BL.length - 1 ? '<button class="go" data-o="nextbai">Sang bài ' + (n + 2) + '</button>' : ''}
      <button class="${pass && n < BL.length - 1 ? 'go2' : 'go'}" data-o="again">Lái lại</button><button class="ghost" data-o="redemo">Xem mẫu</button>
      <button class="ghost" data-o="list">Chọn bài khác</button><button class="ghost" data-o="exit">Thoát</button>`;
  }
  function guideAct(o, v) {
    switch (o) {
      case 'drv': easy = v === 'easy'; if (easy) mode = 'auto'; guideSetup(); return true;
      case 'mode': mode = v; guideSetup(); return true;
      case 'setup': guideSetup(); return true;
      case 'list': guideList(); return true;
      case 'bai': showLesson(+v); return true;
      case 'path': showPath = !showPath; showLesson(pick); return true;
      case 'demo': return startGuide({ bai: pick, demo: true });
      case 'self': return startGuide({ bai: pick, demo: false });
      case 'start': return startGuide({ bai: null, demo: false });
      case 'demofull': return startGuide({ bai: null, demo: true });
      case 'self2': return startGuide({ bai: practice, demo: false });
      case 'redemo': return startGuide({ bai: practice, demo: true });
      case 'again': if (practice != null) return startGuide({ bai: practice, demo: false }); guideSetup(); return true;
      case 'nextbai': showLesson(practice + 1); return true;
    }
    return false;
  }

  function exit() { unmount(); if (opts.onExit) opts.onExit(); }
  function unmount() {
    cancelAnimationFrame(raf); running = false;
    window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('resize', resize);
    glc.removeEventListener('pointerdown', lookDown); glc.removeEventListener('pointermove', lookMove); glc.removeEventListener('pointerup', lookUp); glc.removeEventListener('pointercancel', lookUp); window.removeEventListener('resize', onShiftResize); root.removeEventListener('pointermove', onCluMove); window.removeEventListener('pointerup', release); window.removeEventListener('blur', release); root.removeEventListener('pointerdown', onDown); root.removeEventListener('pointerup', onUp); root.removeEventListener('pointercancel', onUp);
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); disposables.forEach(t => t.dispose()); renderer.dispose();
    root.innerHTML = ''; root.hidden = true; if (window.__sim && window.__sim.root === root) delete window.__sim;
  }
  reset(); buildControls(); resize(); showSetup(); raf = requestAnimationFrame(loop);
  /* Cổng kiểm thử: chạy mô phỏng không cần vẽ hình */
  window.__sim = { tex, K, WB, VP, PROF, TR, CEN, FOH, HWH, LANE, SLOT7, get dbg() { return { THREE, scene, carG, cockpit, cabFrame, extIn, extOut, cam, mirrors, hv, hcab, extMirs }; }, root, car, ctl, BAI: BL, get road() { return road; }, get F() { return F; }, pts, drivable, light, look, mirrors, get extCar() { return extCar; }, setView(v) { viewMode = v; }, get st() { return st; }, get score() { return score; }, get T() { return T; }, set T(v) { T = v; }, get log() { return log; }, get dq() { return dqReason; }, get done() { return done; }, get mode() { return mode; },
    begin(m) { mode = MANUAL_ONLY ? 'manual' : m; reset(); buildControls(); ov.hidden = true; running = false; },
    guide: { start(o) { return startGuide(o); }, get pil() { return pil; }, get trk() { return trk; }, act: (o, v) => overlayAct(o, v), get state() { return { practice, demo, easy, showPath, paused, speedX, st, done, score, dq: dqReason }; }, ez, set paused(v) { paused = v; }, set easy(v) { easy = v; } }, run(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n && !done; i++) step(1 / 60); }, setGear(g) { car.gear = g; }, setStage(n) { st = n; stageT = 0; prev = null; }, lesson(i) { lesson = i; reset(); buildControls(); ov.hidden = true; running = false; }, get tap() { return tap; }, hillH };
  return unmount;
}
