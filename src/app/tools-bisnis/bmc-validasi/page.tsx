"use client";
import Image from "next/image";
import "./bmc-validasi.css";
import {useCallback,useEffect,useRef,useState} from "react";
type Wallet={freeBalance:number;purchasedBalance:number;freeExpiresAt:string|null};
type PointPackage={id:string;name:string;points:number;price:number};
type Analysis={id:string;title:string;resultData:Record<string,unknown>;updatedAt:string};
type AnalysisJob={id:string;status:string;currentStage:number;nextRunAt:string;lockedUntil:string|null;lastError:string|null;data?:Analysis|null};
type Tx={id:string;type:string;bucket:string;delta:number;description:string;createdAt:string};
type Purchase={id:string;packageName:string;points:number;amount:number;status:string;createdAt:string};
const money=(n:number)=>new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(n||0);
function ResultValue({value}:{value:unknown}){
 if(value===null||value===undefined)return <span className="ai-result-muted">Belum tersedia</span>;
 if(typeof value==="string"||typeof value==="number"||typeof value==="boolean")return <span>{String(value)}</span>;
 if(Array.isArray(value))return <ul className="ai-result-list">{value.map((item,i)=><li key={i}>{typeof item==="object"&&item!==null?<ResultValue value={item}/>:String(item)}</li>)}</ul>;
 if(typeof value==="object")return <div className="ai-result-object">{Object.entries(value as Record<string,unknown>).map(([k,v])=><div className="ai-result-subitem" key={k}><strong>{k.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</strong><ResultValue value={v}/></div>)}</div>;
 return <span>{String(value)}</span>;
}
export default function BmcAiPage(){
 const [title,setTitle]=useState(""),[description,setDescription]=useState("");
 const [wallet,setWallet]=useState<Wallet|null>(null),[cost,setCost]=useState(10),[packages,setPackages]=useState<PointPackage[]>([]);
 const [transactions,setTransactions]=useState<Tx[]>([]),[purchases,setPurchases]=useState<Purchase[]>([]);
 const [history,setHistory]=useState<Analysis[]>([]);
 const [historyPage,setHistoryPage]=useState(0),[deletingHistoryId,setDeletingHistoryId]=useState("");
 const [selected,setSelected]=useState<Analysis|null>(null),[loading,setLoading]=useState(false),[message,setMessage]=useState(""),[messageError,setMessageError]=useState(false);
 const [readerPage,setReaderPage]=useState(0),[readerZoom,setReaderZoom]=useState(100);
 const [job,setJob]=useState<AnalysisJob|null>(null);
 const jobId=job?.id;
 const jobStatus=job?.status;
 const jobCurrentStage=job?.currentStage;
 const jobLockedUntil=job?.lockedUntil;
 const [progress,setProgress]=useState(0),[showProgress,setShowProgress]=useState(false);
 const [buying,setBuying]=useState<string|null>(null),[pendingPurchaseId,setPendingPurchaseId]=useState("");
 const [paymentVerifying,setPaymentVerifying]=useState(false);
 const paymentCheckStarted=useRef(false);
 const [qrisImageUrl,setQrisImageUrl]=useState("https://oueeehmoihvdlijfhpdg.supabase.co/storage/v1/object/public/ptbsr-QR/ptbsr-qris.svg");
 const [manualPurchaseId,setManualPurchaseId]=useState("");
 const [manualProofFile,setManualProofFile]=useState<File|null>(null);
 const [manualProofUploading,setManualProofUploading]=useState(false);
 const load=useCallback(async()=>{
  const returnedParams=new URLSearchParams(window.location.search);
  const returnedPurchaseId=returnedParams.get("point_purchase_id");
  const returnedAsPaid=returnedParams.get("transaction_status")==="settlement"||returnedParams.get("transaction_status")==="capture"||returnedParams.get("status_code")==="200";
  const shouldStartPaymentCheck=Boolean(returnedPurchaseId&&!paymentCheckStarted.current);
  if(shouldStartPaymentCheck){
   // Aktifkan indikator sebelum request jaringan apa pun agar tidak tertunda oleh API wallet.
   paymentCheckStarted.current=true;
   setPaymentVerifying(true);
   setPendingPurchaseId(returnedPurchaseId ?? "");
  }
  const verificationStartedAt=Date.now();
  const r=await fetch("/api/member/points",{cache:"no-store"});const j=await r.json();
  if(r.ok&&j.success){setWallet(j.data.wallet);setCost(j.data.settings.pointsPerAnalysis);setPackages(j.data.packages);setTransactions(j.data.transactions||[]);setPurchases(j.data.purchases||[]);if(j.data.settings.qrisImageUrl)setQrisImageUrl(j.data.settings.qrisImageUrl);}
  if(shouldStartPaymentCheck&&returnedPurchaseId){
   void (async()=>{
    let paid=false;
    let latestStatus="PENDING";
    try{
     // Midtrans dapat membutuhkan waktu untuk mengirim konfirmasi QRIS.
     // Periksa ulang secara berkala agar saldo otomatis diperbarui tanpa pengguna refresh.
     for(let attempt=0;attempt<45;attempt++){
      const payment=await fetch("/api/member/points/"+encodeURIComponent(returnedPurchaseId)+"/payment",{cache:"no-store"});
      const paymentData=await payment.json();
      if(!payment.ok||!paymentData.success)throw new Error(paymentData.message||"Status pembayaran belum dapat dibaca.");
      latestStatus=paymentData.status||"PENDING";
      if(latestStatus==="PAID"){
       paid=true;
       setMessage("Pembayaran berhasil. "+paymentData.points+" poin telah ditambahkan ke saldo Anda.");
       setPendingPurchaseId("");
       setMessageError(false);
       const refreshed=await fetch("/api/member/points",{cache:"no-store"});
       const refreshedData=await refreshed.json();
       if(refreshed.ok&&refreshedData.success){
        setWallet(refreshedData.data.wallet);
        setTransactions(refreshedData.data.transactions||[]);
        setPurchases(refreshedData.data.purchases||[]);
       }
       break;
      }
      if(paymentData.rejectionReason){
       setMessage("Pembayaran memerlukan pemeriksaan Admin: "+paymentData.rejectionReason);
       setPendingPurchaseId("");
       break;
      }
      setMessage(returnedAsPaid?"Midtrans telah menyatakan pembayaran berhasil. Sistem sedang menyinkronkan status transaksi dan saldo poin Anda…":"Pembayaran QRIS sedang diverifikasi Midtrans. Mohon tunggu, saldo poin akan diperbarui otomatis setelah konfirmasi diterima.");
      setMessageError(false);
      if(attempt<44)await new Promise(resolve=>setTimeout(resolve,2000));
     }
     if(!paid&&latestStatus==="PENDING"){
      setMessage("Pembayaran masih menunggu konfirmasi Midtrans. Jangan membayar ulang. Silakan tunggu beberapa saat atau muat ulang halaman untuk memeriksa kembali.");
      if(returnedPurchaseId)setPendingPurchaseId(returnedPurchaseId);
      setMessageError(false);
     }
    }catch(error){
     setMessage(error instanceof Error?error.message:"Pengecekan pembayaran terputus. Muat ulang halaman untuk memeriksa status terbaru.");
     setPendingPurchaseId(returnedPurchaseId);
     setMessageError(true);
    }finally{
     // Pastikan indikator sempat terlihat walau API langsung mengembalikan PAID.
     const visibleFor=Date.now()-verificationStartedAt;
     if(visibleFor<1200)await new Promise(resolve=>setTimeout(resolve,1200-visibleFor));
     setPaymentVerifying(false);
    }
   })();
  }
  const h=await fetch("/api/member/tools-bisnis/bmc-validasi",{cache:"no-store"});const hj=await h.json();if(h.ok&&hj.success){setHistory(hj.data);setJob(hj.activeJob||null);if(hj.activeJob){setShowProgress(true);setProgress(hj.activeJob.currentStage>=5?92:Math.min(82,8+(hj.activeJob.currentStage-1)*20));}}
 },[]);
 useEffect(()=>{void load();},[load]);
 useEffect(()=>{
  if(!jobId||["COMPLETED","FAILED"].includes(jobStatus||""))return;
  let stopped=false;
  let timer:ReturnType<typeof setTimeout>|undefined;
  let processTimer:ReturnType<typeof setTimeout>|undefined;
  const scheduleProcess=(wait:number)=>{
   if(processTimer)return;
   processTimer=setTimeout(()=>{processTimer=undefined;void resumeAfterRetry();},Math.max(0,wait));
  };
  const readStatus=async()=>{
   try{
    const r=await fetch("/api/member/tools-bisnis/bmc-validasi/jobs?id="+encodeURIComponent(jobId || ""),{cache:"no-store"});
    const j=await r.json();
    if(stopped)return;
    if(r.ok&&j.success&&j.job){
     setJob(j.job);
     const nextProgress=j.job.status==="COMPLETED"?100:j.job.currentStage>=5?92:Math.min(82,8+(j.job.currentStage-1)*20);
     setProgress(p=>Math.max(p,nextProgress));
     if(j.job.status==="COMPLETED"&&j.job.data){
      setProgress(100);setSelected(j.job.data);setMessage("Analisis selesai. Hasil akhir telah tersimpan di riwayat.");
      await load();setTimeout(()=>{if(!stopped)setShowProgress(false);},1200);return;
     }
     if(j.job.status==="FAILED"){
      setMessage("Analisis gagal. Poin telah dikembalikan.");setMessageError(true);setShowProgress(false);
      await load();return;
     }
     if(j.job.status==="RETRY"){
      const wait=Math.max(1000,new Date(j.job.nextRunAt).getTime()-Date.now()+1000);
      scheduleProcess(wait);
     }else if(j.job.status==="QUEUED"){
      // Lanjutkan tahap berikutnya, termasuk jika browser sempat terputus setelah tahap tersimpan.
      scheduleProcess(250);
     }else if(j.job.status==="PROCESSING"){
      // Jika request server sebelumnya terputus, ambil ulang job setelah lock kedaluwarsa.
      const lockTime=j.job.lockedUntil?new Date(j.job.lockedUntil).getTime():0;
      scheduleProcess(lockTime>Date.now()?lockTime-Date.now()+1000:1000);
     }
    }
   }catch{if(!stopped)setMessage("Koneksi terputus sementara. Status analisis akan diperiksa kembali.");}
   if(!stopped)timer=setTimeout(readStatus,1800);
  };
  const resumeAfterRetry=async()=>{
   if(stopped)return;
   try{
    const r=await fetch("/api/member/tools-bisnis/bmc-validasi/jobs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:jobId})});
    const j=await r.json();
    if(!stopped&&r.ok&&j.success&&j.job)setJob(j.job);
   }catch{if(!stopped)setMessage("Koneksi ke proses analisis terputus. Sistem akan mencoba melanjutkan otomatis.");}
   if(!stopped)void readStatus();
  };
  void readStatus();
  return()=>{stopped=true;if(timer)clearTimeout(timer);if(processTimer)clearTimeout(processTimer);};
 },[jobId,jobStatus,jobCurrentStage,jobLockedUntil,load]);
 useEffect(()=>{
  if(!selected)return;
  const previous=document.body.style.overflow;
  document.body.style.overflow="hidden";
  const onKeyDown=(event:KeyboardEvent)=>{if(event.key==="Escape")setSelected(null);};
  window.addEventListener("keydown",onKeyDown);
  return()=>{document.body.style.overflow=previous;window.removeEventListener("keydown",onKeyDown);};
 },[selected]);
 async function analyze(){
  setLoading(true);setMessage("");setMessageError(false);setSelected(null);
  try{
   const r=await fetch("/api/member/tools-bisnis/bmc-validasi",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:"ANALYZE_STAGED",title,description})});
   const j=await r.json();if(!r.ok)throw new Error(j.message||"Analisis gagal.");
   if(j.wallet)setWallet(w=>w?{...w,freeBalance:j.wallet.freeBalance,purchasedBalance:j.wallet.purchasedBalance}:w);
   setMessage(j.message||"Analisis dimulai.");
   setProgress(8);setShowProgress(true);
   if(j.job)setJob(j.job);
   await load();
  } catch(e){setMessage(e instanceof Error?e.message:"Terjadi kesalahan.");setMessageError(true);}
  finally{setLoading(false);}
 }
 async function startPointPayment(purchaseId:string){
  setMessage("");setMessageError(false);
  try{
   const r=await fetch("/api/member/points/"+encodeURIComponent(purchaseId)+"/payment",{method:"POST",cache:"no-store"});
   const j=await r.json();if(!r.ok||!j.success||!j.redirectUrl)throw new Error(j.message||"Pembayaran belum dapat disiapkan.");
   window.location.assign(j.redirectUrl);
  }catch(e){setMessage(e instanceof Error?e.message:"Pembayaran poin gagal disiapkan.");setMessageError(true);}
 }
 async function uploadPointProof(){
  if(!manualPurchaseId||!manualProofFile||manualProofUploading)return;
  setManualProofUploading(true);setMessage("");setMessageError(false);
  try{const form=new FormData();form.append("proof",manualProofFile);const r=await fetch("/api/member/points/"+encodeURIComponent(manualPurchaseId)+"/manual-payment",{method:"POST",body:form,cache:"no-store"});const j=await r.json();if(!r.ok||!j.success)throw new Error(j.message||"Bukti pembayaran gagal dikirim.");setMessage(j.message||"Bukti pembayaran menunggu verifikasi admin.");setManualPurchaseId("");setManualProofFile(null);await load();}catch(e){setMessage(e instanceof Error?e.message:"Bukti pembayaran gagal dikirim.");setMessageError(true);}finally{setManualProofUploading(false);}
 }
 async function order(p:PointPackage,paymentMethod:"MIDTRANS"|"MANUAL_QRIS"){
  setBuying(p.id);setMessage("");setMessageError(false);
  try{
   const r=await fetch("/api/member/points",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({packageId:p.id,paymentMethod})});
   const j=await r.json();if(!r.ok||!j.success||!j.data?.id)throw new Error(j.message||"Pesanan poin gagal dibuat.");
   setPendingPurchaseId(j.data.id);
   await load();
   if(paymentMethod==="MANUAL_QRIS"){setPendingPurchaseId("");setManualPurchaseId(j.data.id);setMessage("Silakan bayar menggunakan QRIS dan unggah bukti pembayaran.");}
   else await startPointPayment(j.data.id);
  }catch(e){setMessage(e instanceof Error?e.message:"Pesanan poin gagal.");setMessageError(true);}
  finally{setBuying(null);}
 }
 async function deleteHistory(id:string){
  if(!window.confirm("Hapus riwayat analisis ini? Hasil yang dihapus tidak dapat dipulihkan."))return;
  setDeletingHistoryId(id);setMessage("");setMessageError(false);
  try{
   const r=await fetch("/api/member/tools-bisnis/bmc-validasi",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});
   const j=await r.json();if(!r.ok||!j.success)throw new Error(j.message||"Riwayat gagal dihapus.");
   setHistory(current=>current.filter(item=>item.id!==id));
   setHistoryPage(0);
   if(selected?.id===id)setSelected(null);
   setMessage("Riwayat analisis berhasil dihapus.");
  }catch(e){setMessage(e instanceof Error?e.message:"Riwayat gagal dihapus.");setMessageError(true);}
  finally{setDeletingHistoryId("");}
 }
 const result=(selected?.resultData||{}) as Record<string,unknown>;
 const reportEntries=Object.entries(result);
 const historyPageSize=5;
 const historyPageCount=Math.max(1,Math.ceil(history.length/historyPageSize));
 const visibleHistory=history.slice(historyPage*historyPageSize,(historyPage+1)*historyPageSize);
 const readerTotalPages=reportEntries.length+2;
 const readerEntry=readerPage>=2?reportEntries[readerPage-2]:null;
 const labels:Record<string,string>={
  bab01:"Bab 1 · Anatomi Ide Bisnis yang Bernilai",
  bab02:"Bab 2 · Tangga 1 — Creation (Penciptaan)",
  bab03:"Bab 3 · Tangga 2 — Niche (Ceruk Pasar)",
  bab04:"Bab 4 · Tangga 3 — Leverage (Daya Ungkit)",
  bab05:"Bab 5 · Tangga 4 — Delegation (Pendelegasian)",
  bab06:"Bab 6 · Tangga 5 — Systemize (Sistematisasi)",
  bab07:"Bab 7 · Tangga 6 — Culture (Budaya Perusahaan)",
  bab08:"Bab 8 · Tangga 7 — Entrepreneur (Kewirausahaan Lanjutan)",
  bab09:"Bab 9 · Matriks Skor Potensi Tangga Bisnis",
  bab10:"Bab 10 · Memetakan Batas Maksimal Tangga Bisnis Anda",
  bab11:"Bab 11 · Keputusan Akhir — Layak Jalan, Pivot, atau Tinggalkan?"
 };
 return <main className="ai-generator-page">
  <button type="button" className="ai-back-button" onClick={()=>{window.location.assign("/template.html?view=dashboard");}}>← Kembali ke Halaman Member</button>
  {paymentVerifying&&<div className="ai-feedback is-success" role="status" aria-live="polite" style={{display:"flex",alignItems:"center",gap:12,margin:"16px 0",padding:16,border:"1px solid #86efac",borderRadius:12,background:"#f0fdf4",color:"#14532d"}}><span className="ai-spinner" aria-hidden="true"/><span><strong>Sedang memverifikasi pembayaran QRIS…</strong><br/><small>Midtrans telah mengarahkan Anda kembali ke AI IDE Generator. Sistem sedang menyinkronkan status transaksi dan saldo poin. Jangan melakukan pembayaran ulang.</small></span></div>}
  <header className="ai-hero"><div className="ai-hero-copy"><span className="ai-eyebrow">IDE BISNIS PRO · BUSINESS GROWTH LAB</span><h1>Ubah ide sederhana menjadi <em>bisnis nyata.</em></h1><p>Bedah ide dari fondasinya, ukur kesiapan melalui 7 tangga pertumbuhan, lalu dapatkan penilaian potensi maksimal dan keputusan: layak jalan, pivot, atau tinggalkan.</p><div className="ai-hero-meta"><span>Fondasi ide</span><span>7 tangga pertumbuhan</span><span>Verdict dan aksi 30 hari</span></div></div><div className="ai-hero-art" aria-hidden="true"><div className="ai-art-orbit"/><div className="ai-art-card"><span>BUSINESS BLUEPRINT</span><strong>IDE <b>→</b> BISNIS</strong><small>AI-powered business plan</small></div><div className="ai-art-spark">✦</div></div></header>
  <section className="ai-wallet-grid" aria-label="Saldo poin AI">
   <div className="ai-wallet-card ai-wallet-free"><span className="ai-wallet-icon">✦</span><div><small>Poin gratis bulan ini</small><strong>{wallet?.freeBalance??"—"}</strong><p>Kuota diperbarui tiap awal bulan</p></div></div>
   <div className="ai-wallet-card"><span className="ai-wallet-icon">◈</span><div><small>Saldo poin pembelian</small><strong>{wallet?.purchasedBalance??"—"}</strong><p>Poin pembelian tidak kedaluwarsa</p></div></div>
   <div className="ai-wallet-card ai-wallet-cost"><span className="ai-wallet-icon">↗</span><div><small>Biaya per analisis</small><strong>{cost} <i>poin</i></strong><p>Poin gratis digunakan lebih dahulu</p></div></div>
  </section>
  <div className="ai-main-grid">
   <section className="ai-card ai-idea-card"><div className="ai-card-heading"><div><span className="ai-step">LANGKAH 01</span><h2>Mulai dari ide Anda</h2><p>Ceritakan ide Anda. Jika belum tahu target pelanggan, modal, atau cara menjualnya, tidak masalah—AI akan membantu membuka wawasan dan menyusun gambaran awal.</p></div><span className="ai-heading-icon">✎</span></div>
    <label>Nama ide atau bisnis<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Contoh: Katering sehat untuk pekerja kantoran"/></label>
    <label>Ceritakan ide Anda<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={7} placeholder="Ceritakan ide sederhana yang ingin Anda jadikan bisnis. Misalnya produk/jasa apa yang terpikir, alasan ingin menjalankannya, lokasi atau calon pelanggan yang terbayang, serta hal yang sudah atau belum Anda ketahui. Tidak perlu menjawab semuanya—mulai dari ide yang Anda punya…"/></label>
    <div className="ai-privacy-note"><span>ⓘ</span><p>Informasi ide akan dikirim ke penyedia AI yang dikonfigurasi IdeBisnisPro untuk dianalisis dan hasilnya disimpan pada akun Anda. Jangan masukkan kata sandi, data keuangan rahasia, atau informasi pribadi pelanggan.</p></div>
    <button className="ai-analyze-button" disabled={loading||!!(job&&!["COMPLETED","FAILED"].includes(job.status))||!title.trim()||!description.trim()} onClick={()=>void analyze()}>{loading||!!(job&&!["COMPLETED","FAILED"].includes(job.status))?<><span className="ai-spinner"/>{job?.status==="RETRY"?"Menunggu layanan AI…":"Analisis sedang berjalan…"}</>:<>Analisis ide bisnis <span>→</span><small>{cost} poin</small></>}</button>
    {message&&<div className={messageError?"ai-feedback is-error":"ai-feedback is-success"} role="status">{message}</div>}
    {showProgress&&job&&<div className="ai-job-progress ai-job-progress-alert" role="status" aria-live="polite"><div className="ai-job-progress-head"><strong>{progress>=100?"Analisis selesai":job.status==="RETRY"?"Menunggu layanan AI tersedia kembali":job.currentStage>=5?"Menyatukan laporan akhir":"Analisis ide bisnis sedang berlangsung"}</strong><span>{progress}%</span></div><div className="ai-job-progress-track"><span style={{width:progress+"%"}}/></div><small>{progress>=100?"Laporan akhir berhasil dibuat.":job.status==="RETRY"?"Penyedia AI sedang sibuk. Sistem akan mencoba kembali.":"Tahap "+Math.min(4,Math.max(1,job.currentStage))+" dari 4 sedang dikerjakan. Mohon tunggu hingga laporan akhir selesai."}</small></div>}
   </section>
   <aside className="ai-side-column"><section className="ai-side-card"><span className="ai-side-icon">✧</span><h3>Buku kerja yang akan Anda dapatkan</h3><ul><li>Fondasi ide: masalah, solusi, pasar, dan model pendapatan</li><li>Analisis 7 tangga: Creation hingga Entrepreneur</li><li>Pertanyaan analisis dan contoh kasus di setiap tangga</li><li>Matriks skor 1–5 dan hambatan pertumbuhan terbesar</li><li>Batas maksimal bisnis, keputusan akhir, dan rencana aksi 30 hari</li></ul></section><section className="ai-side-tip"><strong>Prinsip penting</strong><p>Jangan langsung mengeluarkan modal besar. Cari bukti bahwa calon pelanggan mau membayar. Angka yang belum Anda ketahui akan ditandai sebagai asumsi untuk diuji, bukan dianggap fakta.</p></section></aside>
  </div>
  {selected&&<div className="ai-reader-backdrop" role="presentation">
   <section className="ai-pdf-viewer" role="dialog" aria-modal="true" aria-labelledby="ai-reader-title">
    <header className="ai-pdf-toolbar">
     <div className="ai-reader-brand"><span className="ai-reader-brand-mark">IB</span><span>IDE BISNIS PRO <small>PDF BUSINESS REPORT</small></span></div>
     <div className="ai-pdf-toolbar-title" title={selected.title}>{selected.title}</div>
     <div className="ai-pdf-toolbar-actions">
      <button type="button" aria-label="Perkecil tampilan" onClick={()=>setReaderZoom(v=>Math.max(70,v-10))}>−</button>
      <span>{readerZoom}%</span>
      <button type="button" aria-label="Perbesar tampilan" onClick={()=>setReaderZoom(v=>Math.min(130,v+10))}>+</button>
      <button type="button" className="ai-pdf-download" onClick={()=>window.print()}>⇩ <span>Simpan PDF</span></button>
      <button type="button" className="ai-pdf-close" aria-label="Tutup pembaca" onClick={()=>setSelected(null)}>×</button>
     </div>
    </header>
    <div className="ai-pdf-workspace">
     <aside className="ai-pdf-sidebar">
      <div className="ai-pdf-sidebar-heading">HALAMAN DOKUMEN</div>
      <button type="button" className={readerPage===0?"is-active":""} onClick={()=>setReaderPage(0)}><span className="ai-pdf-thumb ai-pdf-cover-thumb">IB</span><span><b>Sampul</b><small>Halaman 1</small></span></button>
      <button type="button" className={readerPage===1?"is-active":""} onClick={()=>setReaderPage(1)}><span className="ai-pdf-thumb"><i/><i/><i/><i/></span><span><b>Daftar isi</b><small>Halaman 2</small></span></button>
      {reportEntries.map(([key],i)=><button type="button" key={key} className={readerPage===i+2?"is-active":""} onClick={()=>setReaderPage(i+2)}><span className="ai-pdf-thumb ai-pdf-text-thumb"><i/><i/><i/></span><span><b>{labels[key]||key.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</b><small>Halaman {i+3}</small></span></button>)}
     </aside>
     <main className="ai-pdf-stage">
      <div className="ai-pdf-page-wrap" style={{maxWidth:` ${794*readerZoom/100}px`.trim()}}>
       {readerPage===0?<article className="ai-pdf-page ai-pdf-cover-page">
        <div className="ai-pdf-cover-brand">IDE BISNIS PRO <span>BUSINESS GROWTH LAB</span></div>
        <div className="ai-pdf-cover-center"><span className="ai-pdf-overline">BUSINESS BLUEPRINT</span><div className="ai-pdf-cover-emblem">IBP</div><h1 id="ai-reader-title">{selected.title}</h1><p>Peta jalan membangun dan mengukur potensi bisnis lewat 7 tangga pertumbuhan</p></div>
        <div className="ai-pdf-cover-bottom"><span>FUND · OPERATE · SELL · GROW</span><small>Disusun dengan AI IdeBisnisPro<br/>{new Date(selected.updatedAt).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}</small></div>
       </article>:readerPage===1?<article className="ai-pdf-page ai-pdf-toc-page">
        <div className="ai-pdf-running-head">IDE BISNIS PRO <span>DAFTAR ISI</span></div><div className="ai-pdf-chapter-label">PANDUAN MEMBACA</div><h1>Daftar Isi</h1><p className="ai-pdf-toc-intro">Buku kerja ini membedah ide awal, menguji tujuh tangga pertumbuhan, lalu menilai batas potensi dan keputusan kelayakan bisnis Anda.</p>
        <ol className="ai-pdf-toc-list"><li><button type="button" onClick={()=>setReaderPage(0)}><span>Sampul</span><b>01</b></button></li>{reportEntries.map(([key],i)=><li key={key}><button type="button" onClick={()=>setReaderPage(i+2)}><span>{labels[key]||key.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</span><b>{String(i+3).padStart(2,"0")}</b></button></li>)}</ol>
        <div className="ai-pdf-page-number">02</div>
       </article>:readerEntry?<article className="ai-pdf-page ai-pdf-content-page">
        <div className="ai-pdf-running-head">IDE BISNIS PRO <span>BUSINESS BLUEPRINT</span></div><div className="ai-pdf-chapter-label">{readerEntry[0]==="bab01"?"BAGIAN 1 · FONDASI":readerEntry[0]<="bab08"?"BAGIAN 2 · TUJUH TANGGA PERTUMBUHAN":"BAGIAN 3 · THE VERDICT"}</div><h1>{labels[readerEntry[0]]||readerEntry[0].replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</h1>
        <div className="ai-pdf-prose"><ResultValue value={readerEntry[1]}/></div>
        <div className="ai-pdf-page-number">{String(readerPage+1).padStart(2,"0")}</div>
       </article>:null}
      </div>
      <div className="ai-pdf-page-controls">
       <button type="button" disabled={readerPage===0} onClick={()=>setReaderPage(p=>Math.max(0,p-1))}>← Sebelumnya</button>
       <span>Halaman <b>{readerPage+1}</b> dari {readerTotalPages}</span>
       <button type="button" disabled={readerPage>=readerTotalPages-1} onClick={()=>setReaderPage(p=>Math.min(readerTotalPages-1,p+1))}>Berikutnya →</button>
      </div>
     </main>
    </div>
    <div className="ai-pdf-print-document" aria-hidden="true">
     <article className="ai-pdf-page ai-pdf-cover-page">
      <div className="ai-pdf-cover-brand">IDE BISNIS PRO <span>BUSINESS GROWTH LAB</span></div>
      <div className="ai-pdf-cover-center"><span className="ai-pdf-overline">BUSINESS BLUEPRINT</span><div className="ai-pdf-cover-emblem">IBP</div><h1>{selected.title}</h1><p>Laporan analisis dan panduan praktis pengembangan bisnis</p></div>
      <div className="ai-pdf-cover-bottom"><span>FUND · OPERATE · SELL · GROW</span><small>Disusun dengan AI IdeBisnisPro<br/>{new Date(selected.updatedAt).toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric"})}</small></div>
     </article>
     <article className="ai-pdf-page ai-pdf-toc-page">
      <div className="ai-pdf-running-head">IDE BISNIS PRO <span>DAFTAR ISI</span></div><div className="ai-pdf-chapter-label">PANDUAN MEMBACA</div><h1>Daftar Isi</h1>
      <ol className="ai-pdf-toc-list">{reportEntries.map(([key],i)=><li key={key}><div><span>{labels[key]||key.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</span><b>{String(i+3).padStart(2,"0")}</b></div></li>)}</ol><div className="ai-pdf-page-number">02</div>
     </article>
     {reportEntries.map(([key,value],i)=><article className="ai-pdf-page ai-pdf-content-page" key={key}>
      <div className="ai-pdf-running-head">IDE BISNIS PRO <span>BUSINESS BLUEPRINT</span></div><div className="ai-pdf-chapter-label">{key==="bab01"?"BAGIAN 1 · FONDASI":key<="bab08"?"BAGIAN 2 · TUJUH TANGGA PERTUMBUHAN":"BAGIAN 3 · THE VERDICT"}</div><h1>{labels[key]||key.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase())}</h1><div className="ai-pdf-prose"><ResultValue value={value}/></div><div className="ai-pdf-page-number">{String(i+3).padStart(2,"0")}</div>
     </article>)}
    </div>
    <footer className="ai-pdf-footer"><span>IDE BISNIS PRO</span><span>Gunakan laporan ini sebagai panduan awal. Uji asumsi dengan pelanggan dan data nyata.</span></footer>
   </section>
  </div>}
  <section className="ai-card ai-purchase-card"><div className="ai-card-heading"><div><span className="ai-step">ISI ULANG SALDO</span><h2>Beli poin AI</h2><p>Poin pembelian tidak memiliki masa kedaluwarsa.</p></div><span className="ai-heading-icon">◈</span></div><div className="ai-purchase-content"><div className="ai-qris-panel"><span>Pilih metode pembayaran: Midtrans atau QRIS manual</span><p>Midtrans memverifikasi pembayaran otomatis. QRIS manual memerlukan unggah bukti dan pemeriksaan admin sebelum poin ditambahkan.</p></div><div className="ai-package-area"><div className="ai-package-grid">{packages.map(p=><article className="ai-package-card" key={p.id}><span>{p.name}</span><strong>{p.points.toLocaleString("id-ID")} <small>poin</small></strong><b>{money(p.price)}</b><button disabled={!!buying} onClick={()=>void order(p,"MIDTRANS")}>{buying===p.id?"Menyiapkan pembayaran…":"Bayar via Midtrans"}</button><button disabled={!!buying} onClick={()=>void order(p,"MANUAL_QRIS")} style={{marginTop:8,background:"#0f766e"}}>QRIS Manual</button></article>)}</div>{!packages.length&&<p className="ai-empty">Belum ada paket poin yang tersedia.</p>}{pendingPurchaseId&&<button type="button" onClick={()=>void startPointPayment(pendingPurchaseId)} style={{marginTop:12,padding:"10px 14px",border:"1px solid #cbd5e1",borderRadius:8,background:"#fff",fontWeight:700,cursor:"pointer"}}>Lanjutkan pembayaran yang tertunda</button>}{manualPurchaseId&&<div style={{marginTop:16,padding:16,border:"1px solid #cbd5e1",borderRadius:12}}><strong>QRIS Manual — Pembelian Poin</strong><Image src={qrisImageUrl} alt="QRIS IdeBisnisPro" width={210} height={210} unoptimized style={{display:"block",width:210,maxWidth:"100%",height:"auto",margin:"12px auto"}}/><p style={{fontSize:13,textAlign:"center"}}>Selesaikan pembayaran sesuai nominal paket, lalu unggah bukti pembayaran.</p><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setManualProofFile(e.target.files?.[0]||null)} style={{display:"block",width:"100%",marginTop:10}}/><button type="button" disabled={!manualProofFile||manualProofUploading} onClick={()=>void uploadPointProof()} style={{marginTop:10,padding:"10px 14px",borderRadius:8,background:"#0f766e",color:"#fff",fontWeight:700}}>{manualProofUploading?"Mengirim bukti…":"Kirim Bukti Pembayaran"}</button></div>}<p className="ai-payment-footnote">Poin akan masuk otomatis setelah Midtrans mengonfirmasi pembayaran. Jika transaksi memerlukan pemeriksaan, Admin tetap dapat memprosesnya.</p></div></div></section>
  <section className="ai-history-grid"><div className="ai-card ai-list-card"><div className="ai-history-heading"><div><h2>Transaksi poin</h2><p>Menampilkan maksimal 5 transaksi terbaru.</p></div><span>{transactions.length}</span></div>{transactions.length===0?<p className="ai-empty">Belum ada transaksi poin.</p>:transactions.slice(0,5).map(t=><div className="ai-ledger-row" key={t.id}><div><strong>{t.description}</strong><small>{t.bucket} · {new Date(t.createdAt).toLocaleString("id-ID")}</small></div><b className={t.delta<0?"is-minus":"is-plus"}>{t.delta>0?"+":""}{t.delta}</b></div>)}</div><div className="ai-card ai-list-card"><div className="ai-history-heading"><div><h2>Riwayat pembelian</h2><p>Menampilkan maksimal 5 pembelian terbaru.</p></div><span>{purchases.length}</span></div>{purchases.length===0?<p className="ai-empty">Belum ada pesanan poin.</p>:purchases.slice(0,5).map(p=><div className="ai-ledger-row" key={p.id}><div><strong>{p.packageName} · {p.points} poin</strong><small>{money(p.amount)} · {new Date(p.createdAt).toLocaleString("id-ID")}</small></div><b className="ai-status-text">{p.status}</b></div>)}</div></section>
  <section className="ai-card ai-analysis-history"><div className="ai-history-heading"><div><h2>Riwayat analisis</h2><p>Menampilkan 5 riwayat per halaman. Buka atau hapus hasil analisis.</p></div><span>{history.length}</span></div>{history.length===0?<p className="ai-empty">Analisis yang berhasil akan tersimpan di sini.</p>:<><div className="ai-history-items">{visibleHistory.map(h=><div className="ai-history-item" key={h.id}><button type="button" className="ai-history-open" onClick={()=>{setSelected(h);setReaderPage(0);setReaderZoom(100);}}><span className="ai-history-file">✧</span><span><strong>{h.title}</strong><small>{new Date(h.updatedAt).toLocaleString("id-ID")}</small></span><b>↗</b></button><button type="button" className="ai-history-delete" disabled={deletingHistoryId===h.id} onClick={()=>void deleteHistory(h.id)}>{deletingHistoryId===h.id?"Menghapus…":"Hapus"}</button></div>)}</div><div className="ai-history-pagination"><button type="button" disabled={historyPage===0} onClick={()=>setHistoryPage(p=>Math.max(0,p-1))}>← Sebelumnya</button><span>Halaman {historyPage+1} dari {historyPageCount}</span><button type="button" disabled={historyPage>=historyPageCount-1} onClick={()=>setHistoryPage(p=>Math.min(historyPageCount-1,p+1))}>Berikutnya →</button></div></>}</section>
  <footer className="ai-page-footer">AI IDE GENERATOR · Dari ide menuju kerajaan bisnis melalui 7 tangga pertumbuhan.</footer>
 </main>;
}
