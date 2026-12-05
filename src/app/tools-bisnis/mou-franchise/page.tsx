"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "../business-tool-page.css";
import "./mou-franchise.css";

type Template={id:string;category:string;title:string;description:string;content:string};
type Doc={id:string;title:string;inputData:{templateId?:string;category?:string};resultData:{content?:string};createdAt:string;updatedAt:string};
const templates:Template[]=[
{id:"mou-penjajakan",category:"MoU & Penjajakan",title:"MoU Penjajakan Kerja Sama",description:"Mencatat maksud penjajakan, ruang lingkup awal, kerahasiaan, dan langkah lanjutan tanpa otomatis mewajibkan transaksi.",content:`MEMORANDUM OF UNDERSTANDING (MoU)
PENJAJAKAN KERJA SAMA

Nomor: [Nomor dokumen]
Tanggal: [Tanggal] | Tempat: [Kota]

PARA PIHAK
1. [Nama badan usaha/orang], berkedudukan di [alamat], diwakili [nama dan jabatan], selanjutnya disebut PIHAK PERTAMA.
2. [Nama badan usaha/orang], berkedudukan di [alamat], diwakili [nama dan jabatan], selanjutnya disebut PIHAK KEDUA.

PASAL 1 — LATAR BELAKANG DAN TUJUAN
Para pihak bermaksud menjajaki peluang kerja sama di bidang [bidang usaha] untuk [tujuan dan manfaat yang diharapkan].

PASAL 2 — RUANG LINGKUP PENJAJAKAN
Penjajakan dapat meliputi [diskusi bisnis], [pertukaran informasi], [studi kelayakan], [uji pasar], dan [kegiatan lain]. Rincian pelaksanaan akan dituangkan dalam perjanjian definitif apabila disepakati.

PASAL 3 — PERAN AWAL PARA PIHAK
PIHAK PERTAMA: [kontribusi/informasi/tanggung jawab awal].
PIHAK KEDUA: [kontribusi/informasi/tanggung jawab awal].
Tidak ada kewajiban investasi atau pembelian sebelum disepakati secara tertulis dalam dokumen terpisah.

PASAL 4 — BIAYA PENJAJAKAN
Masing-masing pihak menanggung biayanya sendiri, kecuali pengeluaran bersama yang sebelumnya disetujui tertulis oleh para pihak: [mekanisme].

PASAL 5 — KERAHASIAAN
Informasi nonpublik yang dipertukarkan hanya digunakan untuk tujuan penjajakan dan tidak diungkapkan kepada pihak lain tanpa persetujuan tertulis, kecuali diwajibkan hukum. Para pihak dapat menandatangani NDA terpisah.

PASAL 6 — SIFAT MoU
Kecuali ketentuan kerahasiaan, penggunaan informasi, biaya yang telah disetujui, dan penyelesaian perselisihan apabila secara tegas dimaksudkan mengikat, MoU ini merupakan catatan maksud penjajakan dan bukan kewajiban untuk menyelesaikan transaksi atau membentuk usaha patungan.

PASAL 7 — JANGKA WAKTU DAN PENGAKHIRAN
Berlaku sejak [tanggal] sampai [tanggal/peristiwa], dan dapat diperpanjang berdasarkan persetujuan tertulis. Salah satu pihak dapat mengakhiri dengan pemberitahuan [jumlah] hari.

PASAL 8 — LANGKAH SELANJUTNYA
Target kegiatan: [aktivitas], penanggung jawab: [nama], tenggat: [tanggal]. Perjanjian definitif, bila ada, akan mengatur seluruh hak dan kewajiban secara rinci.

PASAL 9 — PENYELESAIAN PERBEDAAN
Para pihak mengutamakan musyawarah. Jika tidak tercapai, mekanisme yang disepakati: [mekanisme/forum] sesuai hukum yang berlaku.

PIHAK PERTAMA                         PIHAK KEDUA
Nama/Jabatan: [....]                  Nama/Jabatan: [....]
Tanda tangan: __________              Tanda tangan: __________
Tanggal: __________                    Tanggal: __________`},
{id:"kerjasama-operasional",category:"Kemitraan Usaha",title:"Perjanjian Kerja Sama Operasional",description:"Mengatur pembagian peran, kontribusi modal/aset, pendapatan, biaya, risiko, dan pelaporan.",content:`PERJANJIAN KERJA SAMA OPERASIONAL

Nomor: [Nomor] | Tanggal: [Tanggal] | Tempat: [Kota]

PIHAK PERTAMA: [Nama/identitas/badan usaha, alamat, wakil].
PIHAK KEDUA: [Nama/identitas/badan usaha, alamat, wakil].
Para pihak sepakat sebagai berikut.

PASAL 1 — MAKSUD DAN RUANG LINGKUP
Kerja sama dilakukan untuk menjalankan [jenis kegiatan/usaha] di [wilayah/lokasi] dengan target [tujuan terukur]. Kegiatan di luar ruang lingkup memerlukan persetujuan tertulis.

PASAL 2 — KONTRIBUSI PARA PIHAK
PIHAK PERTAMA memberikan [uang/aset/tempat/keahlian] dengan nilai dan jadwal [rincian].
PIHAK KEDUA memberikan [uang/aset/operasional/jaringan] dengan nilai dan jadwal [rincian].
Bukti setoran, kepemilikan aset, dan penggunaan aset dicatat dalam lampiran.

PASAL 3 — TUGAS DAN WEWENANG
PIHAK PERTAMA bertanggung jawab atas [tugas], dengan kewenangan [batas kewenangan].
PIHAK KEDUA bertanggung jawab atas [tugas], dengan kewenangan [batas kewenangan].
Keputusan strategis yang memerlukan persetujuan bersama: [daftar].

PASAL 4 — PENDAPATAN, BIAYA, DAN PEMBAGIAN HASIL
Definisi pendapatan bersih/laba yang dibagikan: [rumus dan komponen].
Pembagian hasil: PIHAK PERTAMA [persentase]% dan PIHAK KEDUA [persentase]%.
Periode perhitungan dan pembayaran: [jadwal]. Pajak, cadangan, dan biaya yang dapat dikurangkan: [rincian].
Kerugian dan kebutuhan tambahan dana ditangani menurut [mekanisme yang disepakati], bukan otomatis dianggap sebagai kewajiban tanpa batas.

PASAL 5 — PEMBUKUAN DAN PELAPORAN
Pencatatan menggunakan [sistem], rekening operasional [rincian], laporan diberikan setiap [periode]. Masing-masing pihak berhak memeriksa dokumen yang relevan dengan pemberitahuan wajar.

PASAL 6 — KEPEMILIKAN ASET DAN KEKAYAAN INTELEKTUAL
Aset yang dibawa masing-masing pihak tetap milik [pemilik], kecuali dialihkan secara tertulis. Merek, materi, data, dan hasil kerja digunakan berdasarkan lisensi/izin [rincian].

PASAL 7 — KEPATUHAN DAN PERIZINAN
Para pihak menjalankan kegiatan sesuai perizinan, standar keselamatan, perlindungan konsumen, perpajakan, ketenagakerjaan, dan ketentuan lain yang berlaku. Penanggung jawab perizinan: [pihak dan rincian].

PASAL 8 — JANGKA WAKTU, EVALUASI, DAN PENGAKHIRAN
Berlaku [jangka waktu] sejak [tanggal]. Evaluasi dilakukan setiap [periode]. Pengakhiran, masa perbaikan, penyelesaian kewajiban, dan pembagian aset/hasil akhir: [mekanisme].

PASAL 9 — WANPRESTASI DAN KEADAAN KAHAR
Pemberitahuan pelanggaran, waktu perbaikan [jumlah] hari, konsekuensi yang proporsional, serta tata cara keadaan kahar: [rincian].

PASAL 10 — PERSELISIHAN DAN PENUTUP
Musyawarah selama [jumlah] hari, kemudian [mediasi/forum yang disepakati]. Perjanjian dan lampirannya merupakan keseluruhan kesepakatan para pihak.

PIHAK PERTAMA                         PIHAK KEDUA
Nama/Jabatan: [....]                  Nama/Jabatan: [....]
Tanda tangan: __________              Tanda tangan: __________`},
{id:"kemitraan-modal",category:"Kemitraan Usaha",title:"Perjanjian Kemitraan dan Bagi Hasil",description:"Untuk kerja sama pemilik modal dan mitra pengelola dengan formula hasil dan risiko yang jelas.",content:`PERJANJIAN KEMITRAAN DAN BAGI HASIL

Tanggal: [Tanggal] | Tempat: [Kota]
MITRA MODAL: [Nama, identitas, alamat].
MITRA PENGELOLA: [Nama/badan usaha, identitas, alamat].

PASAL 1 — MODEL DAN TUJUAN KEMITRAAN
Para pihak bekerja sama menjalankan [usaha/proyek] dengan model [bagi hasil/imbalan jasa/struktur lain]. Perjanjian ini tidak membentuk hubungan kerja, keagenan, atau badan hukum baru kecuali secara tegas disepakati dan memenuhi ketentuan hukum.

PASAL 2 — MODAL DAN PENGGUNAANNYA
Kontribusi modal: Rp[nominal], disetor [tanggal/tahapan] ke [rekening/metode]. Penggunaan dana dibatasi untuk [rincian anggaran]. Pengeluaran di luar anggaran di atas Rp[nominal] memerlukan persetujuan [pihak].

PASAL 3 — TUGAS MITRA PENGELOLA
Mitra pengelola menjalankan [operasional, pemasaran, SDM, pembelian], menjaga bukti transaksi, dan melaporkan kinerja. Target awal: [target dan indikator].

PASAL 4 — PERHITUNGAN DAN PEMBAGIAN HASIL
Dasar perhitungan hasil: [definisi pendapatan dikurangi biaya yang disepakati, pajak, cadangan].
Porsi MITRA MODAL: [persentase]%. Porsi MITRA PENGELOLA: [persentase]%.
Pembayaran dilakukan [periode] setelah laporan disetujui. Tidak ada jaminan keuntungan tetap kecuali struktur kewajiban lain yang sah dan dinyatakan secara tegas.

PASAL 5 — KERUGIAN DAN TAMBAHAN MODAL
Perlakuan kerugian usaha, kerusakan aset, dan kebutuhan tambahan modal: [rumus dan batas tanggung jawab]. Tidak ada kewajiban setoran tambahan tanpa persetujuan tertulis.

PASAL 6 — TRANSPARANSI DAN AUDIT
Laporan kas, penjualan, biaya, persediaan, dan kewajiban disampaikan [periode]. Hak pemeriksaan dan mekanisme keberatan: [rincian].

PASAL 7 — LARANGAN DAN KONFLIK KEPENTINGAN
Para pihak tidak menyalahgunakan dana, data, atau aset usaha. Konflik kepentingan wajib diungkapkan dan ditangani melalui [prosedur].

PASAL 8 — JANGKA WAKTU DAN PENGAKHIRAN
Jangka waktu [periode]. Pengakhiran, pengembalian modal jika ada, penjualan aset, pembayaran kewajiban, dan penyelesaian saldo akhir: [mekanisme dan urutan].

PASAL 9 — KERAHASIAAN DAN HAK KEKAYAAN INTELEKTUAL
Informasi rahasia dijaga. Merek, metode, materi, dan data milik masing-masing pihak tidak beralih kecuali berdasarkan lisensi/pengalihan tertulis.

PASAL 10 — PERSELISIHAN DAN PENUTUP
Musyawarah, kemudian [mediasi/forum]. Perjanjian tunduk pada hukum Republik Indonesia sepanjang relevan.

MITRA MODAL                           MITRA PENGELOLA
Nama: [....]                          Nama: [....]
Tanda tangan: __________              Tanda tangan: __________`},
{id:"franchise",category:"Waralaba / Franchise",title:"Kerangka Perjanjian Waralaba (Franchise)",description:"Kerangka hubungan pemberi dan penerima waralaba: merek, sistem, biaya, dukungan, wilayah, dan standar.",content:`KERANGKA PERJANJIAN WARALABA (FRANCHISE)

Nomor: [Nomor] | Tanggal: [Tanggal]
PEMBERI WARALABA: [Nama badan usaha, alamat, wakil].
PENERIMA WARALABA: [Nama badan usaha/orang, alamat, wakil].

PASAL 1 — OBJEK DAN STATUS USAHA
Pemberi memberikan hak kepada Penerima untuk menjalankan usaha [jenis usaha] dengan menggunakan merek/sistem [identitas] pada lokasi/wilayah [alamat/wilayah], sesuai perjanjian dan ketentuan waralaba yang berlaku. Para pihak wajib memastikan model usaha memenuhi kriteria dan persyaratan hukum waralaba sebelum ditawarkan atau dijalankan sebagai waralaba.

PASAL 2 — HAK KEKAYAAN INTELEKTUAL DAN LISENSI
Merek, logo, materi, rahasia dagang, dan sistem tetap dimiliki [pemilik]. Lisensi terbatas diberikan untuk [wilayah, media, tujuan, masa berlaku], tidak dapat dialihkan atau disublisensikan tanpa izin tertulis.

PASAL 3 — BIAYA DAN PEMBAYARAN
Biaya awal: Rp[nominal] dengan rincian [komponen].
Royalti: [persentase/nominal] dari [dasar perhitungan], dibayar [periode].
Biaya pemasaran bersama, sistem, pelatihan, dan biaya lain: [rincian]. Semua pungutan dan pajak dijelaskan secara transparan.

PASAL 4 — DUKUNGAN PEMBERI WARALABA
Dukungan meliputi pelatihan awal, manual operasional, pembukaan gerai, pemasaran, sistem teknologi, dan pendampingan [rincian, jadwal, standar layanan].

PASAL 5 — KEWAJIBAN PENERIMA WARALABA
Mengikuti standar merek dan operasional, menjaga mutu, menggunakan pemasok yang disetujui secara wajar, menyampaikan laporan akurat, membayar kewajiban tepat waktu, dan memperoleh izin lokasi/usaha yang menjadi tanggung jawabnya.

PASAL 6 — LOKASI DAN WILAYAH
Alamat gerai: [alamat]. Wilayah eksklusif/non-eksklusif: [batas peta/deskripsi]. Aturan pembukaan gerai tambahan, penjualan daring, dan pelanggan lintas wilayah: [rincian].

PASAL 7 — STANDAR, PEMERIKSAAN, DAN PERBAIKAN
Standar produk/layanan, jam operasional, audit, inspeksi, perlindungan data pelanggan, dan masa perbaikan atas ketidaksesuaian: [rincian].

PASAL 8 — PERIZINAN DAN DOKUMEN WARALABA
Para pihak bertanggung jawab memenuhi kewajiban pendaftaran, prospektus, perjanjian, perizinan, dan dokumen/sertifikat yang diwajibkan otoritas sesuai ketentuan terbaru. Penanggung jawab dan tenggat: [rincian]. Jangan menandatangani atau memasarkan skema sebagai waralaba sebelum status dan kewajiban hukumnya diverifikasi.

PASAL 9 — JANGKA WAKTU DAN PERPANJANGAN
Berlaku [jangka waktu] sejak [tanggal]. Syarat perpanjangan, evaluasi, biaya, dan pembaruan dokumen: [rincian].

PASAL 10 — PENGAKHIRAN DAN DAMPAKNYA
Alasan pengakhiran, pemberitahuan, masa perbaikan, penghentian penggunaan merek, pengembalian manual/aset, penyelesaian stok, dan kewajiban yang masih berjalan: [rincian].

PASAL 11 — KERAHASIAAN DAN LARANGAN PENGALIHAN
Informasi sistem dan rahasia dagang dijaga. Pengalihan hak/gerai kepada pihak lain memerlukan persetujuan tertulis dan pemenuhan persyaratan hukum.

PASAL 12 — PERSELISIHAN DAN PENUTUP
Musyawarah selama [jumlah] hari, kemudian [mediasi/forum]. Lampiran: daftar biaya, manual operasi, standar mutu, wilayah, jadwal dukungan, dan dokumen legal.

PEMBERI WARALABA                    PENERIMA WARALABA
Nama/Jabatan: [....]                Nama/Jabatan: [....]
Tanda tangan: __________            Tanda tangan: __________`},
{id:"reseller-distributor",category:"Distribusi & Reseller",title:"Perjanjian Distributor / Reseller",description:"Mengatur wilayah penjualan, harga, target, stok, pembayaran, retur, merek, dan larangan yang relevan.",content:`PERJANJIAN DISTRIBUTOR / RESELLER

Tanggal: [Tanggal] | Tempat: [Kota]
PEMASOK: [Nama badan usaha, alamat, wakil].
DISTRIBUTOR/RESELLER: [Nama badan usaha/orang, alamat, wakil].

PASAL 1 — PENUNJUKAN DAN PRODUK
Pemasok menunjuk pihak kedua untuk memasarkan/menjual [produk dan SKU] melalui kanal [kanal] pada wilayah [wilayah]. Status hubungan: [distributor/reseller], bukan otomatis agen atau pekerja.

PASAL 2 — WILAYAH DAN KANAL PENJUALAN
Hak penjualan bersifat [eksklusif/non-eksklusif]. Batas wilayah, kanal daring, pelanggan khusus, dan penjualan lintas wilayah: [rincian].

PASAL 3 — HARGA, PESANAN, DAN PEMBAYARAN
Daftar harga dan diskon tercantum dalam lampiran. Minimum pemesanan: [jumlah]. Pembayaran: [tunai/termin], jatuh tempo [hari]. Perubahan harga diberitahukan [periode] sebelumnya.

PASAL 4 — TARGET DAN PEMASARAN
Target penjualan [jumlah/periode] dan evaluasi [periode]. Materi promosi dan penggunaan merek harus sesuai pedoman pemasok. Konsekuensi target tidak tercapai: [evaluasi/perbaikan], bukan sanksi sepihak yang tidak disepakati.

PASAL 5 — STOK, PENGIRIMAN, DAN RISIKO
Kepemilikan barang dan peralihan risiko terjadi pada [titik serah]. Pengiriman, biaya, pemeriksaan, barang rusak/hilang, dan pencatatan stok: [rincian].

PASAL 6 — RETUR, GARANSI, DAN KELUHAN KONSUMEN
Syarat retur, produk cacat, kedaluwarsa (jika relevan), garansi, penggantian, dan penanganan keluhan: [prosedur dan tenggat]. Para pihak mematuhi perlindungan konsumen.

PASAL 7 — DATA DAN INFORMASI RAHASIA
Data pelanggan digunakan hanya untuk tujuan transaksi dan sesuai hukum perlindungan data. Informasi harga khusus dan strategi dijaga kerahasiaannya.

PASAL 8 — KEPATUHAN DAN PERIZINAN
Masing-masing pihak memenuhi kewajiban perizinan, pajak, label/standar produk, dan ketentuan perdagangan yang menjadi tanggung jawabnya.

PASAL 9 — JANGKA WAKTU DAN PENGAKHIRAN
Berlaku [periode]. Pengakhiran, penyelesaian pesanan, stok tersisa, piutang, penggunaan merek, dan pengembalian materi: [rincian].

PASAL 10 — PERSELISIHAN DAN PENUTUP
Musyawarah, kemudian [mediasi/forum]. Perubahan hanya sah secara tertulis dan disetujui para pihak.

PEMASOK                              DISTRIBUTOR/RESELLER
Nama/Jabatan: [....]                 Nama/Jabatan: [....]
Tanda tangan: __________             Tanda tangan: __________`},
{id:"kolaborasi-proyek",category:"Kolaborasi Proyek",title:"Perjanjian Kolaborasi Proyek Bisnis",description:"Kerja sama proyek tertentu dengan milestone, deliverables, anggaran, kepemilikan hasil, dan pembagian tanggung jawab.",content:`PERJANJIAN KOLABORASI PROYEK BISNIS

Tanggal: [Tanggal] | Tempat: [Kota]
PIHAK PERTAMA: [Nama/identitas/badan usaha, alamat, wakil].
PIHAK KEDUA: [Nama/identitas/badan usaha, alamat, wakil].

PASAL 1 — PROYEK DAN HASIL
Nama proyek: [nama]. Tujuan: [tujuan]. Ruang lingkup dan hasil akhir (deliverables): [daftar, format, kriteria penerimaan]. Pekerjaan di luar ruang lingkup harus disetujui tertulis.

PASAL 2 — TATA KELOLA DAN PENANGGUNG JAWAB
Penanggung jawab PIHAK PERTAMA: [nama/tugas]. Penanggung jawab PIHAK KEDUA: [nama/tugas]. Keputusan, rapat, eskalasi, dan persetujuan perubahan: [prosedur].

PASAL 3 — JADWAL DAN MILESTONE
Tahap 1: [hasil dan tanggal]. Tahap 2: [hasil dan tanggal]. Tahap 3: [hasil dan tanggal]. Keterlambatan, pemberitahuan, dan revisi jadwal: [mekanisme].

PASAL 4 — ANGGARAN DAN PEMBAYARAN
Anggaran maksimal: Rp[nominal]. Kontribusi tiap pihak: [rincian]. Termin pembayaran/penggantian biaya: [jadwal, dokumen bukti, rekening]. Persetujuan biaya tambahan: [batas dan pejabat].

PASAL 5 — PENERIMAAN HASIL DAN PERUBAHAN
Kriteria uji dan penerimaan: [rincian]. Masa pemeriksaan [jumlah] hari. Revisi yang termasuk: [jumlah/jenis]. Perubahan ruang lingkup berdampak pada biaya/jadwal hanya setelah persetujuan tertulis.

PASAL 6 — KEKAYAAN INTELEKTUAL
Aset/prakarya sebelum proyek tetap milik pemilik awal. Kepemilikan atau lisensi hasil proyek, kode, desain, materi, dan data: [pilihan, cakupan, wilayah, masa, biaya]. Hak pihak ketiga harus diungkapkan.

PASAL 7 — KERAHASIAAN DAN DATA
Informasi rahasia dan data hanya digunakan untuk proyek, akses dibatasi, dan insiden dilaporkan segera. Penghapusan/pengembalian data saat proyek selesai: [mekanisme].

PASAL 8 — JAMINAN, RISIKO, DAN TANGGUNG JAWAB
Standar kualitas, batas tanggung jawab yang sah, asuransi (jika ada), keamanan kerja, dan penanganan klaim: [rincian]. Tidak ada jaminan hasil komersial kecuali dinyatakan tegas.

PASAL 9 — JANGKA WAKTU DAN PENGAKHIRAN
Berlaku sampai [tanggal/peristiwa]. Pengakhiran karena pelanggaran, kegagalan milestone, keadaan kahar, serta penyelesaian pembayaran dan hasil parsial: [mekanisme].

PASAL 10 — PERSELISIHAN DAN PENUTUP
Musyawarah, kemudian [mediasi/forum]. Lampiran ruang lingkup, jadwal, anggaran, dan spesifikasi menjadi bagian perjanjian.

PIHAK PERTAMA                         PIHAK KEDUA
Nama/Jabatan: [....]                  Nama/Jabatan: [....]
Tanda tangan: __________              Tanda tangan: __________`},
];
const categories=["Semua",...Array.from(new Set(templates.map(t=>t.category)))];
const dateLabel=(v:string)=>new Intl.DateTimeFormat("id-ID",{dateStyle:"medium",timeStyle:"short"}).format(new Date(v));
export default function MouFranchisePage(){
 const [docs,setDocs]=useState<Doc[]>([]),[category,setCategory]=useState("Semua"),[search,setSearch]=useState("");
 const [selected,setSelected]=useState<Template|null>(null),[docId,setDocId]=useState(""),[title,setTitle]=useState(""),[content,setContent]=useState("");
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[deleting,setDeleting]=useState(""),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [access,setAccess]=useState<"checking"|"allowed"|"login"|"locked">("checking");
 const load=useCallback(async()=>{setLoading(true);setError("");try{const r=await fetch("/api/member/tools-bisnis/mou-franchise",{credentials:"same-origin",cache:"no-store"});const p=await r.json();if(r.status===401){setAccess("login");return}if(r.status===403){setAccess("locked");return}if(!r.ok||!p.success)throw new Error(p.message||"Dokumen gagal dimuat.");setDocs(Array.isArray(p.data)?p.data:[]);setAccess("allowed")}catch(e){setError(e instanceof Error?e.message:"Dokumen gagal dimuat.")}finally{setLoading(false)}},[]);
 useEffect(()=>{void load()},[load]);
 const visible=useMemo(()=>templates.filter(t=>(category==="Semua"||t.category===category)&&[t.title,t.category,t.description].some(v=>v.toLowerCase().includes(search.toLowerCase()))),[category,search]);
 function start(t:Template){setSelected(t);setDocId("");setTitle(t.title);setContent(t.content);setError("");setNotice("");window.scrollTo({top:0,behavior:"smooth"})}
 function blank(){setSelected(null);setDocId("");setTitle("Perjanjian Kerja Sama Baru");setContent("PERJANJIAN KERJA SAMA\n\nTanggal: [Tanggal]\nTempat: [Kota]\n\nPARA PIHAK\nPihak Pertama: [Nama dan identitas]\nPihak Kedua: [Nama dan identitas]\n\nPASAL 1 — MAKSUD DAN TUJUAN\n[Uraikan tujuan dan ruang lingkup]\n\nPASAL 2 — KONTRIBUSI DAN TANGGUNG JAWAB\n[Uraikan kontribusi, tugas, dan wewenang masing-masing pihak]\n\nPASAL 3 — BIAYA DAN PEMBAYARAN\n[Uraikan nilai, termin, dan bukti pembayaran]\n\nPASAL 4 — JANGKA WAKTU DAN PENGAKHIRAN\n[Uraikan jangka waktu dan prosedur pengakhiran]\n\nPASAL 5 — PERSELISIHAN DAN PENUTUP\n[Uraikan mekanisme penyelesaian dan tanda tangan]");setError("");setNotice("");}
 function openDoc(d:Doc){setSelected(templates.find(t=>t.id===d.inputData?.templateId)||null);setDocId(d.id);setTitle(d.title);setContent(d.resultData?.content||"");setNotice("Draf tersimpan dibuka untuk diedit.");setError("");window.scrollTo({top:0,behavior:"smooth"})}
 async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();setSaving(true);setError("");setNotice("");try{const r=await fetch("/api/member/tools-bisnis/mou-franchise",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:docId||undefined,title,templateId:selected?.id||"custom",category:selected?.category||"Umum",content})});const p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menyimpan.");const d=p.data as Doc;setDocId(d.id);setDocs(cur=>[d,...cur.filter(x=>x.id!==d.id)].sort((a,b)=>new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime()));setNotice(p.message||"Draf berhasil disimpan.")}catch(e){setError(e instanceof Error?e.message:"Gagal menyimpan.")}finally{setSaving(false)}}
 async function remove(id:string){if(!window.confirm("Hapus draf ini? Dokumen yang dihapus tidak dapat dipulihkan."))return;setDeleting(id);setError("");try{const r=await fetch("/api/member/tools-bisnis/mou-franchise",{method:"DELETE",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})});const p=await r.json();if(!r.ok||!p.success)throw new Error(p.message||"Gagal menghapus.");setDocs(cur=>cur.filter(x=>x.id!==id));if(docId===id){setDocId("");setSelected(null);setTitle("");setContent("")}setNotice("Draf berhasil dihapus.")}catch(e){setError(e instanceof Error?e.message:"Gagal menghapus.")}finally{setDeleting("")}}
 if(loading||access==="checking")return <main className="min-h-screen p-8 text-center text-sm">Memeriksa login dan hak akses Draf MoU & Kemitraan/Franchise...</main>;
 if(access!=="allowed"){const login=access==="login";return <main className="min-h-screen grid place-items-center p-5"><section className="mf-card mf-gate"><div className="mf-gate-icon">{login?"🔐":"🔒"}</div><h1>{login?"Silakan Login":"Tool Masih Terkunci"}</h1><p>{login?"Login ke akun anggota yang memiliki hak akses Draf MoU & Kemitraan/Franchise.":"Akun Anda belum memiliki hak akses tool ini. Silakan hubungi Admin."}</p><Link href="/">Kembali ke IdeBisnisPro</Link></section></main>}
 return <main className="business-tool-page mf-page"><div className="mf-wrap">
 <header className="mf-hero no-print"><Link href="/">← Kembali ke IdeBisnisPro</Link><span>IDEBISNISPRO · EKSPANSI USAHA</span><h1>Draf MoU & Kemitraan / Franchise</h1><p>Susun draf kerja sama bisnis dari template, sesuaikan klausul, simpan, dan cetak menjadi PDF.</p><div className="mf-pills"><b>{templates.length} template dokumen</b><b>{docs.length} draf tersimpan</b><b>Tanpa poin AI</b></div></header>
 <div className="mf-legal-note no-print"><strong>Catatan hukum penting:</strong> Template ini merupakan kerangka awal untuk membantu menyusun poin kesepakatan, bukan nasihat hukum atau dokumen siap tanda tangan. Lengkapi identitas, nilai transaksi, kewenangan, risiko, pajak, perizinan, dan lampiran. Untuk skema waralaba, verifikasi terlebih dahulu apakah model usaha memenuhi kriteria serta kewajiban pendaftaran dan dokumen yang berlaku. Mintakan pemeriksaan advokat/notaris atau konsultan yang kompeten sebelum digunakan.</div>
 {error&&<div className="mf-alert is-error" role="alert">{error}</div>}{notice&&<div className="mf-alert is-success" role="status">{notice}</div>}
 {(selected||docId||title)&&content?<section className="mf-editor"><div className="mf-section-head no-print"><div><small>EDITOR DOKUMEN</small><h2>{docId?"Edit draf tersimpan":"Sesuaikan draf dokumen"}</h2><p>Ganti semua placeholder dalam tanda kurung siku [ ] dan hapus klausul yang tidak relevan.</p></div><button type="button" className="mf-secondary" onClick={()=>{setSelected(null);setDocId("");setTitle("");setContent("");setNotice("")}}>Tutup editor</button></div><form onSubmit={save}><label className="mf-title-field">Nama dokumen<input value={title} maxLength={140} onChange={e=>setTitle(e.target.value)} required/></label><label className="mf-content-field">Isi dokumen<textarea value={content} maxLength={30000} rows={28} onChange={e=>setContent(e.target.value)} required/><pre className="mf-print-content">{content}</pre></label><div className="mf-editor-actions no-print"><button type="submit" disabled={saving||content.trim().length<30}>{saving?"Menyimpan...":docId?"Simpan Perubahan":"Simpan ke Dokumen Saya"}</button><button type="button" className="mf-secondary" onClick={()=>window.print()}>Cetak / Simpan PDF</button><span>{content.length.toLocaleString("id-ID")} / 30.000 karakter</span></div></form></section>:null}
 <section className="mf-library no-print"><div className="mf-section-head"><div><small>PERPUSTAKAAN TEMPLATE</small><h2>Pilih jenis kerja sama</h2><p>Setiap template dapat diedit, disimpan, dibuka kembali, dan dicetak.</p></div><button type="button" className="mf-secondary" onClick={blank}>＋ Buat Draf Kosong</button></div><div className="mf-filter-row"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Cari template atau topik..." aria-label="Cari template"/><select value={category} onChange={e=>setCategory(e.target.value)} aria-label="Filter kategori">{categories.map(c=><option key={c}>{c}</option>)}</select></div><div className="mf-template-grid">{visible.map(t=><article className="mf-template" key={t.id}><div className="mf-template-top"><span>{t.category}</span><span className="mf-doc-icon">▤</span></div><h3>{t.title}</h3><p>{t.description}</p><button type="button" onClick={()=>start(t)}>Gunakan Template</button></article>)}</div>{visible.length===0&&<p className="mf-empty">Tidak ada template yang cocok dengan pencarian.</p>}</section>
 <section className="mf-archive no-print"><div className="mf-section-head"><div><small>ARSIP PRIBADI</small><h2>Draf tersimpan</h2><p>Dokumen hanya dapat dilihat dan dikelola oleh akun anggota yang menyimpannya.</p></div><span className="mf-count">{docs.length} dokumen</span></div>{docs.length?docs.map(d=><article className="mf-doc-row" key={d.id}><div><strong>{d.title}</strong><span>{d.inputData?.category||"Umum"} · Diperbarui {dateLabel(d.updatedAt)}</span></div><button type="button" className="mf-secondary" onClick={()=>openDoc(d)}>Buka / Ubah</button><button type="button" className="mf-danger" disabled={deleting===d.id} onClick={()=>void remove(d.id)}>{deleting===d.id?"Menghapus...":"Hapus"}</button></article>):<p className="mf-empty">Belum ada draf tersimpan. Pilih template untuk mulai menyusun dokumen.</p>}</section>
 <footer className="mf-footer no-print">Pastikan seluruh lampiran, kewenangan penandatangan, dan persetujuan para pihak telah diperiksa sebelum dokumen ditandatangani.</footer>
 </div></main>
}
