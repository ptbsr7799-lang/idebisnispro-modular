# Peta Fungsi, Jabatan, dan Risiko Menu Admin IdeBisnisPro

Dokumen ini menjadi dasar penataan sidebar dan pengembangan hak akses. Pengelompokan sidebar belum membatasi akses berdasarkan jabatan.

## Prinsip

1. Kelompok menu utama menggunakan enam nama jabatan agar konsisten dan mudah dikenali.
2. Dashboard adalah pusat pemantauan kondisi platform, bukan tempat memproses transaksi.
3. Semua daftar pesanan, bukti pembayaran, verifikasi, dan penolakan pembayaran berada di menu Transaksi pada Admin Keuangan.
4. Hak akses menu harus dipisahkan dari izin tindakan seperti membuat, mengubah, menyetujui, menghapus, atau mengatur sistem.
5. Pembatasan akses kelak wajib diperiksa di server dan API, bukan hanya dengan menyembunyikan tautan.
6. Super Admin memiliki akses penuh dan mengelola konfigurasi hak akses.

## Kelompok sidebar

| Kelompok jabatan | Menu |
|---|---|
| Super Admin | Dashboard Admin; Jabatan & Hak Akses Admin; Penyedia AI; Manajemen Database; Basis Pengetahuan Chatbot |
| Admin Operasional | Autopilot Operasional; Filter Kata & Konten |
| Admin Keuangan | Transaksi; Pengaturan AI & Poin; Pengaturan Bonus & Komisi; Pembagian Hasil Agen; Penarikan Saldo; Laporan Keuangan |
| Admin Produk & Ebook | Manajemen Ebook; Kategori Ebook; Rating & Testimonial; Analitik & Performa Ebook; Hak Akses Tools Bisnis; Kuota AI Lokasi Bisnis |
| Admin Marketing | Artikel; Berita; Marketing Kit |
| Admin Customer Service | Moderasi Forum; Percakapan Live CS |

## Ruang lingkup Dashboard dan Transaksi

### Dashboard Admin — `/admin`
- Ringkasan jumlah member.
- Jumlah administrator.
- Jumlah ebook dalam katalog.
- Jumlah artikel.
- Tautan cepat ke area pengelolaan terkait.
- Tidak memuat tabel order, bukti pembayaran, atau tombol verifikasi/penolakan.

### Transaksi — `/admin/transactions`
- Menggunakan API order admin yang sudah ada dan API pembelian poin yang sudah ada.
- Menampilkan daftar order ebook/paket agen serta pembelian poin AI yang menunggu proses.
- Menampilkan bukti QRIS manual jika tersedia, termasuk pembelian poin.
- Mempertahankan tindakan verifikasi dan penolakan order, serta verifikasi/penolakan pembelian poin QRIS manual. Pembelian poin Midtrans tetap direkonsiliasi otomatis.
- Validasi tindakan tetap dilakukan oleh API server.
- Pengaturan layanan AI, paket poin, dan pemberian poin manual tetap berada di menu Pengaturan AI & Poin.
- Tidak membuat ulang integrasi Midtrans, QRIS, webhook, atau mekanisme pembayaran.

## Risiko dan batas akses

- Transaksi, saldo, poin, komisi, dan penarikan: risiko tinggi; izin melihat harus dibedakan dari izin verifikasi, persetujuan, dan perubahan saldo.
- Penyedia AI, database, dan pengelolaan hak akses: risiko kritis; hanya Super Admin.
- Katalog ebook, kategori, dan hak akses produk: risiko menengah–tinggi.
- Artikel, berita, dan marketing kit: risiko reputasi/publikasi.
- Autopilot Operasional tetap merupakan halaman monitoring read-only yang telah diuji sebelumnya.

## Batas implementasi

Semua menu tetap tersedia bagi Admin pada tahap ini. Pengelompokan berdasarkan jabatan belum menerapkan pembatasan akses. Sebelum akses per jabatan diaktifkan, diperlukan konfigurasi hak akses yang dapat dikelola Super Admin, pemeriksaan akses halaman server, pemeriksaan izin setiap API mutasi, audit log, dan pengujian URL/API untuk setiap jabatan.

## Pusat Bantuan dan Chatbot

- Tombol WhatsApp mengambang lama pada frontend diganti dengan widget Pusat Bantuan berbasis chatbot.
- Chatbot menjawab hanya berdasarkan artikel yang dipublikasikan di /admin/help-center; jawaban AI menggunakan penyedia aktif yang dikonfigurasi di menu Penyedia AI dan memiliki fallback FAQ tanpa AI.
- Super Admin dapat menambah, mengubah, menghapus, mengurutkan, dan memublikasikan artikel basis pengetahuan.
- Percakapan pengunjung disimpan di SupportConversation dan SupportConversationMessage; halaman /admin/customer-support menampilkan riwayat, status, alasan eskalasi, dan ringkasan jumlah percakapan.
- Permintaan konfirmasi QRIS manual, bukti pembayaran, transaksi belum terverifikasi, produk/poin belum diterima, refund, kendala akun, dan permintaan eksplisit ke CS menawarkan eskalasi WhatsApp.
- Tombol WhatsApp menggunakan kanal resmi yang sebelumnya sudah ditampilkan pada frontend. Pengguna tetap memulai komunikasi WhatsApp dari perangkatnya.
- Halaman Admin hanya mencatat percakapan chatbot dan status eskalasi. Balasan Admin di dashboard tidak dikirim ke WhatsApp; komunikasi langsung dilanjutkan di aplikasi WhatsApp.
- Chatbot tidak dapat memverifikasi pembayaran, mengubah status transaksi, menambah saldo/poin, atau menjanjikan keberhasilan bisnis.
- Migrasi 20261201090000_add_support_chatbot menambah tabel basis pengetahuan dan percakapan serta memasukkan FAQ awal. Migrasi hanya ditambahkan ke repository; belum dijalankan pada database.
