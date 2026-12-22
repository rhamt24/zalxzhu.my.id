# zalxzhu.my.id

Hub proyek ZalxZhu. Situs statis di Vercel, tanpa framework dan tanpa proses build.

## Struktur

- `index.html`: kerangka halaman
- `assets/css/style.css`: semua gaya. Warna ada di token `:root` paling atas (terang dan gelap otomatis)
- `assets/js/app.js`: membaca `data/site.json`, mengatur status bot, berita, Ellen Joe, tema, dan diskusi
- `assets/fonts/`: Bricolage Grotesque dan Instrument Sans, disimpan lokal (tanpa Google Fonts)
- `data/site.json`: isi situs (profil, proyek, berita bawaan, daftar status, pesan Ellen)
- `api/status.js`: proxy ke gist status bot. Set `GH_TOKEN` di Vercel agar tidak kena batas GitHub API

## Mengubah isi

Edit `data/site.json`. Tidak perlu menyentuh HTML.

- `projects[].state`: `aktif`, `segera`, atau `pensiun`. Proyek aktif pertama yang punya `thumb` tampil sebagai sorotan
- `projects[].url` dan `cta`: tombol muncul hanya jika `url` diisi
- `status[].gist`: ID gist berisi `status.json` dengan field `last_update` (milidetik)
- `ellen.pages`: kalimat Ellen saat pengunjung sampai ke bagian `home`, `proyek`, `news`, `status`, `diskusi`
- Berita juga dibaca dari tabel `news` di Supabase dan digabung dengan `news` di `site.json`

Pengaturan Giscus (repo dan kategori) ada di fungsi `initGiscus` pada `assets/js/app.js`.
