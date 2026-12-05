"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "../business-tool-page.css";
import "./valuasi-dcf.css";

type A={years:5;revenue:number;growth:number;ebitdaMargin:number;daPercent:number;tax:number;capexPercent:number;nwcPercent:number;wacc:number;terminalGrowth:number;cash:number;debt:number;shares:number;ebitdaLow:number;ebitdaBase:number;ebitdaHigh:number;revenueLow:number;revenueBase:number;revenueHigh:number};
type Year={year:number;revenue:number;ebitda:number;da:number;ebit:number;tax:number;nopat:number;capex:number;changeNwc:number;fcf:number;discountFactor:number;pvFcf:number};
type Result={years:Year[];terminalValue:number;pvTerminal:number;dcfEnterprise:number;dcfEquity:number;ebitdaValues:{low:number;base:number;high:number};revenueValues:{low:number;base:number;high:number};netDebt:number};
type Doc={id:string;title:string;inputData:{assumptions?:A};resultData:{result?:Result};createdAt:string;updatedAt:string};
const defaults:A={years:5,revenue:50000000000,growth:15,ebitdaMargin:18,daPercent:4,tax:22,capexPercent:6,nwcPercent:3,wacc:14,terminalGrowth:4,cash:5000000000,debt:10000000000,shares:100000000,ebitdaLow:5,ebitdaBase:7,ebitdaHigh:9,revenueLow:1,revenueBase:1.5,revenueHigh:2};
const money=(n:number)=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number.isFinite(n)?n:0);
const fmtDate=(s:string)=>new Date(s).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
function calculate(a:A):Result{
 const years:Year[]=[];let previousRevenue=a.revenue;
 for(let i=1;i<=a.years;i++){
  const revenue=a.revenue*Math.pow(1+a.growth/100,i),ebitda=revenue*a.ebitdaMargin/100,da=revenue*a.daPercent/100,ebit=ebitda-da,tax=Math.max(0,ebit)*a.tax/100,nopat=ebit-tax,capex=revenue*a.capexPercent/100,changeNwc=(revenue-previousRevenue)*a.nwcPercent/100,fcf=nopat+da-capex-changeNwc,discountFactor=1/Math.pow(1+a.wacc/100,i);
  years.push({year:i,revenue,ebitda,da,ebit,tax,nopat,capex,changeNwc,fcf,discountFactor,pvFcf:fcf*discountFactor});previousRevenue=revenue;
 }
 const last=years[years.length-1],terminalValue=a.wacc>a.terminalGrowth?last.fcf*(1+a.terminalGrowth/100)/(a.wacc/100-a.terminalGrowth/100):0,pvTerminal=terminalValue*last.discountFactor,dcfEnterprise=years.reduce((s,y)=>s+y.pvFcf,0)+pvTerminal,netDebt=a.debt-a.cash,dcfEquity=dcfEnterprise-netDebt;
 const multiple=(v:number,m:number)=>v*m;
 return {years,terminalValue,pvTerminal,dcfEnterprise,dcfEquity,ebitdaValues:{low:multiple(a.revenue*a.ebitdaMargin/100,a.ebitdaLow),base:multiple(a.revenue*a.ebitdaMargin/100,a.ebitdaBase),high:multiple(a.revenue*a.ebitdaMargin/100,a.ebitdaHigh)},revenueValues:{low:multiple(a.revenue,a.revenueLow),base:multiple(a.revenue,a.revenueBase),high:multiple(a.revenue,a.revenueHigh)},netDebt};
}
export default function ValuasiDcfPage(){
 const[access,setAccess]=useState("checking"),[loading,setLoading]=useState(true),[docs,setDocs]=useState<Doc[]>([]);
 const[a,setA]=useState<A>(defaults),[title,setTitle]=useState("Valuasi Perusahaan"),[docId,setDocId]=useState("");
 const[search,setSearch]=useState(""),[saving,setSaving]=useState(false),[deleting,setDeleting]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const result=useMemo(()=>calculate(a),[a]);
 const load=useCallback(async()=>{setLoading(true);try{const r=await fetch("/api/member/tools-bisnis/valuasi-dcf",{cache:"no-store",credentials:"same-origin"}),p=await r.json();if(r.status===401){setAccess("login");return}if(r.status===403){setAccess("denied");return}if(!r.ok||!p.success)throw new Error(p.message||"Gagal memuat valuasi.");setAccess("allowed");setDocs(p.data||[])}catch(e){setError(e instanceof Error?e.message:"Gagal memuat data.");setAccess("denied")}finally{setLoading(false)}},[]);
 useEffect(()=>{void load()},[load]);
 function set<K extends keyof A>(key:K,value:A[K]){setA(old=>({...old,[key]:value}))}
 function fresh(){setDocId("");setTitle("Valuasi Perusahaan Baru");setA(defaults);setError("");setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
 function open(d:Doc){setDocId(d.id);setTitle(d.title);setA({...defaults,...d.inputData?.assumptions});setNotice("Skenario dibuka untuk diperbarui.");setError("");window.scrollTo({top:0,behavior:"smooth"})}
 async function save(e:FormEvent){e.preventDefault();setSaving(true);setError("");setNotice("");try{const r=await fetch("/api/member/tools-bisnis/valuasi-dcf",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:docId||undefined,title,assumptions:a,result})}),p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menyimpan.");const d=p.data as Doc;setDocId(d.id);setDocs(old=>[d,...old.filter(x=>x.id!==d.id)].sort((x,y)=>new Date(y.updatedAt).getTime()-new Date(x.updatedAt).getTime()));setNotice(p.message||"Valuasi tersimpan.")}catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan.")}finally{setSaving(false)}}
 async function remove(id:string){if(!window.confirm("Hapus skenario valuasi ini?"))return;setDeleting(id);try{const r=await fetch("/api/member/tools-bisnis/valuasi-dcf",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})}),p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menghapus.");setDocs(old=>old.filter(x=>x.id!==id));if(docId===id)fresh();setNotice("Skenario dihapus.")}catch(e){setError(e instanceof Error?e.message:"Gagal menghapus.")}finally{setDeleting("")}}
 const visible=docs.filter(d=>d.title.toLowerCase().includes(search.toLowerCase()));
 const field=(label:string,key:keyof A,suffix:string,min=0,max=100,step=1)=> <label className="vd-field"><span>{label}</span><div><input type="number" min={min} max={max} step={step} value={a[key] as number} onChange={e=>set(key,Number(e.target.value) as never)}/><small>{suffix}</small></div></label>;
 if(loading||access==="checking")return <main className="min-h-screen p-8 text-center">Memeriksa login dan hak akses...</main>;
 if(access!=="allowed")return <main className="min-h-screen grid place-items-center p-5"><section className="vd-card vd-gate"><h1>{access==="login"?"Silakan Login":"Tool Masih Terkunci"}</h1><p>{access==="login"?"Login ke akun anggota yang memiliki hak akses Kalkulator Valuasi Perusahaan.":"Akun Anda belum memiliki hak akses tool ini. Silakan hubungi Admin."}</p><Link href="/">Kembali ke IdeBisnisPro</Link></section></main>;
 return <main className="business-tool-page vd-page"><div className="vd-wrap">
 <header className="vd-hero no-print"><Link href="/">← Kembali ke IdeBisnisPro</Link><span>IDEBISNISPRO · CORPORATE TO IPO</span><h1>Kalkulator Valuasi Perusahaan</h1><p>Estimasi nilai perusahaan dengan metode Discounted Cash Flow (DCF) dan multiples pembanding.</p><div className="vd-pills"><b>Proyeksi 5 tahun</b><b>DCF + 2 metode multiples</b><b>Tanpa poin AI</b></div></header>
 <div className="vd-note no-print"><b>Catatan penting:</b> Hasil merupakan simulasi indikatif, bukan appraisal, penawaran investasi, atau rekomendasi transaksi. Nilai sangat sensitif terhadap asumsi pertumbuhan, margin, WACC, terminal growth, serta kelipatan pembanding. Gunakan data keuangan yang telah dinormalisasi dan minta penelaahan penilai/penasihat profesional. Multiple yang dimasukkan harus berasal dari perusahaan pembanding yang relevan.</div>
 {error&&<div className="vd-alert vd-error">{error}</div>}{notice&&<div className="vd-alert">{notice}</div>}
 <form onSubmit={save}>
 <section className="vd-card no-print"><div className="vd-head"><div><small>IDENTITAS VALUASI</small><h2>Nama skenario</h2></div><button type="button" className="vd-light" onClick={fresh}>Skenario Baru</button></div><label className="vd-field vd-wide"><span>Nama perusahaan / skenario</span><input value={title} maxLength={140} onChange={e=>setTitle(e.target.value)} required/></label></section>
 <section className="vd-card no-print"><div className="vd-head"><div><small>LANGKAH 1</small><h2>Data keuangan dasar</h2><p>Masukkan pendapatan tahunan terakhir dan komponen neraca yang relevan.</p></div></div><div className="vd-grid">
 {field("Pendapatan tahunan terakhir","revenue","Rp",0,1e15,1000000)}
 {field("Pertumbuhan pendapatan tahunan","growth","%",-50,200,.5)}
 {field("Margin EBITDA","ebitdaMargin","%",-100,100,.5)}
 {field("Depresiasi & amortisasi / pendapatan","daPercent","%",0,100,.5)}
 {field("Tarif pajak efektif (asumsi)","tax","%",0,100,.5)}
 {field("Belanja modal / pendapatan","capexPercent","%",0,100,.5)}
 {field("Modal kerja tambahan / kenaikan pendapatan","nwcPercent","%",0,100,.5)}
 {field("Kas dan setara kas","cash","Rp",0,1e15,1000000)}
 {field("Total utang berbunga","debt","Rp",0,1e15,1000000)}
 {field("Jumlah saham beredar (opsional)","shares","lembar",0,1e15,1)}
 </div></section>
 <section className="vd-card no-print"><div className="vd-head"><div><small>LANGKAH 2</small><h2>Asumsi DCF</h2><p>Pastikan WACC lebih besar daripada pertumbuhan terminal.</p></div></div><div className="vd-grid">
 {field("WACC / tingkat diskonto","wacc","%",.1,100,.1)}
 {field("Pertumbuhan terminal","terminalGrowth","%",0,20,.1)}
 </div>{a.wacc<=a.terminalGrowth&&<p className="vd-invalid">WACC harus lebih besar dari terminal growth agar rumus nilai terminal valid.</p>}</section>
 <section className="vd-card no-print"><div className="vd-head"><div><small>LANGKAH 3</small><h2>Kelipatan perusahaan pembanding</h2><p>Isi rentang konservatif, dasar, dan optimistis berdasarkan riset pembanding. Multiple diterapkan pada pendapatan dan EBITDA tahunan terakhir.</p></div></div><div className="vd-grid">
 {field("EV / EBITDA – konservatif","ebitdaLow","x",0,100,.1)}
 {field("EV / EBITDA – dasar","ebitdaBase","x",0,100,.1)}
 {field("EV / EBITDA – optimistis","ebitdaHigh","x",0,100,.1)}
 {field("EV / Revenue – konservatif","revenueLow","x",0,100,.1)}
 {field("EV / Revenue – dasar","revenueBase","x",0,100,.1)}
 {field("EV / Revenue – optimistis","revenueHigh","x",0,100,.1)}
 </div></section>
 <section className="vd-card"><div className="vd-head"><div><small>HASIL PERHITUNGAN</small><h2>Estimasi nilai perusahaan</h2></div><button type="button" className="vd-light no-print" onClick={()=>window.print()}>Cetak / Simpan PDF</button></div>
 <div className="vd-summary"><article><span>DCF · Nilai ekuitas</span><strong>{money(result.dcfEquity)}</strong></article><article><span>EV / EBITDA · Dasar</span><strong>{money(result.ebitdaValues.base-result.netDebt)}</strong></article><article><span>EV / Revenue · Dasar</span><strong>{money(result.revenueValues.base-result.netDebt)}</strong></article></div>
 <h3 className="vd-subtitle">Rentang nilai indikatif</h3><div className="vd-table-wrap"><table className="vd-table"><thead><tr><th>Metode</th><th>Konservatif</th><th>Dasar</th><th>Optimistis</th></tr></thead><tbody><tr><td>DCF · Ekuitas</td><td>{money(result.dcfEquity)}</td><td>—</td><td>—</td></tr><tr><td>EV / EBITDA · Ekuitas</td>{[result.ebitdaValues.low,result.ebitdaValues.base,result.ebitdaValues.high].map((v,i)=><td key={i}>{money(v-result.netDebt)}</td>)}</tr><tr><td>EV / Revenue · Ekuitas</td>{[result.revenueValues.low,result.revenueValues.base,result.revenueValues.high].map((v,i)=><td key={i}>{money(v-result.netDebt)}</td>)}</tr></tbody></table></div>
 {a.shares>0&&<p className="vd-help">Indikasi nilai per saham (DCF): <b>{money(result.dcfEquity/a.shares)}</b> · Jumlah saham: {new Intl.NumberFormat("id-ID").format(a.shares)} lembar.</p>}
 <h3 className="vd-subtitle">Detail proyeksi DCF 5 tahun</h3><div className="vd-table-wrap"><table className="vd-table vd-years"><thead><tr><th>Komponen</th>{result.years.map(y=><th key={y.year}>Tahun {y.year}</th>)}</tr></thead><tbody>{(["revenue","ebitda","da","ebit","tax","nopat","capex","changeNwc","fcf","pvFcf"] as const).map(k=><tr key={k}><td>{{revenue:"Pendapatan",ebitda:"EBITDA",da:"Depresiasi & amortisasi",ebit:"EBIT",tax:"Pajak asumsi",nopat:"NOPAT",capex:"Belanja modal",changeNwc:"Tambahan modal kerja",fcf:"Free cash flow",pvFcf:"Nilai kini FCF"}[k]}</td>{result.years.map(y=><td key={y.year}>{money(y[k])}</td>)}</tr>)}</tbody></table></div>
 <div className="vd-bridge"><div><span>Nilai kini FCF proyeksi</span><b>{money(result.years.reduce((s,y)=>s+y.pvFcf,0))}</b></div><div><span>Nilai kini terminal value</span><b>{money(result.pvTerminal)}</b></div><div><span>Enterprise value (DCF)</span><b>{money(result.dcfEnterprise)}</b></div><div><span>Utang bersih (utang − kas)</span><b>{money(result.netDebt)}</b></div><div className="vd-total"><span>Nilai ekuitas (DCF)</span><b>{money(result.dcfEquity)}</b></div></div>
 <p className="vd-help">Rumus ringkas: FCF = EBIT setelah pajak + D&amp;A − belanja modal − tambahan modal kerja. Nilai terminal memakai model pertumbuhan Gordon. Multiples menghasilkan enterprise value, lalu dikurangi utang bersih untuk estimasi ekuitas.</p>
 <div className="vd-actions no-print"><button type="submit" disabled={saving||!title.trim()||a.wacc<=a.terminalGrowth}>{saving?"Menyimpan...":docId?"Simpan Perubahan":"Simpan Valuasi"}</button></div>
 </section></form>
 <section className="vd-card no-print"><div className="vd-head"><div><small>ARSIP PRIBADI</small><h2>Valuasi tersimpan</h2><p>Riwayat hanya dapat diakses oleh akun anggota yang menyimpannya.</p></div></div><input className="vd-search" placeholder="Cari skenario..." value={search} onChange={e=>setSearch(e.target.value)}/>{visible.length?visible.map(d=><article className="vd-doc" key={d.id}><div><b>{d.title}</b><span>Diperbarui {fmtDate(d.updatedAt)}</span></div><button type="button" className="vd-light" onClick={()=>open(d)}>Buka / Ubah</button><button type="button" className="vd-danger" disabled={deleting===d.id} onClick={()=>void remove(d.id)}>{deleting===d.id?"Menghapus...":"Hapus"}</button></article>):<p className="vd-help">Belum ada valuasi tersimpan.</p>}</section>
 <footer className="vd-footer no-print">Simulasi ini tidak menggantikan penilaian independen. Jangan menggunakan satu angka valuasi sebagai satu-satunya dasar keputusan investasi.</footer>
 </div></main>
}
