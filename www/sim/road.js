/* Sân thi đường trường: đường phố 4 làn (2 làn mỗi chiều), 1 ngã tư có đèn, 1 vạch người đi bộ giữa đường.
   Toạ độ như sa hình: x về đông (hướng xe chạy), y về nam. Chiều của mình là nửa nam y ∈ [0, 7]:
   làn trái (sát tim đường) y ∈ [0, 3,5], làn phải y ∈ [3,5, 7]. Tim đường là vạch vàng liền kép y = 0. */
export const R = {
  HILL: { x0: 100, up: 16, top: 14, down: 16, h: 1.0, stop: 112 },   // dốc trên đường: vạch dừng ở giữa đoạn lên dốc
  HW: 7, LANE: 3.5, START: 8, I1: { x0: 253, x1: 267, stop: 246 }, CW: { x0: 620, x1: 624, yield: 616 },
  CMD_UP: 300, CMD_DOWN: 655, END: 880, LEN: 1000, LIMIT: 50
};
export const ROAD_BAI = [
  { n: 1, name: 'Xuất phát', tip: 'Thắt dây an toàn, nổ máy, bật xi nhan trái, nhả phanh tay rồi cho xe qua vạch xuất phát. Số sàn: lên tới số 3 trong khoảng 15 m.' },
  { n: 2, name: 'Dừng và khởi hành xe ngang dốc', tip: 'Dừng trước vạch dừng trên dốc, cách vạch không quá 50 cm. Khởi hành trong 30 giây, không để xe tụt quá 50 cm. Số sàn: giữ nửa côn, đệm ga rồi mới nhả phanh tay.' },
  { n: 3, name: 'Qua ngã tư có đèn tín hiệu', tip: 'Giảm tốc độ, quan sát. Đèn vàng hoặc đỏ thì dừng trước vạch dừng, đèn xanh mới đi.' },
  { n: 4, name: 'Tăng số, tăng tốc độ', tip: 'Trong 100 m phải tăng 1 số và tăng thêm ít nhất 5 km/h (số tự động: tăng ít nhất 5 km/h).' },
  { n: 5, name: 'Đi sau và vượt xe chạy chậm', tip: 'Giữ khoảng cách an toàn. Muốn vượt: bật xi nhan trái, sang làn trái, vượt xong bật xi nhan phải về làn phải.' },
  { n: 6, name: 'Nhường đường cho xe xin vượt', tip: 'Xe phía sau xin vượt: đi ở làn phải, giảm tốc độ, không cản trở.' },
  { n: 7, name: 'Nhường đường cho người đi bộ', tip: 'Giảm tốc độ trước vạch người đi bộ, dừng trước vạch nếu có người đang sang đường.' },
  { n: 8, name: 'Giảm số, giảm tốc độ', tip: 'Trong 100 m phải giảm 1 số và giảm ít nhất 5 km/h (số tự động: giảm ít nhất 5 km/h).' },
  { n: 9, name: 'Nhường đường cho xe ưu tiên', tip: 'Xe cứu thương phía sau: đi ở làn phải, giảm tốc độ, dừng lại khi cần.' },
  { n: 10, name: 'Thực hiện hiệu lệnh bấm còi', tip: 'Bấm còi ngay khi sát hạch viên yêu cầu.' },
  { n: 11, name: 'Kết thúc', tip: 'Bật xi nhan phải, đi sát lề phải, dừng xe, về số N (số tự động: P), kéo phanh tay.' }
];

export function drivableRoad(x, y) {
  if (Math.abs(y) <= R.HW) return x > -60 && x < R.LEN + 40;
  return x >= R.I1.x0 && x <= R.I1.x1 && Math.abs(y) < 300;
}

/* ---------- dựng cảnh ---------- */
export function buildRoad(env) {
  const { THREE, scene, add, sign, disposables, renderer } = env;
  const tx = (c, rx, ry) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); disposables.push(t); return t; };
  const PX = 24, flat = (w, d, x, z, mat, y = 0.01, rot = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); m.rotation.x = -Math.PI / 2; m.rotation.z = rot; m.position.set(x, y, z); scene.add(m); return m; };
  const asph = (ctx, w, h) => { ctx.fillStyle = '#4a505b'; ctx.fillRect(0, 0, w, h); for (let i = 0; i < w * h / 60; i++) { const g = 60 + Math.random() * 40 | 0; ctx.fillStyle = `rgba(${g},${g + 4},${g + 12},.35)`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
  /* ô mặt đường dài 12 m, ngang 14 m: vạch vàng kép giữa, vạch trắng đứt chia làn, vạch trắng liền mép đường */
  const tile = (dashed) => {
    const c = document.createElement('canvas'); c.width = 12 * PX; c.height = 14 * PX; const g = c.getContext('2d'); asph(g, c.width, c.height);
    const row = y => (y + 7) * PX;
    g.fillStyle = '#f2c230'; g.fillRect(0, row(-0.2), c.width, 0.12 * PX); g.fillRect(0, row(0.08), c.width, 0.12 * PX);
    g.fillStyle = '#f4f6f8';
    [-3.5, 3.5].forEach(y => { if (dashed) { g.fillRect(0, row(y) - 0.06 * PX, 3 * PX, 0.12 * PX); g.fillRect(6 * PX, row(y) - 0.06 * PX, 3 * PX, 0.12 * PX); } else g.fillRect(0, row(y) - 0.07 * PX, c.width, 0.14 * PX); });
    [-6.8, 6.8].forEach(y => g.fillRect(0, row(y) - 0.08 * PX, c.width, 0.16 * PX));
    return c;
  };
  const mainMat = new THREE.MeshLambertMaterial({ map: tx(tile(true), 1, 1) });
  const solidMat = new THREE.MeshLambertMaterial({ map: tx(tile(false), 1, 1) });
  const seg = (x0, x1, m) => { const len = x1 - x0, mm = m.clone(); mm.map = m.map.clone(); mm.map.needsUpdate = true; mm.map.repeat.set(len / 12, 1); disposables.push(mm.map); flat(len, 14, (x0 + x1) / 2, 0, mm, 0.01); };
  /* trục chính: vạch đứt; 30 m trước ngã tư và vạch người đi bộ dùng vạch liền (cấm chuyển làn) */
  seg(-60, 216, mainMat); seg(216, R.I1.x0, solidMat); seg(R.I1.x1, 297, solidMat); seg(297, 590, mainMat); seg(590, 650, solidMat); seg(650, R.LEN + 40, mainMat);
  /* đường ngang qua ngã tư */
  { const c = document.createElement('canvas'); c.width = 14 * PX; c.height = 12 * PX; const g = c.getContext('2d'); asph(g, c.width, c.height);
    g.fillStyle = '#f2c230'; g.fillRect(7 * PX - 0.2 * PX, 0, 0.12 * PX, c.height); g.fillRect(7 * PX + 0.08 * PX, 0, 0.12 * PX, c.height);
    g.fillStyle = '#f4f6f8'; [3.5, 10.5].forEach(x => { g.fillRect(x * PX - 0.06 * PX, 0, 0.12 * PX, 3 * PX); g.fillRect(x * PX - 0.06 * PX, 6 * PX, 0.12 * PX, 3 * PX); });
    const t = tx(c, 1, 25); const m = new THREE.MeshLambertMaterial({ map: t });
    flat(14, 300 - R.HW, 260, -(R.HW + 300) / 2 - 0.0, m, 0.011); const m2 = m.clone(); m2.map = t.clone(); m2.map.needsUpdate = true; disposables.push(m2.map); flat(14, 300 - R.HW, 260, (R.HW + 300) / 2, m2, 0.011);
    const plain = document.createElement('canvas'); plain.width = plain.height = 64; asph(plain.getContext('2d'), 64, 64);
    flat(14, 14, 260, 0, new THREE.MeshLambertMaterial({ map: tx(plain, 3, 3) }), 0.013); }
  /* vạch dừng, vạch người đi bộ */
  const white = new THREE.MeshBasicMaterial({ color: 0xf4f6f8 });
  flat(0.4, 7, R.I1.stop, 3.5, white, 0.015);                                                                     // vạch dừng chiều mình
  flat(0.4, 7, R.I1.x1 + 7, -3.5, white, 0.015);                                                                  // vạch dừng chiều ngược
  const zebra = (x0, x1, y0, y1, alongX) => { const w = alongX ? (x1 - x0) : (y1 - y0), n = Math.floor(((alongX ? y1 - y0 : x1 - x0)) / 1); for (let i = 0; i < n; i += 1) { if (i % 2) continue; if (alongX) flat(w, 0.5, (x0 + x1) / 2, y0 + i + 0.25, white, 0.015); else flat(0.5, w, x0 + i + 0.25, (y0 + y1) / 2, white, 0.015); } };
  zebra(247.5, 251.5, -7, 7, true); zebra(268.5, 272.5, -7, 7, true);
  zebra(R.I1.x0, R.I1.x1, -12, -8, false); zebra(R.I1.x0, R.I1.x1, 8, 12, false);
  zebra(R.CW.x0, R.CW.x1, -7, 7, true);
  for (let y = 0.3; y < 7; y += 1) flat(0.3, 0.5, R.CW.yield, y + 0.25, white, 0.015);                             // vạch nhường đường (đứt)
  /* vỉa hè, cây, nhà */
  const walk = new THREE.MeshLambertMaterial({ color: 0xc9c3b6 }), curb = new THREE.MeshLambertMaterial({ color: 0xe9eaec });
  const box = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); scene.add(o); return o; };
  [[-60, R.I1.x0], [R.I1.x1, R.LEN + 40]].forEach(([a, b]) => [-1, 1].forEach(sd => { box(b - a, 0.15, 3, (a + b) / 2, 0.075, sd * 8.5, walk); box(b - a, 0.18, 0.2, (a + b) / 2, 0.09, sd * 7.1, curb); }));
  [-1, 1].forEach(sy => [-1, 1].forEach(sx => { const x = 260 + sx * 8.5; box(3, 0.15, 290, x, 0.075, sy * (R.HW + 3 + 145), walk); }));
  const trunkG = new THREE.CylinderGeometry(0.16, 0.2, 1.4), crownG = new THREE.SphereGeometry(1.5, 10, 8);
  const trunkM = new THREE.MeshLambertMaterial({ color: 0x6b4f35 }), crownM = [0x3c8a3f, 0x2f7a3a, 0x4a9a48].map(c => new THREE.MeshLambertMaterial({ color: c }));
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = -50; x < R.LEN + 30; x += 14) [-1, 1].forEach(sd => {
    if (x > 240 && x < 280) return; if (x > 612 && x < 632 && sd > 0) return;
    const m1 = new THREE.Mesh(trunkG, trunkM); m1.position.set(x + rnd() * 3, 0.85, sd * 9.3); scene.add(m1);
    const m2 = new THREE.Mesh(crownG, crownM[(rnd() * 3) | 0]); m2.position.set(m1.position.x, 2.9, sd * 9.3); m2.scale.y = 1.2; scene.add(m2);
  });
  const facade = ['#e9d8b8', '#d9e3ea', '#f0c9a8', '#cfd8c4', '#e8e2d6', '#c7d3e3', '#f3e7c4'];
  const winTex = col => { const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 64, 64); g.fillStyle = '#5c7590'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.fillRect(8 + i * 30, 8 + j * 30, 18, 20); return c; };
  const bmats = facade.map(c => { const t = tx(winTex(c)); return [t, new THREE.MeshLambertMaterial({ map: t })]; });
  for (let x = -55; x < R.LEN + 30;) {
    const w = 8 + rnd() * 10;
    [-1, 1].forEach(sd => {
      if (x + w > 238 && x < 282) return;
      const h = 6 + rnd() * 20, d = 10 + rnd() * 6, [t0, m0] = bmats[(rnd() * bmats.length) | 0];
      const m = m0.clone(); m.map = t0.clone(); m.map.needsUpdate = true; m.map.repeat.set(Math.round(w / 3), Math.round(h / 3)); disposables.push(m.map);
      box(w - 0.6, h, d, x + w / 2, h / 2, sd * (12.5 + d / 2), m);
    });
    x += w;
  }
  /* biển báo */
  const sq = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; disposables.push(t); return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide }); };
  const plate = (mat, x, y) => { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4), new THREE.MeshLambertMaterial({ color: 0xdfe6f5 })); pole.position.set(x, 1.2, y); scene.add(pole); const b = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), mat); b.position.set(x, 2.7, y); b.rotation.y = -Math.PI / 2; scene.add(b); };
  sign('50', 30, 7.6 - 2.7 + 0.2, 0, '#ffffff', '#c8102e'); sign('50', 290, 4.9 + 0.2, 0, '#ffffff', '#c8102e'); sign('50', 670, 4.9 + 0.2, 0, '#ffffff', '#c8102e');
  const walker = sq(g => { g.fillStyle = '#1557b0'; g.fillRect(4, 4, 120, 120); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(64, 14); g.lineTo(116, 108); g.lineTo(12, 108); g.closePath(); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(66, 46, 7, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#111'; g.lineCap = 'round'; g.beginPath(); g.moveTo(64, 56); g.lineTo(60, 76); g.lineTo(50, 94); g.moveTo(60, 76); g.lineTo(72, 94); g.moveTo(63, 62); g.lineTo(76, 70); g.moveTo(63, 62); g.lineTo(50, 68); g.stroke(); g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) g.fillRect(28 + i * 15, 98, 9, 6); });
  plate(walker, R.CW.x0 - 2, 8.2); plate(walker, R.I1.stop - 30, 8.2);
  /* đèn tín hiệu ngã tư (phía chiều mình, bên phải trước vạch) + đèn treo */
  const lampG = new THREE.SphereGeometry(0.2, 12, 8);
  const head = (x, z, rotY) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.4), new THREE.MeshLambertMaterial({ color: 0x444b5a })); p.position.y = 1.7; g.add(p);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 0.55), new THREE.MeshLambertMaterial({ color: 0x15203a })); b.position.y = 3.6; g.add(b);
    const L = {}; [['red', 4.05, 0x441111], ['yellow', 3.6, 0x443a11], ['green', 3.15, 0x114422]].forEach(([k, y, c]) => { const m = new THREE.Mesh(lampG, new THREE.MeshBasicMaterial({ color: c })); m.position.set(-0.17, y, 0); g.add(m); L[k] = m; });
    return L; };
  const L1 = head(R.I1.stop + 1.5, 8.2, 0), L2 = head(R.I1.x1 + 7.5, -8.2, Math.PI);
  /* xe trong cảnh */
  const ents = [];
  const colors = [0xd23b3b, 0x2f6fd6, 0xe8e9ec, 0x2b2f36, 0xb9bfc8, 0x3d8b57, 0xe3a21a];
  function carMesh(color) {
    const g = new THREE.Group(); scene.add(g);
    const fb = new THREE.Group(); g.add(fb);
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.65, 1.75), new THREE.MeshLambertMaterial({ color })); b.position.set(0, 0.6, 0); fb.add(b);
    const c = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 1.6), new THREE.MeshLambertMaterial({ color: 0x9fb3c8 })); c.position.set(-0.3, 1.2, 0); fb.add(c);
    [[-1.35, -0.8], [-1.35, 0.8], [1.35, -0.8], [1.35, 0.8]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12), new THREE.MeshLambertMaterial({ color: 0x15171c })); w.rotation.x = Math.PI / 2; w.position.set(x, 0.33, z); fb.add(w); });
    g.userData = { fb, color }; return g;
  }
  function truckMesh() {
    const g = new THREE.Group(); scene.add(g);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2, 2.4, 2.3), new THREE.MeshLambertMaterial({ color: 0x1f5fb8 })); cab.position.set(3.4, 1.55, 0); g.add(cab);
    const box2 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.8, 2.4), new THREE.MeshLambertMaterial({ color: 0xe9e4d8 })); box2.position.set(-0.9, 1.85, 0); g.add(box2);
    [[-3, -1.1], [-3, 1.1], [-1.6, -1.1], [-1.6, 1.1], [3.3, -1.1], [3.3, 1.1]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.3, 14), new THREE.MeshLambertMaterial({ color: 0x15171c })); w.rotation.x = Math.PI / 2; w.position.set(x, 0.48, z); g.add(w); });
    const lit = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 2.3), new THREE.MeshBasicMaterial({ color: 0x661111 })); lit.position.set(-4.12, 0.9, 0); g.add(lit);
    g.userData = { brake: lit }; return g;
  }
  function ambulanceMesh() {
    const g = new THREE.Group(); scene.add(g);
    const b = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 2.0), new THREE.MeshLambertMaterial({ color: 0xf6f7f9 })); b.position.set(0, 1.35, 0); g.add(b);
    const st = new THREE.Mesh(new THREE.BoxGeometry(5.22, 0.25, 2.02), new THREE.MeshLambertMaterial({ color: 0xd8262f })); st.position.set(0, 1.1, 0); g.add(st);
    const bar1 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.9), new THREE.MeshBasicMaterial({ color: 0xff2020 })); bar1.position.set(1.6, 2.55, -0.45); g.add(bar1);
    const bar2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.9), new THREE.MeshBasicMaterial({ color: 0x2050ff })); bar2.position.set(1.6, 2.55, 0.45); g.add(bar2);
    [[-1.7, -0.95], [-1.7, 0.95], [1.7, -0.95], [1.7, 0.95]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 12), new THREE.MeshLambertMaterial({ color: 0x15171c })); w.rotation.x = Math.PI / 2; w.position.set(x, 0.38, z); g.add(w); });
    g.userData = { bar1, bar2 }; return g;
  }
  function personMesh() {
    const g = new THREE.Group(); scene.add(g);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.85, 0.22), new THREE.MeshLambertMaterial({ color: 0x2b3a55 })); leg.position.y = 0.43; g.add(leg);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.65, 0.26), new THREE.MeshLambertMaterial({ color: 0xd84a3a })); body.position.y = 1.18; g.add(body);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe0b48f })); hd.position.y = 1.66; g.add(hd);
    return g;
  }
  /* ent: { k, x, y, v (m/s, theo hướng), dir: 'E'|'W'|'N'|'S', len, wid, mesh, on } */
  function spawn(k, x, y, v, dir, mesh, len, wid) { const e = { k, x, y, v, dir, mesh, len, wid, on: true }; ents.push(e); place(e); return e; }
  function place(e) {
    e.mesh.visible = e.on; if (!e.on) return;
    const a = { E: 0, W: Math.PI, S: Math.PI / 2, N: -Math.PI / 2 }[e.dir];
    e.mesh.position.set(e.x, 0, e.y); e.mesh.rotation.y = -a;
  }
  /* xe ngược chiều chạy liên tục trên 2 làn phía bắc */
  for (let i = 0; i < 10; i++) spawn('opp', 60 + i * 95 + (i % 2) * 30, i % 2 ? -5.25 : -1.9, 11 + (i % 3), 'W', carMesh(colors[i % colors.length]), 4.3, 1.8);
  /* xe qua ngã tư theo đường ngang khi đèn mình đỏ */
  const cross = [spawn('cross', 263.2, -60, 9, 'S', carMesh(colors[2]), 4.3, 1.8), spawn('cross', 256.8, 70, 9, 'N', carMesh(colors[1]), 4.3, 1.8)];
  cross.forEach(e => { e.on = false; place(e); });
  const truck = spawn('truck', 0, 5.25, 5, 'E', truckMesh(), 8.6, 2.4); truck.on = false; place(truck);
  const pass = spawn('pass', 0, 1.75, 0, 'E', carMesh(0x2b2f36), 4.3, 1.8); pass.on = false; place(pass);
  const amb = spawn('amb', 0, 1.75, 0, 'E', ambulanceMesh(), 5.2, 2.0); amb.on = false; place(amb);
  const ped = spawn('ped', R.CW.x0 + 2, -9.5, 0, 'S', personMesh(), 0.5, 0.5); ped.on = true; place(ped);

  return { ents, cross, truck, pass, amb, ped, lamps: [L1, L2], place,
    useCarModel(geo, map) {                                                                                       // thay xe hộp bằng mô hình xe Meshy, tô màu khác nhau
      ents.forEach(e => { const fb = e.mesh.userData.fb; if (!fb) return; fb.visible = false; const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, color: e.mesh.userData.color })); m.position.x = -1.3; e.mesh.add(m); });
    } };
}

/* Hỏi đáp đường trường (nội dung do người dùng cung cấp) */
export const QA = [
  { h: 'Hỏi đáp thường gặp', items: [
    ['Trước khi khởi hành cần làm gì?', 'Thắt dây an toàn, chỉnh ghế, chỉnh gương, kiểm tra phanh, về số N, nổ máy, bật xi nhan rồi mới khởi hành.'],
    ['Khởi hành như thế nào?', 'Quan sát gương, bật xi nhan trái, vào số 1, nhả côn từ từ kết hợp ga, bỏ phanh tay, đi an toàn.'],
    ['Đi ngang ngã ba, ngã tư xử lý thế nào?', 'Giảm tốc độ, quan sát, đi đúng làn, nhường đường theo quy định, an toàn mới đi.'],
    ['Có xe phía sau xin vượt xử lý thế nào?', 'Nếu an toàn thì giảm tốc độ, đi sát phải, không cản trở để xe vượt.'],
    ['Muốn vượt xe khác phải làm gì?', 'Quan sát, bật xi nhan trái, chỉ vượt khi đủ điều kiện an toàn, vượt xong bật xi nhan phải về làn.'],
    ['Khi chuyển hướng cần làm gì?', 'Giảm tốc độ, bật xi nhan trước, quan sát gương và điểm mù rồi mới rẽ.'],
    ['Khi lùi xe cần chú ý gì?', 'Quan sát phía sau, đi chậm, không lùi ở nơi cấm hoặc giao lộ.'],
    ['Khi gặp người đi bộ qua đường?', 'Giảm tốc độ, nhường người đi bộ.'],
    ['Gặp xe ưu tiên xử lý thế nào?', 'Giảm tốc độ, nhường đường, dừng khi cần.'],
    ['Gặp đèn vàng xử lý sao?', 'Nếu có thể dừng an toàn thì dừng trước vạch; nếu đã quá gần vạch thì đi tiếp.'],
    ['Gặp đèn đỏ?', 'Dừng trước vạch dừng.'],
    ['Gặp đèn xanh?', 'Quan sát an toàn rồi đi.'],
    ['Khi xuống dốc dùng số nào?', 'Chọn số thấp phù hợp, kết hợp phanh động cơ, không về số N.'],
    ['Khi lên dốc dùng số nào?', 'Số thấp phù hợp, giữ ga đều.'],
    ['Khi trời mưa cần làm gì?', 'Giảm tốc độ, bật gạt mưa, bật đèn khi cần, tăng khoảng cách.'],
    ['Khi có sương mù?', 'Bật đèn chiếu gần hoặc đèn sương mù, đi chậm, không dùng đèn pha.'],
    ['Khoảng cách an toàn với xe trước?', 'Giữ khoảng cách đủ để xử lý khi xe trước phanh gấp.'],
    ['Khi dừng, đỗ xe cần làm gì?', 'Quan sát, bật xi nhan, đỗ đúng nơi quy định, kéo phanh tay.'],
    ['Khi xe chết máy giữa đường?', 'Bình tĩnh, đạp côn, phanh, nổ máy lại khi an toàn.'],
    ['Kết thúc bài thi cần làm gì?', 'Dừng đúng vị trí, về số N, kéo phanh tay, tắt xi nhan, tắt máy khi có yêu cầu.']
  ] },
  { h: 'Trước khi xuất phát', items: [
    ['Khi lên xe cần làm gì trước?', 'Chỉnh ghế, gương, thắt dây an toàn, kiểm tra cần số, phanh tay.'],
    ['Quy trình xuất phát an toàn?', 'Nổ máy, bật xi nhan trái, quan sát gương, vào số, nhả phanh tay, di chuyển.']
  ] },
  { h: 'Trong quá trình chạy xe', items: [
    ['Khi nào tăng số, giảm số?', 'Theo tốc độ, vòng tua máy và tình huống giao thông.'],
    ['Khi gặp biển hạn chế tốc độ phải làm gì?', 'Giảm hoặc tăng tốc phù hợp với biển báo.'],
    ['Khi muốn chuyển hướng cần làm gì?', 'Quan sát gương, bật xi nhan, giảm tốc, đảm bảo an toàn.'],
    ['Gặp người đi bộ hoặc chướng ngại vật xử lý thế nào?', 'Giảm tốc độ, nhường đường, dừng khi cần thiết.']
  ] },
  { h: 'Tình huống an toàn', items: [
    ['Xe chết máy giữa đường xử lý sao?', 'Bình tĩnh, đạp côn hoặc phanh, khởi động lại khi an toàn.'],
    ['Khi trời mưa, đường trơn cần lưu ý gì?', 'Giảm tốc, giữ khoảng cách, hạn chế phanh gấp.'],
    ['Khi vượt xe cần điều kiện gì?', 'Quan sát an toàn, có tín hiệu xin vượt, không vượt nơi cấm.']
  ] },
  { h: 'Kết thúc bài thi', items: [
    ['Quy trình dừng và kết thúc xe?', 'Xi nhan phải, giảm tốc, dừng đúng vị trí, kéo phanh tay, về số phù hợp hoặc tắt máy.']
  ] }
];
export const QA_NOTE = 'Phần vấn đáp thường ngắn, chủ yếu kiểm tra bạn có hiểu thao tác lái xe an toàn hay không. Trả lời ngắn gọn, đúng ý, bình tĩnh là được.';
export const COMMON_ERRORS = ['Không chấp hành hiệu lệnh đèn tín hiệu giao thông', 'Đi sai làn đường, phần đường quy định', 'Không bật xi nhan khi chuyển hướng hoặc chuyển làn', 'Không sử dụng còi theo hiệu lệnh của sát hạch viên', 'Chạy quá tốc độ hoặc không đúng tốc độ quy định', 'Không giữ khoảng cách an toàn với xe phía trước', 'Dừng, đỗ xe sai quy định', 'Không nhường đường theo quy định', 'Vượt xe không đúng quy định', 'Không quan sát bảo đảm an toàn khi chuyển hướng', 'Chuyển làn, chuyển hướng gây mất an toàn giao thông'];
