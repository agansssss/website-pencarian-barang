/* theme.js: menerapkan tema tersimpan SEBELUM halaman digambar (mencegah kedipan).
   Dipisah dari index.html agar Content-Security-Policy bisa melarang script inline. */
try { document.documentElement.dataset.theme = localStorage.getItem('lf-theme') || 'light'; }
catch (e) { /* penyimpanan tidak tersedia: pakai tema terang bawaan */ }
