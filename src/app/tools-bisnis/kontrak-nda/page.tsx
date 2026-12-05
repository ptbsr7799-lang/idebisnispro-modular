"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "../business-tool-page.css";
import "./kontrak-nda.css";

type Template = { id: string; category: string; title: string; description: string; content: string };
type Doc = { id: string; title: string; inputData: { templateId?: string; category?: string }; resultData: { content?: string }; createdAt: string; updatedAt: string };
const templates: Template[] = [
{ id:"pkwt",category:"Hubungan Kerja",title:"Perjanjian Kerja Waktu Tertentu (PKWT)",description:"Kerangka hubungan kerja untuk pekerjaan yang memenuhi persyaratan PKWT.",content:`PERJANJIAN KERJA WAKTU TERTENTU (PKWT)
Nomor: [Nomor dokumen]
Pada [hari/tanggal], di [kota], para pihak:
PIHAK PERTAMA / PERUSAHAAN: [Nama badan usaha], [alamat], diwakili [nama dan jabatan].
PIHAK KEDUA / PEKERJA: [Nama lengkap], [NIK], [alamat].
Sepakat membuat perjanjian berikut.

PASAL 1 — JABATAN DAN PEKERJAAN
Jabatan: [jabatan]. Departemen/lokasi: [lokasi]. Atasan: [nama/jabatan].
Uraian pekerjaan dan hasil yang diharapkan: [uraian tugas terukur].

PASAL 2 — JANGKA WAKTU DAN JENIS PEKERJAAN
Perjanjian berlaku sejak [tanggal mulai] sampai [tanggal selesai] untuk pekerjaan [jenis/sifat pekerjaan].
Para pihak memastikan pekerjaan dan jangka waktu ini memenuhi persyaratan PKWT menurut peraturan ketenagakerjaan. Ketentuan perpanjangan dan berakhirnya hubungan kerja mengikuti hukum yang berlaku.

PASAL 3 — WAKTU DAN TEMPAT KERJA
Lokasi: [alamat]. Hari/jam kerja: [jadwal]. Pengaturan istirahat, lembur, shift, dan hari libur mengikuti ketentuan yang berlaku.

PASAL 4 — UPAH DAN FASILITAS
Upah: Rp[nominal] per [bulan/periode], dibayarkan setiap [tanggal] melalui [metode].
Tunjangan/fasilitas: [rincian]. Pajak dan jaminan sosial diproses sesuai peraturan.

PASAL 5 — HAK DAN KEWAJIBAN
Perusahaan membayar hak pekerja, menyediakan sarana kerja, dan memenuhi kewajiban pemberi kerja.
Pekerja melaksanakan tugas dengan itikad baik, menjaga aset dan informasi perusahaan, serta mematuhi kebijakan kerja yang sah.

PASAL 6 — KERAHASIAAN DAN ASET
Pekerja menjaga informasi rahasia dan menggunakan aset untuk kepentingan pekerjaan. Ketentuan terperinci dapat dibuat dalam NDA terpisah.

PASAL 7 — BERAKHIRNYA HUBUNGAN KERJA
Berakhirnya perjanjian, uang kompensasi PKWT, hak yang belum dibayar, dan administrasi terkait dilaksanakan sesuai peraturan yang berlaku.

PASAL 8 — PERSELISIHAN DAN PENUTUP
Perselisihan diupayakan melalui perundingan bipartit dan mekanisme hukum yang berlaku. Perjanjian dibuat [jumlah] rangkap dan ditandatangani tanpa paksaan.

PERUSAHAAN: [Nama/jabatan]             PEKERJA: [Nama]
Tanda tangan: __________                Tanda tangan: __________
Tanggal: __________                     Tanggal: __________
Lampiran: uraian pekerjaan, jadwal, rincian upah dan kebijakan terkait.`},
{ id:"pkwtt",category:"Hubungan Kerja",title:"Perjanjian Kerja Waktu Tidak Tertentu (PKWTT)",description:"Kerangka perjanjian kerja untuk hubungan kerja waktu tidak tertentu.",content:`PERJANJIAN KERJA WAKTU TIDAK TERTENTU (PKWTT)
Tanggal/tempat: [tanggal], [kota].
PERUSAHAAN: [nama badan usaha, alamat, wakil].
PEKERJA: [nama lengkap, NIK, alamat].

PASAL 1 — PENGANGKATAN DAN JABATAN
Pekerja ditempatkan sebagai [jabatan] pada [departemen/lokasi], dengan tugas [uraian] dan atasan langsung [nama/jabatan].

PASAL 2 — MULAI HUBUNGAN KERJA
Hubungan kerja dimulai pada [tanggal] dan berlangsung untuk waktu tidak tertentu. Masa percobaan, jika diterapkan, harus sesuai ketentuan hukum dan tidak digunakan untuk PKWT.

PASAL 3 — WAKTU DAN TEMPAT KERJA
Lokasi kerja: [alamat]. Hari dan jam kerja: [jadwal]. Istirahat, lembur, shift, dan hari libur mengikuti ketentuan perusahaan dan hukum.

PASAL 4 — UPAH DAN TUNJANGAN
Upah pokok: Rp[nominal] per [bulan/periode]. Tunjangan: [rincian].
Tanggal/metode pembayaran: [rincian]. Pajak dan jaminan sosial sesuai ketentuan.

PASAL 5 — HAK DAN KEWAJIBAN
Perusahaan memenuhi hak pekerja dan menyediakan sarana kerja. Pekerja bekerja profesional, menjaga aset, mengikuti kebijakan yang sah, dan mengungkap konflik kepentingan yang relevan.

PASAL 6 — CUTI, IZIN, DAN FASILITAS
Hak cuti, izin, dan fasilitas mengikuti peraturan perusahaan/perjanjian kerja bersama dan hukum. Rincian khusus: [isi].

PASAL 7 — KERAHASIAAN DAN HASIL KERJA
Pekerja menjaga informasi rahasia. Penggunaan hasil kerja dan kekayaan intelektual diatur secara jelas dalam ketentuan terpisah/lampiran: [isi].

PASAL 8 — DISIPLIN DAN PENGAKHIRAN HUBUNGAN KERJA
Tata tertib, proses pengakhiran hubungan kerja, dan pemenuhan hak para pihak mengikuti peraturan yang berlaku.

PASAL 9 — PERSELISIHAN DAN PENUTUP
Perselisihan diupayakan melalui bipartit dan mekanisme hukum. Perjanjian dibuat [jumlah] rangkap.
PERUSAHAAN: [Nama/jabatan]             PEKERJA: [Nama]
Tanda tangan: __________                Tanda tangan: __________`},
{ id:"nda-karyawan",category:"Kerahasiaan (NDA)",title:"Perjanjian Kerahasiaan Karyawan (NDA)",description:"Melindungi data pelanggan, strategi, harga, proses, dan informasi internal.",content:`PERJANJIAN KERAHASIAAN (NON-DISCLOSURE AGREEMENT)
Tanggal: [tanggal]
PENGUNGKAP: [nama perusahaan, alamat, wakil].
PENERIMA: [nama karyawan, identitas, alamat].

PASAL 1 — INFORMASI RAHASIA
Informasi Rahasia meliputi strategi, harga, data pelanggan/pemasok, informasi keuangan nonpublik, kredensial, proses, desain, dokumen, dan informasi lain yang ditandai atau sewajarnya dipahami rahasia.
Pengecualian: informasi publik bukan akibat pelanggaran, telah dimiliki secara sah sebelumnya, diterima sah dari pihak ketiga tanpa kewajiban rahasia, atau dikembangkan mandiri tanpa menggunakan informasi rahasia.

PASAL 2 — TUJUAN PENGGUNAAN
Penerima hanya menggunakan informasi untuk melaksanakan pekerjaan dan tidak untuk kepentingan pribadi/pihak lain tanpa persetujuan tertulis.

PASAL 3 — KEWAJIBAN PENERIMA
Menjaga informasi dengan kehati-hatian wajar; membatasi akses sesuai kebutuhan kerja; tidak menggandakan, mengirim, atau memublikasikan tanpa otorisasi; menjaga perangkat/akun; dan segera melaporkan dugaan kebocoran.

PASAL 4 — PENGUNGKAPAN YANG DIPERBOLEHKAN
Pengungkapan hanya kepada personel berwenang yang perlu mengetahui atau jika diwajibkan hukum/otoritas. Sepanjang diperbolehkan, Penerima memberi pemberitahuan terlebih dahulu.

PASAL 5 — PENGEMBALIAN DAN PENGHAPUSAN
Saat diminta atau hubungan kerja berakhir, Penerima mengembalikan dokumen/perangkat dan menghapus salinan yang berada dalam kendalinya, kecuali penyimpanan diwajibkan hukum.

PASAL 6 — JANGKA WAKTU
Berlaku sejak ditandatangani dan selama hubungan kerja. Setelahnya, kewajiban berlangsung [jangka waktu] atau selama informasi tetap merupakan rahasia yang dilindungi hukum.

PASAL 7 — HAK DAN PELANGGARAN
Perjanjian tidak mengalihkan kepemilikan informasi atau kekayaan intelektual. Penanganan pelanggaran dan pemulihan dilakukan berdasarkan bukti, prosedur adil, dan hukum.

PASAL 8 — PENUTUP
Perjanjian tunduk pada hukum Republik Indonesia dan ditandatangani para pihak.
PENGUNGKAP: [nama/jabatan]            PENERIMA: [nama]
Tanda tangan: __________                Tanda tangan: __________`},
{ id:"nda-mitra",category:"Kerahasiaan (NDA)",title:"Perjanjian Kerahasiaan Mitra / Vendor",description:"Untuk pertukaran informasi pada penjajakan, pengadaan, atau proyek bersama.",content:`PERJANJIAN KERAHASIAAN MITRA / VENDOR
Tanggal: [tanggal]
PIHAK PERTAMA: [nama badan usaha, alamat, wakil].
PIHAK KEDUA: [nama mitra/vendor, alamat, wakil].

PASAL 1 — TUJUAN
Para pihak bertukar informasi terbatas untuk [tujuan penjajakan/kerja sama/proyek] ("Tujuan").

PASAL 2 — INFORMASI RAHASIA DAN PENGECUALIAN
Informasi Rahasia mencakup data komersial, harga, proposal, spesifikasi, data pelanggan, desain, rencana, dan dokumen nonpublik yang ditandai atau sewajarnya dipahami rahasia.
Tidak termasuk informasi publik bukan karena pelanggaran, telah dimiliki sah sebelumnya, diterima sah dari pihak ketiga, atau dikembangkan mandiri tanpa menggunakan informasi pihak lain.

PASAL 3 — KEWAJIBAN
Masing-masing pihak hanya menggunakan informasi untuk Tujuan, menjaga kerahasiaan dengan langkah wajar, membatasi akses kepada personel yang perlu mengetahui dan terikat kewajiban serupa, serta tidak mengungkapkan kepada pihak lain tanpa persetujuan tertulis.

PASAL 4 — PENGUNGKAPAN WAJIB
Jika diwajibkan hukum/otoritas, pihak terkait hanya mengungkap bagian yang diwajibkan dan, jika diperbolehkan, memberi pemberitahuan sebelumnya.

PASAL 5 — PENGEMBALIAN / PEMUSNAHAN
Atas permintaan tertulis atau berakhirnya Tujuan, penerima mengembalikan atau memusnahkan informasi dan salinannya, kecuali arsip yang wajib disimpan menurut hukum.

PASAL 6 — JANGKA WAKTU
Perjanjian berlaku sejak [tanggal] sampai [tanggal/peristiwa]. Kewajiban kerahasiaan berlangsung [jumlah tahun] setelah berakhir atau selama informasi tetap dilindungi hukum.

PASAL 7 — TIDAK ADA PENGALIHAN HAK / KEWAJIBAN TRANSAKSI
Tidak ada lisensi atau pengalihan hak kekayaan intelektual kecuali disepakati terpisah. NDA tidak mewajibkan para pihak melanjutkan transaksi.

PASAL 8 — HUKUM DAN PERSELISIHAN
Tunduk pada hukum Republik Indonesia. Perselisihan diupayakan melalui musyawarah selama [jumlah] hari, kemudian [forum yang disepakati] sesuai hukum.
PIHAK PERTAMA: [nama/jabatan]          PIHAK KEDUA: [nama/jabatan]
Tanda tangan: __________                Tanda tangan: __________`},
{ id:"jasa-freelance",category:"Jasa / Freelance",title:"Perjanjian Jasa / Freelance",description:"Mengatur ruang lingkup, hasil kerja, jadwal, pembayaran, revisi, dan kerahasiaan.",content:`PERJANJIAN PENYEDIAAN JASA / FREELANCE
Tanggal: [tanggal]
PEMBERI KERJA: [nama, alamat, identitas/wakil].
PENYEDIA JASA: [nama, alamat, identitas].

PASAL 1 — RUANG LINGKUP DAN HASIL
Pekerjaan: [deskripsi dan batas pekerjaan].
Hasil kerja/deliverables: [daftar, format, spesifikasi].
Pengecualian: [pekerjaan di luar ruang lingkup].

PASAL 2 — JADWAL DAN SERAH TERIMA
Tanggal mulai: [tanggal]. Milestone/tenggat: [rincian].
Serah terima melalui [metode]. Pemeriksaan hasil dalam [jumlah] hari kerja. Koreksi: [mekanisme].

PASAL 3 — BIAYA DAN PEMBAYARAN
Nilai jasa: Rp[nominal]. Termin: [uang muka/milestone/pelunasan].
Metode pembayaran: [rincian]. Pajak/biaya lain: [pengaturan].

PASAL 4 — PERUBAHAN DAN REVISI
Termasuk [jumlah] putaran revisi sesuai brief awal. Perubahan ruang lingkup, biaya, atau tenggat disepakati tertulis sebelum dikerjakan.

PASAL 5 — KEWAJIBAN
Pemberi Kerja menyediakan brief, materi, akses, dan umpan balik tepat waktu.
Penyedia Jasa bekerja profesional, menjaga komunikasi, dan menyerahkan hasil sesuai spesifikasi.

PASAL 6 — KEKAYAAN INTELEKTUAL
Kepemilikan, lisensi, waktu efektif, cakupan, dan pengecualian aset pihak ketiga atas hasil kerja: [jelaskan secara tegas]. Pengalihan hak, jika dimaksudkan, dituangkan tertulis sesuai hukum.

PASAL 7 — KERAHASIAAN DAN DATA
Para pihak menjaga informasi rahasia dan menggunakan data hanya untuk pelaksanaan perjanjian. NDA terpisah dapat dilampirkan.

PASAL 8 — PENGAKHIRAN DAN KEADAAN KAHAR
Pengakhiran sebelum selesai dengan pemberitahuan [jumlah] hari dan pembayaran atas pekerjaan yang telah dilaksanakan/diterima. Keadaan kahar diberitahukan segera.

PASAL 9 — PERSELISIHAN DAN PENUTUP
Perselisihan diupayakan melalui musyawarah. Perjanjian tunduk pada hukum Republik Indonesia.
PEMBERI KERJA: [nama]                  PENYEDIA JASA: [nama]
Tanda tangan: __________                Tanda tangan: __________`}
];
const categories = ["Semua", ...Array.from(new Set(templates.map((item) => item.category)))];
const dateLabel = (value: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));

export default function KontrakNdaPage() {
 const [docs,setDocs]=useState<Doc[]>([]),[category,setCategory]=useState("Semua"),[search,setSearch]=useState("");
 const [selected,setSelected]=useState<Template|null>(null),[docId,setDocId]=useState(""),[title,setTitle]=useState(""),[content,setContent]=useState("");
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[deleting,setDeleting]=useState("");
 const [error,setError]=useState(""),[notice,setNotice]=useState(""),[access,setAccess]=useState<"checking"|"allowed"|"login"|"locked">("checking");
 const load=useCallback(async()=>{setLoading(true);setError("");try{const r=await fetch("/api/member/tools-bisnis/kontrak-nda",{credentials:"same-origin",cache:"no-store"});const p=await r.json();if(r.status===401){setAccess("login");return}if(r.status===403){setAccess("locked");return}if(!r.ok||!p.success)throw new Error(p.message||"Dokumen gagal dimuat.");setDocs(Array.isArray(p.data)?p.data:[]);setAccess("allowed")}catch(e){setError(e instanceof Error?e.message:"Dokumen gagal dimuat.")}finally{setLoading(false)}},[]);
 useEffect(()=>{void load()},[load]);
 const visible=useMemo(()=>templates.filter(t=>(category==="Semua"||t.category===category)&&[t.title,t.category,t.description].some(v=>v.toLowerCase().includes(search.toLowerCase()))),[category,search]);
 function start(t:Template){setSelected(t);setDocId("");setTitle(t.title);setContent(t.content);setError("");setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
 function blank(){setSelected(null);setDocId("");setTitle("Dokumen Perjanjian Baru");setContent("DOKUMEN PERJANJIAN\n\nTanggal: [Tanggal]\nTempat: [Kota]\n\nPARA PIHAK\nPihak Pertama: [Nama dan identitas]\nPihak Kedua: [Nama dan identitas]\n\nPASAL 1 — MAKSUD DAN TUJUAN\n[Isi tujuan]\n\nPASAL 2 — HAK DAN KEWAJIBAN\n[Isi hak dan kewajiban]\n\nPASAL 3 — JANGKA WAKTU\n[Isi jangka waktu]\n\nPASAL 4 — KETENTUAN LAIN\n[Isi ketentuan]\n\nPENUTUP\n[Isi penutup dan tanda tangan para pihak]");setError("");setNotice("")}
 function openDoc(d:Doc){setSelected(templates.find(t=>t.id===d.inputData?.templateId)||null);setDocId(d.id);setTitle(d.title);setContent(d.resultData?.content||"");setNotice("Dokumen tersimpan dibuka untuk diedit.");setError("");window.scrollTo({top:0,behavior:"smooth"})}
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();setSaving(true);setError("");setNotice("");try{const r=await fetch("/api/member/tools-bisnis/kontrak-nda",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:docId||undefined,title,templateId:selected?.id||"kontrak-custom",category:selected?.category||"Umum",content})});const p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menyimpan.");const d=p.data as Doc;setDocId(d.id);setDocs(cur=>[d,...cur.filter(x=>x.id!==d.id)].sort((a,b)=>new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime()));setNotice(p.message||"Dokumen tersimpan.")}catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan.")}finally{setSaving(false)}}
 async function remove(id:string){if(!window.confirm("Hapus dokumen ini? Dokumen yang dihapus tidak dapat dipulihkan."))return;setDeleting(id);setError("");try{const r=await fetch("/api/member/tools-bisnis/kontrak-nda",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menghapus.");setDocs(cur=>cur.filter(x=>x.id!==id));if(docId===id){setDocId("");setSelected(null);setTitle("");setContent("")}setNotice(p.message||"Dokumen dihapus.")}catch(e){setError(e instanceof Error?e.message:"Gagal menghapus.")}finally{setDeleting("")}}
 if(loading||access==="checking")return <main className="min-h-screen bg-slate-50 p-6 text-center text-sm text-slate-500">Memeriksa login dan hak akses Template Kontrak Kerja & NDA...</main>;
 if(access!=="allowed"){const login=access==="login";return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5"><section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm"><div className="text-3xl">{login?"🔐":"🔒"}</div><h1 className="mt-4 text-xl font-extrabold text-slate-900">{login?"Silakan Login":"Tool Masih Terkunci"}</h1><p className="mt-2 text-sm leading-6 text-slate-600">{login?"Login ke akun anggota yang memiliki hak akses Template Kontrak Kerja & NDA.":"Akun Anda belum memiliki hak akses tool ini. Silakan hubungi Admin."}</p><Link href="/" className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white">Kembali ke IdeBisnisPro</Link></section></main>}
 return <main className="business-tool-page contract-tool"><div className="contract-shell">
 <header className="contract-hero no-print"><Link href="/" className="contract-back">← Kembali ke IdeBisnisPro</Link><span className="contract-eyebrow">IDEBISNISPRO · DOKUMEN BISNIS</span><h1>Template Kontrak Kerja & NDA</h1><p>Pilih draf, lengkapi data para pihak, edit klausul, lalu simpan atau cetak menjadi PDF.</p><div className="contract-stats"><span><strong>{templates.length}</strong> template</span><span><strong>{docs.length}</strong> dokumen tersimpan</span><span>Tanpa biaya poin AI</span></div></header>
 <div className="contract-legal-note no-print"><strong>Catatan penting:</strong> Ini adalah draf awal, bukan nasihat hukum atau jaminan kepatuhan. Sesuaikan dengan fakta hubungan para pihak dan peraturan Indonesia yang berlaku saat penandatanganan. Khusus PKWT, pastikan jenis pekerjaan dan jangka waktunya memenuhi persyaratan hukum. Mintakan pemeriksaan praktisi hukum/ketenagakerjaan sebelum ditandatangani.</div>
 {error&&<div className="contract-alert is-error" role="alert">{error}</div>}{notice&&<div className="contract-alert is-success" role="status">{notice}</div>}
 {(selected||docId||title)&&content?<section className="contract-editor"><div className="contract-section-heading no-print"><div><span className="contract-eyebrow">EDITOR DOKUMEN</span><h2>{docId?"Edit dokumen tersimpan":"Sesuaikan draf dokumen"}</h2><p>Ganti seluruh placeholder dalam tanda kurung siku dan hapus klausul yang tidak relevan.</p></div><button type="button" className="contract-secondary" onClick={()=>{setSelected(null);setDocId("");setTitle("");setContent("");setNotice("")}}>Tutup editor</button></div><form onSubmit={save}><label className="contract-title-field">Nama dokumen<input value={title} maxLength={140} onChange={e=>setTitle(e.target.value)} required/></label><label className="contract-content-field">Isi dokumen<textarea value={content} maxLength={30000} rows={26} onChange={e=>setContent(e.target.value)} required/><pre className="contract-print-content">{content}</pre></label><div className="contract-editor-actions no-print"><button type="submit" disabled={saving||content.trim().length<30}>{saving?"Menyimpan...":docId?"Simpan Perubahan":"Simpan ke Dokumen Saya"}</button><button type="button" className="contract-secondary" onClick={()=>window.print()}>Cetak / Simpan PDF</button><span>{content.length.toLocaleString("id-ID")} / 30.000 karakter</span></div></form></section>:null}
 <section className="contract-library no-print"><div className="contract-section-heading"><div><span className="contract-eyebrow">PERPUSTAKAAN TEMPLATE</span><h2>Pilih dokumen yang dibutuhkan</h2><p>Template dapat disunting dan disimpan sebagai dokumen pribadi.</p></div><button type="button" className="contract-secondary" onClick={blank}>＋ Buat Dokumen Kosong</button></div><div className="contract-filter-row"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari nama dokumen atau topik..." aria-label="Cari template"/><select value={category} onChange={e=>setCategory(e.target.value)} aria-label="Filter kategori">{categories.map(c=><option key={c}>{c}</option>)}</select></div><div className="contract-template-grid">{visible.map((t,i)=><article className="contract-template-card" key={t.id}><div className="contract-card-top"><span>{String(i+1).padStart(2,"0")}</span><small>{t.category}</small></div><h3>{t.title}</h3><p>{t.description}</p><button type="button" onClick={()=>start(t)}>Gunakan Template <span>→</span></button></article>)}</div>{!visible.length&&<div className="contract-empty">Template tidak ditemukan. Coba kata kunci lain.</div>}</section>
 <section className="contract-saved no-print"><div className="contract-section-heading"><div><span className="contract-eyebrow">ARSIP PRIBADI</span><h2>Dokumen saya</h2><p>Dokumen hanya dapat dibuka dari akun anggota yang menyimpannya.</p></div><span className="contract-count">{docs.length} dokumen</span></div>{docs.length?<div className="contract-saved-list">{docs.map(d=><article className="contract-saved-row" key={d.id}><div className="contract-saved-icon">DOC</div><div className="contract-saved-info"><strong>{d.title}</strong><span>{d.inputData?.category||"Umum"} · Diperbarui {dateLabel(d.updatedAt)}</span></div><button type="button" onClick={()=>openDoc(d)}>Buka / Ubah</button><button type="button" className="contract-delete" disabled={deleting===d.id} onClick={()=>void remove(d.id)}>{deleting===d.id?"Menghapus...":"Hapus"}</button></article>)}</div>:<div className="contract-empty">Belum ada dokumen. Pilih template untuk membuat dokumen pertama.</div>}</section>
 <footer className="contract-footer no-print">Periksa identitas, kewenangan penandatangan, upah, jangka waktu, dan klausul penyelesaian sengketa sebelum dokumen ditandatangani.</footer>
 </div></main>
}