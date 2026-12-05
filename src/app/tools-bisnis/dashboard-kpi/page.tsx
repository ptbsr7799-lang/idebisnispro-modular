"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "./dashboard-kpi.css";

type Employee = { id: string; name: string; role: string; department: string };
type Indicator = { id: string; name: string; unit: string; weight: number; direction: "HIGH" | "LOW" };
type Entry = { id: string; employeeId: string; indicatorId: string; period: string; target: number; actual: number; note: string };
type Store = { employees: Employee[]; indicators: Indicator[]; entries: Entry[] };
const empty: Store = { employees: [], indicators: [], entries: [] };
const uid = () => typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
const monthNow = () => new Date().toISOString().slice(0, 7);
const score = (entry: Entry, indicator?: Indicator) => {
  if (!indicator || entry.target <= 0) return 0;
  const raw = indicator.direction === "LOW" ? (entry.actual <= 0 ? 150 : entry.target / entry.actual * 100) : entry.actual / entry.target * 100;
  return Math.max(0, Math.min(150, raw));
};
const fmt = (n: number) => new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(n);

export default function DashboardKpiPage() {
  const [access, setAccess] = useState<"loading" | "granted" | "denied">("loading");
  const [data, setData] = useState<Store>(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [period, setPeriod] = useState(monthNow());
  const [employeeName, setEmployeeName] = useState("");
  const [employeeRole, setEmployeeRole] = useState("");
  const [department, setDepartment] = useState("");
  const [indicatorName, setIndicatorName] = useState("");
  const [indicatorUnit, setIndicatorUnit] = useState("Jumlah");
  const [indicatorWeight, setIndicatorWeight] = useState("100");
  const [direction, setDirection] = useState<"HIGH" | "LOW">("HIGH");
  const [entryEmployee, setEntryEmployee] = useState("");
  const [entryIndicator, setEntryIndicator] = useState("");
  const [target, setTarget] = useState("");
  const [actual, setActual] = useState("");
  const [note, setNote] = useState("");
  const [editingEntry, setEditingEntry] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/member/tools-bisnis/dashboard-kpi", { cache: "no-store", credentials: "same-origin" });
      const result = await response.json();
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (response.status === 403) { setAccess("denied"); return; }
      if (!response.ok || !result.success) throw new Error(result.message || "Data KPI gagal dimuat.");
      const value = result.data || empty;
      setData({ employees: Array.isArray(value.employees) ? value.employees : [], indicators: Array.isArray(value.indicators) ? value.indicators : [], entries: Array.isArray(value.entries) ? value.entries : [] });
      setAccess("granted");
    } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); setAccess("denied"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const persist = async (next: Store) => {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/member/tools-bisnis/dashboard-kpi", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(next) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Data gagal disimpan.");
      setData(next); setMessage("Perubahan berhasil disimpan.");
    } catch (e) { setError(e instanceof Error ? e.message : "Data gagal disimpan."); }
    finally { setSaving(false); }
  };

  const addEmployee = async (event: FormEvent) => {
    event.preventDefault();
    if (!employeeName.trim() || !employeeRole.trim()) return;
    await persist({ ...data, employees: [...data.employees, { id: uid(), name: employeeName.trim(), role: employeeRole.trim(), department: department.trim() || "Umum" }] });
    setEmployeeName(""); setEmployeeRole(""); setDepartment("");
  };
  const addIndicator = async (event: React.FormEvent) => {
    event.preventDefault();
    const weight = Number(indicatorWeight);
    if (!indicatorName.trim() || !Number.isFinite(weight) || weight <= 0 || weight > 100) return;
    await persist({ ...data, indicators: [...data.indicators, { id: uid(), name: indicatorName.trim(), unit: indicatorUnit.trim() || "Jumlah", weight, direction }] });
    setIndicatorName(""); setIndicatorWeight("100");
  };
  const saveEntry = async (event: React.FormEvent) => {
    event.preventDefault();
    const t = Number(target), a = Number(actual);
    if (!entryEmployee || !entryIndicator || !Number.isFinite(t) || t <= 0 || !Number.isFinite(a) || a < 0) return;
    const row: Entry = { id: editingEntry || uid(), employeeId: entryEmployee, indicatorId: entryIndicator, period, target: t, actual: a, note: note.trim() };
    const entries = editingEntry ? data.entries.map((item) => item.id === editingEntry ? row : item) : [...data.entries, row];
    await persist({ ...data, entries });
    setEditingEntry(""); setTarget(""); setActual(""); setNote("");
  };
  const currentEntries = useMemo(() => data.entries.filter((item) => item.period === period), [data.entries, period]);
  const employeeSummary = useMemo(() => data.employees.map((employee) => {
    const rows = currentEntries.filter((entry) => entry.employeeId === employee.id);
    const weighted = rows.reduce((sum, row) => sum + score(row, data.indicators.find((item) => item.id === row.indicatorId)) * (data.indicators.find((item) => item.id === row.indicatorId)?.weight || 0), 0);
    const weight = rows.reduce((sum, row) => sum + (data.indicators.find((item) => item.id === row.indicatorId)?.weight || 0), 0);
    return { employee, count: rows.length, score: weight ? weighted / weight : 0 };
  }).sort((a, b) => b.score - a.score), [data.employees, data.indicators, currentEntries]);
  const average = employeeSummary.filter((item) => item.count).length ? employeeSummary.filter((item) => item.count).reduce((sum, item) => sum + item.score, 0) / employeeSummary.filter((item) => item.count).length : 0;

  const editEmployee = async (employee: Employee) => {
    const name = window.prompt("Nama karyawan:", employee.name);
    if (name === null) return;
    const role = window.prompt("Jabatan:", employee.role);
    if (role === null) return;
    const dept = window.prompt("Departemen:", employee.department);
    if (dept === null) return;
    if (!name.trim() || !role.trim()) { setError("Nama dan jabatan wajib diisi."); return; }
    await persist({ ...data, employees: data.employees.map((x) => x.id === employee.id ? { ...x, name: name.trim(), role: role.trim(), department: dept.trim() || "Umum" } : x) });
  };
  const editIndicator = async (indicator: Indicator) => {
    const name = window.prompt("Nama indikator:", indicator.name);
    if (name === null) return;
    const unit = window.prompt("Satuan:", indicator.unit);
    if (unit === null) return;
    const weightText = window.prompt("Bobot (1–100):", String(indicator.weight));
    if (weightText === null) return;
    const weight = Number(weightText);
    if (!name.trim() || !Number.isFinite(weight) || weight <= 0 || weight > 100) { setError("Nama indikator dan bobot 1–100 wajib valid."); return; }
    await persist({ ...data, indicators: data.indicators.map((x) => x.id === indicator.id ? { ...x, name: name.trim(), unit: unit.trim() || "Jumlah", weight } : x) });
  };
  const removeEmployee = async (id: string) => { if (!window.confirm("Hapus karyawan dan seluruh catatan KPI terkait?")) return; await persist({ ...data, employees: data.employees.filter((x) => x.id !== id), entries: data.entries.filter((x) => x.employeeId !== id) }); };
  const removeIndicator = async (id: string) => { if (!window.confirm("Hapus indikator dan seluruh catatan KPI terkait?")) return; await persist({ ...data, indicators: data.indicators.filter((x) => x.id !== id), entries: data.entries.filter((x) => x.indicatorId !== id) }); };
  const edit = (entry: Entry) => { setEditingEntry(entry.id); setEntryEmployee(entry.employeeId); setEntryIndicator(entry.indicatorId); setPeriod(entry.period); setTarget(String(entry.target)); setActual(String(entry.actual)); setNote(entry.note); window.scrollTo({ top: 0, behavior: "smooth" }); };

  if (loading || access === "loading") return <main className="kpi-state">Memeriksa login dan hak akses Dashboard KPI...</main>;
  if (access !== "granted") return <main className="kpi-state"><h1>Dashboard KPI terkunci</h1><p>Tool ini memerlukan hak akses dari Admin.</p><Link href="/">Kembali ke Dashboard</Link></main>;

  return <main className="kpi-page">
    <header className="kpi-hero no-print"><Link href="/" className="kpi-back">← Kembali ke Dashboard</Link><span className="kpi-eyebrow">IDEBISNISPRO · BISNIS AUTOPILOT</span><h1>Dashboard KPI & Evaluasi Kinerja Karyawan</h1><p>Kelola tim, tentukan indikator kinerja, catat target dan realisasi, lalu pantau hasil evaluasi setiap bulan.</p><div className="kpi-hero-meta"><span>{data.employees.length} karyawan</span><span>{data.indicators.length} indikator KPI</span><span>Tanpa poin AI</span></div></header>
    {error && <div className="kpi-alert error">{error}</div>}{message && <div className="kpi-alert success">{message}</div>}
    <section className="kpi-toolbar no-print"><label>Periode evaluasi<input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} /></label><button type="button" onClick={() => window.print()}>Cetak Laporan PDF</button><button type="button" className="secondary" disabled={saving} onClick={() => void load()}>Muat Ulang</button></section>
    <section className="kpi-stats"><article><span>Total karyawan</span><strong>{data.employees.length}</strong></article><article><span>Indikator KPI</span><strong>{data.indicators.length}</strong></article><article><span>Catatan periode ini</span><strong>{currentEntries.length}</strong></article><article><span>Rata-rata skor tim</span><strong>{fmt(average)}%</strong></article></section>
    <div className="kpi-columns no-print">
      <section className="kpi-panel"><h2>＋ Tambah Karyawan</h2><form onSubmit={addEmployee}><label>Nama karyawan<input value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} required maxLength={100} placeholder="Nama lengkap" /></label><label>Jabatan<input value={employeeRole} onChange={(e) => setEmployeeRole(e.target.value)} required maxLength={100} placeholder="Contoh: Sales Executive" /></label><label>Departemen<input value={department} onChange={(e) => setDepartment(e.target.value)} maxLength={80} placeholder="Contoh: Penjualan" /></label><button disabled={saving}>Tambah Karyawan</button></form></section>
      <section className="kpi-panel"><h2>＋ Buat Indikator KPI</h2><form onSubmit={addIndicator}><label>Nama indikator<input value={indicatorName} onChange={(e) => setIndicatorName(e.target.value)} required maxLength={120} placeholder="Contoh: Jumlah transaksi" /></label><div className="kpi-form-row"><label>Satuan<input value={indicatorUnit} onChange={(e) => setIndicatorUnit(e.target.value)} maxLength={30} /></label><label>Bobot (%)<input type="number" min="1" max="100" value={indicatorWeight} onChange={(e) => setIndicatorWeight(e.target.value)} required /></label></div><label>Arah pencapaian<select value={direction} onChange={(e) => setDirection(e.target.value as "HIGH" | "LOW")}><option value="HIGH">Semakin tinggi semakin baik</option><option value="LOW">Semakin rendah semakin baik</option></select></label><button disabled={saving}>Simpan Indikator</button></form></section>
    </div>
    <section className="kpi-panel no-print"><h2>{editingEntry ? "Ubah Realisasi KPI" : "＋ Catat Target dan Realisasi"}</h2><form className="kpi-entry-form" onSubmit={saveEntry}><label>Karyawan<select value={entryEmployee} onChange={(e) => setEntryEmployee(e.target.value)} required><option value="">Pilih karyawan</option>{data.employees.map((x) => <option key={x.id} value={x.id}>{x.name} — {x.role}</option>)}</select></label><label>Indikator<select value={entryIndicator} onChange={(e) => setEntryIndicator(e.target.value)} required><option value="">Pilih indikator</option>{data.indicators.map((x) => <option key={x.id} value={x.id}>{x.name} ({x.weight}%)</option>)}</select></label><label>Target<input type="number" min="0.001" step="any" value={target} onChange={(e) => setTarget(e.target.value)} required /></label><label>Realisasi<input type="number" min="0" step="any" value={actual} onChange={(e) => setActual(e.target.value)} required /></label><label className="wide">Catatan evaluasi<input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Catatan atau tindak lanjut (opsional)" /></label><div className="kpi-form-actions"><button disabled={saving || !data.employees.length || !data.indicators.length}>{saving ? "Menyimpan..." : editingEntry ? "Simpan Perubahan" : "Simpan Realisasi"}</button>{editingEntry && <button type="button" className="secondary" onClick={() => { setEditingEntry(""); setTarget(""); setActual(""); setNote(""); }}>Batal</button>}</div></form>{(!data.employees.length || !data.indicators.length) && <p className="kpi-hint">Tambahkan karyawan dan indikator KPI terlebih dahulu sebelum mencatat realisasi.</p>}</section>
    <section className="kpi-panel"><div className="kpi-section-heading"><div><h2>Daftar Karyawan</h2><p>Data tim yang digunakan dalam evaluasi.</p></div></div>{data.employees.length ? <div className="kpi-table-wrap"><table><thead><tr><th>Nama</th><th>Jabatan</th><th>Departemen</th><th className="no-print">Aksi</th></tr></thead><tbody>{data.employees.map((x) => <tr key={x.id}><td>{x.name}</td><td>{x.role}</td><td>{x.department}</td><td className="no-print"><button onClick={() => void editEmployee(x)}>Edit</button> <button className="text-danger" onClick={() => void removeEmployee(x.id)}>Hapus</button></td></tr>)}</tbody></table></div> : <p className="kpi-empty">Belum ada data karyawan.</p>}</section>
    <section className="kpi-panel"><div className="kpi-section-heading"><div><h2>Indikator KPI</h2><p>Bobot tiap indikator dipakai untuk menghitung skor berbobot berdasarkan catatan yang tersedia.</p></div></div>{data.indicators.length ? <div className="kpi-table-wrap"><table><thead><tr><th>Indikator</th><th>Satuan</th><th>Bobot</th><th>Arah</th><th className="no-print">Aksi</th></tr></thead><tbody>{data.indicators.map((x) => <tr key={x.id}><td>{x.name}</td><td>{x.unit}</td><td>{x.weight}%</td><td>{x.direction === "HIGH" ? "Lebih tinggi lebih baik" : "Lebih rendah lebih baik"}</td><td className="no-print"><button onClick={() => void editIndicator(x)}>Edit</button> <button className="text-danger" onClick={() => void removeIndicator(x.id)}>Hapus</button></td></tr>)}</tbody></table></div> : <p className="kpi-empty">Belum ada indikator KPI.</p>}</section>
    <section className="kpi-panel"><div className="kpi-section-heading"><div><h2>Evaluasi Kinerja Tim</h2><p>Skor dibatasi maksimal 150% agar pencapaian berlebih tidak mendominasi hasil.</p></div><strong>{period}</strong></div><div className="kpi-table-wrap"><table><thead><tr><th>Karyawan</th><th>Jabatan</th><th>Indikator tercatat</th><th>Skor KPI berbobot</th><th>Status</th></tr></thead><tbody>{employeeSummary.map(({ employee, count, score: value }) => <tr key={employee.id}><td>{employee.name}</td><td>{employee.role}</td><td>{count}</td><td><strong>{count ? fmt(value) + "%" : "—"}</strong></td><td><span className={"kpi-status " + (!count ? "none" : value >= 100 ? "good" : value >= 80 ? "mid" : "low")}>{!count ? "Belum dievaluasi" : value >= 100 ? "Target tercapai" : value >= 80 ? "Perlu peningkatan" : "Perlu perhatian"}</span></td></tr>)}</tbody></table></div></section>
    <section className="kpi-panel"><div className="kpi-section-heading"><div><h2>Rincian Realisasi KPI</h2><p>Catatan periode {period}. Gunakan tombol ubah untuk koreksi target atau realisasi.</p></div></div>{currentEntries.length ? <div className="kpi-table-wrap"><table><thead><tr><th>Karyawan</th><th>Indikator</th><th>Target</th><th>Realisasi</th><th>Skor</th><th className="no-print">Aksi</th></tr></thead><tbody>{currentEntries.map((entry) => { const emp = data.employees.find((x) => x.id === entry.employeeId); const ind = data.indicators.find((x) => x.id === entry.indicatorId); return <tr key={entry.id}><td>{emp?.name || "Karyawan dihapus"}</td><td>{ind?.name || "Indikator dihapus"}{entry.note && <small className="kpi-note">{entry.note}</small>}</td><td>{fmt(entry.target)} {ind?.unit}</td><td>{fmt(entry.actual)} {ind?.unit}</td><td>{fmt(score(entry, ind))}%</td><td className="no-print"><button onClick={() => edit(entry)}>Ubah</button> <button className="text-danger" onClick={() => void persist({ ...data, entries: data.entries.filter((x) => x.id !== entry.id) })}>Hapus</button></td></tr>; })}</tbody></table></div> : <p className="kpi-empty">Belum ada realisasi KPI untuk periode ini.</p>}</section>
    <footer className="kpi-footnote">Panduan: skor indikator = realisasi ÷ target × 100% untuk indikator yang semakin tinggi semakin baik. Untuk indikator yang semakin rendah semakin baik, skor dihitung dari target ÷ realisasi. Skor tiap indikator dibatasi maksimal 150%. Skor tim merupakan rata-rata berbobot dari indikator yang sudah dicatat untuk karyawan pada periode tersebut. Sesuaikan indikator dan bobot dengan kebutuhan bisnis; evaluasi ini adalah alat bantu manajemen, bukan keputusan otomatis terkait hubungan kerja.</footer>
    <div className="kpi-print-only"><h1>Laporan KPI & Evaluasi Kinerja</h1><p>Periode: {period}</p><p>Nama Usaha: ____________________</p></div>
    <div className="kpi-saving" aria-live="polite">{saving ? "Menyimpan perubahan..." : ""}</div>
  </main>;
}
