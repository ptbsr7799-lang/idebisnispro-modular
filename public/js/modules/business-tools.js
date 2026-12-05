(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.businessTools = function createBusinessToolsModule() {
        return {
            businessToolsLoading: false,
                    businessToolsLoaded: false,
                    businessToolsError: '',
                    businessToolEntitlements: [],
                    aiIdeGeneratorEnabled: true,
                    async loadAiIdeGeneratorStatus() {
                        try {
                            const response = await fetch('/api/public/ai-ide-generator', { cache: 'no-store' });
                            const result = await response.json();
                            if (response.ok && result.success) {
                                this.aiIdeGeneratorEnabled = result.isEnabled === true;
                            }
                        } catch (error) {
                            // Jika endpoint sementara tidak tersedia, pertahankan perilaku header sebelumnya.
                            console.warn('Status AI Ide Generator gagal dimuat:', error);
                        }
                    },
                    businessToolStages: [
                        { title: 'Bisnis Pemula', subtitle: 'Perhitungan dasar usaha, pemasaran, dan peningkatan penjualan.', icon: 'fa-solid fa-seedling', tools: [
                            { key: 'tools-bisnis-hpp-bep', name: 'Kalkulator HPP & BEP Otomatis', description: 'Masukkan biaya bahan dan operasional untuk menghitung HPP per unit serta target titik impas.', format: 'Aplikasi Web', icon: 'fa-solid fa-calculator' },
                            { key: 'tools-bisnis-arus-kas', name: 'Template Pembukuan Arus Kas Harian', description: 'Catat transaksi uang masuk dan keluar, pantau saldo bersih, serta lihat ringkasan arus kas per bulan.', format: 'Aplikasi Web', icon: 'fa-solid fa-money-bill-transfer' },
                            { key: 'tools-bisnis-strategi-pemasaran', name: '100 Contoh Strategi Pemasaran', description: 'Kumpulan ide pemasaran praktis untuk memperkenalkan produk, membangun merek, dan menjangkau calon pelanggan.', format: 'Panduan Interaktif', icon: 'fa-solid fa-bullhorn' },
                            { key: 'tools-bisnis-strategi-penjualan', name: '100 Contoh Strategi Penjualan', description: 'Kumpulan cara meningkatkan konversi, menangani keberatan, menutup transaksi, dan menjaga pelanggan.', format: 'Panduan Interaktif', icon: 'fa-solid fa-handshake' }
                        ]},
                        { title: 'Bisnis Autopilot', subtitle: 'Sistemasi operasional dan pengelolaan tim.', icon: 'fa-solid fa-gears', tools: [
                            { key: 'tools-bisnis-template-sop', name: 'Paket 20+ Template SOP Siap Edit', description: 'Kumpulan SOP Customer Service, gudang, rekrutmen, onboarding, dan operasional.', format: 'Word / Notion', icon: 'fa-solid fa-list-check' },
                            { key: 'tools-bisnis-dashboard-kpi', name: 'Dashboard KPI & Evaluasi Kinerja Karyawan', description: 'Ukur performa tim dengan indikator yang jelas dan evaluasi berkala.', format: 'Excel / Google Sheets', icon: 'fa-solid fa-chart-column' },
                            { key: 'tools-bisnis-kontrak-nda', name: 'Template Kontrak Kerja & NDA', description: 'Draf awal dokumen hubungan kerja dan kerahasiaan bisnis untuk ditinjau sesuai kebutuhan hukum.', format: 'Word', icon: 'fa-solid fa-file-signature' }
                        ]},
                        { title: 'Ekspansi Usaha', subtitle: 'Kemitraan, cabang, dan pendanaan.', icon: 'fa-solid fa-chart-line', tools: [
                            { key: 'tools-bisnis-pitch-deck', name: 'Template Pitch Deck Investor', description: 'Kerangka presentasi 12 slide beserta panduan pengisian untuk calon investor.', format: 'PowerPoint / Canva', icon: 'fa-solid fa-person-chalkboard' },
                            { key: 'tools-bisnis-proyeksi-keuangan', name: 'Kalkulator Proyeksi Keuangan 3–5 Tahun', description: 'Susun proyeksi pendapatan, biaya, arus kas, dan kebutuhan pendanaan.', format: 'Excel / Google Sheets', icon: 'fa-solid fa-chart-line' },
                            { key: 'tools-bisnis-mou-franchise', name: 'Draf MoU & Kemitraan/Franchise', description: 'Kerangka awal kerja sama, kemitraan, dan pengembangan cabang untuk ditinjau secara profesional.', format: 'Word', icon: 'fa-solid fa-handshake' }
                        ]},
                        { title: 'Skala Menengah & Korporasi', subtitle: 'Penguatan risiko, struktur modal, organisasi, dan pelaporan keuangan.', icon: 'fa-solid fa-building', tools: [
                            { key: 'tools-bisnis-manajemen-risiko', name: 'Template Manajemen Risiko & Kepatuhan (Compliance)', description: 'Petakan risiko, mitigasi krisis, kontrol audit internal dasar, dan kalender kepatuhan regulasi serta pajak.', format: 'Workspace Interaktif', icon: 'fa-solid fa-shield-halved' },
                            { key: 'tools-bisnis-struktur-modal', name: 'Kalkulator Struktur Modal & Manajemen Utang', description: 'Hitung Debt-to-Equity Ratio, simulasi cicilan pinjaman skala besar, dan estimasi manfaat pajak bunga.', format: 'Kalkulator Interaktif', icon: 'fa-solid fa-scale-balanced' },
                            { key: 'tools-bisnis-restrukturisasi-organisasi', name: 'Cetak Biru Restrukturisasi Organisasi (C-Level & Divisi)', description: 'Rancang struktur CEO, CFO, COO, holding dan anak perusahaan, matriks wewenang, serta kompensasi berbasis kinerja.', format: 'Workspace Interaktif', icon: 'fa-solid fa-sitemap' },
                            { key: 'tools-bisnis-laporan-psak', name: 'Template Laporan Keuangan Standar Audit (PSAK)', description: 'Susun neraca, laporan laba rugi, dan arus kas sebagai dasar persiapan audit dan due diligence.', format: 'Laporan Interaktif', icon: 'fa-solid fa-file-invoice-dollar' }
                        ]},
                        { title: 'Corporate to IPO', subtitle: 'Tata kelola, kepatuhan, dan valuasi perusahaan.', icon: 'fa-solid fa-building-columns', tools: [
                            { key: 'tools-bisnis-ipo-readiness', name: 'Checklist Kesiapan IPO', description: 'Daftar periksa aspek legal, keuangan, audit, dan struktur organisasi sebelum proses IPO.', format: 'PDF / Spreadsheet', icon: 'fa-solid fa-clipboard-check' },
                            { key: 'tools-bisnis-valuasi-dcf', name: 'Kalkulator Valuasi Perusahaan (DCF & Multiples)', description: 'Perkirakan nilai wajar perusahaan menggunakan pendekatan arus kas dan kelipatan pembanding.', format: 'Excel / Google Sheets', icon: 'fa-solid fa-scale-balanced' },
                            { key: 'tools-bisnis-gcg', name: 'Kerangka Tata Kelola Perusahaan (GCG)', description: 'Kerangka komite audit, sekretaris perusahaan, dan manajemen risiko.', format: 'Word / PDF', icon: 'fa-solid fa-landmark' }
                        ]}
                    ],
                    async loadBusinessTools(force = false) {
                        if (this.businessToolsLoading || (this.businessToolsLoaded && !force)) return;
                        this.businessToolsLoading = true;
                        this.businessToolsError = '';
                        try {
                            const response = await fetch('/api/member/tools-bisnis', { cache: 'no-store', credentials: 'same-origin' });
                            const result = await response.json();
                            if (!response.ok || !result.success) throw new Error(result.message || 'Hak akses Tools Bisnis gagal dimuat.');
                            this.businessToolEntitlements = Array.isArray(result.data) ? result.data : [];
                            this.businessToolsLoaded = true;
                        } catch (error) {
                            this.businessToolsError = error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat hak akses.';
                        } finally {
                            this.businessToolsLoading = false;
                        }
                    },
                    hasBusinessToolAccess(key) {
                        return this.businessToolEntitlements.some(item => item.featureKey === key);
                    },
                    openBusinessTool(tool) {
                        if (!tool || !this.hasBusinessToolAccess(tool.key)) return;
            
                        const routes = {
                            'tools-bisnis-hpp-bep': '/tools-bisnis/hpp-bep',
                            'tools-bisnis-arus-kas': '/tools-bisnis/arus-kas',
                            'tools-bisnis-lokasi-bisnis': '/tools-bisnis/lokasi-bisnis',
                            'tools-bisnis-template-sop': '/tools-bisnis/template-sop',
                            'tools-bisnis-dashboard-kpi': '/tools-bisnis/dashboard-kpi',
                            'tools-bisnis-kontrak-nda': '/tools-bisnis/kontrak-nda',
                            'tools-bisnis-pitch-deck': '/tools-bisnis/pitch-deck',
                            'tools-bisnis-proyeksi-keuangan': '/tools-bisnis/proyeksi-keuangan',
                            'tools-bisnis-mou-franchise': '/tools-bisnis/mou-franchise',
                            'tools-bisnis-ipo-readiness': '/tools-bisnis/ipo-readiness',
                            'tools-bisnis-valuasi-dcf': '/tools-bisnis/valuasi-dcf',
                            'tools-bisnis-gcg': '/tools-bisnis/gcg',
                            'tools-bisnis-manajemen-risiko': '/tools-bisnis/manajemen-risiko',
                            'tools-bisnis-struktur-modal': '/tools-bisnis/struktur-modal',
                            'tools-bisnis-restrukturisasi-organisasi': '/tools-bisnis/restrukturisasi-organisasi',
                            'tools-bisnis-laporan-psak': '/tools-bisnis/laporan-psak',
                            'tools-bisnis-strategi-pemasaran': '/tools-bisnis/strategi-pemasaran',
                            'tools-bisnis-strategi-penjualan': '/tools-bisnis/strategi-penjualan'
                        };
                        const target = routes[tool.key];
            
                        if (target && window.top) {
                            window.top.location.assign(target);
                            return;
                        }
            
                        alert('Tool ' + tool.name + ' sedang dalam tahap pengembangan dan akan diaktifkan setelah siap.');
                    },
            
                    
        };
    };
})(window);
