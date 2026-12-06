# IdeBisnisPro Mobile Frontend Architecture

## Keputusan produk

IdeBisnisPro memiliki dua pengalaman frontend yang terpisah:

- **Desktop**: mempertahankan frontend desktop yang sudah berjalan. Pengerjaan Mobile tidak boleh mengubah layout desktop.
- **Android/Mobile Web**: frontend khusus layar ponsel dengan pola interaksi seperti aplikasi Android. Ini bukan desktop yang diperkecil dan bukan sekadar breakpoint responsif.
- **Android APK**: tahap distribusi berikutnya setelah Mobile Web stabil dan penggunaan pengguna sudah cukup. Mobile Web harus disiapkan agar dapat dibungkus dengan Capacitor atau teknologi sejenis tanpa membangun ulang seluruh UI.

Kedua frontend menggunakan backend, API, autentikasi, otorisasi, dan database Supabase/PostgreSQL yang sama.

## Navigasi utama Mobile

Navigasi utama berada di bagian bawah sebagai satu bar horizontal yang dapat digeser ke kiri dan kanan. Menu publik:

1. Home
2. Ebook
3. Artikel
4. Berita
5. Forum
6. AI Ide Generator
7. Member Dashboard

Dashboard hanya boleh dibuka setelah sesi login diverifikasi. Jika belum login, arahkan pengguna ke alur login yang sudah ada; jangan membuat autentikasi kedua.

Footer desktop yang berisi banyak tautan tidak dipaksakan menjadi footer kolom pada layar ponsel. Tautan fitur utama ditempatkan di navigasi bawah yang dapat digeser. Tautan legal dan informasi sekunder tetap dapat berada pada bagian bawah halaman atau panel informasi.

## Member Dashboard Mobile

Dashboard merupakan area internal dalam kerangka aplikasi Mobile. Fitur member dibuka sebagai halaman internal di area konten, bukan sebagai shell website terpisah. Navigasi internal harus memanfaatkan daftar menu dan hak akses yang sudah berlaku, bukan membuat role/entitlement baru.

Daftar fitur harus diinventarisasi dari implementasi dashboard lama sebelum menu baru ditambahkan. Menu bersyarat (misalnya khusus agen atau role tertentu) tetap mengikuti aturan akses yang ada.

## Prinsip teknis

- Mobile memiliki entry point, layout, stylesheet, dan navigasi sendiri.
- Jangan mengganti atau menulis ulang implementasi desktop yang ada untuk membuat Mobile.
- Gunakan API dan layanan server yang sudah ada; jangan menyalin logika bisnis ke browser.
- Jangan membuat tabel, kolom, atau database baru hanya untuk Mobile.
- Jangan menggandakan autentikasi, session, pembayaran, entitlement, atau akses library.
- Halaman internal harus menjaga status login, hak akses, dan navigasi langsung/deep-link.
- Hindari menyimpan token rahasia di sisi klien.
- Semua perubahan terhadap endpoint atau skema database memerlukan analisis dampak dan persetujuan owner.
- Mobile harus mengakomodasi safe area Android, area sentuh yang memadai, scroll konten mandiri, dan navigasi bawah yang tidak menutupi konten.
- Desktop dan Mobile diuji terpisah; perubahan Mobile harus memiliki pemeriksaan regresi desktop.

## Strategi implementasi bertahap

1. **Audit dan baseline**: inventarisasi halaman, modul, auth/session, navigasi, dan alur data yang sudah tersedia.
2. **Mobile shell**: buat entry point dan app shell terpisah, bottom navigation horizontal-scroll, header, safe-area, dan mekanisme route/view.
3. **Public views**: implementasikan Home, Ebook, Artikel, Berita, Forum, dan AI Ide Generator menggunakan layanan yang ada.
4. **Member area**: integrasikan login yang sama dan dashboard internal, lalu migrasikan halaman member satu per satu.
5. **Parity & regression**: verifikasi data, hak akses, navigasi, dan alur bisnis terhadap desktop.
6. **APK readiness**: audit plugin browser, storage, file download, payment redirect, OAuth, push notification, deep links, dan safe area sebelum memilih serta mengonfigurasi wrapper APK.

## Kriteria selesai

Mobile tidak dinyatakan siap hanya karena shell dapat dibuka. Setiap halaman harus memiliki:
- route/view yang dapat dibuka dan dinavigasi dengan benar;
- tampilan khusus ponsel yang nyaman digunakan;
- status loading, kosong, dan error yang jelas;
- autentikasi dan otorisasi yang sama dengan desktop;
- integrasi API yang sudah ada;
- tes integrasi dan regresi yang relevan;
- pemeriksaan bahwa desktop dan database tidak berubah.

## Batas tahap awal

Dokumen ini menetapkan keputusan arsitektur. Ini bukan klaim bahwa Mobile frontend atau APK sudah diimplementasikan. APK adalah tahap berikutnya setelah Mobile Web stabil.
