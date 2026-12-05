"use client";

import Link from "next/link";
import "../business-tool-page.css";
import { FormEvent, useCallback, useEffect, useState } from "react";

type CalculatorInput = {
  materialsCost: number;
  laborCost: number;
  variableOverhead: number;
  unitsProduced: number;
  fixedMonthlyCosts: number;
  sellingPrice: number;
};

type CalculatorResult = {
  totalVariableBatchCost: number;
  hppPerUnit: number;
  sellingPrice: number;
  contributionPerUnit: number;
  marginPercent: number;
  fixedMonthlyCosts: number;
  breakEvenUnits: number | null;
  breakEvenRevenue: number | null;
  canBreakEven: boolean;
};

type Workspace = {
  id: string;
  title: string;
  inputData: CalculatorInput;
  resultData: CalculatorResult;
  createdAt: string;
  updatedAt: string;
};

const initialInput: CalculatorInput = {
  materialsCost: 0,
  laborCost: 0,
  variableOverhead: 0,
  unitsProduced: 100,
  fixedMonthlyCosts: 0,
  sellingPrice: 0,
};

const inputFields: { key: keyof CalculatorInput; label: string; help: string }[] = [
  { key: "materialsCost", label: "Total biaya bahan baku", help: "Total bahan baku untuk satu batch produksi." },
  { key: "laborCost", label: "Total tenaga kerja langsung", help: "Upah tenaga kerja untuk satu batch produksi." },
  { key: "variableOverhead", label: "Overhead variabel produksi", help: "Kemasan, listrik produksi, dan biaya variabel lainnya." },
  { key: "unitsProduced", label: "Jumlah produk yang dihasilkan", help: "Jumlah unit produk dalam satu batch." },
  { key: "fixedMonthlyCosts", label: "Total biaya tetap per bulan", help: "Sewa, gaji tetap, internet, dan biaya tetap bulanan." },
  { key: "sellingPrice", label: "Harga jual per unit", help: "Harga jual satu unit produk kepada pelanggan." },
];

const money = (value: number | null) =>
  value === null
    ? "—"
    : new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Math.round(value));

export default function HppBepPage() {
  const [input, setInput] = useState<CalculatorInput>(initialInput);
  const [title, setTitle] = useState("Perhitungan HPP dan BEP");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [result, setResult] = useState<CalculatorResult | null>(null);
  const [member, setMember] = useState<{ name: string; email: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [accessState, setAccessState] = useState<"checking" | "allowed" | "login" | "locked">("checking");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/member/tools-bisnis/hpp-bep", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const payload = await response.json();
      if (response.status === 401) {
        setAccessState("login");
        return;
      }
      if (response.status === 403) {
        setAccessState("locked");
        return;
      }
      if (!response.ok || !payload.success) {
        throw new Error(payload.message || "Kalkulator gagal dimuat.");
      }
      setMember(payload.member || null);
      setWorkspaces(Array.isArray(payload.data) ? payload.data : []);
      setAccessState("allowed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat kalkulator.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function updateInput(key: keyof CalculatorInput, value: string) {
    const number = value === "" ? 0 : Number(value);
    if (!Number.isFinite(number) || number < 0 || number > 1_000_000_000_000) return;
    setInput((current) => ({ ...current, [key]: Math.floor(number) }));
  }

  function openWorkspace(workspace: Workspace) {
    setSelectedId(workspace.id);
    setTitle(workspace.title);
    setInput({ ...initialInput, ...workspace.inputData });
    setResult(workspace.resultData);
    setError("");
    setNotice("Data perhitungan tersimpan berhasil dibuka.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function newWorkspace() {
    setSelectedId("");
    setTitle("Perhitungan HPP dan BEP");
    setInput(initialInput);
    setResult(null);
    setNotice("");
    setError("");
  }

  async function saveCalculation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/member/tools-bisnis/hpp-bep", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedId || undefined, title, inputData: input }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        if (response.status === 401) setAccessState("login");
        else if (response.status === 403) setAccessState("locked");
        throw new Error(payload.message || "Perhitungan gagal disimpan.");
      }
      const workspace = payload.data as Workspace;
      setSelectedId(workspace.id);
      setResult(workspace.resultData);
      setWorkspaces((current) => [workspace, ...current.filter((item) => item.id !== workspace.id)]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()));
      setNotice(payload.message || "Perhitungan berhasil disimpan ke akun Anda.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Perhitungan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function resetAllWorkspaces() {
    if (!workspaces.length) return;
    if (!window.confirm("PERINGATAN: Hapus SELURUH data HPP & BEP di akun Anda? Data tidak dapat dipulihkan. Hak akses tool tetap aktif.")) return;
    setDeletingId("RESET"); setError("");
    try {
      const response = await fetch("/api/member/tools-bisnis/hpp-bep", { method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "RESET" }) });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Reset data gagal.");
      setWorkspaces([]); newWorkspace(); setNotice(payload.message || "Seluruh data HPP & BEP berhasil direset.");
    } catch (err) { setError(err instanceof Error ? err.message : "Reset data gagal."); }
    finally { setDeletingId(""); }
  }

  async function deleteWorkspace(id: string) {
    if (!window.confirm("Hapus perhitungan tersimpan ini?")) return;
    setDeletingId(id);
    setError("");
    try {
      const response = await fetch("/api/member/tools-bisnis/hpp-bep", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Data gagal dihapus.");
      setWorkspaces((current) => current.filter((item) => item.id !== id));
      if (selectedId === id) newWorkspace();
      setNotice("Perhitungan tersimpan berhasil dihapus.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Data gagal dihapus.");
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
          <p className="mt-2 text-sm leading-6 text-slate-600">{loginRequired ? "Login ke akun IdeBisnisPro yang memiliki hak akses untuk menggunakan kalkulator ini." : "Akun Anda belum memiliki hak akses Kalkulator HPP & BEP. Silakan hubungi Admin atau periksa paket yang Anda miliki."}</p>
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
            <h1 className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">Kalkulator HPP & BEP Otomatis</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Hitung biaya produksi per unit, kontribusi per penjualan, dan jumlah minimum produk yang perlu dijual untuk mencapai titik impas.</p>
          </div>
        </header>
        <div className="tool-page-actions no-print" aria-label="Tindakan kalkulator">
          <button type="button" onClick={() => void resetAllWorkspaces()} disabled={deletingId === "RESET" || workspaces.length === 0}>{deletingId === "RESET" ? "Mereset..." : "Reset Semua Data"}</button>
          <button type="button" onClick={() => window.print()} disabled={!result}>Cetak / Simpan PDF</button>
          <button type="button" onClick={newWorkspace}>+ Perhitungan Baru</button>
        </div>

        {error && <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
        {notice && <div role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div>}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-6">
            <form onSubmit={saveCalculation} className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5">
                <label htmlFor="workspace-title" className="mb-2 block text-sm font-bold text-slate-700">Nama perhitungan</label>
                <input id="workspace-title" value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} required className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" />
              </div>

              <div className="mb-4">
                <h2 className="text-base font-extrabold">Data biaya dan produksi</h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">Masukkan angka dalam rupiah tanpa tanda titik atau simbol mata uang.</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {inputFields.map((field) => (
                  <label key={field.key} className="block">
                    <span className="mb-1.5 block text-sm font-bold text-slate-700">{field.label}</span>
                    <input
                      type="number"
                      min={field.key === "unitsProduced" ? 1 : 0}
                      max="1000000000000"
                      step="1"
                      required
                      value={input[field.key]}
                      onChange={(event) => updateInput(field.key, event.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    />
                    <span className="mt-1 block text-xs leading-5 text-slate-500">{field.help}</span>
                  </label>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                <p className="text-xs text-slate-500">Rumus dihitung di server IdeBisnisPro.</p>
                <button type="submit" disabled={saving} className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-extrabold text-white shadow-sm hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">{saving ? "Menghitung dan menyimpan..." : selectedId ? "Hitung & Perbarui" : "Hitung & Simpan"}</button>
              </div>
            </form>

            {result && (
              <section className="print-area rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">Hasil Perhitungan</p>
                    <h2 className="mt-1 text-lg font-extrabold">{title}</h2>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">Tersimpan di akun</span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-blue-50 p-4">
                    <p className="text-xs font-bold text-blue-700">HPP per unit</p>
                    <p className="mt-2 text-xl font-black text-blue-950">{money(result.hppPerUnit)}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-4">
                    <p className="text-xs font-bold text-emerald-700">Kontribusi per unit</p>
                    <p className="mt-2 text-xl font-black text-emerald-950">{money(result.contributionPerUnit)}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-4">
                    <p className="text-xs font-bold text-amber-700">BEP unit per bulan</p>
                    <p className="mt-2 text-xl font-black text-amber-950">{result.breakEvenUnits === null ? "Belum tercapai" : result.breakEvenUnits.toLocaleString("id-ID") + " unit"}</p>
                  </div>
                  <div className="rounded-xl bg-violet-50 p-4">
                    <p className="text-xs font-bold text-violet-700">Omzet saat BEP</p>
                    <p className="mt-2 text-xl font-black text-violet-950">{money(result.breakEvenRevenue)}</p>
                  </div>
                </div>

                <div className="mt-5 space-y-2 rounded-xl border border-slate-200 p-4 text-sm">
                  <div className="flex justify-between gap-3"><span className="text-slate-500">Total biaya variabel per batch</span><strong>{money(result.totalVariableBatchCost)}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500">Harga jual per unit</span><strong>{money(result.sellingPrice)}</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500">Margin kontribusi</span><strong>{result.marginPercent.toFixed(2).replace(".", ",")}%</strong></div>
                  <div className="flex justify-between gap-3"><span className="text-slate-500">Biaya tetap bulanan</span><strong>{money(result.fixedMonthlyCosts)}</strong></div>
                </div>

                {!result.canBreakEven && <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm leading-6 text-rose-700">Harga jual belum menutup HPP per unit. Naikkan harga jual atau evaluasi biaya produksi agar BEP dapat dihitung.</p>}
                <p className="mt-4 border-t border-dashed border-slate-200 pt-3 text-[11px] leading-5 text-slate-400">Laporan pribadi untuk {member?.name || "Anggota IdeBisnisPro"} ({member?.email || "akun anggota"}). Simpan dan gunakan data ini sebagai alat bantu perencanaan, lalu sesuaikan dengan kondisi usaha sebenarnya.</p>
              </section>
            )}
          </div>

          <aside className="no-print rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-extrabold">Perhitungan Tersimpan</h2>
                <p className="mt-1 text-xs text-slate-500">Hanya dapat dilihat dari akun Anda.</p>
              </div>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">{workspaces.length}</span>
            </div>
            <div className="mt-4 space-y-2">
              {workspaces.length === 0 ? (
                <p className="rounded-xl bg-slate-50 p-4 text-xs leading-5 text-slate-500">Belum ada perhitungan tersimpan. Isi formulir lalu pilih Hitung & Simpan.</p>
              ) : workspaces.map((workspace) => (
                <div key={workspace.id} className={"rounded-xl border p-3 " + (selectedId === workspace.id ? "border-blue-300 bg-blue-50/60" : "border-slate-200")}>
                  <button type="button" onClick={() => openWorkspace(workspace)} className="block w-full text-left">
                    <span className="block text-sm font-bold text-slate-800">{workspace.title}</span>
                    <span className="mt-1 block text-[11px] text-slate-500">Diperbarui {new Date(workspace.updatedAt).toLocaleDateString("id-ID")}</span>
                    <span className="mt-2 block text-xs font-semibold text-blue-700">HPP: {money(workspace.resultData.hppPerUnit)}</span>
                  </button>
                  <button type="button" disabled={deletingId === workspace.id} onClick={() => void deleteWorkspace(workspace.id)} className="mt-2 text-xs font-semibold text-rose-600 hover:text-rose-800 disabled:opacity-50">{deletingId === workspace.id ? "Menghapus..." : "Hapus perhitungan"}</button>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">Keamanan: data workspace dipisahkan berdasarkan akun. Server memeriksa login dan hak akses sebelum membaca, menyimpan, atau menghapus perhitungan.</div>
          </aside>
        </div>
      </div>
    </main></>
  );
}
