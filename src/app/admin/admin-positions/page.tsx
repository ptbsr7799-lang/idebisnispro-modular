"use client";

import { useCallback, useEffect, useState } from "react";

type AdminPosition =
  | "SUPER_ADMIN"
  | "OPERATIONS"
  | "FINANCE"
  | "PRODUCTS"
  | "MARKETING"
  | "CUSTOMER_SERVICE";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  adminPosition: AdminPosition;
  createdAt: string;
};

const POSITION_OPTIONS: { value: AdminPosition; label: string; description: string }[] = [
  { value: "SUPER_ADMIN", label: "Super Admin", description: "Akses penuh dan pengelolaan jabatan Admin." },
  { value: "OPERATIONS", label: "Admin Operasional", description: "Pemantauan operasional dan proses layanan." },
  { value: "FINANCE", label: "Admin Keuangan", description: "Pembayaran, transaksi, penarikan, dan laporan keuangan." },
  { value: "PRODUCTS", label: "Admin Produk & Ebook", description: "Produk, ebook, kategori, dan paket." },
  { value: "MARKETING", label: "Admin Marketing", description: "Marketing Kit, promosi, referral, dan pertumbuhan." },
  { value: "CUSTOMER_SERVICE", label: "Admin Customer Service", description: "Member, moderasi, dan layanan pelanggan." },
];

export default function AdminPositionsPage() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/positions", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Daftar Admin gagal dimuat.");
      }
      setAdmins(result.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Daftar Admin gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

  async function changePosition(userId: string, position: AdminPosition) {
    const selected = POSITION_OPTIONS.find((item) => item.value === position);
    const admin = admins.find((item) => item.id === userId);
    if (!admin || admin.adminPosition === position) return;

    const confirmed = window.confirm(
      "Ubah jabatan " + admin.name + " menjadi " + (selected?.label || position) + "?"
    );
    if (!confirmed) return;

    setSavingId(userId);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/positions", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, position }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Jabatan Admin gagal diperbarui.");
      }
      setNotice(result.message || "Jabatan Admin berhasil diperbarui.");
      await loadAdmins();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Jabatan Admin gagal diperbarui.");
    } finally {
      setSavingId("");
    }
  }

  return (
    <main className="admin-positions-page">
      <style>{`
        .admin-positions-page{max-width:1100px;margin:0 auto;color:#19372b}
        .admin-positions-header{margin-bottom:24px}
        .admin-positions-eyebrow{font-size:10px;font-weight:800;letter-spacing:1.5px;color:#56806a}
        .admin-positions-header h1{margin:8px 0;font-size:clamp(24px,3vw,32px);letter-spacing:-.6px}
        .admin-positions-header p{margin:0;color:#6d7d73;line-height:1.65;font-size:14px}
        .admin-positions-notice{padding:12px 15px;border-radius:10px;margin:14px 0;font-size:13px}
        .admin-positions-error{background:#fff1f0;border:1px solid #f4c8c4;color:#9c3028}
        .admin-positions-success{background:#effaf3;border:1px solid #c9e9d3;color:#236b3d}
        .admin-positions-card{background:#fff;border:1px solid #e1eae3;border-radius:14px;overflow:hidden;box-shadow:0 4px 18px #173d2810}
        .admin-positions-card-head{padding:18px 20px;border-bottom:1px solid #e8eee9}
        .admin-positions-card-head h2{font-size:16px;margin:0 0 5px}
        .admin-positions-card-head p{font-size:12px;color:#78877e;margin:0;line-height:1.5}
        .admin-positions-list{display:grid}
        .admin-positions-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(220px,300px);gap:18px;align-items:center;padding:17px 20px;border-bottom:1px solid #edf1ee}
        .admin-positions-row:last-child{border-bottom:0}
        .admin-positions-person{min-width:0}
        .admin-positions-person strong{display:block;font-size:14px}
        .admin-positions-person span{display:block;margin-top:4px;color:#77867d;font-size:12px;overflow-wrap:anywhere}
        .admin-positions-select label{display:block;font-size:11px;font-weight:700;color:#64756a;margin-bottom:6px}
        .admin-positions-select select{width:100%;min-height:40px;padding:8px 10px;border:1px solid #d6e1d9;border-radius:8px;background:#fff;color:#244333;font-size:13px}
        .admin-positions-help{margin-top:18px;padding:15px 17px;border-radius:11px;background:#f3f8f4;color:#5f7165;font-size:12px;line-height:1.65}
        .admin-positions-empty{padding:30px;text-align:center;color:#77867d;font-size:13px}
        @media(max-width:640px){.admin-positions-row{grid-template-columns:1fr;gap:12px;padding:16px}.admin-positions-card-head{padding:16px}}
      `}</style>

      <header className="admin-positions-header">
        <span className="admin-positions-eyebrow">MANAJEMEN SISTEM / HAK AKSES</span>
        <h1>Jabatan Admin</h1>
        <p>Atur bidang pekerjaan setiap akun Admin. Sidebar kini dikelompokkan berdasarkan fungsi bisnis dan risiko. Matriks penugasan menu per jabatan sedang disiapkan; perubahan jabatan saat ini belum membatasi akses halaman atau tindakan API.</p>
      </header>

      {error && <div className="admin-positions-notice admin-positions-error" role="alert">{error}</div>}
      {notice && <div className="admin-positions-notice admin-positions-success" role="status">{notice}</div>}

      <section className="admin-positions-card">
        <div className="admin-positions-card-head">
          <h2>Daftar akun administrator</h2>
          <p>Hanya Super Admin yang dapat mengubah jabatan. Minimal satu akun harus tetap menjadi Super Admin.</p>
        </div>
        {loading ? (
          <div className="admin-positions-empty">Memuat daftar Admin...</div>
        ) : admins.length === 0 ? (
          <div className="admin-positions-empty">Belum ada akun Admin yang ditemukan.</div>
        ) : (
          <div className="admin-positions-list">
            {admins.map((admin) => (
              <div className="admin-positions-row" key={admin.id}>
                <div className="admin-positions-person">
                  <strong>{admin.name}</strong>
                  <span>{admin.email}</span>
                </div>
                <div className="admin-positions-select">
                  <label htmlFor={"admin-position-" + admin.id}>Jabatan pekerjaan</label>
                  <select
                    id={"admin-position-" + admin.id}
                    value={admin.adminPosition}
                    disabled={savingId === admin.id}
                    onChange={(event) => void changePosition(admin.id, event.target.value as AdminPosition)}
                  >
                    {POSITION_OPTIONS.map((position) => (
                      <option key={position.value} value={position.value}>{position.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="admin-positions-help">
        <strong>Catatan keamanan:</strong> Jabatan tidak mengubah role akun dari ADMIN menjadi USER. Tahap ini hanya menyimpan klasifikasi pekerjaan. Pembatasan menu dan hak akses tiap jabatan belum diaktifkan sehingga perilaku akses Admin saat ini tetap sama.
      </div>
    </main>
  );
}
