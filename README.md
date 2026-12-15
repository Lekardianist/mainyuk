# Ruang Main

Arcade web berbahasa Indonesia dengan enam permainan mini: Tetris, teka-teki silang, Snake, catur dua pemain lokal, Pemburu Objek, dan Kuis Kilat.

## Menjalankan aplikasi

Gunakan Node.js 20.19+ atau 22.12+.

```bash
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite. Buat versi produksi dengan `npm run build`, lalu pratinjau hasilnya memakai `npm run preview`.

## Permainan

- **Tetris:** tombol panah untuk bergerak dan memutar balok.
- **Snake:** tombol panah atau WASD; pada layar sentuh tersedia tombol arah.
- **Teka-teki silang:** isi huruf pada kotak, lalu periksa jawaban.
- **Chess:** catur lokal dua pemain dengan gerakan dasar dan promosi pion. Pemeriksaan skak, rokade, dan en passant belum tersedia.
- **Pemburu Objek:** pilih misi, unggah foto, lalu pilih tebakan. Ini demonstrasi lokal, bukan model AI pengenal gambar; foto tidak dikirim ke server.
- **Kuis Kilat:** sepuluh soal pilihan ganda diacak dari bank soal lokal; tidak memerlukan layanan AI atau koneksi internet.

Poin permainan dan jumlah permainan tersimpan di `localStorage` browser.
