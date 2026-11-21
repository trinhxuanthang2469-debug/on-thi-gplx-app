/* Sân sa hình ô tô dùng chung cho các hạng B, C1, C, D1, D2, D (đơn vị mét; x sang phải, y xuống dưới).
   Bố cục theo sân sát hạch mẫu: đường chính chạy quanh sân, đường giữa nằm ngang, đường trục dọc ở giữa;
   các bài 4 (vệt bánh xe, vuông góc), 6 (quanh co), 7 (ghép xe) và 10 (ghép xe ngang của hạng B) có hình riêng cho từng hạng xe.
   Thứ tự: 1 xuất phát, 2 người đi bộ, 3 dốc ở đường dưới; rẽ lên đường phải, vào hình bài 4 của hạng mình, ra đường trục;
   5 ngã tư; lên đường trên, rẽ xuống hình quanh co bài 6; sang phải theo đường giữa làm bài 7; lên đường phải qua đường sắt (8);
   theo đường trên về bên trái thay số (9); xuống đường trái ghép xe ngang (10, hạng B) rồi kết thúc (11). */
export const YW = 200, YH = 150, YPPM = 12;
export const RW = 5;                                                                                   // bề rộng đường chính
export const Y = {
  R1: 140, R2: 190, R6: 55, R5: 95, R7: 10, R8: 15, R7W: 10,
  START: 32, CROSS: 62, HILL: { x0: 88, x1: 110.5, stop: 110 }, LIGHT: 61, RAIL: { y0: 32.5, y1: 34.5, stop: 37 },
  GEAR: { s1: 178, s2: 150, s3: 115, y: 7.5 }, FIN: 118
};
/* hình riêng từng hạng: L4 vệt bánh xe + vuông góc (từ đường phải đi sang trái, chữ Z), L6 quanh co (từ đường trên xuống đường giữa),
   bài 7 nằm phía nam đường giữa: chuồng ghép dọc (B, C1) hoặc ô ghép ngang (C, D) */
export const LANES = {
  B: { col: '#2563eb', L4: { y: 124.9, rise: 7, w: 4.0, vet: 0.75 }, L6: { x: 112, w: 3.6, amp: 5 } },
  D: { col: '#ea580c', L4: { y: 112, rise: 10, w: 5.8, vet: 1.03 }, L6: { x: 154, w: 6.0, amp: 3.0 } },
  C: { col: '#16a34a', L4: { y: 95.3, rise: 10, w: 5.6, vet: 1.0 }, L6: { x: 132, w: 5.8, amp: 3.2 } },
  E: { col: '#9333ea', L4: { y: 78.5, rise: 8, w: 6.6, vet: 1.08 }, L6: { x: 174, w: 6.5, amp: 3.0 } }
};
export const L4X = { in: 187.5, turn: 150, out: 97.5, vet: 166 };
export const vetY = k => LANES[k].L4.y - LANES[k].L4.vet;                                                    // tim vệt bánh xe: chỗ bánh phải của xe đi giữa hình
export const L6Y = { y0: 15, y1: 52.5, amp: 5 };
export const SLOTS = {
  B7: { lane: 'B', kind: 'doc', x0: 120, x1: 123, y0: 57.4, y1: 63.8 },
  C1: { lane: 'C', kind: 'doc', x0: 140, x1: 143.4, y0: 57.4, y1: 66 },
  CN: { lane: 'C', kind: 'ngang', x0: 146, x1: 157.5, y0: 57.4, y1: 61 },
  DN: { lane: 'D', kind: 'ngang', x0: 162, x1: 174.5, y0: 57.4, y1: 61 },
  B10: { lane: 'B', kind: 'ngang', x0: 9.85, x1: 12.6, y0: 74, y1: 81.5 }
};
export function l4path(k) { const a = LANES[k].L4; return [[L4X.in, a.y], [L4X.turn, a.y], [L4X.turn, a.y - a.rise], [L4X.out, a.y - a.rise]]; }
export function l6path(k) {                                                                                  // chữ S: cua trái rồi cua phải, hai đầu thẳng đứng
  const x0 = LANES[k].L6.x, n = 48, out = [[x0, L6Y.y0 - 0.5]];
  for (let i = 1; i <= n; i++) { const t = i / n, e = t * t * (3 - 2 * t); out.push([x0 + LANES[k].L6.amp * Math.sin(e * Math.PI * 2), L6Y.y0 + (L6Y.y1 - L6Y.y0) * t]); }
  out.push([x0, L6Y.y1 + 0.5]); return out;
}
/* hạng xe → hình được đi; bài 7 của hạng: chuồng hay ô */
export function laneOf(id) { return /E$/.test(id) ? 'E' : id === 'C1' || id === 'C' ? 'C' : /^D/.test(id) ? 'D' : 'B'; }   // mọi hạng kéo rơ-moóc (BE…DE) dùng hình E
export function slotOf(id) { return id === 'C1' ? SLOTS.C1 : id === 'C' ? SLOTS.CN : /^D/.test(id) || /E$/.test(id) ? SLOTS.DN : SLOTS.B7; }

function rrect(c, x0, y0, x1, y1, r) { c.moveTo(x0 + r, y0); c.arcTo(x1, y0, x1, y1, r); c.arcTo(x1, y1, x0, y1, r); c.arcTo(x0, y1, x0, y0, r); c.arcTo(x0, y0, x1, y0, r); c.closePath(); }
/* bo góc chỗ rẽ cho xe dài: góc trong [x, y], hai hướng dọc hai mép đường, bán kính; trả về đa giác (góc → mép 1 → cung lõm → mép 2) */
function fillets() {
  const f = [], h = RW / 2, add = (cx, cy, d1, d2, r) => {
    const ox = cx + (d1[0] + d2[0]) * r, oy = cy + (d1[1] + d2[1]) * r, a1 = Math.atan2(cy + d1[1] * r - oy, cx + d1[0] * r - ox), a2 = Math.atan2(cy + d2[1] * r - oy, cx + d2[0] * r - ox);
    let da = a2 - a1; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    const pts = [[cx, cy]]; for (let i = 0; i <= 12; i++) { const a = a1 + da * i / 12; pts.push([ox + Math.cos(a) * r, oy + Math.sin(a) * r]); } f.push(pts);
  };
  const E = [1, 0], Wd = [-1, 0], S = [0, 1], Nn = [0, -1];
  add(Y.R5 + h, Y.R7 + Y.R7W / 2, E, S, 8);                                                                       // trục dọc → đường trên (rẽ phải)
  add(Y.R2 - h, Y.R6 - h, Wd, Nn, 9);                                                                              // đường giữa → đường phải (rẽ trái)
  for (const k in LANES) {
    const a = LANES[k].L4, w = a.w / 2, s = LANES[k].L6, sw = s.w / 2;
    add(L4X.in, a.y + w, Wd, S, 7);                                                                                // đường phải → hình bài 4 (rẽ trái: góc trong ở mép nam)
    add(L4X.out, a.y - a.rise - w, E, Nn, 6);
    add(L4X.turn + w, a.y - w, E, Nn, 1.8); add(L4X.turn - w, a.y - a.rise + w, S, Wd, 1.8);                          // góc trong chữ Z: vạt nhỏ cho bánh sau xe dài                                                                      // hình bài 4 → trục dọc (rẽ phải)
    add(s.x - sw, L6Y.y0, Wd, S, 7);                                                                               // đường trên → quanh co (rẽ phải)
    add(s.x + sw, L6Y.y1, E, Nn, 7);                                                                               // quanh co → đường giữa (rẽ trái)
  }
  return f;
}
/* vẽ sân: visual = ảnh màu; ngược lại là mặt nạ trắng đen (trắng = được đi) */
export function paintYard(ctx, visual, myLane) {
  ctx.setTransform(YPPM, 0, 0, YPPM, 0, 0);
  ctx.fillStyle = visual ? '#5d9c4e' : '#000'; ctx.fillRect(0, 0, YW, YH);
  const strokes = [
    [RW, 'round', c => rrect(c, Y.R8, Y.R7, Y.R2, Y.R1, 8)],
    [Y.R7W, 'butt', c => { c.moveTo(Y.R8 - RW / 2, Y.R7); c.lineTo(Y.R2 + RW / 2, Y.R7); }],
    [RW, 'butt', c => { c.moveTo(Y.R8, Y.R6); c.lineTo(Y.R2, Y.R6); }],
    [RW, 'butt', c => { c.moveTo(Y.R8, Y.R7 - Y.R7W / 2); c.lineTo(Y.R8, Y.R7 + 22); c.moveTo(Y.R2, Y.R7 - Y.R7W / 2); c.lineTo(Y.R2, Y.R7 + 22); }],   // hai góc trên vuông cho xe dài
    [RW, 'butt', c => { c.moveTo(Y.R5, Y.R7); c.lineTo(Y.R5, 126); }]
  ];
  for (const k in LANES) {
    const p4 = l4path(k), p6 = l6path(k);
    strokes.push([LANES[k].L4.w, 'miter', c => { p4.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); }]);
    strokes.push([LANES[k].L6.w, 'round', c => { p6.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); }]);
  }
  const rects = Object.values(SLOTS).map(s => [s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0]), tris = fillets();
  const pass = (color, extra) => {
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineCap = 'butt'; ctx.miterLimit = 10;
    for (const [w, join, fn] of strokes) { ctx.lineWidth = w + extra; ctx.lineJoin = join; ctx.beginPath(); fn(ctx); ctx.stroke(); }
    for (const [x, y, w, h] of rects) ctx.fillRect(x - extra / 2, y - extra / 2, w + extra, h + extra);
    ctx.lineWidth = extra || 0.01; ctx.lineJoin = 'round';
    for (const t of tris) { ctx.beginPath(); t.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); if (extra) ctx.stroke(); }
  };
  if (!visual) { pass('#fff', 0); return; }
  pass('#f1f3f5', 0.4); pass('#474d59', 0);
  const line = (x0, y0, x1, y1, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  // đường trên hai chiều: vạch giữa nét đứt
  ctx.setLineDash([2, 2]); line(Y.R8 + 10, Y.R7, Y.R2 - 10, Y.R7, '#f1f3f5', 0.15); ctx.setLineDash([]);
  // 1 xuất phát, 2 người đi bộ, 3 dốc
  line(Y.START, Y.R1 - 2.5, Y.START, Y.R1 + 2.5, '#fff', 0.3);
  line(Y.CROSS, Y.R1 - 2.5, Y.CROSS, Y.R1 + 2.5, '#fff', 0.25); ctx.fillStyle = '#fff'; for (let i = 0; i < 8; i++) ctx.fillRect(Y.CROSS + 0.8, Y.R1 - 2.3 + i * 0.6, 3.2, 0.3);
  ctx.fillStyle = 'rgba(255,196,0,.2)'; ctx.fillRect(Y.HILL.x0, Y.R1 - 2.5, Y.HILL.x1 - Y.HILL.x0, RW);
  ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 0.15; for (let x = Y.HILL.x0 + 1; x < Y.HILL.x1 - 1; x += 2.5) { ctx.beginPath(); ctx.moveTo(x, Y.R1 - 1); ctx.lineTo(x + 1, Y.R1); ctx.lineTo(x, Y.R1 + 1); ctx.stroke(); }
  line(Y.HILL.stop, Y.R1 - 2.5, Y.HILL.stop, Y.R1 + 2.5, '#fff', 0.25);
  // 4 vệt bánh xe (bên phải theo chiều đi = phía bắc của hình), nhãn hạng
  ctx.font = 'bold 2.4px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const k in LANES) {
    const a = LANES[k].L4, s = LANES[k].L6, mine = k === myLane;
    ctx.fillStyle = mine ? '#ffd21f' : 'rgba(255,210,31,.45)'; ctx.fillRect(L4X.vet - 4, vetY(k) - 0.25, 10, 0.5);
    ctx.fillStyle = LANES[k].col; ctx.fillText(k, L4X.in + 5.5, a.y); ctx.fillText(k, s.x, L6Y.y0 - 3.4 + Y.R7W / 2 - 3.4);
    if (mine) { ctx.strokeStyle = 'rgba(56,189,248,.6)'; ctx.lineWidth = 0.18; ctx.setLineDash([0.8, 0.6]); ctx.beginPath(); l4path(k).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.beginPath(); l6path(k).forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); ctx.setLineDash([]); }
  }
  // 5 ngã tư: vạch dừng hướng lên
  line(Y.R5 - 2.5, Y.LIGHT, Y.R5 + 2.5, Y.LIGHT, '#fff', 0.3);
  for (let i = 0; i < 7; i++) { ctx.fillStyle = '#fff'; ctx.fillRect(Y.R5 - 2.3 + i * 0.7, Y.LIGHT - 2.4, 0.35, 1.8); }
  // 7, 10: chuồng và ô đỗ
  for (const s of Object.values(SLOTS)) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.15; ctx.strokeRect(s.x0, s.y0, s.x1 - s.x0, s.y1 - s.y0); ctx.fillStyle = LANES[s.lane].col; ctx.font = 'bold 1.6px sans-serif'; ctx.fillText(s === SLOTS.C1 ? 'C1' : s.lane, (s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2); }
  // 8 đường sắt
  for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(Y.R2 - 2.5 + i * 0.72, Y.RAIL.y0, 0.72, 0.5); ctx.fillStyle = i % 2 ? '#fff' : '#111'; ctx.fillRect(Y.R2 - 2.5 + i * 0.72, Y.RAIL.y1 - 0.5, 0.72, 0.5); }
  line(Y.R2 - 2.5, Y.RAIL.stop, Y.R2 + 2.5, Y.RAIL.stop, '#fff', 0.25);
  // 9 thay số: vạch báo trên làn phía bắc đường trên
  for (const x of [Y.GEAR.s1, Y.GEAR.s2, Y.GEAR.s3]) line(x, Y.R7 - Y.R7W / 2, x, Y.R7, '#ffd21f', 0.2);
  // 11 kết thúc
  for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#111' : '#fff'; ctx.fillRect(Y.R8 - 2.5 + i * 0.72, Y.FIN, 0.72, 0.5); ctx.fillStyle = i % 2 ? '#fff' : '#111'; ctx.fillRect(Y.R8 - 2.5 + i * 0.72, Y.FIN + 0.5, 0.72, 0.5); }
  // số bài
  ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.font = 'bold 3px sans-serif';
  [[1, 27, Y.R1], [2, 69, Y.R1], [3, 99, Y.R1], [4, 168, 136], [5, Y.R5 + 6, 66], [6, Y.R5 + 9, 20], [7, 112, 64], [8, Y.R2 - 6, 35], [9, 165, 4], [10, 6, 70], [11, Y.R8 + 6, Y.FIN]].forEach(([n, x, y]) => ctx.fillText(String(n), x, y));
}
/* khoảng cách từ điểm tới đường gấp khúc */
export function distPoly(px, py, pts) {
  let best = 1e9;
  for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0; best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy)); }
  return best;
}
/* tâm xe đang nằm trong hình bài 4 hoặc bài 6 của hạng nào (trừ đoạn sát đường chính) */
export function laneAt(x, y) {
  for (const k in LANES) {
    const a = LANES[k].L4; if (x > L4X.out + 3 && x < L4X.in - 3 && distPoly(x, y, l4path(k)) < a.w / 2) return { k, ex: 4 };
    const s = LANES[k].L6; if (y > L6Y.y0 + 3 && y < L6Y.y1 - 3 && distPoly(x, y, l6path(k)) < s.w / 2) return { k, ex: 6 };
  }
  return null;
}
