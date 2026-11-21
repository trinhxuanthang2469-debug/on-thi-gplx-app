// Hình chính 3D ở trang chính: sa bàn nhỏ của từng loại xe, dựng bằng Tripo AI từ ảnh mẫu Grok.
// Một canvas dùng chung cho cả app. Mỗi lần trang chính vẽ lại, attach() chuyển canvas vào ô .hero3d mới;
// ảnh tĩnh (poster) nằm sẵn dưới canvas nên máy không có WebGL vẫn thấy hình.
import * as THREE from '../lib/three.module.min.js';

const b64 = (str, T) => { const bin = atob(str), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const cache = {};
const START = { dioMoto: 0.4, dioBus: 0.5 }, start = n => (n in START ? START[n] : -0.55);   // góc nhìn đẹp nhất của từng sa bàn
let renderer = null, scene = null, cam = null, pivot = null, host = null, shown = null, want = null;
let raf = 0, last = 0, yaw = -0.55, vel = 0, drag = null, idle = 0, ro = null, dead = false;

// Cả 5 sa bàn nằm trong một tệp models/dio.json, ảnh màu (JPEG, base64) đi kèm từng mô hình.
let bank = null;
const getBank = () => bank || (bank = fetch(new URL('../models/dio.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }));
const viaImg = blob => new Promise((ok, bad) => { const u = URL.createObjectURL(blob), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = bad; im.src = u; });
function texture(jpg) {
  const blob = new Blob([b64(jpg, Uint8Array)], { type: 'image/jpeg' });
  const make = src => { const t = new THREE.Texture(src); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return (typeof createImageBitmap === 'function' ? createImageBitmap(blob).catch(() => viaImg(blob)) : viaImg(blob)).then(make);
}
function load(name) {
  if (cache[name]) return cache[name];
  return cache[name] = getBank().then(all => {
    const m = all[name]; if (!m) throw new Error('no model ' + name);
    const q = b64(m.pos, Int16Array), pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = q[i] / 32767 * m.ext[i % 3] + m.ctr[i % 3];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(b64(m.nrm, Int8Array), 3, true));
    geo.setAttribute('uv', new THREE.BufferAttribute(b64(m.uv, Uint16Array), 2, true));
    geo.setIndex(new THREE.BufferAttribute(b64(m.idx, m.idx32 ? Uint32Array : Uint16Array), 1));
    return texture(m.img).then(map => {
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0 }));
      // đưa về cùng cỡ: bề ngang lớn nhất 2 đơn vị, tâm đáy ở gốc tọa độ
      const k = 1 / Math.max(m.ext[0], m.ext[2]);
      mesh.scale.setScalar(k); mesh.position.set(-m.ctr[0] * k, -(m.ctr[1] - m.ext[1]) * k, -m.ctr[2] * k);
      let r2 = 0; for (let i = 0; i < pos.length; i += 3) { const dx = pos[i] - m.ctr[0], dz = pos[i + 2] - m.ctr[2], d = dx * dx + dz * dz; if (d > r2) r2 = d; }
      const g = new THREE.Group(); g.add(mesh); g.userData.h = m.ext[1] * 2 * k; g.userData.r = Math.sqrt(r2) * k;   // bán kính mặt đế, để xoay góc nào cũng không bị cắt
      return g;
    });
  });
}

function init() {
  if (renderer || dead) return !dead;
  try { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }); } catch (e) { dead = true; return false; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  const c = renderer.domElement;
  c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab;opacity:0;transition:opacity .35s';
  c.setAttribute('aria-hidden', 'true');
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xaab4c8, 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(3, 5, 4); scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.55); fill.position.set(-4, 2, -3); scene.add(fill);
  cam = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  pivot = new THREE.Group(); scene.add(pivot);
  c.addEventListener('pointerdown', e => { drag = { x: e.clientX, id: e.pointerId }; vel = 0; idle = 0; c.style.cursor = 'grabbing'; try { c.setPointerCapture(e.pointerId); } catch (_) {} kick(); });
  c.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x; drag.x = e.clientX; yaw += dx * 0.012; vel = dx * 0.012 * 60; kick(); });
  const up = e => { if (drag && e.pointerId === drag.id) { drag = null; c.style.cursor = 'grab'; } };
  c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  if (typeof ResizeObserver === 'function') ro = new ResizeObserver(() => { fit(); draw(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  return true;
}

function fit() {
  if (!host || !renderer) return;
  const w = host.clientWidth || 1, h = host.clientHeight || 1;
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  // khung hình ôm trọn hình trụ bao quanh sa bàn (bán kính đế r, cao hh), nhìn chếch từ trên xuống
  const hh = shown ? shown.userData.h : 1, r = shown ? shown.userData.r : 1.2, el = 0.42, t = Math.tan(cam.fov * Math.PI / 360);
  const dist = Math.max(r / (t * cam.aspect), (hh * 0.5 * Math.cos(el) + r * Math.sin(el)) / t) * 1.03 + r * 0.35;
  cam.position.set(0, hh * 0.42 + Math.sin(el) * dist, Math.cos(el) * dist);
  cam.lookAt(0, hh * 0.42, 0); cam.updateProjectionMatrix();
}

function draw() { if (renderer && shown) { pivot.rotation.y = yaw; renderer.render(scene, cam); } }

function frame(t) {
  raf = 0;
  if (!host || !host.isConnected || document.hidden) return;
  if (busy()) { setTimeout(kick, 900); return; }            // đang mở mô phỏng toàn màn hình: nhường máy cho nó
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  if (!drag) {
    yaw += vel * dt; vel *= Math.pow(0.04, dt); idle += dt;
    if (!still && idle > 1.2) yaw += 0.22 * dt;
  }
  draw();
  if (!still || drag || Math.abs(vel) > 0.01) raf = requestAnimationFrame(frame);
}
const busy = () => ['simroot', 'mproot'].some(id => { const e = document.getElementById(id); return e && !e.hidden; });
function kick() { if (!raf && host) { last = performance.now(); raf = requestAnimationFrame(frame); } }

/** Gắn hình 3D vào ô el (đã có ảnh tĩnh làm nền). */
export function attach(el, name) {
  if (!init()) return;
  if (host !== el) { host = el; el.appendChild(renderer.domElement); if (ro) { ro.disconnect(); ro.observe(el); } }
  want = name;
  if (shown && shown.userData.name === name) { fit(); draw(); renderer.domElement.style.opacity = 1; el.classList.add('live'); kick(); return; }
  renderer.domElement.style.opacity = 0;
  load(name).then(g => {
    if (want !== name || !host) return;
    if (shown) pivot.remove(shown);
    g.userData.name = name; shown = g; pivot.add(g); yaw = start(name); vel = 0; idle = 0; fit(); draw();
    renderer.domElement.style.opacity = 1; host.classList.add('live'); kick();
  }).catch(() => {});
}

/** Trang hiện tại không có ô hình: dừng vẽ. */
export function detach() { host = null; if (raf) { cancelAnimationFrame(raf); raf = 0; } if (ro) ro.disconnect(); }

/** Chụp ảnh tĩnh ở một góc cố định (dùng khi dựng ảnh nền). */
export function still_(el, name, angle) {
  if (!init()) return Promise.reject(new Error('no webgl'));
  host = el; el.appendChild(renderer.domElement);
  return load(name).then(g => { if (shown) pivot.remove(shown); g.userData.name = name; shown = g; pivot.add(g); yaw = angle == null ? start(name) : angle; fit(); draw(); renderer.domElement.style.opacity = 1; return renderer.domElement.toDataURL('image/png'); });
}
