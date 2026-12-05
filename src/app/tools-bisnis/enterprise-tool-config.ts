export type EnterpriseField = { key: string; label: string; type?: "text" | "number" | "textarea"; placeholder?: string; help?: string; defaultValue?: string };
export type EnterpriseSection = { title: string; description: string; fields: EnterpriseField[] };
export type EnterpriseConfig = { slug: string; toolKey: string; title: string; category: string; description: string; notice: string; sections: EnterpriseSection[] };
export const enterpriseTools: Record<string, EnterpriseConfig> = {
  "manajemen-risiko": {
    slug: "manajemen-risiko", toolKey: "tools-bisnis-manajemen-risiko", title: "Template Manajemen Risiko & Kepatuhan (Compliance)", category: "SKALA MENENGAH & KORPORASI",
    description: "Bangun risk register, rencana mitigasi krisis, kontrol audit internal dasar, dan kalender kepatuhan perusahaan.",
    notice: "Template ini merupakan alat bantu manajemen internal, bukan opini hukum atau daftar kewajiban final. Verifikasi ketentuan sektoral, perizinan, perpajakan, dan tenggat terbaru bersama tenaga profesional.",
    sections: [
      { title: "Profil dan konteks perusahaan", description: "Identitas, skala operasi, dan pemilik proses.", fields: [
        {key:"company",label:"Nama perusahaan",placeholder:"PT Contoh Indonesia"},{key:"sector",label:"Sektor / bidang usaha",placeholder:"Manufaktur, distribusi, jasa..."},{key:"period",label:"Periode penilaian",placeholder:"Tahun 2026"},{key:"riskOwner",label:"Penanggung jawab risiko",placeholder:"Direktur / Kepala Risk & Compliance"}
      ]},
      { title: "Risk register dan mitigasi", description: "Catat risiko prioritas, penyebab, dampak, pengendalian, dan rencana mitigasi. Satu risiko per baris.", fields: [
        {key:"riskRegister",label:"Daftar risiko dan mitigasi",type:"textarea",placeholder:"Risiko | Penyebab | Dampak | Kemungkinan (1-5) | Dampak (1-5) | Kontrol saat ini | Mitigasi | Pemilik | Tenggat",help:"Contoh: Gangguan pemasok | Ketergantungan pemasok tunggal | Produksi terhenti | 3 | 5 | Stok minimum | Siapkan 2 pemasok alternatif | COO | 30/06/2026"}
      ]},
      { title: "Kesiapan krisis dan kesinambungan bisnis", description: "Rencanakan respons, komunikasi, pemulihan, dan pengujian.", fields: [
        {key:"crisisScenarios",label:"Skenario krisis prioritas",type:"textarea",placeholder:"Serangan siber, kebakaran, gagal pasok, gangguan likuiditas..."},{key:"crisisPlan",label:"Prosedur respons dan eskalasi",type:"textarea",placeholder:"Tim respons, jalur keputusan, komunikasi internal/eksternal..."},{key:"recovery",label:"Target pemulihan dan backup",type:"textarea",placeholder:"RTO/RPO, lokasi alternatif, backup data, pemasok cadangan..."},{key:"testSchedule",label:"Jadwal simulasi / uji krisis",placeholder:"Triwulanan"}
      ]},
      { title: "Audit internal dasar", description: "Dokumentasikan kontrol utama dan tindak lanjut temuan.", fields: [
        {key:"keyControls",label:"Kontrol internal utama",type:"textarea",placeholder:"Persetujuan transaksi, pemisahan tugas, rekonsiliasi, akses sistem..."},{key:"auditPlan",label:"Rencana audit internal",type:"textarea",placeholder:"Area audit, frekuensi, auditor, ruang lingkup..."},{key:"auditFindings",label:"Temuan audit dan tindak lanjut",type:"textarea",placeholder:"Temuan | Risiko | Aksi korektif | PIC | Target selesai | Status"}
      ]},
      { title: "Kalender kepatuhan regulasi dan pajak", description: "Susun kewajiban yang relevan untuk badan usaha dan sektor Anda.", fields: [
        {key:"complianceCalendar",label:"Daftar kewajiban, pelaporan, dan tenggat",type:"textarea",placeholder:"Kewajiban | Dasar aturan | Periode | Tenggat | PIC | Bukti pelaksanaan"},{key:"licenses",label:"Perizinan dan kewajiban sektoral",type:"textarea",placeholder:"NIB, izin operasional, sertifikasi, pelaporan sektoral..."},{key:"taxCompliance",label:"Kepatuhan perpajakan",type:"textarea",placeholder:"SPT Masa, SPT Tahunan, PPN/PPh relevan, rekonsiliasi pajak..."},{key:"escalation",label:"Proses pemantauan dan eskalasi",type:"textarea",placeholder:"Pengingat, review bulanan, eskalasi keterlambatan..."}
      ]}
    ]
  },
  "struktur-modal": {
    slug: "struktur-modal", toolKey: "tools-bisnis-struktur-modal", title: "Kalkulator Struktur Modal & Manajemen Utang", category: "SKALA MENENGAH & KORPORASI",
    description: "Hitung rasio utang terhadap ekuitas, estimasi cicilan pinjaman, beban bunga, dan ilustrasi manfaat pajak bunga.",
    notice: "Hasil adalah simulasi indikatif, bukan penawaran kredit, nasihat pajak, atau persetujuan bank. Suku bunga, biaya, pajak, covenant, dan metode angsuran aktual harus dikonfirmasi dengan bank serta konsultan pajak.",
    sections: [
      {title:"Posisi struktur modal saat ini",description:"Masukkan saldo utang dan ekuitas yang relevan pada tanggal penilaian.",fields:[
        {key:"company",label:"Nama perusahaan",placeholder:"PT Contoh Indonesia"},{key:"asOf",label:"Tanggal posisi",placeholder:"31 Desember 2026"},{key:"totalDebt",label:"Total utang berbunga saat ini (Rp)",type:"number",defaultValue:"0"},{key:"equity",label:"Total ekuitas (Rp)",type:"number",defaultValue:"0"}
      ]},
      {title:"Simulasi fasilitas pinjaman baru",description:"Angsuran dihitung dengan metode anuitas bulanan dan asumsi bunga tetap.",fields:[
        {key:"loan",label:"Nilai pinjaman baru (Rp)",type:"number",defaultValue:"0"},{key:"annualRate",label:"Bunga efektif tahunan (%)",type:"number",defaultValue:"12"},{key:"tenor",label:"Tenor (tahun)",type:"number",defaultValue:"5"},{key:"fees",label:"Biaya provisi dan administrasi (Rp)",type:"number",defaultValue:"0"}
      ]},
      {title:"Ilustrasi pajak dan kemampuan membayar",description:"Masukkan asumsi laba dan tarif pajak untuk estimasi awal.",fields:[
        {key:"profitBeforeInterest",label:"Laba sebelum bunga dan pajak / EBIT (Rp per tahun)",type:"number",defaultValue:"0"},{key:"otherInterest",label:"Beban bunga utang lama (Rp per tahun)",type:"number",defaultValue:"0"},{key:"taxRate",label:"Tarif pajak asumsi (%)",type:"number",defaultValue:"22"},{key:"notes",label:"Catatan covenant / agunan / syarat bank",type:"textarea",placeholder:"Jaminan, debt covenant, DSCR minimum, grace period..."}
      ]}
    ]
  },
  "restrukturisasi-organisasi": {
    slug: "restrukturisasi-organisasi", toolKey: "tools-bisnis-restrukturisasi-organisasi", title: "Cetak Biru Restrukturisasi Organisasi (C-Level & Divisi)", category: "SKALA MENENGAH & KORPORASI",
    description: "Rancang susunan eksekutif, pembagian divisi, struktur holding dan anak perusahaan, serta kerangka kompensasi berbasis kinerja.",
    notice: "Cetak biru ini adalah rancangan organisasi internal. Penetapan jabatan, hubungan kerja, remunerasi, ESOP, dan struktur holding perlu diselaraskan dengan anggaran dasar, hukum ketenagakerjaan, pajak, dan persetujuan organ perusahaan.",
    sections: [
      {title:"Arah restrukturisasi",description:"Tentukan tujuan, cakupan, dan prinsip desain organisasi.",fields:[
        {key:"company",label:"Nama grup / perusahaan",placeholder:"Grup Usaha Contoh"},{key:"objective",label:"Tujuan restrukturisasi",type:"textarea",placeholder:"Pemisahan fungsi, ekspansi, tata kelola grup, efisiensi..."},{key:"scope",label:"Cakupan entitas dan unit usaha",type:"textarea",placeholder:"Holding, anak perusahaan, cabang, unit bisnis..."},{key:"effectiveDate",label:"Target tanggal efektif",placeholder:"1 Januari 2027"}
      ]},
      {title:"Struktur eksekutif C-Level",description:"Tentukan mandat dan batas kewenangan setiap posisi.",fields:[
        {key:"executives",label:"Susunan CEO, CFO, COO, CTO, CHRO, CMO, dan eksekutif lain",type:"textarea",placeholder:"Jabatan | Nama / kandidat | Mandat utama | KPI | Melapor kepada"},{key:"authority",label:"Matriks kewenangan dan persetujuan",type:"textarea",placeholder:"Keputusan | Pengusul | Pemeriksa | Penyetuju | Batas nilai | Dokumentasi"},{key:"committees",label:"Komite dan mekanisme pengawasan",type:"textarea",placeholder:"Komite audit, risiko, remunerasi, investasi, pengadaan..."}
      ]},
      {title:"Holding, anak perusahaan, dan divisi",description:"Gambarkan relasi pelaporan, kepemilikan, dan layanan bersama.",fields:[
        {key:"groupStructure",label:"Bagan holding dan anak perusahaan",type:"textarea",placeholder:"Pemegang saham → Holding → Anak perusahaan A/B/C → Unit usaha"},{key:"divisions",label:"Struktur divisi dan kepala fungsi",type:"textarea",placeholder:"Divisi | Kepala divisi | Fungsi | Jumlah tim | KPI utama"},{key:"sharedServices",label:"Fungsi shared services dan hubungan antar-entitas",type:"textarea",placeholder:"Keuangan, SDM, legal, IT, procurement, treasury..."}
      ]},
      {title:"Kompensasi dan manajemen perubahan",description:"Rancang prinsip bonus, insentif jangka panjang, dan transisi.",fields:[
        {key:"compensation",label:"Skema gaji, bonus tahunan, dan KPI",type:"textarea",placeholder:"Jabatan | Komponen tetap | KPI | Bobot | Ambang bonus | Maksimum bonus"},{key:"esop",label:"Kerangka ESOP / insentif kepemilikan (jika relevan)",type:"textarea",placeholder:"Kelompok penerima, vesting, cliff, pool, persetujuan, pajak, exit..."},{key:"transition",label:"Rencana transisi, komunikasi, dan risiko perubahan",type:"textarea",placeholder:"Tahap | PIC | Tenggat | Komunikasi | Risiko | Mitigasi"}
      ]}
    ]
  },
  "laporan-psak": {
    slug: "laporan-psak", toolKey: "tools-bisnis-laporan-psak", title: "Template Laporan Keuangan Standar Audit (PSAK)", category: "SKALA MENENGAH & KORPORASI",
    description: "Susun draf neraca, laporan laba rugi, dan arus kas terstruktur sebagai persiapan audit serta due diligence.",
    notice: "Template ini merupakan draf kerja dan tidak menjamin kepatuhan PSAK atau kesiapan audit. Klasifikasi, pengakuan, pengukuran, pengungkapan, konsolidasi, dan arus kas harus ditelaah akuntan profesional serta disesuaikan dengan standar yang berlaku pada periode pelaporan.",
    sections: [
      {title:"Identitas laporan",description:"Tentukan entitas dan periode laporan.",fields:[
        {key:"company",label:"Nama entitas",placeholder:"PT Contoh Indonesia"},{key:"period",label:"Periode laporan",placeholder:"Tahun yang berakhir 31 Desember 2026"},{key:"currency",label:"Mata uang penyajian",placeholder:"Rupiah (IDR)"},{key:"basis",label:"Basis penyusunan dan status audit",placeholder:"Akrual · belum diaudit / telah diaudit"}
      ]},
      {title:"Neraca / laporan posisi keuangan",description:"Masukkan saldo aset, liabilitas, dan ekuitas pada akhir periode (Rp).",fields:[
        {key:"cash",label:"Kas dan setara kas (Rp)",type:"number",defaultValue:"0"},{key:"receivables",label:"Piutang usaha dan lainnya (Rp)",type:"number",defaultValue:"0"},{key:"inventory",label:"Persediaan (Rp)",type:"number",defaultValue:"0"},{key:"otherCurrentAssets",label:"Aset lancar lainnya (Rp)",type:"number",defaultValue:"0"},{key:"fixedAssets",label:"Aset tetap bersih (Rp)",type:"number",defaultValue:"0"},{key:"otherNonCurrentAssets",label:"Aset tidak lancar lainnya (Rp)",type:"number",defaultValue:"0"},{key:"currentLiabilities",label:"Liabilitas jangka pendek (Rp)",type:"number",defaultValue:"0"},{key:"longTermLiabilities",label:"Liabilitas jangka panjang (Rp)",type:"number",defaultValue:"0"},{key:"paidCapital",label:"Modal disetor (Rp)",type:"number",defaultValue:"0"},{key:"retainedEarnings",label:"Saldo laba / ekuitas lainnya (Rp)",type:"number",defaultValue:"0"}
      ]},
      {title:"Laporan laba rugi",description:"Masukkan pendapatan dan beban untuk periode yang sama (Rp).",fields:[
        {key:"revenue",label:"Pendapatan bersih (Rp)",type:"number",defaultValue:"0"},{key:"cogs",label:"Beban pokok pendapatan (Rp)",type:"number",defaultValue:"0"},{key:"operatingExpenses",label:"Beban operasional (Rp)",type:"number",defaultValue:"0"},{key:"depreciation",label:"Beban penyusutan dan amortisasi (Rp)",type:"number",defaultValue:"0"},{key:"financeCost",label:"Beban keuangan (Rp)",type:"number",defaultValue:"0"},{key:"taxExpense",label:"Beban pajak penghasilan (Rp)",type:"number",defaultValue:"0"}
      ]},
      {title:"Laporan arus kas",description:"Masukkan arus kas bersih per aktivitas sesuai kebijakan klasifikasi yang ditetapkan.",fields:[
        {key:"operatingCash",label:"Arus kas bersih dari aktivitas operasi (Rp)",type:"number",defaultValue:"0"},{key:"investingCash",label:"Arus kas bersih dari aktivitas investasi (Rp)",type:"number",defaultValue:"0"},{key:"financingCash",label:"Arus kas bersih dari aktivitas pendanaan (Rp)",type:"number",defaultValue:"0"},{key:"openingCash",label:"Saldo kas awal periode (Rp)",type:"number",defaultValue:"0"},{key:"closingCash",label:"Saldo kas akhir menurut buku besar (Rp)",type:"number",defaultValue:"0"}
      ]},
      {title:"Catatan, rekonsiliasi, dan due diligence",description:"Dokumentasikan kebijakan, estimasi, rekonsiliasi, dan bukti pendukung.",fields:[
        {key:"accountingPolicies",label:"Kebijakan akuntansi signifikan",type:"textarea",placeholder:"Pengakuan pendapatan, persediaan, aset tetap, sewa, instrumen keuangan..."},{key:"reconciliations",label:"Rekonsiliasi dan daftar pendukung",type:"textarea",placeholder:"Bank, piutang, utang, persediaan, aset tetap, pajak, pihak berelasi..."},{key:"auditNotes",label:"Catatan auditor / isu due diligence",type:"textarea",placeholder:"Estimasi signifikan, komitmen, kontinjensi, transaksi pihak berelasi, subsequent events..."}
      ]}
    ]
  }
};
