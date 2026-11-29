/* Sa hình hạng B: đường mẫu từng bài, xe mẫu tự lái và nội dung hướng dẫn.
   Đường mẫu là quỹ đạo tâm cầu sau (giữa hai bánh sau), đơn vị mét, cùng hệ toạ độ với yard.js.
   Mỗi chặng (leg) đi một chiều (tiến hoặc lùi), gắn với một bài và một bước hướng dẫn. */
import { Y, LANES, SLOTS, l6path, vetY, L6Y } from './yard.js';

const WB = 2.6, FOH = 0.9, HWH = 0.75, NOSE = WB + FOH;            // xe con hạng B: chiều dài cơ sở, đầu xe trước cầu trước, nửa vệt bánh
const RP = 4.3;                                                      // bán kính quay cầu sau khi đỗ xe (lái gần hết, còn dư để bám đường)

/* ----- nội dung hướng dẫn (chỉ số bài = trạng thái st của bộ chấm, 0..10) ----- */
export const LESSON = [
  { goal: 'Kiểm tra thao tác chuẩn bị và khởi hành: thắt dây an toàn, bật xi nhan trái, cho xe qua vạch xuất phát trong 20 giây rồi tắt xi nhan.',
    steps: ['Thắt dây an toàn, nhả phanh tay, vào số ({S1}).', 'Bật xi nhan trái rồi cho xe chạy qua vạch xuất phát trong 20 giây.', 'Qua vạch xuất phát thì tắt xi nhan trái.'],
    pen: [['Không thắt dây an toàn', 5], ['Không bật xi nhan trái khi xuất phát', 5], ['Quá 20 giây mới qua vạch xuất phát', 5], ['Không tắt xi nhan sau khi xuất phát', 5]], dq: [] },
  { goal: 'Kiểm tra dừng xe đúng vị trí trước vạch dành cho người đi bộ rồi khởi hành an toàn.',
    steps: ['Giảm tốc từ xa khi thấy vạch dừng.', 'Dừng hẳn xe, đầu xe cách vạch dừng không quá 50 cm.', 'Khởi hành, đi qua vạch người đi bộ.'],
    pen: [['Dừng xe chưa đến vạch dừng (cách quá 50 cm)', 5], ['Dừng xe quá vạch dừng', 5], ['Không dừng xe ở vạch dừng', 5]], dq: [] },
  { goal: 'Kiểm tra dừng xe đúng vạch trên dốc và khởi hành ngang dốc êm, không để xe tụt.',
    steps: ['Lên dốc, giảm tốc khi gần vạch dừng.', 'Dừng xe, đầu xe cách vạch dừng không quá 50 cm, giữ phanh.', 'Khởi hành trong 30 giây: {HILL}', 'Xuống dốc, rẽ trái lên đường bên phải.'],
    pen: [['Dừng xe chưa đến vạch hoặc quá vạch dừng', 5], ['Không dừng xe ở vạch dừng', 5], ['Quá 30 giây mới khởi hành', 5]], dq: ['Xe tụt dốc quá 50 cm'] },
  { goal: 'Kiểm tra lái xe qua vệt bánh xe và hai góc vuông của hình chữ Z, không để bánh đè vạch.',
    steps: ['Rẽ trái vào hình chữ Z có chữ B ở đầu hình.', 'Đi thẳng, cho hai bánh bên phải lăn trên vệt vàng.', 'Tới góc thứ nhất, đi chậm và đánh lái phải.', 'Tới góc thứ hai, đánh lái trái.', 'Ra đường trục thì rẽ phải.'],
    pen: [['Bánh xe đè vạch', 5], ['Bánh xe đè vạch quá 5 giây (mỗi 5 giây)', 5]], dq: ['Bánh bên phải không đi qua vệt bánh xe', 'Không vào hình của hạng B'] },
  { goal: 'Kiểm tra chấp hành đèn tín hiệu khi đi thẳng qua ngã tư.',
    steps: ['Đi thẳng tới ngã tư, nhìn đèn tín hiệu.', 'Đèn đỏ hoặc vàng thì dừng trước vạch dừng.', 'Đèn xanh thì đi thẳng qua ngã tư.'],
    pen: [['Vượt đèn đỏ', 10]], dq: [] },
  { goal: 'Kiểm tra lái xe qua đường vòng quanh co hình chữ S, không để bánh đè vạch.',
    steps: ['Tới đường trên, rẽ phải.', 'Rẽ phải vào hình chữ S có chữ B ở đầu hình.', 'Cua trái: đi ôm sát bên phải hình.', 'Cua phải: đi ôm sát bên trái hình.', 'Ra đường giữa thì rẽ trái.'],
    pen: [['Bánh xe đè vạch', 5], ['Bánh xe đè vạch quá 5 giây (mỗi 5 giây)', 5]], dq: ['Không vào hình quanh co của hạng B'] },
  { goal: 'Kiểm tra lùi ghép xe dọc vào chuồng bên phải, cả xe nằm gọn trong chuồng, không đè vạch.',
    steps: ['Đi chậm qua chuồng, sườn phải cách mép đường khoảng 2 m. Dừng khi đuôi xe qua mép xa của chuồng khoảng 2 m.', 'Vào số lùi, đánh lái phải gần hết vòng rồi lùi chậm cho đuôi xe vào chuồng.', 'Xe thẳng với chuồng thì trả lái thẳng, lùi tiếp.', 'Dừng hẳn khi cả xe nằm gọn trong chuồng.', 'Vào số tiến, đi thẳng ra, đầu xe qua mép đường thì đánh lái phải.', 'Trả lái, về giữa đường đi tiếp.'],
    pen: [['Bánh xe đè vạch chuồng', 5], ['Bánh xe đè vạch quá 5 giây (mỗi 5 giây)', 5]], dq: ['Không ghép được xe vào chuồng'] },
  { goal: 'Kiểm tra dừng xe đúng vị trí trước đường sắt rồi đi qua an toàn.',
    steps: ['Rẽ trái lên đường bên phải.', 'Dừng hẳn xe, đầu xe cách vạch dừng không quá 50 cm.', 'Khởi hành, đi qua đường sắt.'],
    pen: [['Dừng xe chưa đến vạch hoặc quá vạch dừng', 5], ['Không dừng xe ở vạch dừng', 5]], dq: [] },
  { goal: 'Kiểm tra tăng tốc và giảm tốc (thay số) trên đoạn đường bằng.',
    steps: ['Lên đường trên thì rẽ trái.', 'Tăng tốc trên 24 km/h trước biển thứ hai{UP}.', 'Giảm xuống dưới 24 km/h trước biển thứ ba{DN}.'],
    pen: [['Chưa đạt trên 24 km/h trước biển thứ hai', 5], ['Chưa giảm dưới 24 km/h trước biển thứ ba', 5]], dq: [] },
  { goal: 'Kiểm tra lùi ghép xe ngang vào ô đỗ bên phải (kiểu đỗ dọc lề đường), cả xe nằm gọn trong ô, không đè vạch.',
    steps: ['Rẽ trái xuống đường bên trái.', 'Đi chậm song song ô đỗ, sườn phải cách vạch khoảng 0,5 m. Dừng khi đuôi xe qua mép cuối ô khoảng 0,5 m.', 'Vào số lùi, đánh lái phải, lùi chéo cho đuôi xe vào ô (xe nghiêng khoảng 45 độ).', 'Đánh lái trái, lùi tiếp cho xe song song với ô.', 'Dừng hẳn khi cả xe nằm gọn trong ô.', 'Vào số tiến, đánh lái trái đưa xe ra, rồi trả lái về đường.'],
    pen: [['Bánh xe đè vạch ô đỗ', 5], ['Bánh xe đè vạch quá 5 giây (mỗi 5 giây)', 5]], dq: ['Không ghép được xe vào ô đỗ'] },
  { goal: 'Kiểm tra kết thúc bài thi: bật xi nhan phải rồi cho xe qua vạch kết thúc.',
    steps: ['Bật xi nhan phải.', 'Cho xe qua vạch kết thúc.'],
    pen: [['Không bật xi nhan phải khi kết thúc', 5]], dq: [] }
];
export const COMMON = { pen: [['Chạy quá 24 km/h (mỗi 3 giây, trừ bài 9)', 1], ['Tốc độ động cơ quá 4000 vòng/phút', 5], ['Thực hiện một bài quá 2 phút', 5], ['Xe bị chết máy (số sàn)', 5]], dq: ['Xe đi ra ngoài hình sát hạch', 'Đi vào hình của hạng xe khác'] };
export function stepText(st, k, mode) {
  const t = (LESSON[st].steps[k] || '');
  return t.replace('{S1}', mode === 'manual' ? 'số 1' : 'số D')
    .replace('{HILL}', mode === 'manual' ? 'nửa côn, đệm ga, nhả phanh từ từ để xe không tụt.' : 'nhả phanh, đạp ga nhẹ để xe không tụt.')
    .replace('{UP}', mode === 'manual' ? ' và lên số 2' : '').replace('{DN}', mode === 'manual' ? ' và về số 1' : '');
}

/* ----- lộ trình ----- */
export let SL = 2.0, KM = 0.22;
export function setParams(o) { if (o.SL) SL = o.SL; if (o.KM) KM = o.KM; return route(); }
function follow(path, x, y, th, Ld, kmax, end) {                                                                 // xe ảo (mô hình xe đạp, tâm cầu sau) bám đường gấp khúc bằng pure pursuit
  const out = [[x, y]]; let j = 0, acc = 0;
  for (let it = 0; it < 4000; it++) {
    while (j < path.length - 1 && (Math.hypot(path[j][0] - x, path[j][1] - y) < Ld || (path[j][0] - x) * Math.cos(th) + (path[j][1] - y) * Math.sin(th) < 0)) j++;
    const al = Math.atan2(path[j][1] - y, path[j][0] - x) - th, k = Math.max(-kmax, Math.min(kmax, 2 * Math.sin(al) / Ld));
    x += Math.cos(th) * 0.05; y += Math.sin(th) * 0.05; th += k * 0.05; acc += 0.05;
    if (acc >= 0.25 - 1e-9) { out.push([x, y]); acc = 0; }
    if (end(x, y)) { out.push([x, y]); break; }
  }
  return out;
}
function route() {
  const legs = []; let cur = null, bai = 0;
  const pt = () => cur.pts[cur.pts.length - 1];
  function leg(step, dir, v, o = {}) { const p0 = legs.length ? legs[legs.length - 1].pts.slice(-1)[0] : o.from; cur = Object.assign({ bai, step, dir, v, pts: [p0.slice()] }, o); delete cur.from; legs.push(cur); return cur; }
  function to(x, y) { const [x0, y0] = pt(), n = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 0.25)); for (let j = 1; j <= n; j++) cur.pts.push([x0 + (x - x0) * j / n, y0 + (y - y0) * j / n]); }
  function arc(cx, cy, r, a0, a1) { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * Math.PI / 180 * r / 0.25)); for (let i = 1; i <= n; i++) { const t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; cur.pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } }
  const a = LANES.B.L4, s6 = LANES.B.L6, R = 4.5;
  const x0 = Y.START - NOSE - 2;
  /* bài 1 */
  bai = 0;
  leg(0, 1, 0, { from: [x0, Y.R1], act: ['belt', 'hand', 'gear', 'sigL'] });
  leg(1, 1, 2.4); to(Y.START + 1.5 - NOSE, Y.R1);
  leg(2, 1, 3, { sig: 0 }); to(Y.START + 9 - NOSE, Y.R1);
  /* bài 2 */
  bai = 1;
  leg(0, 1, 3); to(Y.CROSS - 9, Y.R1);
  leg(1, 1, 1.6, { stop: 1.5 }); to(Y.CROSS - 0.2 - NOSE, Y.R1);
  leg(2, 1, 3); to(Y.CROSS + 10 - NOSE, Y.R1);
  /* bài 3 */
  bai = 2;
  leg(0, 1, 3); to(Y.HILL.stop - 8, Y.R1);
  leg(1, 1, 1.6, { stop: 2.5 }); to(Y.HILL.stop - 0.2 - NOSE, Y.R1);
  leg(2, 1, 2.2, { hill: true }); to(Y.HILL.stop + 4, Y.R1);
  leg(3, 1, 3); to(176, Y.R1); arc(182, 132, 8, 90, 0);
  /* bài 4: chữ Z */
  bai = 3;
  leg(0, 1, 2.2); to(Y.R2, a.y + R + 1); arc(Y.R2 - R, a.y + R, R, 0, -90);
  /* chữ Z: bánh phải trên vệt vàng, rồi ôm ra phía ngoài góc thứ nhất (rẽ phải) và đi sát phía trong góc thứ hai (rẽ trái).
     Số đo dò bằng mặt nạ sân để cả 4 bánh cách vạch ít nhất 0,4 m: y0, y2 là tâm cầu sau ở hai nhánh ngang, xm ở nhánh dọc */
  const yv = vetY('B') + HWH, y0 = a.y + 0.7, y2 = a.y - a.rise - 0.2, xm = 150.5, R1 = 4.0, R2 = y0 - R1 - y2;
  leg(1, 1, 2.0); to(188 - R, yv); to(165, yv);
  leg(2, 1, 1.0); to(xm + R1 + 1.5, y0); to(xm + R1, y0); arc(xm + R1, y0 - R1, R1, 90, 180);
  leg(3, 1, 1.0); arc(xm - R2, y2 + R2, R2, 0, -90); to(xm - R2 - 6, y2);
  leg(4, 1, 2.4); to(96 + R, a.y - a.rise); arc(Y.R5 + R, a.y - a.rise - R, R, 90, 180);
  /* bài 5: ngã tư */
  bai = 4;
  leg(0, 1, 3); to(Y.R5, Y.LIGHT + 14);
  leg(1, 1, 2, { light: true }); to(Y.R5, Y.LIGHT + 0.2 + NOSE);
  leg(2, 1, 3); to(Y.R5, Y.R6 - 9);
  /* bài 6: quanh co */
  bai = 5;
  leg(0, 1, 3); to(Y.R5, 12.5 + R); arc(Y.R5 + R, 12.5 + R, R, 180, 270);
  /* vào hình chữ S, qua hai khúc cua, ra đường giữa: đường tâm cong gắt hơn bán kính quay của xe nên cho xe ảo bám đường tâm
     (nhìn trước SL m, giới hạn độ cong) để có quỹ đạo cầu sau lái được, rồi chia thành các bước */
  const yA = 54.6, s7 = SLOTS.B7, cx7 = (s7.x0 + s7.x1) / 2, py7 = s7.y1 - 0.9 - 0.5;   // ghép dọc: tâm cầu sau khi đỗ
  const c6 = [[s6.x - 7, 12.5], [s6.x - 3, 12.9], [s6.x, 15.5]].concat(l6path('B').slice(3, -1), [[s6.x, L6Y.y1], [s6.x + 1.5, yA - 1], [s6.x + 4, yA], [s6.x + 20, yA]]);
  const fp = follow(c6, pt()[0], pt()[1], 0, SL, KM, (x, y) => x >= s6.x + 7 && y > 50);
  const cut = (y0, y1) => fp.filter(([, y]) => y > y0 && y <= y1);
  leg(1, 1, 2); fp.filter(q => q[1] <= L6Y.y0 + 2.5).slice(1).forEach(q => cur.pts.push(q));
  leg(2, 1, 2); cut(L6Y.y0 + 2.5, (L6Y.y0 + L6Y.y1) / 2).forEach(q => cur.pts.push(q));
  leg(3, 1, 2); cut((L6Y.y0 + L6Y.y1) / 2, L6Y.y1 - 3).forEach(q => cur.pts.push(q));
  leg(4, 1, 2); fp.filter(q => q[1] > L6Y.y1 - 3).forEach(q => cur.pts.push(q));
  /* bài 7: ghép xe dọc (lùi vào chuồng bên phải) */
  bai = 6;
  const c7 = [cx7 + RP, yA + RP];
  leg(0, 1, 1.6, { stop: 1.2 }); to(c7[0], yA);
  leg(1, -1, 0.7, { look: 1.5 }); arc(c7[0], c7[1], RP, -90, -180);
  leg(2, -1, 0.6, { stop: 2, look: 1.6 }); to(cx7, py7);
  leg(4, 1, 0.8, { look: 1.6 }); to(cx7, c7[1]); arc(c7[0], c7[1], RP, 180, 270);
  leg(5, 1, 3); to(c7[0] + 6, Y.R6); to(180, Y.R6);
  /* bài 8: đường sắt */
  bai = 7;
  leg(0, 1, 2.6); arc(180, Y.R6 - 10, 10, 90, 0);
  leg(1, 1, 1.6, { stop: 1.5 }); to(Y.R2, Y.RAIL.stop + 0.2 + NOSE);
  leg(2, 1, 3); to(Y.R2, 18);
  /* bài 9: thay số */
  bai = 8;
  leg(0, 1, 3); to(Y.R2, 16.5); arc(181, 16.5, 9, 0, -90); to(Y.GEAR.s1 + 1, 7.5);
  leg(1, 1, 8.2, { gear2: true, keep: true }); to(Y.GEAR.s2 + NOSE - 2.5, 7.5);
  leg(2, 1, 3.4); to(Y.R5 - 4, 7.5);
  /* bài 10: ghép xe ngang (đỗ dọc lề đường bên phải) */
  bai = 9;
  const s10 = SLOTS.B10, xs = s10.x1 + 0.6 + 0.875, cx10 = (s10.x0 + s10.x1) / 2;                       // xs: tâm cầu sau khi chạy song song ô, sườn phải cách vạch 0,6 m
  const pyP = (s10.y0 + s10.y1) / 2 - (NOSE - 0.9) / 2;                                                   // tâm cầu sau khi đỗ: thân xe (−0,9..+3,5) nằm giữa ô
  const dx = xs - cx10, phi = Math.acos(1 - dx / (2 * RP)), dy = 2 * RP * Math.sin(phi), yS = pyP + dy;
  leg(0, 1, 3); to(24, 7.5); arc(24, 16.5, 9, -90, -180); to(Y.R8, 58);
  leg(1, 1, 1.6, { stop: 1.2 }); to(xs, 68); to(xs, yS);
  const cA = [xs - RP, yS], pA = [cA[0] + RP * Math.cos(-phi), cA[1] + RP * Math.sin(-phi)], cB = [2 * pA[0] - cA[0], 2 * pA[1] - cA[1]];
  leg(2, -1, 0.7, { look: 1.4 }); arc(cA[0], cA[1], RP, 0, -phi * 180 / Math.PI);
  leg(3, -1, 0.6, { stop: 2, look: 1.4 }); arc(cB[0], cB[1], RP, Math.atan2(pA[1] - cB[1], pA[0] - cB[0]) * 180 / Math.PI, 180);
  const E1 = 4.1, E2 = RP, phe = Math.acos(1 - (Y.R8 - pt()[0]) / (E1 + E2)), cE = [pt()[0] + E1, pt()[1]];      // tiến ra: cung trái hơi gắt cho đầu xe bên phải không quét vào góc ô
  const pE = [cE[0] + E1 * Math.cos(Math.PI - phe), cE[1] + E1 * Math.sin(Math.PI - phe)], cF = [pE[0] + (pE[0] - cE[0]) / E1 * E2, pE[1] + (pE[1] - cE[1]) / E1 * E2];
  leg(5, 1, 0.9); arc(cE[0], cE[1], E1, 180, 180 - phe * 180 / Math.PI); arc(cF[0], cF[1], E2, Math.atan2(pE[1] - cF[1], pE[0] - cF[0]) * 180 / Math.PI, 0);
  leg(5, 1, 2.6); to(Y.R8, 92);
  /* bài 11 */
  bai = 10;
  leg(0, 1, 3, { sig: 1 }); to(Y.R8, 104);
  leg(1, 1, 3); to(Y.R8, Y.FIN + 6);
  legs.forEach((l, i) => {
    l.i = i; let s = 0; l.cum = l.pts.map((q, j) => j ? (s += Math.hypot(q[0] - l.pts[j - 1][0], q[1] - l.pts[j - 1][1])) : 0); l.len = s;
    const n = l.pts.length, P = l.pts;                                                                         // độ cong có dấu (dương: góc hướng tăng), theo chiều đi của chặng
    l.hd = P.map((q, j) => { const a0 = P[Math.max(0, j - 1)], b0 = P[Math.min(n - 1, j + 1)]; return Math.atan2(b0[1] - a0[1], b0[0] - a0[0]); });
    l.kap = P.map((q, j) => { if (j < 2 || j > n - 3) return 0; const A = P[j - 2], B = P[j], C = P[j + 2], cr = (B[0] - A[0]) * (C[1] - B[1]) - (B[1] - A[1]) * (C[0] - B[0]), d = Math.hypot(B[0] - A[0], B[1] - A[1]) * Math.hypot(C[0] - B[0], C[1] - B[1]) * Math.hypot(C[0] - A[0], C[1] - A[1]); return d > 1e-9 ? 2 * cr / d : 0; });
    for (let j = 0; j < n; j++) if (j < 2 || j > n - 3) l.kap[j] = l.kap[Math.max(2, Math.min(n - 3, j))] || 0;
  });
  return legs;
}
export const LEGS = route();
export const legsOf = st => LEGS.filter(l => l.bai === st);
export const firstLeg = st => LEGS.findIndex(l => l.bai === st);
/* tư thế xe khi luyện riêng một bài: đầu chặng đầu tiên của bài, hướng theo đường mẫu */
export function startPose(st) {
  const l = LEGS[firstLeg(st)], p = l.pts[0], q = l.pts[Math.min(l.pts.length - 1, 4)] || p;
  let th = Math.atan2(q[1] - p[1], q[0] - p[0]); if (l.pts.length < 2) th = 0;
  return { x: p[0], y: p[1], th: l.dir < 0 ? th + Math.PI : th };
}

/* ----- bám đường: tìm chặng và điểm gần nhất (chỉ tiến về phía trước theo thứ tự chặng) ----- */
export function tracker() {
  let li = 0, idx = 0;
  function near(L, s0) { let bd = 1e9, bi = s0; for (let j = s0; j < L.pts.length; j++) { const d = Math.hypot(L.pts[j][0] - X, L.pts[j][1] - Yy); if (d < bd) { bd = d; bi = j; } } return [bd, bi]; }
  let X = 0, Yy = 0;
  return {
    get li() { return li; }, get idx() { return idx; },
    set(l, i = 0) { li = l; idx = i; },
    /* gearDir: chiều xe đang đi theo cần số (1 tiến, −1 lùi, 0 bỏ qua). Chỉ xét chặng hiện tại và chặng kế tiếp (xe vào chặng sau từ đầu chặng),
       để không nhảy cóc qua bước lùi ở bài ghép xe; xe lạc xa đường mẫu thì dò lại trên các chặng phía trước */
    update(x, y, gearDir) {
      X = x; Yy = y; let best = null;
      for (let k = li; k < Math.min(LEGS.length, li + 2); k++) {
        const L = LEGS[k], [bd, bi] = near(L, k === li ? Math.max(0, idx - 8) : 0);
        if (k > li && bi > 8) continue;
        const sc = bd + (gearDir && L.dir !== gearDir && L.pts.length > 1 ? 1.5 : 0) + (k - li) * 0.05;
        if (bd < 6 && (!best || sc < best.sc - 1e-6)) best = { k, bi, sc, bd };
      }
      if (!best) for (let k = li + 2; k < LEGS.length; k++) { const [bd, bi] = near(LEGS[k], 0); if (bd < 3 && (!best || bd < best.bd)) best = { k, bi, bd }; }
      if (best) { li = best.k; idx = best.bi; }
      return best ? best.bd : 99;
    }
  };
}

/* ----- xe mẫu tự lái -----
   api: { car, ctl, mode, gear(g), light(), T(), pts(), STEER }. Gọi update(dt) trước mỗi bước vật lý. */
export function pilot(api, from = 0) {
  const { car, ctl } = api;
  const P = { li: from, idx: 0, phase: LEGS[from].act ? 'act' : 'start', t: 0, ai: 0, msg: '', done: false, wheelT: 0, launch: 0 };
  ctl.grab = true; if (LEGS[from].sig !== undefined) ctl.sig = LEGS[from].sig;
  const leg = () => LEGS[P.li];
  const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function nearest() { const L = leg(); let bi = P.idx, bd = dist2(L.pts[bi], [car.x, car.y]); for (let j = P.idx; j < Math.min(L.pts.length, P.idx + 30); j++) { const d = dist2(L.pts[j], [car.x, car.y]); if (d < bd) { bd = d; bi = j; } } P.idx = bi; }
  function remain() {                                                                                           // quãng còn lại tới chỗ phải dừng, tốc độ được phép ở đó
    let L = leg(), d = L.len - L.cum[P.idx], k = P.li;
    const e = L.pts[L.pts.length - 1], b = L.pts[Math.max(0, L.pts.length - 2)];
    const past = (car.x - e[0]) * (e[0] - b[0]) + (car.y - e[1]) * (e[1] - b[1]) >= 0 && P.idx >= L.pts.length - 3;
    if (past) d = 0;
    while (true) {
      const N = LEGS[k + 1];
      if (L.stop || (L.light && !canGo()) || !N || N.dir !== L.dir || N.act) return { d, vEnd: 0, past };
      if (L.keep) return { d, vEnd: L.v, past };
      if (d > 40) return { d, vEnd: N.v, past };
      if (N.v < L.v) return { d, vEnd: N.v, past };
      k++; L = N; d += L.len;
    }
  }
  const canGo = () => api.light() === 'green' && api.T() % 24 < 6;
  function kapAhead(ds) {                                                                                       // độ cong của đường mẫu cách điểm gần nhất ds mét (nối sang chặng sau cùng chiều)
    let L = leg(), j = P.idx, k = P.li, s = L.cum[j] + ds;
    for (; ;) {
      if (s <= L.len) { while (j < L.pts.length - 1 && L.cum[j] < s) j++; return L.kap[j]; }
      const N = LEGS[k + 1]; if (!N || N.dir !== L.dir || L.stop) return L.kap[L.pts.length - 1];
      s -= L.len; k++; L = N; j = 0;
    }
  }
  function steerTo(dt, rate) {
    const L = leg(), q = L.pts[P.idx], hp = L.hd[P.idx], hc = car.th + (L.dir < 0 ? Math.PI : 0);
    const e = (car.x - q[0]) * -Math.sin(hp) + (car.y - q[1]) * Math.cos(hp), eh = Math.atan2(Math.sin(hc - hp), Math.cos(hc - hp));
    const kr = kapAhead(Math.abs(car.v) * 0.3 + 0.25), km = Math.tan(api.STEER) / WB;
    let kv = kr - 0.7 * e - 1.6 * Math.sin(eh); kv = Math.max(-km, Math.min(km, kv));
    const d = Math.atan(WB * (L.dir < 0 ? -kv : kv));
    const w = Math.max(-450, Math.min(450, d / api.STEER * 450)); P.wheelT = w;
    const step = rate * dt; car.wheel += Math.max(-step, Math.min(step, w - car.wheel));
    return Math.abs(w - car.wheel);
  }
  const manual = () => api.mode() === 'manual';
  function wantGear() {
    const L = leg(); if (!manual()) return L.dir < 0 ? 'R' : 'D';
    if (L.dir < 0) return 'R';
    const v = Math.abs(car.v);
    if (L.gear2 && v > 4.2) return '2';
    if (car.gear === '2' && v > 4.6) return '2';
    return '1';
  }
  function shift(g) {                                                                                           // đổi số: số sàn phải đạp côn trước
    if (car.gear === g) return true;
    if (!manual()) { if (Math.abs(car.v) > 0.05 && g !== car.gear) { brake(); return false; } api.gear(g); return car.gear === g; }
    ctl.cluH = true; ctl.cluT = 1; ctl.thrH = false;
    if (ctl.clu >= 0.75) { api.gear(g); return car.gear === g; }
    return false;
  }
  function brake() { ctl.thrH = false; ctl.brkH = true; if (manual() && Math.abs(car.v) < 2) { ctl.cluH = true; ctl.cluT = 1; } }
  function drive(tv, dt) {                                                                                      // giữ tốc độ tv (m/s, ≥ 0)
    const v = Math.abs(car.v);
    if (tv <= 0.01) { brake(); return; }
    if (!manual()) {
      ctl.brkH = v > tv + 0.22; ctl.thrH = tv >= 1.2 && v < tv - 0.08;                                        // chạy chậm: thả ga cho xe tự bò, phanh nhẹ giữ tốc độ
      ctl.thrT = Math.max(0.12, Math.min(0.85, 0.12 + (tv - v) * 0.35));
      return;
    }
    if (P.launch > 0) { P.launch -= dt; ctl.cluH = true; ctl.cluT = 0.38; ctl.thrH = true; ctl.thrT = 0.5; ctl.brkH = P.launch > 0.35; return; }
    if (v < 1.25 && tv < 1.6) { ctl.cluH = true; ctl.cluT = v < tv ? 0.42 : 0.7; ctl.thrH = true; ctl.thrT = 0.22; ctl.brkH = v > tv + 0.25; return; }   // bò chậm bằng nửa côn
    if (v < 1.2) { ctl.cluH = true; ctl.cluT = 0.4; ctl.thrH = true; ctl.thrT = 0.45; ctl.brkH = false; return; }
    ctl.cluH = false; ctl.brkH = v > tv + 0.4; ctl.thrH = v < tv + 0.05; ctl.thrT = Math.max(0.08, Math.min(0.75, 0.15 + (tv - v) * 0.45));
  }
  function nextLeg() { P.li++; P.idx = 0; P.t = 0; P.ai = 0; if (P.li >= LEGS.length) { P.done = true; return; } const L = leg(); if (L.sig !== undefined) ctl.sig = L.sig; P.phase = L.act ? 'act' : 'start'; }
  const ACT = { belt: () => { ctl.belt = true; return 'Thắt dây an toàn'; }, hand: () => { ctl.hand = false; return 'Nhả phanh tay'; }, gear: () => null, sigL: () => { ctl.sig = -1; return 'Bật xi nhan trái'; } };
  const api2 = {
    P, get leg() { return leg(); },
    update(dt) {
      if (P.done) { brake(); return; }
      const L = leg(); P.t += dt; ctl.grab = true;
      if (P.phase === 'act') {
        brake();
        if (P.t < 0.7) return;
        const a = L.act[P.ai];
        if (a === 'gear') { if (!shift(manual() ? '1' : 'D')) return; P.msg = 'Vào số ' + car.gear; }
        else if (a) P.msg = ACT[a]();
        P.ai++; P.t = 0; if (P.ai >= L.act.length) nextLeg(); return;
      }
      if (L.pts.length < 2) { nextLeg(); return; }
      if (P.phase === 'start') {                                                                                // dừng hẳn, đúng số, đánh lái sẵn rồi mới đi
        const g = wantGear(), needStop = (L.dir < 0) !== (car.v < -0.01) && Math.abs(car.v) > 0.05;
        if (needStop) { brake(); return; }
        if (!shift(g)) { brake(); return; }
        nearest(); const err = steerTo(dt, Math.abs(car.v) < 0.1 ? 420 : 900);
        if (err > 12 && Math.abs(car.v) < 0.2) { brake(); P.msg = 'Đánh lái trước khi đi'; return; }
        P.phase = 'drive'; P.t = 0; if (manual() && Math.abs(car.v) < 0.2) P.launch = L.hill ? 0.9 : 0.5;
      }
      if (P.phase === 'drive') {
        nearest(); steerTo(dt, 900);
        const g = wantGear(); if (car.gear !== g && !shift(g)) return;
        const r = remain();
        if (r.past || (r.vEnd === 0 && r.d < 0.04)) {
          const N = LEGS[P.li + 1];
          if (L.light && !canGo()) { brake(); P.phase = 'wait'; return; }
          if (L.stop || !N || N.dir !== L.dir || N.act) { brake(); if (Math.abs(car.v) < 0.02) { P.phase = 'hold'; P.t = 0; } return; }
          nextLeg(); return;
        }
        const tv = Math.min(L.v, Math.sqrt(r.vEnd * r.vEnd + 2 * 0.9 * Math.max(0, r.d - 0.05)) + (r.vEnd ? 0 : 0.18));
        drive(tv, dt); return;
      }
      if (P.phase === 'wait') { brake(); if (canGo()) nextLeg(); return; }
      if (P.phase === 'hold') { brake(); if (P.t >= (L.stop || 0.4)) nextLeg(); return; }
    },
    hint() {
      const g = car.gear, w = car.wheel, s = Math.abs(w) < 15 ? 'lái thẳng' : 'lái ' + (w > 0 ? 'phải ' : 'trái ') + (Math.abs(w) / 360).toFixed(1).replace('.', ',') + ' vòng';
      const pedal = ctl.brkH ? 'phanh' : ctl.thrH ? (manual() && ctl.clu > 0.25 ? 'nửa côn, đệm ga' : 'ga') : (manual() && ctl.clu > 0.25 ? 'nửa côn' : 'nhả phanh, xe tự bò');
      return 'Số ' + g + ' · ' + s + ' · ' + pedal;
    }
  };
  return api2;
}
