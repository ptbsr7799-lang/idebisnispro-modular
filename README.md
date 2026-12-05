# IdeBisnisPro Modular

Repository utama pengembangan platform IdeBisnisPro.

## Teknologi

- Next.js 15 dan React 19 untuk Admin, API, autentikasi, dan layanan server.
- HTML, CSS, JavaScript, dan Alpine.js untuk frontend publik/member yang sedang dimigrasikan secara bertahap.
- Prisma dan PostgreSQL untuk data aplikasi.
- Supabase Storage untuk aset yang terhubung.

## Mulai lokal

1. Gunakan Node.js 24.
2. Salin file environment dari backup aman Anda ke `.env` dan `.env.local` sesuai kebutuhan proyek. Jangan commit kedua file tersebut.
3. Jalankan `npm ci`.
4. Jalankan `npx prisma generate`.
5. Jalankan `npm run dev`.

## Arsitektur modular

- [Aturan arsitektur modular](docs/MODULAR-ARCHITECTURE.md)
- [Rencana migrasi modul](docs/MODULE-MIGRATION-PLAN.md)
- [Module Registry](src/modules/registry.ts)
- [Struktur & Progres Proyek di Admin](/admin/struktur-proyek)

Validasi konsistensi metadata modul:

```bash
npm run modules:check
```

Status `legacy-integrated` berarti fitur masih berada pada struktur lama. Jangan menonaktifkan atau menghapusnya sebelum migrasi, pemeriksaan dependensi, dan tes selesai.
