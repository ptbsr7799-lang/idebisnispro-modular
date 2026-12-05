"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import "../business-tool-page.css";
import "./template-sop.css";

type Template = { id: string; category: string; title: string; purpose: string; steps: string[]; records: string; kpi: string };
type SopDocument = { id: string; title: string; inputData: { templateId?: string; category?: string }; resultData: { content?: string }; createdAt: string; updatedAt: string };

const templates: Template[] = [
  { id:"sop-opening-closing", category:"Operasional", title:"SOP Buka dan Tutup Operasional", purpose:"Memastikan kegiatan awal dan akhir operasional berjalan konsisten, aman, dan tercatat.", steps:["Petugas hadir sesuai jadwal dan melakukan absensi.","Periksa kebersihan, keamanan, peralatan, kas awal, dan kesiapan area kerja.","Catat kondisi awal serta laporkan temuan kepada penanggung jawab.","Saat tutup, hentikan transaksi sesuai prosedur dan cocokkan kas.","Matikan peralatan, amankan barang dan dokumen, lalu kunci area.","Isi checklist penutupan dan serahkan laporan kepada atasan."], records:"Checklist buka/tutup, log kejadian, catatan kas awal dan akhir.", kpi:"Kepatuhan checklist minimal 98%; tidak ada area yang tertinggal tanpa pengamanan." },
  { id:"sop-customer-service", category:"Pelayanan Pelanggan", title:"SOP Pelayanan Pelanggan", purpose:"Memberikan pengalaman layanan yang ramah, cepat, dan konsisten.", steps:["Sambut pelanggan dengan salam dan sikap profesional.","Dengarkan kebutuhan pelanggan tanpa memotong pembicaraan.","Konfirmasi kebutuhan dan tawarkan solusi yang sesuai.","Jelaskan harga, ketentuan, estimasi, dan batas layanan secara transparan.","Pastikan pelanggan memahami solusi sebelum transaksi ditutup.","Catat masukan atau keluhan untuk tindak lanjut."], records:"Log pelayanan, formulir umpan balik, catatan tindak lanjut.", kpi:"Waktu respons sesuai standar layanan; tingkat kepuasan pelanggan dipantau setiap bulan." },
  { id:"sop-complaint", category:"Pelayanan Pelanggan", title:"SOP Penanganan Keluhan dan Komplain", purpose:"Menangani keluhan secara terukur, adil, dan terdokumentasi.", steps:["Terima keluhan dengan tenang dan ucapkan terima kasih atas informasinya.","Catat identitas seperlunya, waktu, kanal, bukti, dan kronologi.","Kelompokkan tingkat urgensi dan dampak keluhan.","Periksa fakta dengan pihak terkait sebelum menjanjikan solusi.","Sampaikan solusi dan batas waktu penyelesaian kepada pelanggan.","Pastikan pelanggan menerima penyelesaian dan tutup kasus dengan catatan."], records:"Register komplain, bukti pendukung, keputusan, dan status penyelesaian.", kpi:"Persentase komplain selesai sesuai SLA; jumlah keluhan berulang." },
  { id:"sop-sales", category:"Penjualan", title:"SOP Proses Penjualan", purpose:"Menstandarkan proses dari prospek hingga transaksi selesai.", steps:["Identifikasi prospek dan sumber kedatangannya.","Gali kebutuhan, anggaran, waktu pembelian, dan kriteria keputusan.","Pilih produk atau layanan yang relevan.","Jelaskan manfaat, harga, syarat, dan alternatif dengan jujur.","Konfirmasi pesanan dan lakukan pencatatan transaksi.","Lakukan tindak lanjut setelah penjualan sesuai jadwal."], records:"Daftar prospek, penawaran, pesanan, dan laporan penjualan.", kpi:"Konversi prospek menjadi pelanggan; nilai transaksi; tindak lanjut tepat waktu." },
  { id:"sop-cashier", category:"Keuangan", title:"SOP Kasir dan Rekonsiliasi Kas", purpose:"Menjaga akurasi penerimaan, pengeluaran, dan saldo kas harian.", steps:["Hitung dan catat saldo kas awal sebelum transaksi.","Gunakan akun atau kode kasir masing-masing petugas.","Catat setiap penerimaan dan pengeluaran dengan bukti.","Batasi pembatalan transaksi dan wajibkan persetujuan penanggung jawab.","Di akhir shift, cocokkan uang fisik, catatan, dan pembayaran non-tunai.","Laporkan selisih serta lampirkan bukti sebelum serah terima."], records:"Buku kas, bukti transaksi, laporan penutupan kas, berita acara selisih.", kpi:"Selisih kas nol atau seluruh selisih memiliki penjelasan dan tindak lanjut." },
  { id:"sop-petty-cash", category:"Keuangan", title:"SOP Pengelolaan Kas Kecil", purpose:"Mengendalikan pengeluaran operasional bernilai kecil agar tertib dan dapat diaudit.", steps:["Tetapkan plafon kas kecil dan penanggung jawab.","Ajukan kebutuhan sebelum pembelian kecuali keadaan darurat.","Periksa kesesuaian pengeluaran dengan batas dan kategori yang diizinkan.","Simpan nota atau bukti pembayaran yang sah.","Catat transaksi segera dan lampirkan bukti pada laporan.","Ajukan pengisian kembali setelah pemeriksaan saldo dan bukti."], records:"Form permintaan, buku kas kecil, bukti pembelian, berita acara penghitungan.", kpi:"100% transaksi memiliki bukti dan saldo sesuai catatan." },
  { id:"sop-invoice", category:"Keuangan", title:"SOP Penagihan dan Faktur", purpose:"Memastikan tagihan diterbitkan akurat dan dibayar sesuai jatuh tempo.", steps:["Verifikasi pesanan, serah terima, harga, pajak, dan data pelanggan.","Terbitkan faktur dengan nomor unik dan tanggal jatuh tempo.","Kirim faktur melalui kanal yang disepakati dan simpan bukti kirim.","Pantau daftar piutang berdasarkan umur tagihan.","Kirim pengingat secara sopan sebelum dan setelah jatuh tempo.","Cocokkan pembayaran dan perbarui status piutang."], records:"Faktur, bukti pengiriman, daftar piutang, bukti pembayaran.", kpi:"Persentase tagihan tepat waktu; rata-rata umur piutang." },
  { id:"sop-purchasing", category:"Pengadaan", title:"SOP Pembelian dan Pengadaan Barang", purpose:"Menjamin pembelian sesuai kebutuhan, anggaran, dan standar kualitas.", steps:["Unit pemohon mengisi kebutuhan, spesifikasi, jumlah, dan waktu dibutuhkan.","Atasan memeriksa urgensi serta ketersediaan anggaran.","Minta dan bandingkan penawaran pemasok bila diperlukan.","Pilih pemasok berdasarkan harga, mutu, ketepatan, dan rekam jejak.","Terbitkan pesanan pembelian setelah persetujuan.","Periksa barang/jasa saat diterima dan cocokkan dengan pesanan."], records:"Form permintaan, perbandingan penawaran, pesanan pembelian, bukti penerimaan.", kpi:"Ketepatan waktu pengadaan; kesesuaian barang; deviasi anggaran." },
  { id:"sop-inventory", category:"Persediaan", title:"SOP Penerimaan dan Penyimpanan Stok", purpose:"Menjaga akurasi jumlah, mutu, dan lokasi penyimpanan persediaan.", steps:["Cocokkan barang datang dengan pesanan dan dokumen pengiriman.","Periksa jumlah, kondisi, tanggal kedaluwarsa, dan spesifikasi.","Pisahkan barang rusak atau tidak sesuai untuk proses klaim.","Beri label kode dan tanggal penerimaan.","Simpan pada lokasi yang ditentukan dengan prinsip FIFO/FEFO sesuai jenis barang.","Perbarui kartu stok atau sistem setelah penerimaan disetujui."], records:"Form penerimaan, kartu stok, laporan barang rusak, catatan lokasi.", kpi:"Akurasi stok; tingkat kerusakan; selisih penerimaan." },
  { id:"sop-stock-opname", category:"Persediaan", title:"SOP Stok Opname dan Penyesuaian Stok", purpose:"Mencocokkan stok fisik dengan catatan dan menindaklanjuti selisih.", steps:["Tentukan jadwal, area, tim, dan batas waktu perhitungan.","Hentikan atau kendalikan mutasi stok selama penghitungan.","Hitung fisik dengan metode dua orang atau verifikasi silang.","Bandingkan hasil hitung dengan catatan sistem.","Investigasi selisih berdasarkan dokumen masuk, keluar, rusak, dan retur.","Ajukan penyesuaian setelah persetujuan pejabat berwenang."], records:"Lembar hitung, laporan selisih, bukti investigasi, persetujuan penyesuaian.", kpi:"Akurasi persediaan; penyelesaian selisih sesuai tenggat." },
  { id:"sop-production", category:"Produksi", title:"SOP Proses Produksi", purpose:"Menjaga hasil produksi sesuai spesifikasi, target, dan standar keselamatan.", steps:["Periksa rencana produksi, bahan, alat, dan kesiapan operator.","Pastikan bahan baku sesuai spesifikasi dan jumlah kebutuhan.","Ikuti urutan kerja dan parameter proses yang ditetapkan.","Catat jumlah hasil, waktu proses, dan bahan terpakai.","Pisahkan produk tidak sesuai untuk pemeriksaan dan tindakan koreksi.","Bersihkan area serta serahkan laporan hasil produksi."], records:"Rencana produksi, kartu proses, catatan hasil, laporan produk tidak sesuai.", kpi:"Rasio produk sesuai standar; hasil produksi per jam; tingkat pemborosan." },
  { id:"sop-quality", category:"Produksi", title:"SOP Pemeriksaan Kualitas Produk", purpose:"Memastikan produk memenuhi standar sebelum diserahkan kepada pelanggan.", steps:["Tetapkan kriteria mutu dan metode pemeriksaan yang berlaku.","Ambil sampel atau periksa unit sesuai tingkat risiko.","Periksa dimensi, fungsi, tampilan, keamanan, dan kemasan sesuai spesifikasi.","Catat hasil pemeriksaan dan bukti bila ditemukan ketidaksesuaian.","Tahan produk yang tidak lolos dan beri identitas status.","Lakukan pemeriksaan ulang setelah tindakan perbaikan."], records:"Checklist QC, catatan sampel, laporan ketidaksesuaian, hasil pemeriksaan ulang.", kpi:"Tingkat kelulusan QC; jumlah retur akibat cacat; waktu penyelesaian koreksi." },
  { id:"sop-marketing-content", category:"Pemasaran", title:"SOP Perencanaan dan Publikasi Konten", purpose:"Menjaga kualitas, konsistensi, dan ketepatan publikasi konten pemasaran.", steps:["Tetapkan tujuan kampanye, audiens, pesan, dan kanal.","Susun kalender konten beserta PIC dan tenggat.","Buat materi sesuai panduan merek dan aturan platform.","Periksa fakta, ejaan, hak penggunaan aset, dan ajakan bertindak.","Minta persetujuan sebelum publikasi.","Pantau performa dan dokumentasikan pembelajaran."], records:"Brief, kalender konten, file final, persetujuan, laporan performa.", kpi:"Konsistensi jadwal; jangkauan dan interaksi relevan; konversi sesuai tujuan." },
  { id:"sop-social-media", category:"Pemasaran", title:"SOP Pengelolaan Media Sosial", purpose:"Mengelola akun media sosial secara aman dan konsisten.", steps:["Gunakan akun resmi dan akses berdasarkan peran.","Periksa pesan, komentar, dan notifikasi sesuai jadwal piket.","Jawab pertanyaan menggunakan informasi yang telah disetujui.","Eskalasi isu sensitif, ancaman, atau keluhan besar kepada penanggung jawab.","Publikasikan hanya konten yang telah disetujui.","Aktifkan keamanan akun dan catat perubahan akses."], records:"Log aktivitas, kalender posting, daftar akses, laporan isu.", kpi:"Waktu respons; konsistensi publikasi; insiden keamanan akun." },
  { id:"sop-campaign", category:"Pemasaran", title:"SOP Pelaksanaan Promo dan Kampanye", purpose:"Memastikan program promosi memiliki aturan, anggaran, dan evaluasi yang jelas.", steps:["Tentukan sasaran, periode, produk, dan indikator kampanye.","Hitung anggaran, margin, batas diskon, dan risiko penyalahgunaan.","Susun syarat promo yang mudah dipahami pelanggan.","Minta persetujuan pihak berwenang sebelum diumumkan.","Pantau penggunaan promo, stok, transaksi, dan keluhan.","Evaluasi hasil serta dokumentasikan rekomendasi."], records:"Proposal kampanye, persetujuan, materi promo, laporan hasil.", kpi:"Penjualan inkremental; biaya akuisisi; margin setelah promo." },
  { id:"sop-recruitment", category:"SDM", title:"SOP Rekrutmen dan Seleksi Karyawan", purpose:"Mendapatkan kandidat yang sesuai kebutuhan dan standar perusahaan.", steps:["Ajukan kebutuhan tenaga kerja dengan uraian tugas dan anggaran.","Setujui posisi, kriteria, dan tahapan seleksi.","Publikasikan lowongan melalui kanal yang relevan.","Seleksi administrasi dengan kriteria konsisten.","Lakukan wawancara dan tes yang relevan dengan pekerjaan.","Dokumentasikan keputusan dan sampaikan hasil kepada kandidat."], records:"Form kebutuhan, deskripsi pekerjaan, hasil seleksi, berita acara keputusan.", kpi:"Waktu pemenuhan posisi; kesesuaian kandidat; retensi masa awal." },
  { id:"sop-onboarding", category:"SDM", title:"SOP Orientasi dan Onboarding Karyawan", purpose:"Membantu karyawan baru memahami tugas, budaya, dan prosedur kerja.", steps:["Siapkan akun, alat kerja, jadwal, dan dokumen sebelum hari pertama.","Jelaskan struktur tim, nilai, aturan, dan kanal komunikasi.","Kenalkan uraian tugas, target, dan atasan langsung.","Berikan pelatihan SOP dan pendampingan praktik.","Lakukan evaluasi pemahaman pada akhir masa orientasi.","Catat kebutuhan pelatihan lanjutan dan hasil onboarding."], records:"Checklist onboarding, daftar pelatihan, berita acara serah terima alat.", kpi:"Penyelesaian onboarding tepat waktu; pencapaian kompetensi awal." },
  { id:"sop-attendance", category:"SDM", title:"SOP Kehadiran, Izin, dan Cuti", purpose:"Mengatur pencatatan kehadiran dan ketidakhadiran secara adil.", steps:["Karyawan mencatat kehadiran melalui sistem yang ditetapkan.","Ajukan izin atau cuti kepada atasan sesuai tenggat kebijakan.","Atasan memeriksa saldo cuti, jadwal, dan dampak operasional.","Catat persetujuan atau penolakan beserta alasannya.","HR memperbarui rekap kehadiran secara berkala.","Selesaikan koreksi data dengan bukti yang dapat diverifikasi."], records:"Rekap kehadiran, formulir izin/cuti, persetujuan, koreksi data.", kpi:"Akurasi data kehadiran; kepatuhan pengajuan; ketersediaan tenaga kerja." },
  { id:"sop-performance", category:"SDM", title:"SOP Evaluasi Kinerja Karyawan", purpose:"Menilai kinerja berdasarkan target dan perilaku kerja yang terukur.", steps:["Tetapkan KPI, bobot, periode, dan sumber data sejak awal.","Karyawan dan atasan menyepakati target kerja.","Kumpulkan bukti hasil kerja selama periode penilaian.","Lakukan evaluasi dan diskusi umpan balik dua arah.","Susun rencana pengembangan atau perbaikan kinerja.","Tinjau tindak lanjut pada periode berikutnya."], records:"Form KPI, bukti capaian, notulen evaluasi, rencana pengembangan.", kpi:"Persentase target tercapai; tindak lanjut evaluasi selesai tepat waktu." },
  { id:"sop-data-security", category:"Administrasi & Keamanan", title:"SOP Keamanan Data dan Dokumen", purpose:"Melindungi informasi usaha dari akses, kehilangan, dan penggunaan yang tidak sah.", steps:["Klasifikasikan data berdasarkan tingkat kerahasiaan.","Berikan akses minimum sesuai tanggung jawab pekerjaan.","Gunakan kata sandi kuat dan autentikasi berlapis bila tersedia.","Simpan dokumen pada lokasi resmi dan lakukan pencadangan terjadwal.","Jangan membagikan data pelanggan tanpa dasar dan otorisasi yang sah.","Laporkan dugaan kebocoran atau kehilangan segera kepada penanggung jawab."], records:"Daftar akses, log pencadangan, daftar dokumen, laporan insiden.", kpi:"Kepatuhan kontrol akses; keberhasilan pencadangan; waktu respons insiden." },
  { id:"sop-asset", category:"Administrasi & Keamanan", title:"SOP Penggunaan dan Pemeliharaan Aset", purpose:"Menjaga aset perusahaan tetap tercatat, aman, dan berfungsi.", steps:["Beri kode inventaris dan catat kondisi awal aset.","Tetapkan penanggung jawab dan lokasi penggunaan.","Gunakan aset sesuai petunjuk dan batas keselamatan.","Laporkan kerusakan atau kehilangan segera.","Jadwalkan pemeriksaan dan pemeliharaan berkala.","Lakukan serah terima dan pembaruan inventaris saat aset berpindah."], records:"Daftar aset, formulir serah terima, jadwal pemeliharaan, laporan kerusakan.", kpi:"Akurasi inventaris; tingkat ketersediaan aset; biaya perawatan." },
  { id:"sop-safety", category:"Administrasi & Keamanan", title:"SOP Keselamatan Kerja dan Keadaan Darurat", purpose:"Mengurangi risiko kecelakaan dan memastikan respons awal keadaan darurat.", steps:["Identifikasi bahaya di area kerja dan pasang informasi keselamatan.","Pastikan jalur evakuasi, alat pemadam, dan kotak P3K dapat diakses.","Gunakan alat pelindung sesuai risiko pekerjaan.","Hentikan pekerjaan dan amankan area bila ditemukan kondisi berbahaya.","Ikuti prosedur evakuasi dan hubungi layanan darurat bila diperlukan.","Laporkan insiden dan lakukan evaluasi pencegahan sebelum operasi dilanjutkan."], records:"Identifikasi risiko, checklist keselamatan, catatan pelatihan, laporan insiden.", kpi:"Jumlah insiden; penyelesaian tindakan pencegahan; kepatuhan inspeksi." },
  { id:"sop-delivery", category:"Logistik", title:"SOP Pengemasan dan Pengiriman Pesanan", purpose:"Memastikan pesanan dikemas benar dan diterima pelanggan dengan aman.", steps:["Verifikasi pesanan, alamat, jumlah, dan instruksi khusus.","Ambil barang sesuai daftar pesanan dan periksa kondisinya.","Gunakan kemasan sesuai karakter produk dan kebutuhan perlindungan.","Lampirkan dokumen atau label pengiriman yang benar.","Serahkan kepada kurir dan simpan nomor pelacakan.","Pantau status pengiriman dan tindak lanjuti keterlambatan atau kerusakan."], records:"Pick list, checklist packing, resi, bukti serah terima, laporan kendala.", kpi:"Ketepatan pesanan; ketepatan waktu; tingkat kerusakan saat pengiriman." },
  { id:"sop-return", category:"Logistik", title:"SOP Retur dan Penukaran Barang", purpose:"Menangani pengembalian barang secara konsisten dan transparan.", steps:["Terima permintaan dan periksa kesesuaian dengan kebijakan retur.","Minta bukti transaksi dan dokumentasi kondisi barang.","Berikan nomor kasus dan instruksi pengembalian.","Periksa barang saat diterima serta tentukan kelayakan retur.","Proses penggantian, perbaikan, atau pengembalian dana sesuai persetujuan.","Perbarui stok dan tutup kasus setelah pelanggan menerima penyelesaian."], records:"Form retur, bukti transaksi, hasil pemeriksaan, bukti penggantian/refund.", kpi:"Waktu penyelesaian retur; persentase retur berulang; akurasi stok retur." },
  { id:"sop-vendor", category:"Pengadaan", title:"SOP Evaluasi dan Pengelolaan Pemasok", purpose:"Menjaga kualitas dan keandalan pemasok secara berkala.", steps:["Tetapkan kriteria evaluasi: mutu, harga, ketepatan, layanan, dan kepatuhan.","Kumpulkan data kinerja pemasok dari transaksi dan penerimaan.","Nilai pemasok dengan bobot yang disepakati.","Bahas ketidaksesuaian dan rencana perbaikan bersama pemasok.","Perbarui status pemasok dan daftar pemasok yang disetujui.","Tinjau ulang evaluasi sesuai periode atau setelah insiden besar."], records:"Daftar pemasok, scorecard, bukti ketidaksesuaian, rencana perbaikan.", kpi:"Pemasok tepat waktu; tingkat penolakan; tren harga dan kualitas." },
  { id:"sop-monthly-report", category:"Manajemen", title:"SOP Laporan Operasional Bulanan", purpose:"Menyediakan ringkasan kinerja yang akurat untuk pengambilan keputusan.", steps:["Tentukan kalender tutup buku dan penanggung jawab data.","Kumpulkan laporan penjualan, biaya, stok, layanan, dan SDM.","Periksa kelengkapan serta konsistensi angka dengan sumbernya.","Bandingkan realisasi dengan target dan periode sebelumnya.","Jelaskan penyimpangan, risiko, dan penyebab utama.","Ajukan rencana tindakan dengan PIC dan tenggat kepada pimpinan."], records:"Template laporan bulanan, data sumber, analisis varians, daftar tindakan.", kpi:"Ketepatan waktu laporan; kelengkapan data; persentase tindakan yang selesai." },
];

const categories = ["Semua", ...Array.from(new Set(templates.map((item) => item.category)))];
const moneyDate = (value: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
function buildContent(template: Template) {
  return [
    "STANDAR OPERASIONAL PROSEDUR (SOP)",
    template.title.toUpperCase(),
    "",
    "IDENTITAS DOKUMEN",
    "Nama perusahaan: [Isi nama perusahaan]",
    "Nomor dokumen: [SOP-XXX]",
    "Departemen: " + template.category,
    "Tanggal berlaku: [Tanggal]",
    "Versi: 1.0",
    "Disusun oleh: [Nama/Jabatan]",
    "Disetujui oleh: [Nama/Jabatan]",
    "",
    "1. TUJUAN",
    template.purpose,
    "",
    "2. RUANG LINGKUP",
    "Berlaku bagi seluruh personel yang terlibat dalam proses " + template.title.toLowerCase() + " di lingkungan perusahaan.",
    "",
    "3. TANGGUNG JAWAB",
    "- Pelaksana: menjalankan langkah kerja dan mengisi catatan yang diwajibkan.",
    "- Penanggung jawab/supervisor: memeriksa pelaksanaan, memberi persetujuan, dan menangani penyimpangan.",
    "- Manajemen: menetapkan kebijakan, sumber daya, serta evaluasi berkala.",
    "",
    "4. PROSEDUR KERJA",
    ...template.steps.map((step, index) => (index + 1) + ". " + step),
    "",
    "5. DOKUMEN DAN CATATAN",
    template.records,
    "",
    "6. INDIKATOR KINERJA",
    template.kpi,
    "",
    "7. PENANGANAN PENYIMPANGAN",
    "Setiap penyimpangan dicatat, dilaporkan kepada penanggung jawab, dianalisis penyebabnya, dan ditindaklanjuti. Perubahan proses hanya dilakukan setelah persetujuan pihak berwenang.",
    "",
    "8. EVALUASI DAN PERUBAHAN",
    "SOP ditinjau sekurang-kurangnya setiap 12 bulan atau ketika proses, risiko, peraturan, maupun struktur organisasi berubah.",
    "",
    "LEMBAR PERSETUJUAN",
    "Disusun oleh: ____________________    Tanggal: __________",
    "Diperiksa oleh: ___________________    Tanggal: __________",
    "Disetujui oleh: ___________________    Tanggal: __________",
  ].join("\n");
}

export default function TemplateSopPage() {
  const [docs, setDocs] = useState<SopDocument[]>([]);
  const [category, setCategory] = useState("Semua");
  const [search, setSearch] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [docId, setDocId] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [accessState, setAccessState] = useState<"checking" | "allowed" | "login" | "locked">("checking");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/member/tools-bisnis/template-sop", { credentials: "same-origin", cache: "no-store" });
      const payload = await response.json();
      if (response.status === 401) { setAccessState("login"); return; }
      if (response.status === 403) { setAccessState("locked"); return; }
      if (!response.ok || !payload.success) throw new Error(payload.message || "Template SOP gagal dimuat.");
      setDocs(Array.isArray(payload.data) ? payload.data : []);
      setAccessState("allowed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan saat memuat dokumen.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visibleTemplates = useMemo(() => templates.filter((item) =>
    (category === "Semua" || item.category === category) &&
    (item.title.toLowerCase().includes(search.toLowerCase()) || item.category.toLowerCase().includes(search.toLowerCase())),
  ), [category, search]);

  function startTemplate(template: Template) {
    setSelectedTemplate(template);
    setDocId("");
    setTitle(template.title);
    setContent(buildContent(template));
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openDocument(doc: SopDocument) {
    const template = templates.find((item) => item.id === doc.inputData?.templateId) || null;
    setSelectedTemplate(template);
    setDocId(doc.id);
    setTitle(doc.title);
    setContent(doc.resultData?.content || "");
    setError("");
    setNotice("Dokumen tersimpan dibuka untuk diedit.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function newBlank() {
    setSelectedTemplate(null);
    setDocId("");
    setTitle("SOP Baru");
    setContent("STANDAR OPERASIONAL PROSEDUR (SOP)\n\nNama perusahaan: [Isi nama perusahaan]\nNomor dokumen: [SOP-XXX]\nTanggal berlaku: [Tanggal]\nVersi: 1.0\n\n1. TUJUAN\n[Isi tujuan SOP]\n\n2. RUANG LINGKUP\n[Isi ruang lingkup]\n\n3. TANGGUNG JAWAB\n[Isi penanggung jawab]\n\n4. PROSEDUR KERJA\n1. [Langkah pertama]\n2. [Langkah berikutnya]\n\n5. DOKUMEN DAN CATATAN\n[Isi dokumen pendukung]\n\n6. EVALUASI\n[Isi cara evaluasi]");
    setError(""); setNotice("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/member/tools-bisnis/template-sop", {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: docId || undefined,
          title,
          templateId: selectedTemplate?.id || "sop-custom",
          category: selectedTemplate?.category || "Umum",
          content,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Dokumen gagal disimpan.");
      const doc = payload.data as SopDocument;
      setDocId(doc.id);
      setDocs((current) => [doc, ...current.filter((item) => item.id !== doc.id)].sort((a,b) => new Date(b.updatedAt).getTime()-new Date(a.updatedAt).getTime()));
      setNotice(payload.message || "Dokumen berhasil disimpan.");
    } catch (err) { setError(err instanceof Error ? err.message : "Dokumen gagal disimpan."); }
    finally { setSaving(false); }
  }

  async function deleteDocument(id: string) {
    if (!window.confirm("Hapus dokumen SOP ini? Dokumen yang dihapus tidak dapat dipulihkan.")) return;
    setDeletingId(id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/member/tools-bisnis/template-sop", {
        method: "DELETE", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || "Dokumen gagal dihapus.");
      setDocs((current) => current.filter((item) => item.id !== id));
      if (docId === id) { setDocId(""); setSelectedTemplate(null); setTitle(""); setContent(""); }
      setNotice("Dokumen berhasil dihapus.");
    } catch (err) { setError(err instanceof Error ? err.message : "Dokumen gagal dihapus."); }
    finally { setDeletingId(""); }
  }

  if (loading || accessState === "checking") return <main className="min-h-screen bg-slate-50 p-6 text-center text-sm text-slate-500">Memeriksa login dan hak akses Template SOP...</main>;
  if (accessState !== "allowed") {
    const loginRequired = accessState === "login";
    return <main className="flex min-h-screen items-center justify-center bg-slate-50 p-5"><section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-sm"><div className="text-3xl">{loginRequired ? "🔐" : "🔒"}</div><h1 className="mt-4 text-xl font-extrabold text-slate-900">{loginRequired ? "Silakan Login" : "Tool Masih Terkunci"}</h1><p className="mt-2 text-sm leading-6 text-slate-600">{loginRequired ? "Login ke akun anggota yang memiliki hak akses Template SOP." : "Akun Anda belum memiliki hak akses Paket Template SOP Siap Edit. Silakan hubungi Admin."}</p><Link href="/" className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white">Kembali ke IdeBisnisPro</Link></section></main>;
  }

  return <main className="business-tool-page sop-tool">
    <div className="sop-shell">
      <header className="sop-hero no-print">
        <Link href="/" className="sop-back">← Kembali ke IdeBisnisPro</Link>
        <span className="sop-eyebrow">IDE BISNISPRO · SISTEM OPERASIONAL</span>
        <h1>Paket 20+ Template SOP Siap Edit</h1>
        <p>Pilih prosedur kerja yang dibutuhkan, sesuaikan dengan kondisi usaha, lalu simpan sebagai dokumen SOP milik bisnis Anda.</p>
        <div className="sop-hero-stats"><span><strong>{templates.length}</strong> template siap edit</span><span><strong>{docs.length}</strong> dokumen tersimpan</span><span>Tanpa biaya poin AI</span></div>
      </header>

      {error && <div className="sop-alert is-error" role="alert">{error}</div>}
      {notice && <div className="sop-alert is-success" role="status">{notice}</div>}

      {(selectedTemplate || docId || title) && content ? <section className="sop-editor">
        <div className="sop-editor-heading no-print"><div><span className="sop-eyebrow">EDITOR DOKUMEN</span><h2>{docId ? "Edit dokumen SOP" : "Sesuaikan template SOP"}</h2><p>Ubah teks, nama jabatan, urutan kerja, dan standar sesuai proses bisnis Anda.</p></div><button type="button" className="sop-secondary" onClick={() => {setSelectedTemplate(null);setDocId("");setTitle("");setContent("");setNotice("");}}>Tutup editor</button></div>
        <form onSubmit={save}>
          <label className="sop-title-field">Nama dokumen<input value={title} maxLength={140} onChange={(event) => setTitle(event.target.value)} required /></label>
          <label className="sop-content-field">Isi SOP<textarea value={content} maxLength={30000} rows={24} onChange={(event) => setContent(event.target.value)} required /><pre className="sop-print-content">{content}</pre></label>
          <div className="sop-editor-actions no-print"><button type="submit" disabled={saving || content.trim().length < 30}>{saving ? "Menyimpan..." : docId ? "Simpan Perubahan" : "Simpan ke Dokumen Saya"}</button><button type="button" className="sop-secondary" onClick={() => window.print()}>Cetak / Simpan PDF</button><span>{content.length.toLocaleString("id-ID")} / 30.000 karakter</span></div>
        </form>
      </section> : null}

      <section className="sop-library no-print">
        <div className="sop-section-heading"><div><span className="sop-eyebrow">PERPUSTAKAAN SOP</span><h2>Pilih template sesuai kebutuhan</h2><p>Setiap template berisi tujuan, ruang lingkup, tanggung jawab, prosedur, catatan, dan indikator kinerja.</p></div><button type="button" className="sop-secondary" onClick={newBlank}>＋ Buat SOP Kosong</button></div>
        <div className="sop-filter-row"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama SOP atau kategori..." aria-label="Cari template SOP" /><select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter kategori">{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
        <div className="sop-template-grid">{visibleTemplates.map((template) => <article className="sop-template-card" key={template.id}><div className="sop-card-top"><span>{String(templates.indexOf(template)+1).padStart(2,"0")}</span><small>{template.category}</small></div><h3>{template.title}</h3><p>{template.purpose}</p><div className="sop-card-meta">{template.steps.length} langkah prosedur</div><button type="button" onClick={() => startTemplate(template)}>Gunakan Template <span>→</span></button></article>)}</div>
        {visibleTemplates.length === 0 && <div className="sop-empty">Template tidak ditemukan. Coba kata kunci atau kategori lain.</div>}
      </section>

      <section className="sop-saved no-print">
        <div className="sop-section-heading"><div><span className="sop-eyebrow">ARSIP PRIBADI</span><h2>Dokumen SOP saya</h2><p>Dokumen tersimpan hanya dapat diakses dari akun Anda.</p></div><span className="sop-count">{docs.length} dokumen</span></div>
        {docs.length ? <div className="sop-saved-list">{docs.map((doc) => <article className="sop-saved-row" key={doc.id}><div className="sop-saved-icon">SOP</div><div className="sop-saved-info"><strong>{doc.title}</strong><span>{doc.inputData?.category || "Umum"} · Diperbarui {moneyDate(doc.updatedAt)}</span></div><button type="button" onClick={() => openDocument(doc)}>Buka / Ubah</button><button type="button" className="sop-delete" disabled={deletingId===doc.id} onClick={() => void deleteDocument(doc.id)}>{deletingId===doc.id?"Menghapus...":"Hapus"}</button></article>)}</div> : <div className="sop-empty">Belum ada dokumen. Pilih salah satu template di atas untuk mulai membuat SOP pertama Anda.</div>}
      </section>
      <footer className="sop-footer no-print">Template ini merupakan titik awal. Sesuaikan dengan skala usaha, peraturan yang berlaku, risiko kerja, dan kebijakan internal sebelum diberlakukan.</footer>
    </div>
  </main>;
}
