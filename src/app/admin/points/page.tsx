"use client";
import "./points.css";
import {useEffect,useState} from "react";

type Data={
 settings:{monthlyFreePoints:number;pointsPerAnalysis:number;isEnabled:boolean;headerEnabled:boolean;purchaseEnabled:boolean;qrisImageUrl:string|null;aiConfigured?:boolean;model?:string};
 packages:{id:string;name:string;points:number;price:number;isActive:boolean}[];
 
};
const money=(n:number)=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(n);
export default function AdminPointsPage(){
 const [data,setData]=useState<Data|null>(null);
 const [monthly,setMonthly]=useState(50),[cost,setCost]=useState(10),[model,setModel]=useState("gemini-3.8-flash"),[serviceEnabled,setServiceEnabled]=useState(true),[headerEnabled,setHeaderEnabled]=useState(true),[purchaseEnabled,setPurchaseEnabled]=useState(true),[qris,setQris]=useState("");
 const [msg,setMsg]=useState(""),[error,setError]=useState(false),[busy,setBusy]=useState(false);
 const [packName,setPackName]=useState(""),[packPoints,setPackPoints]=useState(100),[packPrice,setPackPrice]=useState(10000);
 const [grantUser,setGrantUser]=useState(""),[grantPoints,setGrantPoints]=useState(10);
 async function load(){
  const r=await fetch("/api/admin/points",{cache:"no-store"});const j=await r.json();
  if(!r.ok)throw new Error(j.message||"Data gagal dimuat.");
  setData(j.data);setMonthly(j.data.settings.monthlyFreePoints);setCost(j.data.settings.pointsPerAnalysis);setModel(j.data.settings.model||"gemini-3.8-flash");setServiceEnabled(j.data.settings.isEnabled!==false);setHeaderEnabled(j.data.settings.headerEnabled!==false);
  setPurchaseEnabled(j.data.settings.purchaseEnabled);setQris(j.data.settings.qrisImageUrl||"");
 }
 useEffect(()=>{void load().catch(e=>{setError(true);setMsg(e.message);});},[]);
 async function request(url:string,method:string,body:Record<string,unknown>){
  setBusy(true);setError(false);setMsg("");
  try{const r=await fetch(url,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw new Error(j.message||"Permintaan gagal.");setMsg(j.message||"Perubahan berhasil disimpan.");await load();}
  catch(e){setError(true);setMsg(e instanceof Error?e.message:"Terjadi kesalahan.");}
  finally{setBusy(false);}
 }
 return <main className="admin-points-page">
  <header className="admin-points-heading"><div><span className="admin-points-eyebrow">PENGELOLAAN FITUR AI</span><h1>AI IDEBISNIS GENERATOR</h1><p>Kelola status layanan analisis, tampilan tombol header, sistem poin, paket pembelian, dan verifikasi pembayaran AI IdeBisnis Generator dari satu halaman.</p></div><span className="admin-points-version">IdeBisnisPro AI</span></header>
  {data&&<section className={data.settings.aiConfigured?"admin-ai-status is-ready":"admin-ai-status is-warning"}><span className="admin-ai-status-dot"/><div><strong>{data.settings.aiConfigured?"Penyedia AI tersedia":"Penyedia AI belum dikonfigurasi"}</strong><p>{data.settings.aiConfigured ? `Penyedia AI aktif atau kunci Gemini legacy tersedia. Model Gemini cadangan: ${data.settings.model || "gemini-3.8-flash"}. Generator dapat digunakan jika diaktifkan.` : "Tambahkan penyedia AI melalui menu Penyedia AI, atau GEMINI_API_KEY di environment server sebagai konfigurasi kompatibilitas lama."}</p></div></section>}
  {msg&&<div className={error?"admin-points-alert is-error":"admin-points-alert is-success"} role="status">{msg}</div>}
  <section className="admin-points-section"><div className="admin-points-section-heading"><div><span className="admin-points-kicker">01 / STATUS & KONFIGURASI</span><h2>Pengaturan AI IdeBisnis Generator</h2><p>Atur akses layanan analisis, tampilan header, kuota gratis, dan biaya penggunaan.</p></div></div>
   <div className="admin-points-card admin-points-settings">
    <label>Kuota gratis bulanan <span>Poin per anggota</span><input type="number" min="0" max="10000" value={monthly} onChange={e=>setMonthly(Number(e.target.value))}/></label>
    <label>Biaya setiap analisis <span>Poin yang dipotong per proses</span><input type="number" min="1" max="10000" value={cost} onChange={e=>setCost(Number(e.target.value))}/></label>
    <label>Model Gemini legacy <span>Dipakai sebagai fallback Gemini dari .env jika belum ada konfigurasi Gemini khusus di menu Penyedia AI</span><input value={model} onChange={e=>setModel(e.target.value)} placeholder="gemini-3.8-flash" maxLength={80}/><small>Konfigurasi kompatibilitas lama. Atur penyedia utama dan cadangan pada menu Penyedia AI.</small></label>
    <label className="admin-points-url">URL gambar QRIS <span>Gunakan URL gambar yang dapat diakses publik</span><input value={qris} onChange={e=>setQris(e.target.value)} placeholder="https://domain.com/qris.png"/></label>
    <div className="admin-points-switches"><label className="admin-points-switch"><input type="checkbox" checked={serviceEnabled} onChange={e=>setServiceEnabled(e.target.checked)}/><span><b>Layanan analisis AI Ide Generator aktif</b><small>Jika dinonaktifkan, anggota tidak dapat menjalankan analisis.</small></span></label><label className="admin-points-switch"><input type="checkbox" checked={headerEnabled} onChange={e=>setHeaderEnabled(e.target.checked)}/><span><b>Tampilkan AI Ide Generator di header</b><small>Jika dinonaktifkan, tombol AI Ide Generator disembunyikan dari header frontend.</small></span></label><label className="admin-points-switch"><input type="checkbox" checked={purchaseEnabled} onChange={e=>setPurchaseEnabled(e.target.checked)}/><span><b>Pembelian poin aktif</b><small>Anggota dapat membuat pesanan poin.</small></span></label></div>
    <div className="admin-points-actions"><button className="admin-btn admin-btn-primary" disabled={busy} onClick={()=>void request("/api/admin/points","PUT",{monthlyFreePoints:monthly,pointsPerAnalysis:cost,model,isEnabled:serviceEnabled,headerEnabled,purchaseEnabled,qrisImageUrl:qris})}>{busy?"Menyimpan…":"Simpan pengaturan"}</button></div>
   </div>
  </section>
  <section className="admin-points-section"><div className="admin-points-section-heading"><div><span className="admin-points-kicker">02 / PAKET & SALDO</span><h2>Paket dan pemberian poin</h2><p>Kelola pilihan pembelian anggota atau berikan poin secara manual.</p></div></div>
   <div className="admin-points-two-col">
    <div className="admin-points-card"><h3>Buat paket poin</h3><p className="admin-points-help">Paket akan tampil pada halaman Generator Ide AI.</p><div className="admin-form-grid"><label>Nama paket<input value={packName} onChange={e=>setPackName(e.target.value)} placeholder="Contoh: Paket Hemat"/></label><label>Jumlah poin<input type="number" min="1" value={packPoints} onChange={e=>setPackPoints(Number(e.target.value))}/></label><label>Harga (Rp)<input type="number" min="1" value={packPrice} onChange={e=>setPackPrice(Number(e.target.value))}/></label></div><button className="admin-btn admin-btn-primary" disabled={busy||!packName.trim()} onClick={()=>void request("/api/admin/points","POST",{action:"CREATE_PACKAGE",name:packName,points:packPoints,price:packPrice})}>Tambah paket</button>
     <div className="admin-package-list">{data?.packages.length?data.packages.map(p=><div className="admin-package-row" key={p.id}><div><strong>{p.name}</strong><small>{p.points.toLocaleString("id-ID")} poin · {money(p.price)}</small></div><span className={p.isActive?"admin-pill is-active":"admin-pill"}>{p.isActive?"Aktif":"Nonaktif"}</span></div>):<p className="admin-points-empty">Belum ada paket. Buat paket pertama menggunakan formulir di atas.</p>}</div>
    </div>
    <div className="admin-points-card"><h3>Pemberian poin manual</h3><p className="admin-points-help">Poin masuk ke saldo pembelian dan tidak kedaluwarsa.</p><label>ID anggota (User ID)<input value={grantUser} onChange={e=>setGrantUser(e.target.value)} placeholder="Tempel ID anggota"/></label><label>Jumlah poin<input type="number" min="1" value={grantPoints} onChange={e=>setGrantPoints(Number(e.target.value))}/></label><button className="admin-btn admin-btn-primary" disabled={busy||!grantUser.trim()} onClick={()=>void request("/api/admin/points","POST",{userId:grantUser,points:grantPoints,description:"Pemberian poin manual oleh Admin"})}>Tambahkan poin</button></div>
   </div>
  </section>
 </main>;
}
