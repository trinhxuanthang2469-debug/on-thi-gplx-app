/* Tập lái xe số sàn: 7 bài có hướng dẫn từng bước, chạy trên đường 4 làn (road.js) với một đoạn dốc riêng.
   Mỗi bước có hàm ok(s, dt) trả về true khi người tập đã làm đúng; s là trạng thái do sim.js truyền vào:
   { car, ctl, kmh, c (tâm xe), b (đầu xe), sr (vòng tua theo bánh xe ở số đang cài), F (bộ nhớ riêng của bài), x0 (vị trí bắt đầu) } */

/* đoạn dốc: lên 16 m, mặt dốc bằng 14 m, xuống 16 m, cao 1 m (dốc lớn nhất khoảng 10%) */
export const HILL = { x0: 400, up: 16, top: 14, down: 16, h: 1.0 };
export function hillH(x) { return hillAt(HILL, x); }
export function hillAt(HILL, x) {
  const a = HILL.x0, b = a + HILL.up, c = b + HILL.top, d = c + HILL.down;
  if (x <= a || x >= d) return 0;
  if (x < b) return HILL.h * (1 - Math.cos(Math.PI * (x - a) / HILL.up)) / 2;
  if (x <= c) return HILL.h;
  return HILL.h * (1 + Math.cos(Math.PI * (x - c) / HILL.down)) / 2;
}
export const STOP_X = 246;   // vạch dừng trước ngã tư trên road.js

const held = (s, key, cond, sec, dt) => { s.F[key] = cond ? (s.F[key] || 0) + dt : 0; return s.F[key] >= sec; };
const engaged = s => s.ctl.clu < 0.1;

export const TAP_BAI = [
  {
    n: 1, name: 'Nổ máy đúng cách', tip: 'Xe đang để số 1, máy tắt. Đạp côn, về số N rồi mới đề máy.',
    start: { x: 20, v: 0, gear: '1', engine: false, hand: true, belt: false },
    steps: [
      { t: 'Thắt dây an toàn', ok: s => s.ctl.belt },
      { t: 'Giữ nút Côn để đạp hết côn', ok: s => s.ctl.clu > 0.9 },
      { t: 'Vẫn giữ côn, kéo cần số về giữa (số N)', ok: s => s.car.gear === 'N' },
      { t: 'Vẫn giữ côn, bấm Đề máy', ok: s => s.car.engine },
      { t: 'Thả côn, để máy chạy không tải 3 giây', ok: (s, dt) => held(s, 'idle', s.car.engine && engaged(s), 3, dt) }
    ],
    stallTip: 'Máy tắt khi còn cài số. Đạp côn và về số N trước khi đề máy.',
    learn: 'Trước khi đề máy luôn kiểm tra phanh tay đã kéo, cần số ở N và đạp hết côn. Nếu lỡ còn số, xe sẽ không bị giật lên khi máy nổ.'
  },
  {
    n: 2, name: 'Xuất phát bằng nửa côn', tip: 'Tìm điểm ăn côn rồi đệm ga cho xe lăn bánh êm, không chết máy.',
    start: { x: 20, v: 0, gear: 'N', engine: true, hand: true, belt: true },
    steps: [
      { t: 'Đạp hết côn', ok: s => s.ctl.clu > 0.9 },
      { t: 'Vào số 1', ok: s => s.car.gear === '1' },
      { t: 'Bật xi nhan trái', ok: s => s.ctl.sig === -1 },
      { t: 'Đạp phanh hoặc giữ côn, nhả phanh tay', ok: s => !s.ctl.hand },
      { t: 'Giữ nút Côn rồi vuốt từ từ lên trên để nhả côn tới vạch vàng. Vòng tua tụt nhẹ, xe nhích lên là đã ăn côn', ok: (s, dt) => held(s, 'bite', s.car.gear === '1' && s.ctl.clu < 0.86 && s.ctl.clu > 0.2 && s.car.v > 0.2, 0.4, dt) },
      { t: 'Chạm phần trên nút Ga để đệm ga nhẹ, rồi nhả hết côn', ok: s => engaged(s) && s.car.v > 1.2 && s.car.engine },
      { t: 'Tắt xi nhan, đi thẳng thêm 20 m', ok: s => s.ctl.sig === 0 && s.c.x - s.x0 > 22 }
    ],
    stallTip: 'Nhả côn quá nhanh khi xe chưa chạy. Dừng ở vạch vàng trên nút Côn một chút cho xe nhích lên, đệm thêm ga rồi mới nhả hết.',
    learn: 'Điểm ăn côn là lúc vòng tua tụt nhẹ và đầu xe hơi gồng lên. Giữ chân côn ở đó 1–2 giây, đệm ga khoảng 1.200–1.500 vòng/phút rồi nhả hết côn.'
  },
  {
    n: 3, name: 'Tăng số từ 1 lên 4', tip: 'Mỗi lần lên số: nhả ga, đạp côn, chuyển số, nhả côn, thêm ga.',
    start: { x: 15, v: 2, gear: '1', engine: true, hand: false, belt: true },
    steps: [
      { t: 'Tăng ga lên 12–15 km/h', ok: s => s.kmh >= 12 },
      { t: 'Nhả ga, đạp côn, lên số 2, nhả côn rồi thêm ga', ok: s => s.car.gear === '2' && engaged(s) },
      { t: 'Tăng tốc lên khoảng 20 km/h', ok: s => s.kmh >= 20 },
      { t: 'Lên số 3', ok: s => s.car.gear === '3' && engaged(s) },
      { t: 'Tăng tốc lên khoảng 30 km/h', ok: s => s.kmh >= 30 },
      { t: 'Lên số 4 và giữ 35–40 km/h trong 3 giây', ok: (s, dt) => held(s, 'cruise', s.car.gear === '4' && engaged(s) && s.kmh >= 33 && s.kmh <= 45, 3, dt) }
    ],
    stallTip: 'Lên số khi tốc độ còn quá thấp hoặc nhả côn mà không thêm ga làm máy ì rồi tắt. Đạt đủ tốc độ rồi mới lên số.',
    learn: 'Tốc độ hợp với từng số: số 1 dưới 15 km/h, số 2 từ 12–25 km/h, số 3 từ 20–40 km/h, số 4 từ 30–60 km/h. Lên số khi vòng tua khoảng 2.000 vòng/phút.'
  },
  {
    n: 4, name: 'Giảm số từ 4 về 2', tip: 'Giảm tốc độ trước rồi mới về số thấp hơn.',
    start: { x: 20, v: 11.1, gear: '4', engine: true, hand: false, belt: true },
    steps: [
      { t: 'Nhả ga, phanh nhẹ xuống dưới 30 km/h', ok: s => s.kmh < 30 },
      { t: 'Đạp côn, về số 3, nhả côn', ok: s => s.car.gear === '3' && engaged(s) },
      { t: 'Giảm tiếp xuống dưới 20 km/h', ok: s => s.kmh < 20 },
      { t: 'Đạp côn, về số 2, nhả côn', ok: s => s.car.gear === '2' && engaged(s) },
      { t: 'Giữ 10–18 km/h ở số 2 trong 3 giây', ok: (s, dt) => held(s, 'hold2', s.car.gear === '2' && engaged(s) && s.kmh >= 10 && s.kmh <= 18, 3, dt) }
    ],
    stallTip: 'Tốc độ xuống quá thấp mà vẫn để số cao, máy bị ì rồi tắt. Giảm tốc đến đâu thì về số đến đó.',
    learn: 'Về số đúng lúc giúp có phanh động cơ, xe chạy đầm. Về số khi tốc độ còn cao làm máy gầm và xe giật; giữ côn quá lâu thì xe trôi tự do.'
  },
  {
    n: 5, name: 'Dừng xe không chết máy', tip: 'Dừng trước vạch dừng ở ngã tư, cách vạch không quá 1 m.',
    start: { x: 150, v: 6.9, gear: '3', engine: true, hand: false, belt: true },
    steps: [
      { t: 'Nhả ga, phanh giảm xuống dưới 15 km/h', ok: s => s.kmh < 15 },
      { t: 'Khi dưới 10 km/h, đạp hết côn rồi phanh cho xe dừng trước vạch', ok: s => Math.abs(s.car.v) < 0.03 && s.car.engine },
      { t: 'Giữ phanh, về số N, kéo phanh tay', ok: s => s.car.gear === 'N' && s.ctl.hand },
      { t: 'Nhả côn và phanh, máy vẫn nổ', ok: s => engaged(s) && s.ctl.brk < 0.1 && s.car.engine }
    ],
    stallTip: 'Phanh cho xe dừng mà không đạp côn thì máy bị ghì đến tắt. Khi tốc độ dưới khoảng 10 km/h phải đạp hết côn.',
    learn: 'Thứ tự dừng xe số sàn: nhả ga, phanh giảm tốc, đạp hết côn khi xe sắp dừng, phanh dừng hẳn, về số N, kéo phanh tay rồi mới nhả côn và phanh.'
  },
  {
    n: 6, name: 'Khởi hành ngang dốc', tip: 'Xe đang dừng giữa dốc. Lên được đỉnh dốc mà xe không tụt quá 50 cm.',
    start: { x: 406.7, v: 0, gear: 'N', engine: true, hand: true, belt: true, hill: true },
    steps: [
      { t: 'Đạp hết côn, vào số 1', ok: s => s.car.gear === '1' && s.ctl.clu > 0.7 },
      { t: 'Chạm giữ phần trên nút Ga, giữ vòng tua khoảng 1.500 vòng/phút', ok: (s, dt) => held(s, 'rev', s.car.rpm >= 1300, 0.5, dt) },
      { t: 'Vuốt nhả côn tới vạch vàng: vòng tua tụt, đầu xe gồng lên', ok: (s, dt) => held(s, 'bite', s.car.gear === '1' && s.ctl.clu < 0.8 && s.ctl.clu > 0.2 && s.ctl.thr > 0.1, 0.5, dt) },
      { t: 'Giữ nguyên côn và ga, nhả phanh tay', ok: s => !s.ctl.hand },
      { t: 'Nhả côn thêm, tăng ga cho xe lên đỉnh dốc', ok: s => s.c.x >= HILL.x0 + HILL.up + 2 }
    ],
    stallTip: 'Trên dốc xe cần nhiều lực hơn. Giữ ga khoảng 1.500 vòng/phút và nhả côn chậm hơn.',
    learn: 'Khởi hành ngang dốc: vào số 1, giữ ga, nhả côn đến điểm ăn côn cho xe gồng, lúc đó mới nhả phanh tay rồi nhả côn thêm và tăng ga. Nhả phanh tay trước khi ăn côn thì xe tụt dốc.'
  },
  {
    n: 7, name: 'Lùi xe bằng số R', tip: 'Lùi thẳng 5 m thật chậm rồi dừng xe an toàn.',
    start: { x: 60, v: 0, gear: 'N', engine: true, hand: true, belt: true },
    steps: [
      { t: 'Đạp hết côn, vào số R (lùi)', ok: s => s.car.gear === 'R' },
      { t: 'Nhả phanh tay', ok: s => !s.ctl.hand },
      { t: 'Nhả côn từ từ cho xe lùi chậm 5 m, giữ thẳng lái', ok: s => s.x0 - s.c.x >= 5 },
      { t: 'Đạp côn, phanh cho xe dừng hẳn', ok: s => Math.abs(s.car.v) < 0.03 && s.ctl.clu > 0.7 },
      { t: 'Về số N, kéo phanh tay', ok: s => s.car.gear === 'N' && s.ctl.hand }
    ],
    stallTip: 'Số lùi rất khỏe nhưng nhả côn đột ngột vẫn làm tắt máy. Nhả côn từ từ, đệm chút ga.',
    learn: 'Chỉ vào số R khi xe đã dừng hẳn. Lùi bằng nửa côn với tốc độ chậm (dưới 5 km/h), quan sát gương và phía sau.'
  }
];

/* nhắc nhở chung khi lái xe số sàn: mỗi lỗi nhắc một lần trong một bài */
export function tapWarnings(s, dt, warn) {
  const { car, ctl, kmh, F } = s;
  if (car.rpm > 3500) warn('rev', 'Vòng tua quá 3.500 vòng/phút: nên chuyển số sớm hơn.');
  if (F.gPrev != null && car.gear !== F.gPrev) {
    const rk = g => '12345'.indexOf(g) + 1, a = rk(F.gPrev), b = rk(car.gear);
    if (ctl.thr > 0.3 && car.gear !== 'N') warn('thrShift', 'Chưa nhả ga khi chuyển số làm máy rú, côn nhanh mòn.');
    if (a && b && b < a && s.sr > 3200) warn('overrev', 'Về số khi tốc độ còn cao làm máy gầm, xe giật. Giảm tốc trước rồi mới về số.');
    if (a && b && b > a + 1) warn('skip', 'Nhảy cóc số (ví dụ 2 lên 4) khi chưa đủ tốc độ làm xe ì.');
  }
  F.gPrev = car.gear;
  if (held(s, '_ride', ctl.clu > 0.2 && ctl.clu < 0.86 && kmh > 12 && car.gear !== 'N', 3, dt)) warn('ride', 'Giữ nửa côn khi xe đã chạy nhanh (rà côn) làm mòn côn.');
  if (held(s, '_lug', engaged(s) && car.engine && car.gear !== 'N' && s.sr < 650 && ctl.thr > 0.3, 1.5, dt)) warn('lug', 'Số quá cao so với tốc độ, xe ì và rung: về số thấp hơn.');
  if (held(s, '_coast', (ctl.clu > 0.9 || car.gear === 'N') && kmh > 8, 4, dt)) warn('coast', 'Đạp côn hoặc để số N quá lâu khi xe đang chạy: xe trôi tự do, mất phanh động cơ.');
  if (ctl.hand && kmh > 3) warn('hand', 'Xe chạy khi chưa nhả hết phanh tay.');
  if (car.v < -0.1 && kmh > 6) warn('revFast', 'Lùi xe quá nhanh, nên lùi dưới 5 km/h.');
}
