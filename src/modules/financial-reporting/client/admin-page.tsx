
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Expense = {
  id: string;
  year: number;
  month: number;
  title: string;
  category: string;
  amount: number;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

type MonthlyReport = {
  month: number;
  year: number;
  cashIn: number;
  commissionExpense: number;
  paidWithdrawal: number;
  totalCommissionEarned: number;
  totalCommissionPaid: number;
  outstandingCommission: number;
  operatingExpenseTotal: number;
  operatingExpenses: Expense[];
  netProfit: number;
};

type AnnualSummary = {
  cashIn: number;
  commissionExpense: number;
  paidWithdrawal: number;
  operatingExpenseTotal: number;
  netProfit: number;
  totalCommissionEarned: number;
  totalCommissionPaid: number;
  outstandingCommission: number;
};

type ReportResponse = {
  year: number;
  selectedMonth: number;
  summary: MonthlyReport;
  months: MonthlyReport[];
  annualSummary: AnnualSummary;
};

type ExpenseForm = {
  title: string;
  category: string;
  amount: string;
  notes: string;
};

const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const CATEGORIES = [
  "Server dan Hosting",
  "Pemasaran",
  "Operasional Kantor",
  "Administrasi",
  "Teknologi dan Software",
  "Transportasi",
  "Gaji dan Honor",
  "Lainnya",
];

const money = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const dateText = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  });

const initialForm: ExpenseForm = {
  title: "",
  category: "Operasional Kantor",
  amount: "",
  notes: "",
};

export default function AdminFinancialReportsPage() {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);

  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState<ExpenseForm>(initialForm);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/financial-reports?year=${year}&month=${month}`,
        {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        if (response.status === 401 || response.status === 403) {
          window.location.replace("/admin/login");
          return;
        }

        throw new Error(
          result.message || "Gagal mengambil laporan keuangan."
        );
      }

      setReport(result.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengambil laporan keuangan."
      );
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const summary = report?.summary;
  const annual = report?.annualSummary;
  const months = useMemo(() => report?.months ?? [], [report?.months]);

  const expenseList = summary?.operatingExpenses || [];

  const maxCashIn = useMemo(
    () => Math.max(1, ...months.map((item) => item.cashIn)),
    [months]
  );

  const maxAbsoluteProfit = useMemo(
    () =>
      Math.max(
        1,
        ...months.map((item) => Math.abs(item.netProfit))
      ),
    [months]
  );

  function openAddForm() {
    setEditingId("");
    setForm(initialForm);
    setShowForm(true);
    setError("");
    setNotice("");
  }

  function openEditForm(item: Expense) {
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category,
      amount: String(item.amount),
      notes: item.notes || "",
    });
    setShowForm(true);
    setError("");
    setNotice("");
  }

  function closeForm() {
    if (saving) return;
    setShowForm(false);
    setEditingId("");
    setForm(initialForm);
  }

  async function saveExpense(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const amount = Number(form.amount);

    if (!form.title.trim()) {
      setError("Nama pengeluaran wajib diisi.");
      return;
    }

    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setError("Nominal harus berupa angka rupiah yang valid.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/financial-reports", {
        method: editingId ? "PATCH" : "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          year,
          month,
          title: form.title.trim(),
          category: form.category,
          amount,
          notes: form.notes.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Gagal menyimpan biaya operasional."
        );
      }

      setShowForm(false);
      setEditingId("");
      setForm(initialForm);
      setNotice(
        result.message || "Biaya operasional berhasil disimpan."
      );

      await loadReport();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan biaya operasional."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteExpense(item: Expense) {
    const confirmed = window.confirm(
      `Hapus pengeluaran "${item.title}" sebesar ${money(item.amount)}?`
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/financial-reports", {
        method: "DELETE",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: item.id }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Gagal menghapus biaya operasional."
        );
      }

      setNotice(
        result.message || "Biaya operasional berhasil dihapus."
      );

      await loadReport();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menghapus biaya operasional."
      );
    } finally {
      setDeletingId("");
    }
  }

  const yearOptions = Array.from(
    { length: 7 },
    (_, index) => currentYear - 3 + index
  );

  return (
    <div className="financial-page">
      <header className="financial-header">
        <div>
          <div className="financial-breadcrumb">
            ADMINISTRATOR / KEUANGAN
          </div>
          <h1 className="financial-title">Laporan Keuangan</h1>
          <p className="financial-subtitle">
            Pantau pemasukan, komisi, biaya operasional, dan laba bersih
            IdeBisnisPro.
          </p>
        </div>

        <button
          type="button"
          className="financial-refresh"
          onClick={() => void loadReport()}
          disabled={loading}
        >
          {loading ? "Memuat..." : "↻ Muat Ulang"}
        </button>
      </header>

      {error && (
        <div className="financial-alert financial-alert-error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="financial-alert financial-alert-success" role="status">
          {notice}
        </div>
      )}

      <section className="financial-filter">
        <div>
          <label htmlFor="financial-year">Tahun laporan</label>
          <select
            id="financial-year"
            value={year}
            onChange={(event) => setYear(Number(event.target.value))}
          >
            {yearOptions.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="financial-month">Bulan laporan</label>
          <select
            id="financial-month"
            value={month}
            onChange={(event) => setMonth(Number(event.target.value))}
          >
            {MONTHS.map((item, index) => (
              <option key={item} value={index + 1}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="financial-period">
          <span>Periode terpilih</span>
          <strong>
            {MONTHS[month - 1]} {year}
          </strong>
        </div>
      </section>

      {loading && !report ? (
        <div className="financial-loading">
          Memuat data laporan keuangan...
        </div>
      ) : (
        <>
          <section className="financial-section">
            <div className="financial-section-heading">
              <div>
                <h2>Ringkasan Bulanan</h2>
                <p>
                  Periode {MONTHS[month - 1]} {year}
                </p>
              </div>
            </div>

            <div className="financial-stats">
              <StatCard
                label="Total Pemasukan"
                value={money(summary?.cashIn || 0)}
                description="Order yang sudah diverifikasi PAID"
                type="income"
              />

              <StatCard
                label="Komisi Diperoleh"
                value={money(summary?.commissionExpense || 0)}
                description="Beban komisi yang terbentuk bulan ini"
                type="expense"
              />

              <StatCard
                label="Biaya Operasional"
                value={money(summary?.operatingExpenseTotal || 0)}
                description="Pengeluaran yang dicatat admin"
                type="expense"
              />

              <StatCard
                label="Laba Bersih"
                value={money(summary?.netProfit || 0)}
                description="Pemasukan dikurangi beban"
                type={
                  (summary?.netProfit || 0) >= 0
                    ? "profit"
                    : "negative"
                }
              />
            </div>
          </section>

          <section className="financial-section">
            <div className="financial-section-heading">
              <div>
                <h2>Ringkasan Komisi</h2>
                <p>
                  Memisahkan beban komisi dan arus kas pembayaran.
                </p>
              </div>
            </div>

            <div className="financial-commission-grid">
              <div className="financial-info-card">
                <span>Komisi diperoleh bulan ini</span>
                <strong>{money(summary?.commissionExpense || 0)}</strong>
                <small>Dicatat sebagai beban saat komisi terbentuk.</small>
              </div>

              <div className="financial-info-card">
                <span>Penarikan dibayarkan bulan ini</span>
                <strong>{money(summary?.paidWithdrawal || 0)}</strong>
                <small>
                  Arus kas keluar berdasarkan tanggal status PAID.
                </small>
              </div>

              <div className="financial-info-card">
                <span>Total komisi diperoleh sampai akhir bulan</span>
                <strong>
                  {money(summary?.totalCommissionEarned || 0)}
                </strong>
                <small>Akumulasi seluruh komisi yang terbentuk.</small>
              </div>

              <div className="financial-info-card financial-info-highlight">
                <span>Saldo komisi masih ditahan</span>
                <strong>
                  {money(summary?.outstandingCommission || 0)}
                </strong>
                <small>
                  Komisi kumulatif dikurangi penarikan yang telah dibayar.
                </small>
              </div>
            </div>

            <div className="financial-note">
              <strong>Catatan perhitungan:</strong> penarikan yang sudah
              dibayar merupakan arus kas keluar, bukan beban baru. Beban
              komisi sudah dicatat pada bulan komisi terbentuk sehingga
              tidak mengurangi laba dua kali.
            </div>
          </section>

          <section className="financial-section">
            <div className="financial-section-heading">
              <div>
                <h2>Grafik Keuangan Tahunan</h2>
                <p>
                  Perbandingan pemasukan dan laba bersih setiap bulan
                  selama {year}.
                </p>
              </div>
            </div>

            <div className="financial-chart">
              <div className="financial-chart-legend">
                <span>
                  <i className="legend-income" />
                  Pemasukan
                </span>
                <span>
                  <i className="legend-profit" />
                  Laba bersih
                </span>
              </div>

              <div className="financial-chart-grid">
                {months.map((item) => {
                  const incomeHeight = Math.max(
                    item.cashIn > 0 ? 3 : 0,
                    (item.cashIn / maxCashIn) * 100
                  );

                  const profitHeight =
                    item.netProfit === 0
                      ? 0
                      : Math.max(
                          3,
                          (Math.abs(item.netProfit) / maxAbsoluteProfit) *
                            100
                        );

                  return (
                    <div className="financial-chart-month" key={item.month}>
                      <div className="financial-chart-bars">
                        <div
                          className="financial-chart-bar financial-chart-income"
                          style={{ height: `${incomeHeight}%` }}
                          title={`Pemasukan: ${money(item.cashIn)}`}
                        />

                        <div
                          className={`financial-chart-bar ${
                            item.netProfit < 0
                              ? "financial-chart-negative"
                              : "financial-chart-profit"
                          }`}
                          style={{ height: `${profitHeight}%` }}
                          title={`Laba bersih: ${money(item.netProfit)}`}
                        />
                      </div>

                      <span>
                        {MONTHS[item.month - 1].slice(0, 3)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="financial-chart-footnote">
                Tinggi batang menunjukkan perbandingan relatif dalam
                masing-masing seri. Laba negatif ditandai dengan warna merah.
              </div>
            </div>
          </section>

          <section className="financial-section">
            <div className="financial-section-heading">
              <div>
                <h2>Ringkasan Tahunan</h2>
                <p>Akumulasi laporan Januari sampai Desember {year}.</p>
              </div>
            </div>

            <div className="financial-annual-grid">
              <AnnualItem
                label="Total Pemasukan"
                value={annual?.cashIn || 0}
              />
              <AnnualItem
                label="Beban Komisi"
                value={annual?.commissionExpense || 0}
              />
              <AnnualItem
                label="Biaya Operasional"
                value={annual?.operatingExpenseTotal || 0}
              />
              <AnnualItem
                label="Penarikan Dibayarkan"
                value={annual?.paidWithdrawal || 0}
              />
              <AnnualItem
                label="Laba Bersih Tahunan"
                value={annual?.netProfit || 0}
                emphasize
              />
            </div>

            <div className="financial-annual-commission">
              <div>
                <span>Komisi kumulatif diperoleh</span>
                <strong>
                  {money(annual?.totalCommissionEarned || 0)}
                </strong>
              </div>
              <div>
                <span>Komisi kumulatif dibayar</span>
                <strong>
                  {money(annual?.totalCommissionPaid || 0)}
                </strong>
              </div>
              <div>
                <span>Saldo komisi masih ditahan</span>
                <strong>
                  {money(annual?.outstandingCommission || 0)}
                </strong>
              </div>
            </div>

            <div className="financial-note">
              Ringkasan tahunan menghitung pemasukan, beban komisi, dan
              biaya operasional yang tercatat pada tahun terpilih.
              Saldo komisi ditahan merupakan posisi kumulatif seluruh
              periode sampai akhir tahun, termasuk komisi dari tahun
              sebelumnya.
            </div>
          </section>

          <section className="financial-section financial-expense-section">
            <div className="financial-section-heading">
              <div>
                <h2>Biaya Operasional</h2>
                <p>
                  Catat pengeluaran usaha pada {MONTHS[month - 1]} {year}.
                </p>
              </div>

              <button
                type="button"
                className="financial-primary-button"
                onClick={openAddForm}
              >
                + Tambah Pengeluaran
              </button>
            </div>

            {showForm && (
              <form className="financial-expense-form" onSubmit={saveExpense}>
                <div className="financial-form-heading">
                  <div>
                    <h3>
                      {editingId
                        ? "Edit Biaya Operasional"
                        : "Tambah Biaya Operasional"}
                    </h3>
                    <p>
                      Periode: {MONTHS[month - 1]} {year}
                    </p>
                  </div>

                  <button
                    type="button"
                    className="financial-close-button"
                    onClick={closeForm}
                    disabled={saving}
                    aria-label="Tutup formulir"
                  >
                    ×
                  </button>
                </div>

                <div className="financial-form-grid">
                  <label>
                    Nama pengeluaran
                    <input
                      type="text"
                      maxLength={120}
                      placeholder="Contoh: Biaya hosting website"
                      value={form.title}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          title: event.target.value,
                        })
                      }
                      required
                    />
                  </label>

                  <label>
                    Kategori
                    <select
                      value={form.category}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          category: event.target.value,
                        })
                      }
                      required
                    >
                      {CATEGORIES.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Nominal pengeluaran (Rp)
                    <input
                      type="number"
                      min="1"
                      step="1"
                      placeholder="Contoh: 500000"
                      value={form.amount}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          amount: event.target.value,
                        })
                      }
                      required
                    />
                  </label>

                  <label className="financial-form-full">
                    Catatan
                    <textarea
                      rows={3}
                      maxLength={1000}
                      placeholder="Keterangan tambahan (opsional)"
                      value={form.notes}
                      onChange={(event) =>
                        setForm({
                          ...form,
                          notes: event.target.value,
                        })
                      }
                    />
                  </label>
                </div>

                <div className="financial-form-actions">
                  <button
                    type="button"
                    className="financial-secondary-button"
                    onClick={closeForm}
                    disabled={saving}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="financial-primary-button"
                    disabled={saving}
                  >
                    {saving
                      ? "Menyimpan..."
                      : editingId
                        ? "Simpan Perubahan"
                        : "Simpan Pengeluaran"}
                  </button>
                </div>
              </form>
            )}

            {expenseList.length === 0 ? (
              <div className="financial-empty">
                <div className="financial-empty-icon">Rp</div>
                <strong>Belum ada biaya operasional</strong>
                <p>
                  Belum ada pengeluaran yang dicatat untuk periode ini.
                </p>
              </div>
            ) : (
              <>
                <div className="financial-expense-total">
                  <span>Total biaya operasional bulan ini</span>
                  <strong>
                    {money(summary?.operatingExpenseTotal || 0)}
                  </strong>
                </div>

                <div className="financial-expense-table-wrap">
                  <table className="financial-expense-table">
                    <thead>
                      <tr>
                        <th>Nama Pengeluaran</th>
                        <th>Kategori</th>
                        <th>Nominal</th>
                        <th>Catatan</th>
                        <th>Dicatat</th>
                        <th>Tindakan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {expenseList.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.title}</strong>
                          </td>
                          <td>{item.category}</td>
                          <td>
                            <strong>{money(item.amount)}</strong>
                          </td>
                          <td>{item.notes || "-"}</td>
                          <td>{dateText(item.createdAt)}</td>
                          <td>
                            <div className="financial-row-actions">
                              <button
                                type="button"
                                onClick={() => openEditForm(item)}
                                disabled={deletingId !== ""}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="financial-delete-button"
                                onClick={() => void deleteExpense(item)}
                                disabled={
                                  deletingId === item.id ||
                                  deletingId !== ""
                                }
                              >
                                {deletingId === item.id
                                  ? "Menghapus..."
                                  : "Hapus"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="financial-expense-mobile">
                  {expenseList.map((item) => (
                    <article
                      className="financial-expense-card"
                      key={item.id}
                    >
                      <div className="financial-expense-card-top">
                        <strong>{item.title}</strong>
                        <strong className="financial-expense-card-amount">
                          {money(item.amount)}
                        </strong>
                      </div>

                      <div className="financial-expense-card-meta">
                        <span>{item.category}</span>
                        <span>{dateText(item.createdAt)}</span>
                      </div>

                      {item.notes && (
                        <p className="financial-expense-card-notes">
                          {item.notes}
                        </p>
                      )}

                      <div className="financial-row-actions">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          disabled={deletingId !== ""}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="financial-delete-button"
                          onClick={() => void deleteExpense(item)}
                          disabled={
                            deletingId === item.id ||
                            deletingId !== ""
                          }
                        >
                          {deletingId === item.id
                            ? "Menghapus..."
                            : "Hapus"}
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>

          <div className="financial-disclaimer">
            <strong>Informasi laporan:</strong> data dihitung dari transaksi
            dan komisi yang tercatat di sistem IdeBisnisPro. Pastikan biaya
            operasional dimasukkan secara lengkap. Laporan ini merupakan
            ringkasan manajemen internal dan bukan pengganti laporan
            akuntansi atau pelaporan pajak resmi.
          </div>
        </>
      )}

      <style jsx global>{`
        .financial-page,
        .financial-page * {
          box-sizing: border-box;
        }

        .financial-page {
          width: 100%;
          min-width: 0;
          color: #19372b;
        }

        .financial-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 23px;
        }

        .financial-breadcrumb {
          color: #718078;
          font-size: 12px;
        }

        .financial-title {
          margin: 7px 0;
          font-size: 26px;
          line-height: 1.3;
        }

        .financial-subtitle {
          margin: 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.6;
        }

        .financial-refresh,
        .financial-primary-button,
        .financial-secondary-button {
          min-height: 42px;
          padding: 10px 15px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .financial-refresh,
        .financial-secondary-button {
          border: 1px solid #d7e2da;
          background: white;
          color: #19372b;
        }

        .financial-primary-button {
          border: 0;
          background: #2563eb;
          color: white;
        }

        .financial-refresh:disabled,
        .financial-primary-button:disabled,
        .financial-secondary-button:disabled {
          cursor: wait;
          opacity: 0.6;
        }

        .financial-alert {
          margin-bottom: 16px;
          padding: 13px 15px;
          border-radius: 9px;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .financial-alert-error {
          background: #fff0f0;
          color: #a52323;
        }

        .financial-alert-success {
          background: #e7f7ed;
          color: #176b43;
        }

        .financial-filter {
          display: flex;
          align-items: end;
          flex-wrap: wrap;
          gap: 13px;
          padding: 17px;
          margin-bottom: 22px;
          border: 1px solid #e2eae4;
          border-radius: 12px;
          background: white;
        }

        .financial-filter > div:not(.financial-period) {
          display: grid;
          gap: 6px;
          min-width: 160px;
        }

        .financial-filter label {
          color: #718078;
          font-size: 11px;
          font-weight: 700;
        }

        .financial-filter select {
          width: 100%;
          min-height: 42px;
          padding: 9px 12px;
          border: 1px solid #d7e2da;
          border-radius: 8px;
          background: white;
          color: #19372b;
        }

        .financial-period {
          display: grid;
          gap: 5px;
          margin-left: auto;
          text-align: right;
        }

        .financial-period span {
          color: #718078;
          font-size: 11px;
        }

        .financial-period strong {
          font-size: 14px;
        }

        .financial-section {
          margin-bottom: 22px;
        }

        .financial-section-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 13px;
          margin-bottom: 13px;
        }

        .financial-section-heading h2 {
          margin: 0;
          font-size: 18px;
        }

        .financial-section-heading p {
          margin: 5px 0 0;
          color: #718078;
          font-size: 12px;
          line-height: 1.6;
        }

        .financial-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 13px;
        }

        .financial-stat-card {
          min-width: 0;
          padding: 17px;
          border: 1px solid #e2eae4;
          border-radius: 12px;
          background: white;
        }

        .financial-stat-label {
          color: #718078;
          font-size: 11px;
          line-height: 1.5;
        }

        .financial-stat-value {
          display: block;
          margin-top: 10px;
          font-size: 19px;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        .financial-stat-description {
          display: block;
          margin-top: 8px;
          color: #829087;
          font-size: 10px;
          line-height: 1.5;
        }

        .financial-stat-income {
          border-top: 3px solid #2563eb;
        }

        .financial-stat-expense {
          border-top: 3px solid #e59b36;
        }

        .financial-stat-profit {
          border-top: 3px solid #15945b;
        }

        .financial-stat-negative {
          border-top: 3px solid #dc4444;
        }

        .financial-commission-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 12px;
        }

        .financial-info-card {
          display: grid;
          align-content: start;
          gap: 9px;
          min-width: 0;
          padding: 17px;
          border: 1px solid #e2eae4;
          border-radius: 11px;
          background: white;
        }

        .financial-info-card span {
          color: #718078;
          font-size: 11px;
          line-height: 1.5;
        }

        .financial-info-card strong {
          font-size: 18px;
          overflow-wrap: anywhere;
        }

        .financial-info-card small {
          color: #829087;
          font-size: 10px;
          line-height: 1.6;
        }

        .financial-info-highlight {
          border-color: #c9dcff;
          background: #f5f8ff;
        }

        .financial-note {
          margin-top: 13px;
          padding: 13px 15px;
          border-radius: 9px;
          background: #f3f7f4;
          color: #52645a;
          font-size: 11px;
          line-height: 1.7;
        }

        .financial-chart {
          padding: 19px;
          border: 1px solid #e2eae4;
          border-radius: 12px;
          background: white;
        }

        .financial-chart-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 15px;
        }

        .financial-chart-legend span {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #52645a;
          font-size: 11px;
        }

        .financial-chart-legend i {
          width: 10px;
          height: 10px;
          border-radius: 3px;
        }

        .legend-income {
          background: #2563eb;
        }

        .legend-profit {
          background: #15945b;
        }

        .financial-chart-grid {
          display: grid;
          grid-template-columns: repeat(12, minmax(0, 1fr));
          gap: 9px;
          min-height: 190px;
          padding-top: 10px;
          border-bottom: 1px solid #e2eae4;
        }

        .financial-chart-month {
          display: flex;
          min-width: 0;
          flex-direction: column;
          justify-content: end;
          align-items: center;
          gap: 8px;
        }

        .financial-chart-bars {
          display: flex;
          align-items: end;
          justify-content: center;
          gap: 4px;
          width: 100%;
          height: 155px;
          border-bottom: 1px solid #dce5df;
        }

        .financial-chart-bar {
          width: min(35%, 17px);
          min-height: 0;
          border-radius: 4px 4px 0 0;
          transition: height 0.2s ease;
        }

        .financial-chart-income {
          background: #2563eb;
        }

        .financial-chart-profit {
          background: #15945b;
        }

        .financial-chart-negative {
          background: #dc4444;
        }

        .financial-chart-month > span {
          padding-bottom: 9px;
          color: #718078;
          font-size: 10px;
        }

        .financial-chart-footnote {
          margin-top: 12px;
          color: #829087;
          font-size: 10px;
          line-height: 1.6;
        }

        .financial-annual-grid {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 11px;
        }

        .financial-annual-item {
          display: grid;
          gap: 8px;
          min-width: 0;
          padding: 15px;
          border: 1px solid #e2eae4;
          border-radius: 10px;
          background: white;
        }

        .financial-annual-item span {
          color: #718078;
          font-size: 10px;
          line-height: 1.5;
        }

        .financial-annual-item strong {
          font-size: 15px;
          overflow-wrap: anywhere;
        }

        .financial-annual-emphasize {
          border-color: #b9dfca;
          background: #f0faf4;
        }

        .financial-annual-commission {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 12px;
          margin-top: 12px;
          padding: 15px;
          border: 1px solid #e2eae4;
          border-radius: 10px;
          background: white;
        }

        .financial-annual-commission > div {
          display: grid;
          gap: 7px;
          min-width: 0;
        }

        .financial-annual-commission span {
          color: #718078;
          font-size: 10px;
        }

        .financial-annual-commission strong {
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .financial-expense-section {
          padding: 19px;
          border: 1px solid #e2eae4;
          border-radius: 12px;
          background: white;
        }

        .financial-expense-section .financial-section-heading {
          margin-bottom: 17px;
        }

        .financial-expense-form {
          margin-bottom: 18px;
          padding: 17px;
          border: 1px solid #d8e5ff;
          border-radius: 10px;
          background: #f8faff;
        }

        .financial-form-heading {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 15px;
        }

        .financial-form-heading h3 {
          margin: 0;
          font-size: 15px;
        }

        .financial-form-heading p {
          margin: 5px 0 0;
          color: #718078;
          font-size: 11px;
        }

        .financial-close-button {
          width: 34px;
          height: 34px;
          border: 1px solid #d7e2da;
          border-radius: 7px;
          background: white;
          font-size: 22px;
          cursor: pointer;
        }

        .financial-form-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 13px;
        }

        .financial-form-grid label {
          display: grid;
          gap: 7px;
          color: #52645a;
          font-size: 11px;
          font-weight: 700;
        }

        .financial-form-grid input,
        .financial-form-grid select,
        .financial-form-grid textarea {
          width: 100%;
          min-width: 0;
          min-height: 42px;
          padding: 10px 12px;
          border: 1px solid #d7e2da;
          border-radius: 7px;
          background: white;
          color: #19372b;
          font: inherit;
          font-weight: 400;
        }

        .financial-form-grid textarea {
          resize: vertical;
        }

        .financial-form-full {
          grid-column: 1 / -1;
        }

        .financial-form-actions {
          display: flex;
          justify-content: flex-end;
          flex-wrap: wrap;
          gap: 9px;
          margin-top: 15px;
        }

        .financial-expense-total {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 13px 15px;
          margin-bottom: 13px;
          border-radius: 8px;
          background: #f3f7f4;
          font-size: 12px;
        }

        .financial-expense-total span {
          color: #718078;
        }

        .financial-expense-total strong {
          font-size: 15px;
        }

        .financial-expense-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        .financial-expense-table {
          width: 100%;
          min-width: 850px;
          border-collapse: collapse;
          font-size: 11px;
        }

        .financial-expense-table th {
          padding: 12px;
          background: #f3f7f4;
          border-bottom: 1px solid #e2eae4;
          text-align: left;
          white-space: nowrap;
        }

        .financial-expense-table td {
          padding: 12px;
          border-bottom: 1px solid #edf1ee;
          line-height: 1.6;
          vertical-align: top;
        }

        .financial-row-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .financial-row-actions button {
          min-height: 32px;
          padding: 7px 10px;
          border: 1px solid #d7e2da;
          border-radius: 6px;
          background: white;
          color: #2563eb;
          font-size: 10px;
          font-weight: 700;
          cursor: pointer;
        }

        .financial-row-actions button:disabled {
          opacity: 0.5;
          cursor: wait;
        }

        .financial-row-actions .financial-delete-button {
          border-color: #f2cccc;
          color: #a52323;
        }

        .financial-expense-mobile {
          display: none;
        }

        .financial-expense-card {
          display: grid;
          gap: 11px;
          padding: 13px;
          border: 1px solid #e2eae4;
          border-radius: 9px;
        }

        .financial-expense-card-top {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 9px;
          font-size: 12px;
        }

        .financial-expense-card-amount {
          color: #176b4d;
        }

        .financial-expense-card-meta {
          display: flex;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 7px;
          color: #718078;
          font-size: 10px;
        }

        .financial-expense-card-notes {
          margin: 0;
          color: #52645a;
          font-size: 11px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .financial-empty,
        .financial-loading {
          display: grid;
          justify-items: center;
          gap: 8px;
          padding: 35px 15px;
          border-radius: 9px;
          background: #f7faf8;
          color: #718078;
          text-align: center;
          font-size: 12px;
        }

        .financial-empty strong {
          color: #19372b;
          font-size: 13px;
        }

        .financial-empty p {
          margin: 0;
          line-height: 1.6;
        }

        .financial-empty-icon {
          display: grid;
          place-items: center;
          width: 42px;
          height: 42px;
          border-radius: 50%;
          background: #e6f0ff;
          color: #2563eb;
          font-weight: 800;
        }

        .financial-disclaimer {
          margin-top: 20px;
          padding: 14px 16px;
          border: 1px solid #e2eae4;
          border-radius: 9px;
          color: #718078;
          font-size: 11px;
          line-height: 1.7;
        }

        @media (max-width: 1100px) {
          .financial-stats,
          .financial-commission-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .financial-annual-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        @media (max-width: 768px) {
          .financial-header {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
            margin-bottom: 16px;
          }

          .financial-breadcrumb {
            display: none;
          }

          .financial-title {
            margin: 4px 0;
            font-size: 19px;
          }

          .financial-subtitle {
            font-size: 12px;
          }

          .financial-refresh {
            width: 100%;
          }

          .financial-filter {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 11px;
            padding: 13px;
            margin-bottom: 17px;
          }

          .financial-filter > div:not(.financial-period) {
            min-width: 0;
          }

          .financial-period {
            grid-column: 1 / -1;
            margin-left: 0;
            text-align: left;
          }

          .financial-section {
            margin-bottom: 17px;
          }

          .financial-section-heading h2 {
            font-size: 16px;
          }

          .financial-section-heading p {
            font-size: 11px;
          }

          .financial-stats,
          .financial-commission-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 9px;
          }

          .financial-stat-card,
          .financial-info-card {
            padding: 13px;
          }

          .financial-stat-value {
            font-size: 16px;
          }

          .financial-stat-description {
            font-size: 9px;
          }

          .financial-info-card strong {
            font-size: 15px;
          }

          .financial-chart {
            padding: 13px 9px;
          }

          .financial-chart-grid {
            gap: 3px;
            min-height: 160px;
          }

          .financial-chart-bars {
            height: 125px;
            gap: 2px;
          }

          .financial-chart-bar {
            width: 38%;
          }

          .financial-chart-month > span {
            font-size: 8px;
          }

          .financial-annual-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 9px;
          }

          .financial-annual-item {
            padding: 12px;
          }

          .financial-annual-item strong {
            font-size: 13px;
          }

          .financial-annual-commission {
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
            padding: 13px;
          }

          .financial-expense-section {
            padding: 13px;
          }

          .financial-expense-section .financial-section-heading {
            align-items: stretch;
            flex-direction: column;
          }

          .financial-expense-section .financial-primary-button {
            width: 100%;
          }

          .financial-expense-form {
            padding: 13px;
          }

          .financial-form-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .financial-form-full {
            grid-column: auto;
          }

          .financial-form-actions {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .financial-form-actions button {
            width: 100%;
          }

          .financial-expense-table-wrap {
            display: none;
          }

          .financial-expense-mobile {
            display: grid;
            gap: 10px;
          }

          .financial-disclaimer {
            font-size: 10px;
          }
        }

        @media (max-width: 380px) {
          .financial-stats,
          .financial-commission-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .financial-annual-grid {
            grid-template-columns: minmax(0, 1fr);
          }

          .financial-chart-grid {
            gap: 1px;
          }

          .financial-chart-month > span {
            font-size: 7px;
          }
        }
      `}</style>
    </div>
  );
}

function StatCard({
  label,
  value,
  description,
  type,
}: {
  label: string;
  value: string;
  description: string;
  type: "income" | "expense" | "profit" | "negative";
}) {
  return (
    <article className={`financial-stat-card financial-stat-${type}`}>
      <span className="financial-stat-label">{label}</span>
      <strong className="financial-stat-value">{value}</strong>
      <span className="financial-stat-description">{description}</span>
    </article>
  );
}

function AnnualItem({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: number;
  emphasize?: boolean;
}) {
  return (
    <div
      className={`financial-annual-item ${
        emphasize ? "financial-annual-emphasize" : ""
      }`}
    >
      <span>{label}</span>
      <strong>{money(value)}</strong>
    </div>
  );
}
