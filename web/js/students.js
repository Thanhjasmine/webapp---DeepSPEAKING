// Nguồn dữ liệu của tab Quản lý. Hiện là học viên MẪU, thao tác chỉ lưu trên máy đang mở.
// Khi có máy chủ: thay load/save bằng lệnh gọi máy chủ. Máy chủ phải tự kiểm tra quyền chủ app,
// tự đếm thiết bị và tự từ chối tài khoản bị khóa; ẩn nút ở trình duyệt không phải là bảo mật.
const KEY = 'deepspeaking-quan-ly-mau';
const dev = (name, days) => ({ name, days });
export const sample = () => ({ limit: 2, list: [
  { id: 1, name: 'Học viên mẫu An', email: 'an@example.com', phone: '0900 000 001', topic: 6, lesson: 'Hội thoại, bài 3', done: 5, joined: '02/12/2026', locked: false, devices: [dev('iPhone, Safari', 0), dev('Máy tính Windows, Chrome', 1)] },
  { id: 2, name: 'Học viên mẫu Bình', email: 'binh@example.com', phone: '0900 000 002', topic: 12, lesson: 'Bài nói, bài 1', done: 11, joined: '15/11/2026', locked: false, devices: [dev('Android, Chrome', 0), dev('iPhone, Safari', 0), dev('Máy tính Windows, Chrome', 0), dev('iPad, Safari', 1), dev('Máy tính Mac, Safari', 2)] },
  { id: 3, name: 'Học viên mẫu Chi', email: 'chi@example.com', phone: '0900 000 003', topic: 1, lesson: 'Hội thoại, bài 1', done: 0, joined: '30/12/2026', locked: false, devices: [dev('Android, Chrome', 1)] },
  { id: 4, name: 'Học viên mẫu Dũng', email: 'dung@example.com', phone: '0900 000 004', topic: 3, lesson: 'Hội thoại, bài 7', done: 2, joined: '08/12/2026', locked: true, devices: [] },
  { id: 5, name: 'Học viên mẫu Hà', email: 'ha@example.com', phone: '0900 000 005', topic: 30, lesson: 'Bài nói, bài 2', done: 29, joined: '01/10/2026', locked: false, devices: [dev('iPad, Safari', 3)] },
  { id: 6, name: 'Học viên mẫu Khoa', email: 'khoa@example.com', phone: '0900 000 006', topic: 2, lesson: 'Bài nói, bài 4', done: 1, joined: '20/12/2026', locked: false, devices: [dev('Máy tính Windows, Edge', 0), dev('Android, Chrome', 4), dev('Android, Samsung Internet', 6)] }
] });
export function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(d?.list)) return d; } catch { /* dùng mẫu */ }
  return sample();
}
export const save = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* bỏ qua */ } };

export const over = (s, limit) => s.devices.length > limit;
// Khóa là đăng xuất mọi thiết bị; mở khóa thì học viên tự đăng nhập lại.
export const setLock = (s, on) => { s.locked = on; if (on) s.devices = []; };
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
export function find(d, view, q) {
  const w = plain(q).trim(), digits = w.replace(/[\s.+-]/g, '');
  return d.list.filter(s => (view === 'check' ? over(s, d.limit) : view === 'locked' ? s.locked : true)
    && (!w || plain(`${s.name} ${s.email}`).includes(w) || (/^\d+$/.test(digits) && s.phone.replace(/\s/g, '').includes(digits))));
}
