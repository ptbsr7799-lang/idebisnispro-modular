"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "../business-tool-page.css";
import "./gcg.css";

type Status="NOT_STARTED"|"IN_PROGRESS"|"READY"|"NA";
type Item={id:string;text:string;guide:string};
type Section={id:string;title:string;description:string;items:Item[]};
type Answer={status:Status;evidence:string};
type Doc={id:string;title:string;inputData:{answers?:Record<string,Answer>};resultData:{notes?:string};createdAt:string;updatedAt:string};
const sections:Section[]=[
{id:"commitment",title:"1. Komitmen dan struktur tata kelola",description:"Arah, pembagian kewenangan, dan keteladanan pimpinan.",items:[
{id:"c1",text:"Visi, nilai, dan prinsip tata kelola disahkan oleh pimpinan.",guide:"Dokumentasikan komitmen Direksi dan Dewan Komisaris."},
{id:"c2",text:"Struktur Direksi, Dewan Komisaris, dan pemegang saham jelas.",guide:"Pastikan kewenangan dan tanggung jawab tidak tumpang tindih."},
{id:"c3",text:"Anggaran dasar dan piagam organ perusahaan diperbarui.",guide:"Selaraskan dokumen dengan praktik dan ketentuan yang berlaku."},
{id:"c4",text:"Matriks kewenangan dan limit persetujuan tersedia.",guide:"Atur keputusan yang memerlukan persetujuan Direksi, Komisaris, atau pemegang saham."}]},
{id:"board",title:"2. Efektivitas Direksi dan Dewan Komisaris",description:"Kinerja organ perusahaan, pengawasan, dan evaluasi.",items:[
{id:"b1",text:"Rapat Direksi dan Dewan Komisaris berjalan terjadwal.",guide:"Simpan agenda, daftar hadir, materi, dan risalah rapat."},
{id:"b2",text:"Evaluasi kinerja Direksi dan Dewan Komisaris dilakukan berkala.",guide:"Tetapkan indikator, metode evaluasi, dan tindak lanjut."},
{id:"b3",text:"Kebijakan nominasi, remunerasi, dan suksesi tersedia.",guide:"Dokumentasikan proses yang objektif dan transparan."},
{id:"b4",text:"Independensi dan potensi benturan kepentingan ditelaah.",guide:"Catat pengungkapan, abstain, dan keputusan terkait."}]},
{id:"audit",title:"3. Audit, pengendalian internal, dan assurance",description:"Keandalan laporan, kontrol proses, dan pengawasan independen.",items:[
{id:"a1",text:"Fungsi audit internal memiliki mandat dan rencana kerja.",guide:"Tetapkan piagam, akses, pelaporan, dan independensi fungsi."},
{id:"a2",text:"Pengendalian internal atas proses utama terdokumentasi.",guide:"Petakan risiko, kontrol, pemilik kontrol, dan bukti pelaksanaan."},
{id:"a3",text:"Temuan audit ditindaklanjuti sampai tuntas.",guide:"Gunakan daftar temuan, penanggung jawab, tenggat, dan status."},
{id:"a4",text:"Kualitas laporan keuangan dan proses penutupan ditinjau.",guide:"Lakukan rekonsiliasi dan review sebelum laporan disahkan."}]},
{id:"risk",title:"4. Manajemen risiko",description:"Identifikasi, penilaian, mitigasi, dan pemantauan risiko.",items:[
{id:"r1",text:"Kebijakan dan kerangka manajemen risiko disahkan.",guide:"Tentukan selera risiko, metodologi, dan jalur eskalasi."},
{id:"r2",text:"Risk register diperbarui dan memiliki pemilik risiko.",guide:"Catat kemungkinan, dampak, kontrol, dan rencana mitigasi."},
{id:"r3",text:"Risiko strategis, operasional, keuangan, hukum, dan siber dinilai.",guide:"Sesuaikan kategori dengan model dan sektor usaha."},
{id:"r4",text:"Kesiapan krisis dan kesinambungan bisnis diuji.",guide:"Uji rencana pemulihan, backup, dan komunikasi insiden."}]},
{id:"compliance",title:"5. Kepatuhan, etika, dan anti-fraud",description:"Budaya integritas dan kepatuhan terhadap kewajiban perusahaan.",items:[
{id:"p1",text:"Kode etik dan kebijakan perilaku disosialisasikan.",guide:"Sediakan bukti penerimaan dan pelatihan karyawan."},
{id:"p2",text:"Kebijakan anti-suap, anti-korupsi, dan anti-fraud diterapkan.",guide:"Atur hadiah, jamuan, donasi, pihak ketiga, dan pelaporan."},
{id:"p3",text:"Kanal pelaporan pelanggaran dan perlindungan pelapor tersedia.",guide:"Tetapkan kerahasiaan, investigasi, dan tindak lanjut."},
{id:"p4",text:"Kewajiban perizinan, pajak, ketenagakerjaan, dan sektor dipantau.",guide:"Gunakan kalender kepatuhan dan penanggung jawab."}]},
{id:"stakeholders",title:"6. Hak pemegang saham dan pemangku kepentingan",description:"Perlakuan adil, komunikasi, dan mekanisme pengaduan.",items:[
{id:"s1",text:"Hak pemegang saham dan proses RUPS dilaksanakan sesuai ketentuan.",guide:"Simpan pemberitahuan, materi, risalah, dan keputusan RUPS."},
{id:"s2",text:"Informasi material disampaikan secara akurat dan tepat waktu.",guide:"Tetapkan proses verifikasi dan persetujuan pengungkapan."},
{id:"s3",text:"Kebijakan transaksi afiliasi dan benturan kepentingan tersedia.",guide:"Pastikan identifikasi, kewajaran, persetujuan, dan dokumentasi."},
{id:"s4",text:"Pengaduan pelanggan, pekerja, pemasok, dan masyarakat ditangani.",guide:"Catat kanal, SLA, penyelesaian, dan analisis akar masalah."}]},
{id:"transparency",title:"7. Transparansi dan keterbukaan informasi",description:"Kualitas informasi internal dan eksternal.",items:[
{id:"t1",text:"Kebijakan keterbukaan informasi dan komunikasi ditetapkan.",guide:"Tentukan informasi yang wajib, material, rahasia, dan publik."},
{id:"t2",text:"Data kinerja keuangan dan non-keuangan konsisten.",guide:"Gunakan definisi KPI, sumber data, dan rekonsiliasi yang jelas."},
{id:"t3",text:"Dokumen korporasi dan keputusan penting tersimpan rapi.",guide:"Gunakan kontrol versi, hak akses, dan retensi dokumen."},
{id:"t4",text:"Informasi pada situs dan materi publik diperiksa berkala.",guide:"Pastikan klaim, angka, dan profil perusahaan dapat dibuktikan."}]},
{id:"sustainability",title:"8. Keberlanjutan dan evaluasi tata kelola",description:"Dampak jangka panjang, pemantauan, dan perbaikan berkelanjutan.",items:[
{id:"u1",text:"Risiko dan dampak lingkungan serta sosial dipetakan.",guide:"Sesuaikan dengan sektor, lokasi, dan skala operasi."},
{id:"u2",text:"Kebijakan keselamatan, ketenagakerjaan, dan hak asasi ditinjau.",guide:"Dokumentasikan pelaksanaan, pelatihan, dan tindak lanjut."},
{id:"u3",text:"Target keberlanjutan memiliki indikator dan penanggung jawab.",guide:"Gunakan target yang terukur dan realistis."},
{id:"u4",text:"Efektivitas tata kelola dievaluasi dan diperbaiki berkala.",guide:"Buat rencana aksi, tenggat, dan pelaporan kemajuan."}]}
];
const items=sections.flatMap(s=>s.items);
const blank=():Record<string,Answer>=>Object.fromEntries(items.map(i=>[i.id,{status:"NOT_STARTED",evidence:""}]));
const labels:Record<Status,string>={NOT_STARTED:"Belum",IN_PROGRESS:"Dalam proses",READY:"Diterapkan",NA:"Tidak relevan"};
const date=(s:string)=>new Date(s).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
export default function GcgPage(){
const[access,setAccess]=useState("checking"),[loading,setLoading]=useState(true),[docs,setDocs]=useState<Doc[]>([]);
const[answers,setAnswers]=useState<Record<string,Answer>>(blank),[title,setTitle]=useState("Evaluasi Tata Kelola Perusahaan"),[docId,setDocId]=useState(""),[notes,setNotes]=useState("");
const[search,setSearch]=useState(""),[saving,setSaving]=useState(false),[deleting,setDeleting]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
const stats=useMemo(()=>{const v=Object.values(answers),app=v.filter(x=>x.status!=="NA"),ready=app.filter(x=>x.status==="READY").length,progress=app.filter(x=>x.status==="IN_PROGRESS").length;return{ready,progress,pending:app.length-ready-progress,na:v.length-app.length,score:app.length?Math.round((ready+progress*.5)/app.length*100):0}},[answers]);
const load=useCallback(async()=>{setLoading(true);try{const r=await fetch("/api/member/tools-bisnis/gcg",{cache:"no-store",credentials:"same-origin"}),p=await r.json();if(r.status===401){setAccess("login");return}if(r.status===403){setAccess("denied");return}if(!r.ok||!p.success)throw new Error(p.message||"Gagal memuat evaluasi.");setAccess("allowed");setDocs(p.data||[])}catch(e){setError(e instanceof Error?e.message:"Gagal memuat data.");setAccess("denied")}finally{setLoading(false)}},[]);
useEffect(()=>{void load()},[load]);
function update(id:string,patch:Partial<Answer>){setAnswers(old=>({...old,[id]:{...(old[id]||{status:"NOT_STARTED",evidence:""}),...patch}}))}
function fresh(){setDocId("");setTitle("Evaluasi Tata Kelola Perusahaan");setAnswers(blank());setNotes("");setError("");setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
function open(d:Doc){setDocId(d.id);setTitle(d.title);setAnswers({...blank(),...d.inputData?.answers});setNotes(d.resultData?.notes||"");setNotice("Evaluasi dibuka untuk diperbarui.");setError("");window.scrollTo({top:0,behavior:"smooth"})}
async function save(e:FormEvent){e.preventDefault();setSaving(true);setError("");setNotice("");try{const r=await fetch("/api/member/tools-bisnis/gcg",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:docId||undefined,title,answers,notes})}),p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menyimpan.");const d=p.data as Doc;setDocId(d.id);setDocs(old=>[d,...old.filter(x=>x.id!==d.id)].sort((x,y)=>new Date(y.updatedAt).getTime()-new Date(x.updatedAt).getTime()));setNotice(p.message||"Evaluasi tersimpan.")}catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan.")}finally{setSaving(false)}}
async function remove(id:string){if(!window.confirm("Hapus evaluasi GCG ini?"))return;setDeleting(id);try{const r=await fetch("/api/member/tools-bisnis/gcg",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})}),p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menghapus.");setDocs(old=>old.filter(x=>x.id!==id));if(docId===id)fresh();setNotice("Evaluasi dihapus.")}catch(e){setError(e instanceof Error?e.message:"Gagal menghapus.")}finally{setDeleting("")}}
const visible=docs.filter(d=>d.title.toLowerCase().includes(search.toLowerCase()));
if(loading||access==="checking")return <main className="min-h-screen p-8 text-center">Memeriksa login dan hak akses...</main>;
if(access!=="allowed")return <main className="min-h-screen grid place-items-center p-5"><section className="gcg-card gcg-gate"><h1>{access==="login"?"Silakan Login":"Tool Masih Terkunci"}</h1><p>{access==="login"?"Login ke akun anggota yang memiliki hak akses tool GCG.":"Akun Anda belum memiliki hak akses tool ini. Silakan hubungi Admin."}</p><Link href="/">Kembali ke IdeBisnisPro</Link></section></main>;
return <main className="business-tool-page gcg-page"><div className="gcg-wrap">
<header className="gcg-hero no-print"><Link href="/">← Kembali ke IdeBisnisPro</Link><span>IDEBISNISPRO · CORPORATE TO IPO</span><h1>Kerangka Tata Kelola Perusahaan (GCG)</h1><p>Evaluasi penerapan prinsip tata kelola: transparansi, akuntabilitas, tanggung jawab, independensi, dan kewajaran.</p><div className="gcg-pills"><b>{items.length} butir evaluasi</b><b>{stats.score}% skor indikatif</b><b>Tanpa poin AI</b></div></header>
<div className="gcg-warning no-print"><b>Catatan:</b> Kerangka ini merupakan alat evaluasi internal awal, bukan sertifikasi, opini hukum, atau penilaian kepatuhan resmi. Sesuaikan dengan bentuk badan usaha, sektor, skala, dan ketentuan yang berlaku. Libatkan penasihat hukum, auditor, atau tenaga profesional bila diperlukan.</div>
{error&&<div className="gcg-alert is-error">{error}</div>}{notice&&<div className="gcg-alert">{notice}</div>}
<form onSubmit={save}>
<section className="gcg-card no-print"><div className="gcg-head"><div><small>IDENTITAS EVALUASI</small><h2>Profil penilaian</h2><p>Gunakan satu evaluasi untuk satu perusahaan dan periode.</p></div><button type="button" className="gcg-secondary" onClick={fresh}>Evaluasi Baru</button></div><label className="gcg-field"><span>Nama perusahaan / evaluasi</span><input value={title} maxLength={140} onChange={e=>setTitle(e.target.value)} required/></label></section>
<section className="gcg-card"><div className="gcg-head"><div><small>RINGKASAN</small><h2>Tingkat penerapan GCG</h2><p>Skor indikatif: diterapkan 100%, dalam proses 50%, belum 0%; tidak relevan dikeluarkan dari perhitungan.</p></div><button type="button" className="gcg-secondary no-print" onClick={()=>window.print()}>Cetak / Simpan PDF</button></div><div className="gcg-score"><strong>{stats.score}%</strong><div className="gcg-progress"><i style={{width:stats.score+"%"}}/></div><div className="gcg-stats"><span><b>{stats.ready}</b>Diterapkan</span><span><b>{stats.progress}</b>Dalam proses</span><span><b>{stats.pending}</b>Belum</span><span><b>{stats.na}</b>Tidak relevan</span></div></div></section>
{sections.map(section=><section className="gcg-card" key={section.id}><div className="gcg-head"><div><small>AREA PENILAIAN</small><h2>{section.title}</h2><p>{section.description}</p></div><span className="gcg-count">{section.items.length} butir</span></div><div>{section.items.map(item=>{const a=answers[item.id]||{status:"NOT_STARTED" as Status,evidence:""};return <article className="gcg-item" key={item.id}><div><b>{item.text}</b><p>{item.guide}</p></div><label className="gcg-field"><span>Status</span><select value={a.status} onChange={e=>update(item.id,{status:e.target.value as Status})}>{Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label className="gcg-field gcg-evidence"><span>Bukti / catatan (opsional)</span><textarea rows={2} maxLength={1000} value={a.evidence} onChange={e=>update(item.id,{evidence:e.target.value})} placeholder="Tuliskan dokumen, tautan internal, penanggung jawab, atau rencana tindak lanjut..."/></label><div className="gcg-print-status">Status: {labels[a.status]} · {a.evidence}</div></article>})}</div></section>)}
<section className="gcg-card"><div className="gcg-head"><div><small>RENCANA TINDAK LANJUT</small><h2>Catatan evaluasi</h2><p>Prioritas perbaikan, penanggung jawab, dan target penyelesaian.</p></div></div><label className="gcg-field"><span>Catatan umum</span><textarea rows={5} maxLength={5000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Tuliskan kesimpulan, prioritas, PIC, dan tenggat..."/></label><div className="gcg-print-notes">{notes}</div><div className="gcg-actions no-print"><button type="submit" disabled={saving||!title.trim()}>{saving?"Menyimpan...":docId?"Simpan Perubahan":"Simpan Evaluasi"}</button></div></section>
</form>
<section className="gcg-card no-print"><div className="gcg-head"><div><small>ARSIP PRIBADI</small><h2>Evaluasi tersimpan</h2><p>Riwayat hanya dapat diakses oleh akun anggota yang menyimpannya.</p></div></div><input className="gcg-search" placeholder="Cari evaluasi..." value={search} onChange={e=>setSearch(e.target.value)}/>{visible.length?visible.map(d=><article className="gcg-doc" key={d.id}><div><b>{d.title}</b><span>Diperbarui {date(d.updatedAt)}</span></div><button type="button" className="gcg-secondary" onClick={()=>open(d)}>Buka / Ubah</button><button type="button" className="gcg-danger" disabled={deleting===d.id} onClick={()=>void remove(d.id)}>{deleting===d.id?"Menghapus...":"Hapus"}</button></article>):<p className="gcg-help">Belum ada evaluasi tersimpan.</p>}</section>
<footer className="gcg-footer no-print">Gunakan hasil evaluasi sebagai dasar rencana perbaikan dan tinjau kembali secara berkala.</footer>
</div></main>
}
