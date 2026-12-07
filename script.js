/* ===== JAVASCRIPT: LOGIKA APLIKASI =====
   Cara kerja database:
   - DATABASE = file data/laporan.json di repository GitHub (dibaca lewat fetch).
   - Laporan baru dibuat di browser (status "Menunggu"), lalu dikirim sebagai GitHub Issue.
   - Pemilik repo memberi label "disetujui" pada issue -> GitHub Actions menambahkan
     laporan itu ke data/laporan.json. Jadi hanya laporan yang disetujui yang tampil untuk semua. */

// --- 0. KONFIGURASI ---
const REPO = 'USERNAME/NAMA-REPO';        // GANTI dengan akun/nama-repo GitHub Anda, misal 'budi/barang-hilang'
const DATA_URL = 'data/laporan.json';     // lokasi file database
const PENDING_KEY = 'lf-pending';         // kunci penyimpanan laporan yang belum disetujui

// --- 1. DATA ---
let shared = [];                          // isi database GitHub (hanya baca)
let pending = loadPending();              // laporan buatan browser ini, belum masuk database
let loading = true, loadError = false;

function loadPending(){
  try { return JSON.parse(localStorage.getItem(PENDING_KEY)) || []; }
  catch(e){ return []; }
}
// savePending() mengembalikan true jika berhasil, false jika penyimpanan penuh
function savePending(){
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(pending)); return true; }
  catch(e){ return false; }
}
// Ambil database dari GitHub. cache:'no-store' agar selalu mendapat data terbaru.
async function loadShared(){
  try {
    const res = await fetch(DATA_URL, { cache:'no-store' });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    shared = Array.isArray(data) ? data : [];
  } catch(e){ loadError = true; }
  loading = false; render();
}

// --- 1b. EFEK SUARA ---
// Suara dibuat langsung oleh browser (Web Audio API), tanpa file mp3.
let soundOn = true;
try { soundOn = localStorage.getItem('lf-sound') !== 'off'; } catch(e){}
let actx = null;
function tone(freq, start, dur, type = 'sine', vol = 0.06){
  if (!soundOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain();
    const t = actx.currentTime + start;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(t); o.stop(t + dur);
  } catch(e){}
}
const sfx = {
  hover:   () => tone(660, 0, .05, 'triangle', .03),
  click:   () => { tone(880, 0, .06); tone(1320, .05, .08); },
  success: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .08, .18, 'triangle', .06)),
  remove:  () => { tone(300, 0, .12, 'triangle'); tone(180, .1, .18, 'triangle'); },
  error:   () => { tone(200, 0, .15); tone(200, .18, .15); }
};
const soundBtn = document.getElementById('soundBtn');
function paintSound(){
  soundBtn.textContent = 'Suara: ' + (soundOn ? 'ON' : 'OFF');
  soundBtn.setAttribute('aria-pressed', soundOn);
}
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn;
  try { localStorage.setItem('lf-sound', soundOn ? 'on' : 'off'); } catch(e){}
  paintSound(); sfx.click();
});
paintSound();
let lastHover = null;                       // suara hover hanya untuk mouse
document.addEventListener('pointerover', e => {
  if (e.pointerType !== 'mouse') return;
  const t = e.target.closest('nav a, .btn');
  if (t && t !== lastHover) sfx.hover();
  lastHover = t;
});
document.addEventListener('click', e => { if (e.target.closest('nav a, a.btn')) sfx.click(); });

// --- 1c. GANTI TEMA (terang / gelap) ---
const themeBtn = document.getElementById('themeBtn');
function setTheme(t){
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem('lf-theme', t); } catch(e){}
  themeBtn.setAttribute('aria-label', t === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap');
}
themeBtn.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(next); sfx.click(); toast(next === 'dark' ? 'Tema gelap' : 'Tema terang');
});
setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

// --- 2. NAVIGASI (berdasarkan hash URL) ---
function route(){
  const name = ['beranda','lapor','daftar'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'beranda';
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('show', v.id === name));
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('active', a.hash === '#'+name));
  window.scrollTo(0,0);
}
window.addEventListener('hashchange', route);

// --- 3. NOTIFIKASI ---
function toast(msg){
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2400);
}

// --- 4. KIRIM KE GITHUB ---
// Membuka halaman "New Issue" yang sudah terisi data laporan (format JSON).
// Tidak ada token/kunci rahasia di sini, sehingga aman. Pengirim perlu akun GitHub.
function sendToGithub(r){
  if (REPO.includes('USERNAME')){ toast('Isi REPO di script.js dulu'); sfx.error(); return; }
  const data = { type:r.type, title:r.title, place:r.place, date:r.date, desc:r.desc || '', contact:r.contact };
  const body = 'Laporan baru. Pemilik repo: beri label `disetujui` untuk memasukkan ke database.\n\n```json\n'
             + JSON.stringify(data, null, 2) + '\n```';
  const url = 'https://github.com/' + REPO + '/issues/new?labels=laporan&title='
            + encodeURIComponent('Laporan: ' + r.title) + '&body=' + encodeURIComponent(body);
  sfx.click(); toast('Membuka GitHub...');
  window.open(url, '_blank', 'noopener');
}

// --- 5. RENDER DAFTAR & STATISTIK ---
// Teks dimasukkan lewat textContent (bukan innerHTML) agar aman dari injeksi script.
function el(tag, cls, text){
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
// Hanya izinkan foto dari folder foto/ (database) atau data JPEG lokal (laporan menunggu)
function safeSrc(i){
  const p = i.photo || '';
  if (i.pending && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(p)) return p;
  if (/^foto\/[\w.-]+$/.test(p)) return p;
  return '';
}
function render(){
  const all = pending.map(p => Object.assign({}, p, { pending:true })).concat(shared);
  document.getElementById('sTotal').textContent = all.length;
  document.getElementById('sLost').textContent  = all.filter(i => i.type==='lost'  && !i.done).length;
  document.getElementById('sFound').textContent = all.filter(i => i.type==='found' && !i.done).length;
  document.getElementById('sDone').textContent  = all.filter(i => i.done).length;

  const q = document.getElementById('q').value.toLowerCase();
  const f = document.getElementById('filter').value;
  const shown = all.filter(i => {
    const match = ((i.title||'') + ' ' + (i.place||'')).toLowerCase().includes(q);
    const ok = f==='all' || (f==='done' ? i.done : f==='pending' ? i.pending : (i.type===f && !i.done));
    return match && ok;
  });

  const list = document.getElementById('list');
  while (list.firstChild) list.removeChild(list.firstChild);     // kosongkan (kompatibel HP lama)
  if (loadError) list.append(el('div','notice','Database belum bisa dimuat. Buka situs lewat GitHub Pages atau server, bukan langsung dari file.'));
  if (!shown.length){ list.append(el('div','empty', loading ? 'Memuat data...' : 'Belum ada laporan')); return; }

  shown.forEach(i => {
    const c = el('article','card'+(i.done?' done':''));
    c.append(el('span','tag'+(i.type==='found'?' found':''), i.type==='lost'?'HILANG':'DITEMUKAN'));
    if (i.pending) c.append(el('span','tag wait','MENUNGGU'));
    const src = safeSrc(i);
    if (src){ const im = el('img','photo'); im.src = src; im.alt = 'Foto ' + i.title; im.loading = 'lazy'; c.append(im); }
    c.append(el('h3',null,i.title));
    c.append(el('small',null,'Lokasi: '+i.place));
    c.append(el('small',null,'Tanggal: '+i.date));
    if (i.desc) c.append(el('p',null,i.desc));
    c.append(el('small',null,'Kontak: '+i.contact));
    // Tombol hanya untuk laporan yang belum masuk database
    if (i.pending){
      const box = el('div','actions');
      const b1 = el('button','btn primary','Kirim ke GitHub');
      b1.onclick = () => sendToGithub(i);
      const b2 = el('button','btn','Hapus');
      b2.onclick = () => { pending = pending.filter(x => x.id !== i.id); savePending(); render(); toast('Laporan dihapus'); sfx.remove(); };
      box.append(b1,b2); c.append(box);
    }
    list.append(c);
  });
}

// --- 6. UPLOAD FOTO (hanya untuk laporan menunggu di browser ini) ---
// Alur: pilih file -> FileReader -> perkecil lewat <canvas> -> JPEG berukuran kecil.
let photoData = '';
document.getElementById('photo').addEventListener('change', e => {
  const file = e.target.files[0];
  const pv = document.getElementById('preview');
  photoData = ''; pv.hidden = true;
  if (!file) return;
  if (!file.type.startsWith('image/')){ toast('File harus berupa gambar'); sfx.error(); e.target.value = ''; return; }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 640 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      photoData = c.toDataURL('image/jpeg', 0.72);
      pv.src = photoData; pv.hidden = false;
    };
    img.onerror = () => toast('Foto tidak bisa dibaca');
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

// --- 7. FORM SUBMIT ---
document.getElementById('form').addEventListener('submit', e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  delete d.photo;                                            // file mentah tidak disimpan
  const item = Object.assign({ id:Date.now(), done:false, photo:photoData }, d);
  pending.push(item);
  if (!savePending() && item.photo){                         // penyimpanan penuh: coba tanpa foto
    item.photo = ''; savePending();
    toast('Foto terlalu besar, laporan disimpan tanpa foto'); sfx.error();
  } else {
    toast('Laporan tersimpan. Kirim ke GitHub agar tampil untuk semua'); sfx.success();
  }
  render(); e.target.reset();
  photoData = ''; document.getElementById('preview').hidden = true;
  location.hash = '#daftar';
});
document.getElementById('q').addEventListener('input', render);
document.getElementById('filter').addEventListener('change', render);

// --- 8. MULAI ---
route(); render(); loadShared();
