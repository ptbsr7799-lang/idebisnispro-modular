"use client";

import Link from "next/link";
import "../business-tool-page.css";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type CashflowInput = {
  date: string;
  type: "INCOME" | "EXPENSE";
  category: string;
  description: string;
  amount: number;
};

type CashflowEntry = {
  id: string;
  title: string;
  inputData: CashflowInput;
  createdAt: string;
  updatedAt: string;
};

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
};

const emptyInput = (): CashflowInput => ({
  date: today(),
  type: "INCOME",
  category: "Penjualan",
  description: "",
  amount: 0,
});

const money = (value: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

const categories = {
  INCOME: ["Penjualan", "Pendapatan Jasa", "Pendapatan Lainnya", "Modal Masuk"],
  EXPENSE: ["Bahan Baku", "Operasional", "Gaji/Upah", "Transportasi", "Pemasaran", "Sewa", "Listrik & Internet", "Pembelian Aset", "Pengeluaran Lainnya"],
};

export default function ArusKasPage() {
  const [entries, setEntries] = useState<CashflowEntry[]>([]);
  const [input, setInput] = useState<CashflowInput>(emptyInput);
  const [selectedId, setSelectedId] = useState("");
  const [month, setMonth] = useState(today().slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [accessState, setAccessState] = useState<"checking" | "allowed" | "login" | "locked">("checking");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/member/tools-bisnis/arus-kas", { credentials: "same-origin", cache: "no-store" });
      const payload = await response.json();
      if (response.status === 401) { setAccessState("login"); return; }
      if (response.status === 403) { setAccessState("locked"); return; }
      if (!response.ok || !payload.success) throw new Error(payload.message || "Pembukuan gagal dimuat.");
      setEntries(Array.isArray(payload.data) ? payload.data : []);
      setAccessState("allowed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat pembukuan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filteredEntries = useMemo(
    () => entries.filter((entry) => entry.inputData.date.startsWith(month)).sort((a, b) =>
      b.inputData.date.localeCompare(a.inputData.date) || b.updatedAt.localeCompare(a.updatedAt)),
    [entries, month],
  );

  const historyPageSize = 5;
  const historyPageCount = Math.max(1, Math.ceil(filteredEntries.length / historyPageSize));
  const visibleEntries = filteredEntries.slice((historyPage - 1) * historyPageSize, historyPage * historyPageSize);
  const printRows = [...filteredEntries].sort((a, b) => a.inputData.date.localeCompare(b.inputData.date) || a.createdAt.localeCompare(b.createdAt));
  let printBalance = 0;
  const printableLedger = printRows.map((entry) => {
    printBalance += entry.inputData.type === "INCOME" ? entry.inputData.amount : -entry.inputData.amount;
    return { entry, balance: printBalance };
  });
  useEffect(() => { setHistoryPage((page) => Math.min(page, historyPageCount)); }, [historyPageCount]);

  const totals = useMemo(() => filteredEntries.reduce(
    (sum, entry) => {
      if (entry.inputData.type === "INCOME") sum.income += entry.inputData.amount;
      else sum.expense += entry.inputData.amount;
      return sum;
    },
    { income: 0, expense: 0 },
  ), [filteredEntries]);

  function resetForm() {
    setInput(emptyInput());
    setSelectedId("");
    setNotice("");
    setError("");
  }

  function editEntry(entry: CashflowEntry) {
    setSelectedId(entry.id);
    setInput({ ...entry.inputData });
    setError("");
    setNotice("Transaksi dipilih untuk diperbarui.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/member/tools-bisnis/arus-kas", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedId || undefined, inputData: input }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        if (response.status === 401) setAccessState("login");
        if (response.status === 403) setAccessState("locked");
        throw new Error(payload.message || "Transaksi gagal disimpan.");
      }
      const entry = payload.data as CashflowEntry;
      setEntries((current) => [entry, ...current.filter((item) => item.id !== entry.id)]);
      setHistoryPage(1);

      setSelectedId("");
      setInput(emptyInput());
      setNotice(payload.message || "Transaksi berhasil disimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaksi gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function resetAllEntries() {
    if (!entries.length) return;
    if (!window.confirm("PERINGATAN: Hapus SELURUH transaksi arus kas pada akun Anda? Data tidak dapat dipulihkan. Hak akses tool tidak akan dicabut.")) return;
    setDeletingId("RESET"); setError("");
    try {
      const response = await fetch("/api/member/tools-bisnis/arus-kas", { method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "RESET" }) });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Reset data gagal.");
      setEntries([]); resetForm(); setNotice(payload.message || "Seluruh transaksi berhasil direset.");
    } catch (err) { setError(err instanceof Error ? err.message : "Reset data gagal."); }
    finally { setDeletingId(""); }
  }

  async function deleteEntry(id: string) {
    if (!window.confirm("Hapus transaksi ini? Tindakan ini tidak dapat dibatalkan.")) return;
    setDeletingId(id);
    setError("");
    try {
      const response = await fetch("/api/member/tools-bisnis/arus-kas", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Transaksi gagal dihapus.");
      setEntries((current) => current.filter((item) => item.id !== id));

      if (selectedId === id) resetForm();
      setNotice("Transaksi berhasil dihapus.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Transaksi gagal dihapus.");
    } finally {
      setDeletingId("");
    }
  }

  if (loading || accessState === "checking") {
    return <main className="min-h-screen bg-slate-50 p-6 text-center text-sm text-slate-500">Memeriksa login dan hak akses Tools Bisnis...</main>;
  }

  if (accessState !== "allowed") {
    const loginRequired = accessState === "login";
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5">
        <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-2xl">{loginRequired ? "🔐" : "🔒"}</div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">{loginRequired ? "Silakan Login" : "Tool Masih Terkunci"}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">{loginRequired ? "Login ke akun IdeBisnisPro yang memiliki hak akses untuk menggunakan pembukuan ini." : "Akun Anda belum memiliki hak akses Template Pembukuan Arus Kas Harian. Silakan hubungi Admin atau periksa paket yang Anda miliki."}</p>
          <Link href="/" className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700">Kembali ke IdeBisnisPro</Link>
        </section>
      </main>
    );
  }

  return (
    <><style jsx global>{`@media print { body { background:#fff !important; } .no-print { display:none !important; } .print-area { border:0 !important; box-shadow:none !important; } }`}</style><main className="business-tool-page min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="tool-page-heading">
          <div>
            <Link href="/" className="text-sm font-bold text-blue-700 hover:text-blue-800">← Kembali ke Dashboard Member</Link>
            <p className="mt-3 text-xs font-extrabold uppercase tracking-[0.16em] text-blue-600">IdeBisnisPro · Tools Bisnis</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Template Pembukuan Arus Kas Harian</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Catat uang masuk dan keluar setiap hari. Pantau saldo bersih usaha berdasarkan bulan yang dipilih.</p>
          </div>
        </header>
        <div className="tool-page-actions cashflow-actions no-print" aria-label="Tindakan pembukuan">
          <button type="button" onClick={() => window.print()} disabled={!filteredEntries.length}>Cetak / Simpan PDF</button>
          <button type="button" onClick={() => void resetAllEntries()} disabled={deletingId === "RESET" || entries.length === 0}>{deletingId === "RESET" ? "Mereset..." : "Reset Semua Data"}</button>
          <button type="button" onClick={resetForm}>+ Transaksi Baru</button>
        </div>

        {error && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
        {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>}

        <section className="print-area mb-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Total uang masuk</p>
            <p className="mt-2 text-xl font-black text-slate-900">{money(totals.income)}</p>
          </div>
          <div className="rounded-2xl border border-rose-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-rose-700">Total uang keluar</p>
            <p className="mt-2 text-xl font-black text-slate-900">{money(totals.expense)}</p>
          </div>
          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-blue-700">Selisih arus kas</p>
            <p className={`mt-2 text-xl font-black ${totals.income - totals.expense >= 0 ? "text-emerald-700" : "text-rose-700"}`}>{money(totals.income - totals.expense)}</p>
          </div>
        </section>

        <div className="space-y-6">
          <form onSubmit={saveEntry} className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-extrabold">{selectedId ? "Ubah Transaksi" : "Catat Transaksi Baru"}</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">Catat setiap penerimaan dan pengeluaran usaha secara terpisah.</p>

            <div className="mt-5 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">Tanggal transaksi</span>
                <input type="date" required value={input.date} onChange={(event) => setInput((current) => ({ ...current, date: event.target.value }))} className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
              </label>
              <div>
                <span className="mb-2 block text-sm font-bold text-slate-700">Jenis transaksi</span>
                <div className="cashflow-type-switch">
                  <button type="button" onClick={() => setInput((current) => ({ ...current, type: "INCOME", category: "Penjualan" }))} className={input.type === "INCOME" ? "is-income" : ""}>＋ Uang Masuk</button>
                  <button type="button" onClick={() => setInput((current) => ({ ...current, type: "EXPENSE", category: "Bahan Baku" }))} className={input.type === "EXPENSE" ? "is-expense" : ""}>− Uang Keluar</button>
                </div>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">Kategori</span>
                <select value={input.category} onChange={(event) => setInput((current) => ({ ...current, category: event.target.value }))} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100">
                  {categories[input.type].map((category) => <option key={category} value={category}>{category}</option>)}
                  <option value="Lainnya">Lainnya</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">Keterangan</span>
                <input type="text" required maxLength={180} value={input.description} onChange={(event) => setInput((current) => ({ ...current, description: event.target.value }))} placeholder="Contoh: Penjualan produk hari ini" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-bold text-slate-700">Nominal (Rp)</span>
                <input type="number" required min="1" max="1000000000000" step="1" value={input.amount || ""} onChange={(event) => setInput((current) => ({ ...current, amount: event.target.value === "" ? 0 : Math.floor(Number(event.target.value)) }))} placeholder="Masukkan nominal" className="w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
              </label>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
              <button type="submit" disabled={saving} className="flex-1 rounded-xl bg-blue-600 px-5 py-3 text-sm font-extrabold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? "Menyimpan..." : selectedId ? "Simpan Perubahan" : "Simpan Transaksi"}</button>
              {selectedId && <button type="button" onClick={resetForm} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-bold text-slate-700">Batal</button>}
            </div>
            <p className="mt-4 text-xs leading-5 text-slate-500">Data tersimpan secara pribadi pada akun Anda. Maksimal 500 transaksi terbaru ditampilkan.</p>
          </form>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold">Riwayat Arus Kas</h2>
                <p className="mt-1 text-xs text-slate-500">{filteredEntries.length} transaksi pada periode terpilih</p>
              </div>
              <label className="text-xs font-bold text-slate-600">
                Pilih bulan
                <input type="month" value={month} onChange={(event) => { setMonth(event.target.value); setHistoryPage(1);  }} className="mt-1 block rounded-lg border border-slate-300 px-2 py-2 text-sm font-medium" />
              </label>
            </div>

            <div className="mt-5 space-y-3">
              {filteredEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
                  <p className="text-sm font-bold text-slate-700">Belum ada transaksi</p>
                  <p className="mt-1 text-xs text-slate-500">Catat uang masuk atau keluar untuk mulai membuat laporan arus kas.</p>
                </div>
              ) : visibleEntries.map((entry) => {
                const data = entry.inputData;
                const income = data.type === "INCOME";
                return (
                  <article key={entry.id} className="cashflow-transaction-row">
                    <div className="cashflow-row-date">{new Date(data.date + "T00:00:00").toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</div>
                    <div className="cashflow-row-description"><strong>{data.description}</strong><span>{data.category} · {income ? "Uang Masuk" : "Uang Keluar"}</span></div>
                    <strong className={income ? "cashflow-row-income" : "cashflow-row-expense"}>{income ? "+" : "−"}{money(data.amount)}</strong>
                    <div className="cashflow-row-actions no-print">
                      <button type="button" onClick={() => editEntry(entry)} className="cashflow-edit-button">Ubah</button>
                      <button type="button" onClick={() => deleteEntry(entry.id)} disabled={deletingId === entry.id} className="cashflow-delete-button">{deletingId === entry.id ? "Menghapus..." : "Hapus"}</button>
                    </div>
                  </article>
                );
              })}
            </div>
            {filteredEntries.length > 0 && (
              <div className="cashflow-pagination no-print">
                <span>Menampilkan {(historyPage - 1) * historyPageSize + 1}–{Math.min(historyPage * historyPageSize, filteredEntries.length)} dari {filteredEntries.length} transaksi</span>
                <div>
                  <button type="button" onClick={() => { setHistoryPage((page) => Math.max(1, page - 1));  }} disabled={historyPage <= 1}>Sebelumnya</button>
                  <strong>Halaman {historyPage} / {historyPageCount}</strong>
                  <button type="button" onClick={() => { setHistoryPage((page) => Math.min(historyPageCount, page + 1));  }} disabled={historyPage >= historyPageCount}>Berikutnya</button>
                </div>
              </div>
            )}
          </section>
          <section className="cashflow-print-report" aria-hidden="true">
            <header><p>IDE BISNIS PRO · PEMBUKUAN USAHA</p><h1>Laporan Buku Kas</h1><span>Periode: {new Date(month + "-01T00:00:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" })}</span></header>
            <table>
              <thead><tr><th>No.</th><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th>Uang Masuk</th><th>Uang Keluar</th><th>Saldo</th></tr></thead>
              <tbody>
                <tr><td colSpan={6}>Saldo awal</td><td>{money(0)}</td></tr>
                {printableLedger.map(({ entry, balance }, index) => {
                  const data = entry.inputData; const income = data.type === "INCOME";
                  return <tr key={entry.id}><td>{index + 1}</td><td>{new Date(data.date + "T00:00:00").toLocaleDateString("id-ID")}</td><td>{data.description}</td><td>{data.category}</td><td className="cashflow-print-number">{income ? money(data.amount) : "—"}</td><td className="cashflow-print-number">{income ? "—" : money(data.amount)}</td><td className="cashflow-print-number">{money(balance)}</td></tr>;
                })}
              </tbody>
              <tfoot><tr><th colSpan={4}>Total</th><th>{money(totals.income)}</th><th>{money(totals.expense)}</th><th>{money(totals.income - totals.expense)}</th></tr></tfoot>
            </table>
            <div className="cashflow-print-closing"><span>Total uang masuk: <b>{money(totals.income)}</b></span><span>Total uang keluar: <b>{money(totals.expense)}</b></span><strong>Saldo akhir: {money(totals.income - totals.expense)}</strong></div>
            <footer>Dicetak melalui IdeBisnisPro · {new Date().toLocaleString("id-ID")}</footer>
          </section>
        </div>
      </div>
    </main></>
  );
}
