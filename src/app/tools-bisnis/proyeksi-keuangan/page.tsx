"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "../business-tool-page.css";
import "./proyeksi-keuangan.css";

type Assumptions={years:3|5;monthlyRevenue:number;growth:number;cogs:number;monthlyOpex:number;opexGrowth:number;tax:number;initialInvestment:number;cashStart:number};
type Projection={year:number;revenue:number;cogs:number;grossProfit:number;opex:number;ebitda:number;tax:number;netProfit:number;cashFlow:number;endingCash:number;breakEvenRevenue:number};
type Doc={id:string;title:string;inputData:{assumptions?:Assumptions};resultData:{projections?:Projection[]};createdAt:string;updatedAt:string};
const defaults:Assumptions={years:5,monthlyRevenue:50000000,growth:15,cogs:45,monthlyOpex:20000000,opexGrowth:5,tax:22,initialInvestment:100000000,cashStart:100000000};
const money=(n:number)=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number.isFinite(n)?n:0);
function calculate(a:Assumptions):Projection[]{let cash=a.cashStart;const rows:Projection[]=[];for(let i=0;i<a.years;i++){const revenue=a.monthlyRevenue*12*Math.pow(1+a.growth/100,i);const cogs=revenue*a.cogs/100;const grossProfit=revenue-cogs;const opex=a.monthlyOpex*12*Math.pow(1+a.opexGrowth/100,i);const ebitda=grossProfit-opex;const tax=Math.max(0,ebitda)*a.tax/100;const netProfit=ebitda-tax;const capex=i===0?a.initialInvestment:0;const cashFlow=netProfit-capex;cash+=cashFlow;const breakEvenRevenue=opex/(1-a.cogs/100);rows.push({year:i+1,revenue,cogs,grossProfit,opex,ebitda,tax,netProfit,cashFlow,endingCash:cash,breakEvenRevenue})}return rows}
const fmtDate=(s:string)=>new Date(s).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
export default function ProyeksiKeuanganPage(){
 const [access,setAccess]=useState("checking"),[loading,setLoading]=useState(true),[docs,setDocs]=useState<Doc[]>([]);
 const [a,setA]=useState<Assumptions>(defaults),[title,setTitle]=useState("Proyeksi Keuangan Usaha"),[docId,setDocId]=useState("");
 const [search,setSearch]=useState(""),[saving,setSaving]=useState(false),[deleting,setDeleting]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const rows=useMemo(()=>calculate(a),[a]);
 const load=useCallback(async()=>{setLoading(true);try{const r=await fetch("/api/member/tools-bisnis/proyeksi-keuangan",{cache:"no-store",credentials:"same-origin"});const p=await r.json();if(r.status===401){setAccess("login");return}if(r.status===403){setAccess("denied");return}if(!r.ok||!p.success)throw new Error(p.message||"Gagal memuat proyeksi.");setAccess("allowed");setDocs(p.data||[])}catch(e){setError(e instanceof Error?e.message:"Gagal memuat data.");setAccess("denied")}finally{setLoading(false)}},[]);
 useEffect(()=>{void load()},[load]);
 function set<K extends keyof Assumptions>(key:K,value:Assumptions[K]){setA(old=>({...old,[key]:value}))}
 function open(d:Doc){setDocId(d.id);setTitle(d.title);setA({...defaults,...d.inputData?.assumptions});setNotice("Skenario dibuka untuk diedit.");setError("");window.scrollTo({top:0,behavior:"smooth"})}
 function fresh(){setDocId("");setTitle("Proyeksi Keuangan Baru");setA(defaults);setError("");setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
 async function save(e:FormEvent){e.preventDefault();setSaving(true);setError("");setNotice("");try{const r=await fetch("/api/member/tools-bisnis/proyeksi-keuangan",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:docId||undefined,title,assumptions:a,projections:rows})});const p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menyimpan.");const d=p.data as Doc;setDocId(d.id);setDocs(old=>[d,...old.filter(x=>x.id!==d.id)].sort((x,y)=>new Date(y.updatedAt).getTime()-new Date(x.updatedAt).getTime()));setNotice(p.message||"Skenario tersimpan.")}catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan.")}finally{setSaving(false)}}
 async function remove(id:string){if(!window.confirm("Hapus skenario proyeksi ini?"))return;setDeleting(id);try{const r=await fetch("/api/member/tools-bisnis/proyeksi-keuangan",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menghapus.");setDocs(old=>old.filter(x=>x.id!==id));if(docId===id)fresh();setNotice("Skenario dihapus.")}catch(e){setError(e instanceof Error?e.message:"Gagal menghapus.")}finally{setDeleting("")}}
 const visible=docs.filter(d=>d.title.toLowerCase().includes(search.toLowerCase()));
 const field=(label:string,key:keyof Assumptions,suffix:string,step=1)=> <label className="pf-field"><span>{label}</span><div><input type="number" min="0" max={key === "cogs" ? 99.99 : key === "tax" ? 100 : undefined} step={step} value={a[key] as number} onChange={e=>set(key,Number(e.target.value) as never)}/><small>{suffix}</small></div></label>;
 if(loading||access==="checking")return <main className="min-h-screen p-8 text-center">Memeriksa login dan hak akses...</main>;
 if(access!=="allowed")return <main className="min-h-screen grid place-items-center p-5"><section className="pf-card pf-gate"><h1>{access==="login"?"Silakan Login":"Tool Masih Terkunci"}</h1><p>{access==="login"?"Login ke akun anggota yang memiliki hak akses Kalkulator Proyeksi Keuangan.":"Akun Anda belum memiliki hak akses tool ini. Silakan hubungi Admin."}</p><Link href="/">Kembali ke IdeBisnisPro</Link></section></main>;
 return <main className="business-tool-page pf-page"><div className="pf-wrap">
 <header className="pf-hero no-print"><Link href="/">← Kembali ke IdeBisnisPro</Link><span>IDEBISNISPRO · EKSPANSI USAHA</span><h1>Kalkulator Proyeksi Keuangan 3–5 Tahun</h1><p>Bangun skenario keuangan berdasarkan asumsi pendapatan, biaya, pertumbuhan, dan investasi awal.</p><div className="pf-pills"><b>{a.years} tahun proyeksi</b><b>{docs.length} skenario tersimpan</b><b>Tanpa poin AI</b></div></header>
 <div className="pf-note no-print"><b>Penting:</b> Ini alat simulasi, bukan prediksi atau jaminan hasil. Masukkan data aktual, sesuaikan asumsi dengan kondisi usaha, dan tinjau pajak, depresiasi, modal kerja, serta kebutuhan pendanaan bersama akuntan. Model sederhana ini menghitung laba operasional setelah pajak asumsi dan arus kas setelah investasi awal; belum memasukkan utang, piutang, persediaan, dan belanja modal lanjutan.</div>
 {error&&<div className="pf-alert pf-error">{error}</div>}{notice&&<div className="pf-alert">{notice}</div>}
 <form onSubmit={save}>
 <section className="pf-card no-print"><div className="pf-section-head"><div><small>LANGKAH 1</small><h2>Identitas & periode proyeksi</h2></div><button type="button" className="pf-light" onClick={fresh}>Reset skenario</button></div>
 <label className="pf-field pf-wide"><span>Nama skenario</span><input value={title} maxLength={140} onChange={e=>setTitle(e.target.value)} required/></label>
 <label className="pf-field"><span>Periode</span><select value={a.years} onChange={e=>set("years",Number(e.target.value) as 3|5)}><option value={3}>3 tahun</option><option value={5}>5 tahun</option></select></label></section>
 <section className="pf-card no-print"><div className="pf-section-head"><div><small>LANGKAH 2</small><h2>Asumsi dasar bisnis</h2><p>Gunakan angka bulanan rata-rata saat ini.</p></div></div><div className="pf-grid">
 {field("Pendapatan per bulan saat ini","monthlyRevenue","Rp")}
 {field("Pertumbuhan pendapatan per tahun","growth","%")}
 {field("HPP / biaya langsung dari pendapatan","cogs","%")}
 {field("Biaya operasional per bulan","monthlyOpex","Rp")}
 {field("Kenaikan biaya operasional per tahun","opexGrowth","%")}
 {field("Tarif pajak efektif (asumsi)","tax","%")}
 {field("Investasi awal (tahun pertama)","initialInvestment","Rp")}
 {field("Kas awal tersedia","cashStart","Rp")}
 </div><p className="pf-help">Persentase HPP dan pajak adalah asumsi simulasi. Sesuaikan dengan jenis usaha dan ketentuan yang berlaku.</p></section>
 <section className="pf-card"><div className="pf-section-head"><div><small>HASIL SIMULASI</small><h2>Ringkasan proyeksi</h2></div><button type="button" className="pf-light no-print" onClick={()=>window.print()}>Cetak / Simpan PDF</button></div>
 <div className="pf-summary"><article><span>Pendapatan tahun {a.years}</span><strong>{money(rows[rows.length-1]?.revenue||0)}</strong></article><article><span>Laba bersih tahun {a.years}</span><strong>{money(rows[rows.length-1]?.netProfit||0)}</strong></article><article><span>Kas akhir tahun {a.years}</span><strong>{money(rows[rows.length-1]?.endingCash||0)}</strong></article></div>
 <div className="pf-chart"><h3>Perkembangan pendapatan & laba</h3>{rows.map(r=><div className="pf-bar-row" key={r.year}><b>Tahun {r.year}</b><div><span style={{width:(Math.max(0,r.revenue)/Math.max(1,...rows.map(x=>x.revenue))*100)+"%"}}/><small>Pendapatan {money(r.revenue)}</small></div><div><span className="pf-profit-bar" style={{width:(Math.max(0,r.netProfit)/Math.max(1,...rows.map(x=>Math.max(0,x.revenue)))*100)+"%"}}/><small>Laba bersih {money(r.netProfit)}</small></div></div>)}</div>
 <div className="pf-table-wrap"><table className="pf-table"><thead><tr><th>Komponen</th>{rows.map(r=><th key={r.year}>Tahun {r.year}</th>)}</tr></thead><tbody>{(["revenue","cogs","grossProfit","opex","ebitda","tax","netProfit","cashFlow","endingCash","breakEvenRevenue"] as const).map(k=><tr key={k}><td>{{revenue:"Pendapatan",cogs:"HPP / biaya langsung",grossProfit:"Laba kotor",opex:"Biaya operasional",ebitda:"Laba operasional sebelum pajak",tax:"Pajak (asumsi)",netProfit:"Laba bersih simulasi",cashFlow:"Arus kas setelah investasi awal",endingCash:"Saldo kas akhir",breakEvenRevenue:"Pendapatan impas operasional"}[k]}</td>{rows.map(r=><td key={r.year}>{money(r[k])}</td>)}</tr>)}</tbody></table></div>
 <p className="pf-help">Pendapatan impas operasional = biaya operasional ÷ (1 − rasio HPP). Nilai negatif atau saldo kas negatif menunjukkan skenario perlu ditinjau.</p>
 <div className="pf-actions no-print"><button type="submit" disabled={saving||!title.trim()}>{saving?"Menyimpan...":docId?"Simpan Perubahan":"Simpan Skenario"}</button></div>
 </section></form>
 <section className="pf-card no-print"><div className="pf-section-head"><div><small>ARSIP PRIBADI</small><h2>Skenario tersimpan</h2><p>Hanya dapat diakses oleh akun anggota yang menyimpannya.</p></div></div><input className="pf-search" placeholder="Cari skenario..." value={search} onChange={e=>setSearch(e.target.value)}/>{visible.length?visible.map(d=><article className="pf-doc" key={d.id}><div><b>{d.title}</b><span>{d.inputData?.assumptions?.years||3} tahun · Diperbarui {fmtDate(d.updatedAt)}</span></div><button type="button" className="pf-light" onClick={()=>open(d)}>Buka / Ubah</button><button type="button" className="pf-danger" disabled={deleting===d.id} onClick={()=>void remove(d.id)}>{deleting===d.id?"Menghapus...":"Hapus"}</button></article>):<p className="pf-help">Belum ada skenario tersimpan.</p>}</section>
 <footer className="pf-footer no-print">Periksa kembali sumber data, asumsi pertumbuhan, margin, pajak, dan kebutuhan modal sebelum mengambil keputusan bisnis.</footer>
 </div></main>
}