// Membaca isi issue (JSON), memvalidasi, lalu menambahkannya ke data/laporan.json.
// Isi issue dianggap TIDAK TERPERCAYA: hanya field yang diizinkan yang diambil, dan semuanya dibatasi panjangnya.
const fs = require('fs');
const body = process.env.ISSUE_BODY || '';
const num = Number(process.env.ISSUE_NUMBER);

const m = body.match(/```json\s*([\s\S]*?)```/);
if (!m){ console.error('Blok JSON tidak ditemukan di issue.'); process.exit(1); }
let raw;
try { raw = JSON.parse(m[1]); } catch(e){ console.error('JSON tidak valid.'); process.exit(1); }

// Bersihkan karakter kontrol, potong sesuai batas panjang
const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);
const item = {
  id: num,
  type: raw.type === 'found' ? 'found' : 'lost',
  title: clip(raw.title, 40),
  place: clip(raw.place, 50),
  date: clip(raw.date, 10),
  desc: clip(raw.desc, 200),
  contact: clip(raw.contact, 40),
  photo: '',            // foto ditambahkan manual oleh pemilik (folder foto/)
  done: false
};
if (!item.title || !item.place || !item.contact || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)){
  console.error('Data laporan tidak lengkap atau format tanggal salah.'); process.exit(1);
}

const file = 'data/laporan.json';
const list = JSON.parse(fs.readFileSync(file, 'utf8'));
if (list.some(x => x.id === item.id)){ console.log('Laporan sudah ada.'); process.exit(0); }
list.push(item);
fs.writeFileSync(file, JSON.stringify(list, null, 2) + '\n');
console.log('Laporan ditambahkan: #' + item.id);
