# Midtrans Sandbox - IdeBisnisPro

## Environment variables

Tambahkan ke `.env` lokal dan environment hosting. Jangan commit nilai rahasia.

```env
MIDTRANS_SERVER_KEY="..."
MIDTRANS_CLIENT_KEY="..."
MIDTRANS_SIGNATURE_KEY="..."
MIDTRANS_IS_PRODUCTION="false"
CRON_SECRET="nilai-acak-panjang-dan-rahasia"
NEXT_PUBLIC_APP_URL="https://DOMAIN-IDE-BISNISPRO"
```

- `MIDTRANS_SERVER_KEY` dipakai server untuk membuat transaksi Snap dan mengamankan pemanggilan internal proses verifikasi.
- `MIDTRANS_SIGNATURE_KEY` adalah Signature Secret Key yang dipakai khusus untuk memvalidasi notifikasi Midtrans.
- `MIDTRANS_CLIENT_KEY` disimpan untuk kebutuhan integrasi client di masa mendatang; alur redirect saat ini tidak memerlukannya di browser.
- Server Key dan Signature Secret Key tidak boleh dikirim ke browser atau dimasukkan ke repository.
- Saat pengujian lokal, `NEXT_PUBLIC_APP_URL` dapat memakai `http://localhost:3000` untuk alur redirect. Webhook tetap membutuhkan URL HTTPS publik yang dapat dijangkau Midtrans.

## Kedaluwarsa pesanan otomatis

Tersedia endpoint scheduler:

`POST https://DOMAIN-IDE-BISNISPRO/api/cron/expire-orders`

Kirim header `Authorization: Bearer <CRON_SECRET>`. Simpan nilai `CRON_SECRET` hanya di environment hosting dan konfigurasi scheduler; jangan masukkan ke browser atau repository. Jalankan periodik, misalnya setiap 15 menit. Endpoint memproses maksimal 100 order ebook/paket agen per pemanggilan, melepaskan reservasi terkait, serta mengakhiri pembelian poin yang belum dibayar lebih dari 24 jam. Pemanggilan berulang aman karena hanya mengubah record yang masih berstatus pending.

Endpoint sudah tersedia di kode, tetapi scheduler hosting dan secret-nya tetap harus dikonfigurasi serta diuji setelah deployment. Dashboard akan menandai status ini sebagai belum diverifikasi.

## Notification URL

Setelah endpoint tersedia di hosting, isi Payment Notification URL di dashboard Midtrans Sandbox dengan:

`https://DOMAIN-IDE-BISNISPRO/api/webhooks/midtrans`

Jangan gunakan URL localhost untuk notifikasi dari Midtrans. Pastikan domain memakai HTTPS dan endpoint dapat menerima POST dari Midtrans.

## Alur pembayaran

1. Checkout ebook membuat order lokal berstatus `PENDING_QRIS`; pembelian poin membuat record `PointPurchase` berstatus `PENDING`.
2. Pembelian paket agen membuat order melalui endpoint order agen dan memakai endpoint pembayaran order yang sama.
3. Server membuat token Snap dan menyimpan token serta redirect URL agar klik berulang memakai transaksi yang sama.
4. Browser diarahkan ke halaman pembayaran Midtrans.
5. Midtrans mengirim notifikasi ke endpoint webhook.
6. Webhook memeriksa signature SHA-512, ID transaksi, nominal, dan mata uang IDR.
7. Jika status `settlement` atau `capture` (dan fraud status `accept` bila tersedia), order ebook/paket agen memakai kembali proses verifikasi bisnis yang sudah ada. Akses ebook, aktivasi kontrak agen, voucher, kuota, bonus, dan komisi mengikuti aturan bisnis existing.
8. Pembelian poin dikreditkan melalui transaksi database yang mengunci user dan mengklaim status `PENDING`, sehingga notifikasi berulang tidak menambah saldo dua kali.
9. Status gagal final melepaskan reservasi terkait. Pembayaran terlambat atau kondisi bisnis yang tidak lolos validasi masuk pemeriksaan admin.

## Pengujian Sandbox yang wajib dilakukan

Gunakan hanya kredensial Sandbox dengan `MIDTRANS_IS_PRODUCTION="false"`.

- [ ] Checkout ebook: pembayaran berhasil, order menjadi `PAID`, ebook masuk perpustakaan, dan komisi/referral tercatat satu kali.
- [ ] Pembelian poin: saldo bertambah tepat satu kali.
- [ ] Paket agen: pembayaran berhasil, kontrak menjadi aktif, level/masa berlaku/kuota sesuai paket, dan tidak terjadi aktivasi ganda.
- [ ] Kirim ulang notifikasi yang sama: tidak menggandakan saldo, akses, kontrak, atau komisi.
- [ ] Signature tidak valid dan nominal tidak cocok: ditolak.
- [ ] Pembayaran gagal/kedaluwarsa: status diperbarui dan reservasi dilepas.
- [ ] Pembayaran terlambat: tidak langsung mengaktifkan manfaat; masuk pemeriksaan admin.
- [ ] Dashboard Autopilot menampilkan status pembayaran dan transaksi yang perlu ditangani.

## Batas kesiapan saat ini

- Integrasi Snap, endpoint webhook, validasi signature, dan sambungan checkout paket agen sudah tersedia di branch fitur.
- CI GitHub untuk validasi Prisma, TypeScript, dan build Next.js telah lulus pada commit fitur terbaru yang tercatat.
- URL webhook publik, transaksi Sandbox end-to-end, serta penerimaan notifikasi belum diverifikasi secara langsung.
- Notifikasi email/WhatsApp belum diimplementasikan.
- Endpoint kedaluwarsa terjadwal sudah tersedia, tetapi scheduler hosting dan CRON_SECRET belum dikonfigurasi/diverifikasi; sampai itu dilakukan, proses tetap bergantung pada alur permintaan pembayaran/verifikasi.
- Halaman agen mengarahkan pembayaran ke Snap; setelah kembali dari Midtrans, status kontrak tetap perlu diperiksa melalui halaman akun/dashboard atau bantuan admin sampai tampilan status khusus ditambahkan.
- Migrasi Prisma pada branch fitur belum diterapkan ke database Production.

Jangan mengaktifkan `MIDTRANS_IS_PRODUCTION="true"` atau memakai kredensial Production sebelum merchant disetujui, seluruh skenario Sandbox lulus, dan migrasi telah ditinjau serta disetujui.
