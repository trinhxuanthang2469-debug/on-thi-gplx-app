// Cấu hình dùng chung cho /thay-giao/, /quan-tri/, /lop/. Điền FB khi đã tạo dự án Firebase.
export const FB = { apiKey: 'AIzaSyAwdascJYOiuDhhDKObVxmhhqjoUFgSW7U', authDomain: 'on-thi-gplx-8eff3.firebaseapp.com', projectId: 'on-thi-gplx-8eff3', appId: '1:681894086624:web:25c968ca4ba35051c14d85' };
export const ADMIN = 'trinhxuanthang2469@gmail.com';
export const PLAY = 'https://play.google.com/store/apps/details?id=vn.onthibanglai.app';
export const SITE = 'https://on-thi-gplx-chinh-sach.netlify.app';
// Học viên đủ điều kiện tính thưởng: từ 10 bài thi thử trở lên, làm trong ít nhất 3 ngày khác nhau, kể từ khi vào lớp.
// Mức thưởng theo quý, theo số học viên đủ điều kiện trong quý (chờ anh Thắng duyệt).
export const TIERS = [
  { min: 100, vnd: 50000 },
  { min: 300, vnd: 200000 },
  { min: 600, vnd: 400000 },
];
// Học viên học đều được tính thưởng: đã đánh dấu activeAt, đủ 10 bài và có ít nhất 3 ngày học do máy chủ xác minh (vdays).
// Học viên dùng app bản cũ (chưa gửi vdays) hiện là "chờ xác minh": không tính thưởng cho đến khi cập nhật app và học đủ 3 ngày.
export const hocDeu = s => !!s.activeAt && (s.exams || 0) >= 10 && (s.vdays || 0) >= 3;
export const choXacMinh = s => !!s.activeAt && !hocDeu(s);
export function bonus(n) { let v = 0; for (const t of TIERS) if (n >= t.min) v = t.vnd; return v; }
export function quarterOf(d) { return { y: d.getFullYear(), q: Math.floor(d.getMonth() / 3) + 1 }; }
export function quarterRange(y, q) { return [new Date(y, (q - 1) * 3, 1), new Date(y, q * 3, 1)]; }
export const ROMAN = ['', 'I', 'II', 'III', 'IV'];
export function vnd(n) { return n.toLocaleString('vi-VN') + ' đ'; }
export function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
export function ngay(t) { if (!t) return ''; const d = t.toDate ? t.toDate() : new Date(t); return d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear(); }
export function ready(s) {
  if (!s.exams) return { k: 'chua', t: 'Chưa thi thử' };
  if ((s.recent || 0) >= 5 && (s.ready || 0) >= 4) return { k: 'san-sang', t: 'Sẵn sàng thi' };
  return { k: 'on-them', t: 'Cần ôn thêm' };
}
