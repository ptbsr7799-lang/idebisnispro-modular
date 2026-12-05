"use client";
import "./marketing-kit.css";
import { useEffect, useRef, useState, type FormEvent } from "react";

type Asset = { id: string; title: string; description: string | null; type: string; content: string | null; fileUrl: string | null; isPublished: boolean; sortOrder: number };
const types = [
  ["BANNER","Banner Promosi"],["SHORT_VIDEO","Video YouTube"],
  ["EBOOK_MOCKUP","Mockup 3D Ebook"],["QUOTE_POSTER","Poster Kutipan"],
  ["INSTAGRAM_CAPTION","Caption Instagram"],["X_THREAD","Thread X / Twitter"],
  ["WHATSAPP_BROADCAST","Broadcast WhatsApp"],["REVIEW_SCRIPT","Naskah Review"],
  ["LEAD_MAGNET","PDF Lead Magnet"]
] as const;

export default function MarketingKitAdminClient() {
 const formRef = useRef<HTMLFormElement>(null);
 const [items,setItems]=useState<Asset[]>([]);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [message,setMessage]=useState("");
 const [selectedType,setSelectedType]=useState("BANNER");

 async function load(){
  setLoading(true);
  try {
   const r=await fetch("/api/admin/marketing-kit",{cache:"no-store"});
   const j=await r.json();
   if(!r.ok||!j.success) throw new Error(j.message||"Gagal memuat aset.");
   setItems(j.data||[]);
  } catch(e){
   setMessage(e instanceof Error?e.message:"Gagal memuat aset.");
  } finally {
   setLoading(false);
  }
 }

 useEffect(()=>{void load();},[]);

 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  const formElement=e.currentTarget;
  const form=new FormData(formElement);
  setSaving(true);
  setMessage("");
  try{
   const r=await fetch("/api/admin/marketing-kit",{method:"POST",body:form});
   const j=await r.json();
   if(!r.ok||!j.success) throw new Error(j.message||"Gagal menyimpan.");
   formRef.current?.reset();
   setSelectedType("BANNER");
   setMessage("Aset berhasil disimpan.");
   await load();
  }catch(e){
   setMessage(e instanceof Error?e.message:"Gagal menyimpan.");
  }finally{
   setSaving(false);
  }
 }

 async function edit(item:Asset){
  const title=window.prompt("Judul materi:",item.title); if(title===null)return;
  const description=window.prompt("Deskripsi:",item.description||""); if(description===null)return;
  const body:Record<string,unknown>={id:item.id,title,description};
  if(item.type==="SHORT_VIDEO"){
   const fileUrl=window.prompt("URL video YouTube:",item.fileUrl||""); if(fileUrl===null)return;
   body.fileUrl=fileUrl;
  } else {
   const content=window.prompt("Isi teks/caption (opsional):",item.content||""); if(content===null)return;
   body.content=content;
  }
  const r=await fetch("/api/admin/marketing-kit",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const j=await r.json();
  if(!r.ok||!j.success){setMessage(j.message||"Gagal mengedit.");return;}
  setMessage("Aset berhasil diperbarui.");
  await load();
 }

 async function publish(item:Asset){
  const r=await fetch("/api/admin/marketing-kit",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id,isPublished:!item.isPublished})});
  const j=await r.json();
  if(!r.ok||!j.success){setMessage(j.message||"Gagal memperbarui status.");return;}
  await load();
 }

 async function remove(item:Asset){
  if(!window.confirm("Hapus aset "+item.title+"?"))return;
  const r=await fetch("/api/admin/marketing-kit",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id})});
  const j=await r.json();
  if(!r.ok||!j.success){setMessage(j.message||"Gagal menghapus.");return;}
  await load();
 }

 const isVideo=selectedType==="SHORT_VIDEO";
 return <div className="marketing-kit-page">
  <div className="dashboard-heading"><div><div className="dashboard-eyebrow">KONTEN PROMOSI</div><h1>Marketing Kit</h1><p>Kelola banner gambar dan tautan video promosi untuk member.</p></div></div>
  <div className="dashboard-card" style={{padding:24,marginBottom:24}}>
   <h2>Tambah Banner / Video</h2>
   <form ref={formRef} onSubmit={submit} style={{display:"grid",gap:14,marginTop:16}}>
    <label>Jenis aset<select name="type" required className="dashboard-input" value={selectedType} onChange={e=>setSelectedType(e.target.value)}><option value="BANNER">Banner Promosi</option><option value="SHORT_VIDEO">Video YouTube</option></select></label>
    <label>Judul<input name="title" required maxLength={180} className="dashboard-input" /></label>
    <label>Deskripsi<input name="description" maxLength={1000} className="dashboard-input" placeholder="Keterangan singkat untuk member" /></label>
    {isVideo ? <>
      <label>URL video YouTube<input name="videoUrl" type="url" required className="dashboard-input" placeholder="https://www.youtube.com/watch?v=..." /></label>
      <p style={{fontSize:13,color:"#64748b"}}>Masukkan tautan YouTube. Video tidak diunggah ke Supabase. Catatan: video YouTube Private hanya dapat ditonton akun Google yang Anda undang; untuk semua member, gunakan Unlisted (Tidak Publik).</p>
    </> : <>
      <label>Upload banner (JPG, PNG, WEBP; maks. 10 MB)<input name="file" type="file" required accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" className="dashboard-input" /></label>
      <p style={{fontSize:13,color:"#64748b"}}>Gambar banner akan disimpan di Supabase Storage.</p>
      <label>Caption / teks pendamping (opsional)<textarea name="content" rows={4} className="dashboard-input" placeholder="Teks yang dapat disalin member saat membagikan banner." /></label>
    </>}
    <label>Urutan<input name="sortOrder" type="number" defaultValue="0" className="dashboard-input" /></label>
    <label style={{display:"flex",gap:8,alignItems:"center"}}><input name="isPublished" type="checkbox" value="true" /> Terbitkan langsung untuk member</label>
    <button disabled={saving} className="dashboard-primary-button" type="submit">{saving?"Menyimpan...":"Simpan Aset"}</button>
   </form>
   {message&&<p role="status" style={{marginTop:12}}>{message}</p>}
  </div>
  <div className="dashboard-card" style={{padding:24}}>
   <div style={{display:"flex",justifyContent:"space-between",gap:12}}><h2>Daftar Aset</h2><button onClick={()=>void load()} type="button">Muat ulang</button></div>
   {loading?<p>Memuat...</p>:items.length===0?<p>Belum ada aset.</p>:<div style={{display:"grid",gap:12,marginTop:16}}>{items.map(item=><article key={item.id} style={{border:"1px solid #e5e7eb",borderRadius:12,padding:16,display:"flex",justifyContent:"space-between",gap:16,flexWrap:"wrap"}}><div><strong>{item.title}</strong><p>{types.find(([v])=>v===item.type)?.[1]||item.type} · {item.isPublished?"Terbit":"Draft"}</p>{item.fileUrl&&<a href={item.fileUrl} target="_blank" rel="noreferrer">{item.type==="SHORT_VIDEO"?"Buka video YouTube":"Lihat banner/file"}</a>}</div><div style={{display:"flex",gap:8}}><button type="button" onClick={()=>void edit(item)}>Edit</button><button type="button" onClick={()=>void publish(item)}>{item.isPublished?"Jadikan Draft":"Terbitkan"}</button><button type="button" onClick={()=>void remove(item)}>Hapus</button></div></article>)}</div>}
  </div>
 </div>;
}
