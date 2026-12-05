"use client";

import Link from "next/link";

type DashboardStats = {
  members: number;
  admins: number;
  ebooks: number;
  articles: number;
};

const cards = [
  { key: "members", label: "Total Member", description: "Akun pengguna terdaftar", href: null },
  { key: "admins", label: "Administrator", description: "Akun pengelola platform", href: "/admin/admin-positions" },
  { key: "ebooks", label: "Katalog Ebook", description: "Produk digital terdaftar", href: "/admin/ebooks" },
  { key: "articles", label: "Artikel", description: "Konten artikel tersimpan", href: "/admin/articles" },
] as const;

export default function AdminDashboardClient({ stats }: { stats: DashboardStats }) {
  return (
    <div className="overview-page">
      <div className="overview-heading">
        <div>
          <div className="overview-eyebrow">PUSAT PEMANTAUAN PLATFORM</div>
          <h1>Dashboard Admin</h1>
          <p>Ringkasan kondisi dan aset utama IdeBisnisPro. Pengelolaan pembayaran tersedia terpisah di menu Admin Keuangan → Transaksi.</p>
        </div>
      </div>

      <section className="overview-grid" aria-label="Ringkasan platform">
        {cards.map((card) => (
          <article className="overview-card" key={card.key}>
            <span className="overview-card-label">{card.label}</span>
            <strong>{stats[card.key].toLocaleString("id-ID")}</strong>
            <span className="overview-card-description">{card.description}</span>
            {card.href && <Link href={card.href} className="overview-card-link">Buka pengelolaan →</Link>}
          </article>
        ))}
      </section>

      <section className="overview-note">
        <h2>Pemisahan fungsi administrasi</h2>
        <p>Dashboard ini hanya untuk memantau gambaran umum platform. Daftar pesanan, pemeriksaan bukti, verifikasi QRIS manual, dan tindakan pembayaran dipusatkan di menu Transaksi agar pekerjaan keuangan tidak bercampur dengan pemantauan platform.</p>
        <Link href="/admin/transactions">Buka menu Transaksi</Link>
      </section>

      <style jsx>{`
        .overview-page { color: #19372b; width: 100%; min-width: 0; }
        .overview-heading { margin-bottom: 24px; }
        .overview-eyebrow { color: #718078; font-size: 11px; font-weight: 800; letter-spacing: 1px; }
        h1 { margin: 8px 0; font-size: 27px; line-height: 1.25; }
        .overview-heading p, .overview-note p { color: #718078; font-size: 13px; line-height: 1.7; margin: 0; max-width: 760px; }
        .overview-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 15px; }
        .overview-card { min-width: 0; display: flex; flex-direction: column; gap: 9px; padding: 20px; border: 1px solid #e2eae4; border-radius: 12px; background: #fff; color: inherit; text-decoration: none; transition: border-color .15s, transform .15s; }
        .overview-card:hover { border-color: #176b4d; transform: translateY(-2px); }
        .overview-card-label { color: #718078; font-size: 13px; font-weight: 700; }
        .overview-card strong { font-size: 30px; line-height: 1.2; }
        .overview-card-description { color: #718078; font-size: 12px; }
        .overview-card-link { color: #176b4d; font-size: 12px; font-weight: 800; margin-top: 5px; }
        .overview-note { margin-top: 22px; padding: 20px; border: 1px solid #e2eae4; border-radius: 12px; background: #fff; }
        .overview-note h2 { margin: 0 0 8px; font-size: 18px; }
        .overview-note a { display: inline-block; margin-top: 14px; color: #176b4d; font-size: 13px; font-weight: 800; text-decoration: none; }
        @media (max-width: 1000px) { .overview-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 600px) { .overview-grid { gap: 10px; } .overview-card { padding: 14px; } .overview-card strong { font-size: 25px; } h1 { font-size: 22px; } }
        @media (max-width: 380px) { .overview-grid { grid-template-columns: 1fr; } }
      `}</style>
    </div>
  );
}
