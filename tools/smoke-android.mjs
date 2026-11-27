// Chạy thử app trên máy ảo Android qua cổng gỡ lỗi của WebView.
// Dùng: node tools/smoke-android.mjs <nhãn>   (app đã cài sẵn, adb đã nối máy ảo)
import { execSync } from 'node:child_process';

const tag = process.argv[2] || 'apk';
const PKG = 'vn.onthibanglai.app';
const sh = (c) => execSync(c, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => execSync(`adb exec-out screencap -p > shots/${tag}-${n}.png`, { shell: '/bin/bash' });
const back = () => sh('adb shell input keyevent 4');
const fails = [];
const check = (name, ok, val) => { console.log((ok ? 'OK   ' : 'FAIL ') + name + ': ' + JSON.stringify(val)); if (!ok) fails.push(name); };

sh(`adb shell am start -W -n ${PKG}/.MainActivity`);
let target;
for (let i = 0; i < 60 && !target; i++) {
  await sleep(2000);
  try {
    const pid = sh(`adb shell pidof ${PKG}`).split(/\s+/)[0];
    if (!pid) continue;
    sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
    const list = await (await fetch('http://127.0.0.1:9222/json')).json();
    target = list.find((t) => t.type === 'page' && /localhost/.test(t.url));
  } catch (e) { /* app chưa sẵn sàng */ }
}
if (!target) { shot('khong-mo-duoc'); console.log('FAIL không nối được WebView của app'); process.exit(1); }
console.log('page', target.url);

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('không mở được WebSocket gỡ lỗi')); });
let seq = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const send = (method, params) => new Promise((res) => { const i = ++seq; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.error) throw new Error(JSON.stringify(r.error));
  if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 600));
  return r.result.result.value;
};
const waitFor = async (expr, sec) => { for (let i = 0; i < sec * 2; i++) { if (await ev(expr)) return true; await sleep(500); } return false; };
// Chạm thật vào giữa phần tử (qua lệnh nhập liệu của WebView), giống ngón tay người dùng
const tap = async (sel) => {
  const q = JSON.stringify(sel);
  if (!(await ev(`(()=>{const b=document.querySelector(${q});if(!b)return false;b.scrollIntoView({block:'center'});return true;})()`))) return false;
  await sleep(400);
  const [x, y] = await ev(`(()=>{const r=document.querySelector(${q}).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];})()`);
  await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await sleep(60);
  await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await sleep(300);
  return true;
};

await ev(`window.__back=[];try{Capacitor.Plugins.App.addListener('backButton',e=>__back.push(e.canGoBack))}catch(e){__back.push('ERR '+e)};1`);
await ev(`window.__errs=[];addEventListener('error',e=>__errs.push(e.message+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));addEventListener('unhandledrejection',e=>__errs.push('rejection: '+String(e.reason)));1`);
check('màn hình đầu hiện ra', await waitFor(`!!document.querySelector('.welcome,.home-header')`, 40), true);

const info = JSON.parse(await ev(`(async()=>{
  const o={ua:navigator.userAgent,native:!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform()),w:innerWidth,h:innerHeight,dpr:devicePixelRatio};
  const cs=getComputedStyle(document.documentElement);
  const p=document.createElement('div');p.style.cssText='position:fixed;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';document.body.appendChild(p);const ps=getComputedStyle(p);o.safe=[ps.paddingTop,ps.paddingRight,ps.paddingBottom,ps.paddingLeft];p.remove();
  o.capSafe=[cs.getPropertyValue('--safe-area-inset-top'),cs.getPropertyValue('--safe-area-inset-bottom')];
  try{const r=await fetch('videos/th001.mp4',{headers:{Range:'bytes=0-1023'}});o.v1=r.status;o.v1len=(await r.arrayBuffer()).byteLength;}catch(e){o.v1='ERR '+e}
  try{const r=await fetch('videos/th120.mp4');o.v120=r.status;o.v120len=(await r.blob()).size;}catch(e){o.v120='ERR '+e}
  try{const r=await fetch('models/dio.json');o.dio=r.status;}catch(e){o.dio='ERR '+e}
  try{const r=await fetch('data/questions.json');o.q=r.status;}catch(e){o.q='ERR '+e}
  o.meta=await new Promise(res=>{const v=document.createElement('video');v.preload='metadata';v.muted=true;v.onloadedmetadata=()=>res(v.duration);v.onerror=()=>res('ERR '+(v.error&&v.error.code));v.src='videos/th060.mp4';setTimeout(()=>res('timeout'),20000);});
  const c=document.createElement('canvas');o.webgl=!!(c.getContext('webgl2')||c.getContext('webgl'));
  try{localStorage.setItem('__t','1');o.ls=localStorage.getItem('__t')==='1';localStorage.removeItem('__t');}catch(e){o.ls=false}
  return JSON.stringify(o);})()`));
console.log(JSON.stringify(info));
check('chạy trong vỏ app (Capacitor native)', info.native === true, info.native);
check('đọc được video đầu', (info.v1 === 206 || info.v1 === 200) && info.v1len > 0, [info.v1, info.v1len]);
check('đọc được video cuối', info.v120 === 200 && info.v120len > 100000, [info.v120, info.v120len]);
check('trình phát đọc được thông tin video', typeof info.meta === 'number' && info.meta > 1, info.meta);
check('đọc được mô hình 3D', info.dio === 200, info.dio);
check('có WebGL', info.webgl === true, info.webgl);
check('lưu được tiến độ', info.ls === true, info.ls);

if (await ev(`!!document.querySelector('.welcome')`)) { await tap('.welcome .hang-opt[data-id="B"]'); }
check('vào trang chính', await waitFor(`!!document.querySelector('.home-header')`, 20), true);
await sleep(6000); shot('1-trang-chinh');
check('mô hình 3D ở trang chính đã chạy', await waitFor(`!!document.querySelector('.hero3d.live, .hero3d canvas')`, 30), true);
shot('2-trang-chinh-3d');

await tap('.func-card[data-act="mp-open"]');
check('mở mục 120 tình huống', await waitFor(`!!document.querySelector('.mp-it[data-v="1"]')`, 20), true);
shot('3-mo-phong');
await tap('.mp-it[data-v="1"]');
const played = await waitFor(`(()=>{const v=document.querySelector('.mpp video');return !!(v&&v.currentTime>1.5&&!v.error);})()`, 40);
check('video tình huống phát được', played, await ev(`(()=>{const v=document.querySelector('.mpp video');return v?[v.readyState,v.currentTime,v.error&&v.error.code]:null;})()`));
shot('4-video');
back(); await sleep(1200);
check('nút quay lại đóng trình phát', await ev(`!document.querySelector('.mpp')`), true);
if (await ev(`!document.getElementById('mproot').hidden`)) { back(); await sleep(1200); }
check('nút quay lại đóng mục mô phỏng', await ev(`document.getElementById('mproot').hidden`), true);

await tap('.func-card[data-act="sim-open"]');
const simOk = await waitFor(`!!document.querySelector('.sim .ov .go')`, 90);
check('mở sa hình 3D', simOk, true);
if (simOk) { await tap('.sim .ov .go'); await sleep(8000); shot('5-sa-hinh'); back(); await sleep(1500);
  check('nút quay lại thoát sa hình', await ev(`document.getElementById('simroot').hidden`), true); }

await tap('.bottom-nav a[href="#hoc"]'); await sleep(800);
const h1 = await ev(`location.hash`); back(); await sleep(1500);
check('nút quay lại lùi về trang chính', h1 === '#hoc' && (await ev(`location.hash`)) !== '#hoc' && (await ev(`!!document.querySelector('.home-header')`)), [h1, await ev(`location.hash`)]);
console.log('INFO các lần bấm quay lại app nhận được (canGoBack): ' + await ev(`JSON.stringify(window.__back)`));
await tap('.bottom-nav a[href="#tien-do"]'); await sleep(1000);
const acts = await ev(`JSON.stringify([...document.querySelectorAll('.app-actions .btn')].map(b=>b.textContent))`);
check('trang Tiến độ có nút Chia sẻ và Đánh giá', acts === '["Chia sẻ app","Đánh giá app"]', acts);
check('có plugin chia sẻ và mở cửa hàng', await ev(`!!(Capacitor.Plugins.Share&&Capacitor.Plugins.AppLauncher)`), true);
// Lùi dần về trang chính; khi hết đường lùi, lần bấm đầu chỉ hiện nhắc chứ chưa thoát
let t1 = '';
for (let k = 0; k < 8; k++) {
  back(); await sleep(900);
  t1 = await ev(`(document.getElementById('toast')||{}).className+'|'+(document.getElementById('toast')||{}).textContent`);
  if (/ on\b|^toast on/.test(t1)) break;
}
check('bấm quay lại lần đầu ở trang chính chỉ hiện nhắc, chưa thoát', /on/.test(t1) && /lần nữa/.test(t1), t1);
const errs = await ev(`JSON.stringify(window.__errs)`);
check('không có lỗi JavaScript', errs === '[]', errs);
await sleep(2600);
back(); await sleep(300); back(); await sleep(2500);
console.log('INFO sau khi bấm quay lại ở trang chính, cửa sổ đang mở: ' + sh(`adb shell dumpsys window | grep -E 'mCurrentFocus' || true`));
ws.close();
console.log(fails.length ? 'KẾT QUẢ: ' + fails.length + ' mục hỏng' : 'KẾT QUẢ: tất cả đều đạt');
process.exit(fails.length ? 1 : 0);
