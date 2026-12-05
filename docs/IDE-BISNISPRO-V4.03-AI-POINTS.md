# IdeBisnisPro v4.03 — AI Business Generator & Poin

## Konfigurasi lokal
1. Salin `.env.example` ke `.env` (jika belum ada) dan isi variabel database serta autentikasi seperti konfigurasi proyek sebelumnya.
2. Tambahkan kunci API Gemini di server:
   `GEMINI_API_KEY=isi_api_key_anda`
   Jangan gunakan prefix `NEXT_PUBLIC_`; kunci hanya dibaca API route server.
3. Jalankan:
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   npm run build
   ```

## Konfigurasi Admin
- Buka `/admin/points`.
- Nilai awal: 50 poin gratis per bulan dan 10 poin per analisis.
- Masukkan URL gambar QRIS pada pengaturan Admin.
- Buat paket poin dengan nama, jumlah poin, dan harga.
- Verifikasi pembayaran anggota pada daftar pembelian menunggu verifikasi. Saldo pembelian baru bertambah setelah status pembayaran menjadi PAID.

## Alur poin
- Dompet AI terpisah dari komisi, bonus referral, dan saldo penarikan.
- Kuota gratis di-reset pada pergantian bulan WIB (Asia/Jakarta) dan sisa periode sebelumnya dicatat sebagai EXPIRED.
- Poin gratis digunakan lebih dahulu; poin yang dibeli tidak kedaluwarsa.
- Analisis AI membebankan poin di server. Jika penyedia AI gagal, poin dikembalikan dan transaksi REFUND dicatat.
- Batas penggunaan awal: maksimal 5 permintaan analisis per anggota dalam 1 jam.
- Deskripsi ide dikirim ke Gemini untuk diproses; anggota diberi pemberitahuan agar tidak mengirim rahasia atau data pribadi sensitif.
- Setiap analisis disimpan di BusinessToolWorkspace dengan toolKey lama `tools-bisnis-bmc-validasi`.

## Catatan
- Atur `GEMINI_API_KEY` di environment server hosting, bukan di source code.
- Gambar QRIS diatur melalui URL publik yang dapat diakses browser.
- Harga paket poin sepenuhnya ditentukan Admin; belum ada harga paket bawaan.
- Sebelum produksi, uji transaksi QRIS dan verifikasi Admin menggunakan nominal kecil.
