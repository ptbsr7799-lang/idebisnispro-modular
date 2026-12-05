"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "../business-tool-page.css";
import "./ipo-readiness.css";
type Status="NOT_STARTED"|"IN_PROGRESS"|"READY"|"NA";
type Item={id:string;text:string;guidance:string};
type Section={id:string;title:string;description:string;items:Item[]};
type Answer={status:Status;evidence:string};
type Doc={id:string;title:string;inputData:{answers?:Record<string,Answer>};resultData:{notes?:string};createdAt:string;updatedAt:string};
const sections:Section[]=[
{id:"legal",title:"1. Legalitas & struktur perusahaan",description:"Badan hukum, perizinan, kepemilikan, dan dokumen korporasi.",items:[
{id:"l1",text:"Perseroan berbentuk PT dan status badan hukum telah sah.",guidance:"Periksa akta pendirian, SK pengesahan, dan perubahan terakhir."},
{id:"l2",text:"Anggaran dasar dan seluruh perubahan terdokumentasi.",guidance:"Pastikan maksud tujuan, modal, dan kegiatan usaha sesuai."},
{id:"l3",text:"Daftar pemegang saham dan riwayat kepemilikan lengkap.",guidance:"Rekonsiliasi daftar pemegang saham, akta, dan administrasi perseroan."},
{id:"l4",text:"Perizinan usaha dan perizinan sektoral masih berlaku.",guidance:"Identifikasi izin wajib sesuai bidang usaha dan lokasi."},
{id:"l5",text:"Aset utama memiliki bukti kepemilikan atau hak penggunaan.",guidance:"Periksa tanah, bangunan, merek, perangkat lunak, dan aset material."},
{id:"l6",text:"Kontrak material dengan pelanggan, pemasok, dan mitra terdokumentasi.",guidance:"Tandai klausul perubahan pengendalian, pengakhiran, dan pembatasan."},
{id:"l7",text:"Perkara hukum, sengketa, dan kewajiban kontinjensi diidentifikasi.",guidance:"Siapkan daftar perkara, potensi kerugian, dan mitigasi."},
{id:"l8",text:"Kepatuhan ketenagakerjaan, perlindungan data, dan regulasi ditinjau.",guidance:"Dokumentasikan kebijakan, pelaksanaan, dan temuan kepatuhan."}]},
{id:"finance",title:"2. Keuangan & perpajakan",description:"Laporan keuangan konsisten, dapat ditelusuri, dan siap diuji.",items:[
{id:"f1",text:"Laporan keuangan historis tersedia lengkap dan konsisten.",guidance:"Siapkan periode historis sesuai kebutuhan penasihat dan ketentuan."},
{id:"f2",text:"Pencatatan transaksi menggunakan sistem akuntansi memadai.",guidance:"Pastikan jejak audit transaksi dan pemisahan akun usaha/pribadi."},
{id:"f3",text:"Rekonsiliasi bank dan kas dilakukan berkala.",guidance:"Simpan rekonsiliasi, konfirmasi saldo, dan penjelasan selisih."},
{id:"f4",text:"Piutang, utang, persediaan, dan aset tetap direkonsiliasi.",guidance:"Cocokkan buku pembantu dengan buku besar dan bukti pendukung."},
{id:"f5",text:"Kebijakan pengakuan pendapatan dan beban diterapkan konsisten.",guidance:"Dokumentasikan kebijakan akuntansi dan estimasi material."},
{id:"f6",text:"Kewajiban pajak dan pelaporan perpajakan telah ditinjau.",guidance:"Periksa SPT, pembayaran, pemeriksaan, dan potensi eksposur pajak."},
{id:"f7",text:"Transaksi pihak berelasi didukung dokumentasi.",guidance:"Catat pihak terkait, nilai transaksi, dasar harga, dan persetujuan."},
{id:"f8",text:"Anggaran, proyeksi arus kas, dan asumsi bisnis terdokumentasi.",guidance:"Gunakan asumsi realistis dan dapat dijelaskan."}]},
{id:"audit",title:"3. Audit & pengendalian internal",description:"Persiapan pemeriksaan independen dan kontrol risiko.",items:[
{id:"a1",text:"Audit laporan keuangan oleh akuntan publik telah dipersiapkan.",guidance:"Tentukan periode dan ruang lingkup bersama penasihat."},
{id:"a2",text:"Temuan audit dan management letter ditindaklanjuti.",guidance:"Buat daftar temuan, pemilik tindakan, dan tenggat."},
{id:"a3",text:"Pemisahan tugas dan otorisasi transaksi diterapkan.",guidance:"Petakan pihak yang mengajukan, menyetujui, membayar, dan mencatat."},
{id:"a4",text:"Kontrol kas, pembayaran, pembelian, dan penjualan terdokumentasi.",guidance:"Tetapkan limit, bukti transaksi, dan pemeriksaan berkala."},
{id:"a5",text:"Akses sistem dan keamanan data ditinjau.",guidance:"Gunakan akses berbasis peran, pencatatan aktivitas, dan backup."},
{id:"a6",text:"Manajemen risiko dan pelaporan pelanggaran tersedia.",guidance:"Sediakan kanal pelaporan dan tindak lanjut yang dapat ditelusuri."},
{id:"a7",text:"Dokumen pendukung angka dan klaim penting dapat ditelusuri.",guidance:"Pastikan data operasional, kontrak, invoice, dan laporan cocok."}]},
{id:"governance",title:"4. Tata kelola & organisasi",description:"Pengawasan, tanggung jawab, kompetensi, dan kesinambungan manajemen.",items:[
{id:"g1",text:"Fungsi Direksi dan Dewan Komisaris berjalan sesuai ketentuan.",guidance:"Periksa keputusan, rapat, tanggung jawab, dan dokumentasinya."},
{id:"g2",text:"Rapat dan keputusan organ perusahaan didokumentasikan.",guidance:"Simpan undangan, agenda, risalah, keputusan, dan daftar hadir."},
{id:"g3",text:"Struktur organisasi, uraian jabatan, dan delegasi wewenang jelas.",guidance:"Kurangi ketergantungan pada persetujuan informal satu orang."},
{id:"g4",text:"Kebijakan benturan kepentingan dan transaksi afiliasi tersedia.",guidance:"Tetapkan pengungkapan, penilaian kewajaran, dan persetujuan."},
{id:"g5",text:"Fungsi pengawasan yang diperlukan telah direncanakan.",guidance:"Evaluasi kebutuhan komite audit dan fungsi terkait."},
{id:"g6",text:"Rencana suksesi dan ketergantungan pada pendiri ditangani.",guidance:"Siapkan delegasi, kaderisasi, dan dokumentasi proses utama."},
{id:"g7",text:"Kebijakan etika, anti-fraud, dan kepatuhan disosialisasikan.",guidance:"Pastikan kebijakan dipahami dan diterapkan."}]},
{id:"business",title:"5. Kesiapan bisnis & strategi IPO",description:"Alasan IPO, model bisnis, pertumbuhan, dan penggunaan dana.",items:[
{id:"b1",text:"Tujuan IPO dan kebutuhan pendanaan telah dirumuskan.",guidance:"Jelaskan mengapa IPO menjadi pilihan yang tepat."},
{id:"b2",text:"Model bisnis, keunggulan kompetitif, dan pasar dapat dijelaskan.",guidance:"Gunakan data pasar dan bukti kinerja."},
{id:"b3",text:"Strategi pertumbuhan dan penggunaan dana terukur.",guidance:"Hubungkan kebutuhan dana dengan target, jadwal, dan indikator."},
{id:"b4",text:"Risiko bisnis utama dan rencana mitigasinya terdokumentasi.",guidance:"Termasuk konsentrasi pelanggan, pemasok, teknologi, dan regulasi."},
{id:"b5",text:"Manajemen siap memenuhi kewajiban perusahaan publik.",guidance:"Nilai kesiapan tim keuangan, legal, hubungan investor, dan sekretaris perusahaan."},
{id:"b6",text:"Data operasional utama konsisten dengan laporan keuangan.",guidance:"Siapkan definisi KPI, sumber data, dan rekonsiliasinya."}]},
{id:"capital",title:"6. Pasar modal & keterbukaan informasi",description:"Persiapan profesi penunjang dan kewajiban sebagai emiten.",items:[
{id:"c1",text:"Penasihat pasar modal dan profesi penunjang telah dipetakan.",guidance:"Diskusikan kebutuhan penjamin emisi, akuntan publik, dan konsultan hukum."},
{id:"c2",text:"Ketentuan awal OJK dan BEI telah dikaji.",guidance:"Persyaratan berbeda menurut papan pencatatan, sektor, dan aturan berlaku."},
{id:"c3",text:"Rencana due diligence dan ruang data disiapkan.",guidance:"Atur indeks dokumen, penanggung jawab, versi, dan kontrol akses."},
{id:"c4",text:"Informasi material dan potensi keterbukaan diidentifikasi.",guidance:"Buat prosedur pengumpulan, verifikasi, persetujuan, dan pengumuman."},
{id:"c5",text:"Komunikasi investor dan pelaporan pasca-IPO direncanakan.",guidance:"Siapkan narasi berbasis fakta, kalender pelaporan, dan juru bicara."}]},
{id:"risk",title:"7. Risiko, keberlanjutan & reputasi",description:"Risiko non-keuangan yang dapat memengaruhi kelangsungan usaha.",items:[
{id:"r1",text:"Risiko lingkungan dan kewajiban perizinan ditinjau.",guidance:"Sesuaikan dengan dampak dan sektor usaha."},
{id:"r2",text:"Praktik ketenagakerjaan, keselamatan, dan hak pekerja ditinjau.",guidance:"Tinjau kecelakaan kerja, pelatihan, dan hubungan industrial."},
{id:"r3",text:"Risiko sosial, pelanggan, dan rantai pasok dipetakan.",guidance:"Periksa dampak terhadap masyarakat, konsumen, dan pemasok."},
{id:"r4",text:"Risiko siber, privasi, dan kesinambungan operasional ditangani.",guidance:"Uji backup, pemulihan, respons insiden, dan akses pihak ketiga."},
{id:"r5",text:"Isu reputasi dan mekanisme penanganan krisis disiapkan.",guidance:"Tetapkan pemilik isu, alur eskalasi, dan komunikasi krisis."}]}
];
const allItems=sections.flatMap(s=>s.items);
const defaults=():Record<string,Answer>=>Object.fromEntries(allItems.map(i=>[i.id,{status:"NOT_STARTED",evidence:""}]));
const statusLabel:Record<Status,string>={NOT_STARTED:"Belum",IN_PROGRESS:"Dalam proses",READY:"Siap",NA:"Tidak relevan"};
const fmtDate=(s:string)=>new Date(s).toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
export default function IpoReadinessPage(){
const[access,setAccess]=useState("checking"),[loading,setLoading]=useState(true),[docs,setDocs]=useState<Doc[]>([]);
const[answers,setAnswers]=useState<Record<string,Answer>>(defaults),[title,setTitle]=useState("Evaluasi Kesiapan IPO"),[docId,setDocId]=useState(""),[notes,setNotes]=useState("");
const[search,setSearch]=useState(""),[saving,setSaving]=useState(false),[deleting,setDeleting]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
const stats=useMemo(()=>{const v=Object.values(answers),app=v.filter(x=>x.status!=="NA"),ready=app.filter(x=>x.status==="READY").length,progress=app.filter(x=>x.status==="IN_PROGRESS").length,pending=app.filter(x=>x.status==="NOT_STARTED").length;return{total:v.length,ready,progress,pending,na:v.length-app.length,score:app.length?Math.round((ready+progress*.5)/app.length*100):0}},[answers]);
const load=useCallback(async()=>{setLoading(true);try{const r=await fetch("/api/member/tools-bisnis/ipo-readiness",{cache:"no-store",credentials:"same-origin"}),p=await r.json();if(r.status===401){setAccess("login");return}if(r.status===403){setAccess("denied");return}if(!r.ok||!p.success)throw new Error(p.message||"Gagal memuat evaluasi.");setAccess("allowed");setDocs(p.data||[])}catch(e){setError(e instanceof Error?e.message:"Gagal memuat data.");setAccess("denied")}finally{setLoading(false)}},[]);
useEffect(()=>{void load()},[load]);
function update(id:string,patch:Partial<Answer>){setAnswers(old=>({...old,[id]:{...(old[id]||{status:"NOT_STARTED",evidence:""}),...patch}}))}
function fresh(){setDocId("");setTitle("Evaluasi Kesiapan IPO");setAnswers(defaults());setNotes("");setError("");setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
function open(d:Doc){setDocId(d.id);setTitle(d.title);setAnswers({...defaults(),...d.inputData?.answers});setNotes(d.resultData?.notes||"");setNotice("Evaluasi dibuka untuk diperbarui.");setError("");window.scrollTo({top:0,behavior:"smooth"})}
async function save(e:FormEvent){e.preventDefault();setSaving(true);setError("");setNotice("");try{const r=await fetch("/api/member/tools-bisnis/ipo-readiness",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:docId||undefined,title,answers,notes})}),p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menyimpan evaluasi.");const d=p.data as Doc;setDocId(d.id);setDocs(old=>[d,...old.filter(x=>x.id!==d.id)].sort((x,y)=>new Date(y.updatedAt).getTime()-new Date(x.updatedAt).getTime()));setNotice(p.message||"Evaluasi tersimpan.")}catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan.")}finally{setSaving(false)}}
async function remove(id:string){if(!window.confirm("Hapus evaluasi kesiapan IPO ini?"))return;setDeleting(id);try{const r=await fetch("/api/member/tools-bisnis/ipo-readiness",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})}),p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menghapus.");setDocs(old=>old.filter(x=>x.id!==id));if(docId===id)fresh();setNotice("Evaluasi dihapus.")}catch(e){setError(e instanceof Error?e.message:"Gagal menghapus.")}finally{setDeleting("")}}
const visible=docs.filter(d=>d.title.toLowerCase().includes(search.toLowerCase()));
if(loading||access==="checking")return <main className="min-h-screen p-8 text-center">Memeriksa login dan hak akses...</main>;
if(access!=="allowed")return <main className="min-h-screen grid place-items-center p-5"><section className="ir-card ir-gate"><h1>{access==="login"?"Silakan Login":"Tool Masih Terkunci"}</h1><p>{access==="login"?"Login ke akun anggota yang memiliki hak akses Checklist Kesiapan IPO.":"Akun Anda belum memiliki hak akses tool ini. Silakan hubungi Admin."}</p><Link href="/">Kembali ke IdeBisnisPro</Link></section></main>;
return <main className="business-tool-page ir-page"><div className="ir-wrap">
<header className="ir-hero no-print"><Link href="/">← Kembali ke IdeBisnisPro</Link><span>IDEBISNISPRO · CORPORATE TO IPO</span><h1>Checklist Kesiapan IPO</h1><p>Evaluasi kesiapan perusahaan dari sisi legalitas, keuangan, audit, tata kelola, bisnis, pasar modal, dan risiko.</p><div className="ir-pills"><b>{allItems.length} butir evaluasi</b><b>{stats.score}% skor indikatif</b><b>Tanpa poin AI</b></div></header>
<div className="ir-warning no-print"><b>Catatan penting:</b> Checklist ini merupakan alat pemetaan awal, bukan penilaian kelayakan resmi atau jaminan perusahaan dapat melakukan IPO. Persyaratan pencatatan dan penawaran umum bergantung pada ketentuan OJK, BEI, sektor usaha, serta kondisi perusahaan saat proses dilakukan. Verifikasi bersama penasihat hukum, akuntan publik, penjamin emisi, dan profesi penunjang terkait.</div>
{error&&<div className="ir-alert is-error">{error}</div>}{notice&&<div className="ir-alert">{notice}</div>}
<form onSubmit={save}>
<section className="ir-card no-print"><div className="ir-head"><div><small>IDENTITAS EVALUASI</small><h2>Profil penilaian</h2><p>Gunakan satu evaluasi untuk satu perusahaan dan periode.</p></div><button type="button" className="ir-secondary" onClick={fresh}>Evaluasi Baru</button></div><label className="ir-field"><span>Nama perusahaan / evaluasi</span><input value={title} maxLength={140} onChange={e=>setTitle(e.target.value)} required/></label></section>
<section className="ir-card ir-score-card"><p className="ir-print-title">{title}</p><div className="ir-head"><div><small>RINGKASAN KESIAPAN</small><h2>Hasil evaluasi saat ini</h2></div><button type="button" className="ir-secondary no-print" onClick={()=>window.print()}>Cetak / Simpan PDF</button></div><div className="ir-score"><strong>{stats.score}%</strong><span>Skor indikatif kesiapan</span><div className="ir-progress"><i style={{width:stats.score+"%"}}/></div></div><div className="ir-stat-grid"><article><b>{stats.ready}</b><span>Siap</span></article><article><b>{stats.progress}</b><span>Dalam proses</span></article><article><b>{stats.pending}</b><span>Belum</span></article><article><b>{stats.na}</b><span>Tidak relevan</span></article></div><p className="ir-help">Perhitungan internal: Siap = 100%, Dalam proses = 50%, Belum = 0%; Tidak relevan tidak dihitung. Skor ini bukan standar resmi OJK atau BEI.</p></section>
{sections.map(s=><section className="ir-card ir-section" key={s.id}><div className="ir-head"><div><small>{s.items.length} BUTIR</small><h2>{s.title}</h2><p>{s.description}</p></div><span className="ir-section-count">{s.items.filter(i=>answers[i.id]?.status==="READY").length}/{s.items.length} siap</span></div><div className="ir-items">{s.items.map((item,index)=>{const a=answers[item.id]||{status:"NOT_STARTED" as Status,evidence:""};return <article className="ir-item" key={item.id}><div className="ir-item-title"><b>{index+1}. {item.text}</b><p>{item.guidance}</p></div><label className="ir-field"><span>Status</span><select value={a.status} onChange={e=>update(item.id,{status:e.target.value as Status})}><option value="NOT_STARTED">Belum</option><option value="IN_PROGRESS">Dalam proses</option><option value="READY">Siap</option><option value="NA">Tidak relevan</option></select></label><label className="ir-field ir-evidence"><span>Bukti / catatan (opsional)</span><textarea rows={2} maxLength={1000} value={a.evidence} onChange={e=>update(item.id,{evidence:e.target.value})} placeholder="Nama dokumen, tanggal, penanggung jawab, atau tindak lanjut..."/></label><div className="ir-print-answer"><b>Status:</b> {statusLabel[a.status]}{a.evidence?" · "+a.evidence:""}</div></article>})}</div></section>)}
<section className="ir-card no-print"><div className="ir-head"><div><small>CATATAN PENUTUP</small><h2>Prioritas tindak lanjut</h2><p>Catat risiko utama, dokumen yang belum tersedia, dan langkah berikutnya.</p></div></div><label className="ir-field"><span>Catatan manajemen</span><textarea rows={5} maxLength={5000} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Tuliskan prioritas perbaikan, PIC, dan target penyelesaian..."/></label><div className="ir-actions"><button type="submit" disabled={saving||!title.trim()}>{saving?"Menyimpan...":docId?"Simpan Perubahan":"Simpan Evaluasi"}</button></div></section>
</form>
<section className="ir-card ir-print-notes"><h2>Catatan manajemen & prioritas tindak lanjut</h2><p>{notes||"Tidak ada catatan."}</p></section>
<section className="ir-card no-print"><div className="ir-head"><div><small>ARSIP PRIBADI</small><h2>Evaluasi tersimpan</h2><p>Hanya dapat diakses oleh akun anggota yang menyimpannya.</p></div></div><input className="ir-search" placeholder="Cari nama evaluasi..." value={search} onChange={e=>setSearch(e.target.value)}/>{visible.length?visible.map(d=><article className="ir-doc" key={d.id}><div><b>{d.title}</b><span>Diperbarui {fmtDate(d.updatedAt)}</span></div><button type="button" className="ir-secondary" onClick={()=>open(d)}>Buka / Ubah</button><button type="button" className="ir-danger" disabled={deleting===d.id} onClick={()=>void remove(d.id)}>{deleting===d.id?"Menghapus...":"Hapus"}</button></article>):<p className="ir-help">Belum ada evaluasi tersimpan.</p>}</section>
<footer className="ir-footer no-print">Verifikasi seluruh persyaratan terbaru bersama tenaga profesional sebelum mengambil keputusan IPO.</footer>
</div></main>
}
