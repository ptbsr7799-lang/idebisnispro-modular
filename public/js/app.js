

// Cloudflare Turnstile untuk login member.
window.ibpTurnstileToken = '';

window.ibpTurnstileSuccess = function (token) {
    window.ibpTurnstileToken = token || '';
};

window.ibpTurnstileExpired = function () {
    window.ibpTurnstileToken = '';
};

window.ibpTurnstileError = function () {
    window.ibpTurnstileToken = '';
};

window.ibpResetTurnstile = function () {
    window.ibpTurnstileToken = '';

    if (
        window.turnstile &&
        typeof window.turnstile.reset === 'function'
    ) {
        window.turnstile.reset();
    }
};

function appData() {
    return {
        // Ubah deskripsi teks biasa menjadi paragraf, bullet, dan numbering.
        // Semua teks di-escape terlebih dahulu agar isi deskripsi tidak dieksekusi sebagai HTML.
        formatEbookDescription(value) {
            const escapeHtml = (text) => String(text)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');

            const lines = String(value || '').replace(/\r\n?/g, '\n').split('\n');
            const output = [];
            let paragraph = [];
            let bullets = [];
            let numbers = [];

            const inlineFormat = (text) => escapeHtml(text)
                .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
                .replace(/\*(.+?)\*/g, '<em>$1</em>');

            const flushParagraph = () => {
                if (!paragraph.length) return;
                output.push('<p class="mb-4 text-sm leading-7 text-slate-600 sm:text-base">' +
                    paragraph.map(inlineFormat).join('<br>') + '</p>');
                paragraph = [];
            };
            const flushBullets = () => {
                if (!bullets.length) return;
                output.push('<ul class="mb-4 ml-5 list-disc space-y-2 text-sm leading-7 text-slate-600 sm:text-base">' +
                    bullets.map(item => '<li>' + inlineFormat(item) + '</li>').join('') + '</ul>');
                bullets = [];
            };
            const flushNumbers = () => {
                if (!numbers.length) return;
                output.push('<ol class="mb-4 ml-5 list-decimal space-y-2 text-sm leading-7 text-slate-600 sm:text-base">' +
                    numbers.map(item => '<li>' + inlineFormat(item) + '</li>').join('') + '</ol>');
                numbers = [];
            };
            const flushAll = () => {
                flushParagraph();
                flushBullets();
                flushNumbers();
            };

            for (const rawLine of lines) {
                const line = rawLine.trim();
                if (!line) {
                    flushAll();
                    continue;
                }

                const bullet = line.match(/^(?:[-•*])\s+(.+)$/);
                const numbered = line.match(/^\d+[.)]\s+(.+)$/);

                if (bullet) {
                    flushParagraph();
                    flushNumbers();
                    bullets.push(bullet[1]);
                } else if (numbered) {
                    flushParagraph();
                    flushBullets();
                    numbers.push(numbered[1]);
                } else {
                    flushBullets();
                    flushNumbers();
                    paragraph.push(line);
                }
            }

            flushAll();
            return output.join('') || '<p class="text-sm leading-7 text-slate-500">Belum ada deskripsi ebook.</p>';
        },
        currentView: ['dashboard', 'ebook'].includes(new URLSearchParams(window.location.search).get('view')) ? new URLSearchParams(window.location.search).get('view') : 'home',
		// Navigasi halaman sekaligus membersihkan URL detail artikel.
		// Membuka checkout dari halaman landing ebook.
        
		
navigateToView(view) {
    if (view === 'agen' && !this.agentProgramEnabled) {
        return;
    }

    this.currentView = view;

    // Hapus parameter artikel dari URL iframe.
    const url = new URL(window.location.href);

    if (url.searchParams.has('article')) {
        url.searchParams.delete('article');
    }
    if (url.searchParams.has('news')) {
        url.searchParams.delete('news');
    }
    window.history.replaceState(
        window.history.state,
        '',
        url.pathname + url.search + url.hash
    );

    // Bersihkan URL detail pada halaman utama juga.
    if (window.parent && window.parent !== window) {
        window.parent.postMessage(
            { type: 'IDEBISNISPRO_CLEAR_ARTICLE' },
            window.location.origin
        );
        window.parent.postMessage(
            { type: 'IDEBISNISPRO_CLEAR_NEWS' },
            window.location.origin
        );
    }

    if (view === 'artikel') {
        this.loadArticles(1);
    }

    if (view === 'berita') {
        this.loadNews();
    }

    if (view === 'forum') {
        this.forumSelectedThread = null;
        this.loadForum(1);
    }

    if (typeof this.scrollToTop === 'function') {
        this.scrollToTop();
    }
},

		// Muat artikel otomatis ketika menu Artikel dibuka.
        initArticleWatcher() {
            this.$watch('currentView', (view) => {
                if (view === 'artikel') {
                    this.loadArticles(1);
                }
            });
        },
        dashView: 'overview',
        // ================= MARKETING KIT =================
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

        mobileMenuOpen: false,
        ...window.IdeBisnisProModules.authentication(),
        isLoggedIn: false,
		

		// Lupa password

		
		// Status kemitraan agen
		agentStatus: null,
		agentStatusLoading: false,
		agentProgramEnabled: false,
		businessMode: 'LEVEL_1',
		agentStatusError: '',
		
		// Pengaturan profil member
		settingsLoading: false,
		settingsSaving: false,
		settingsMessage: '',
		settingsMessageType: '',
		profileForm: {
			name: '',
			email: '',
			phone: '',
			address: '',
			bankName: '',
			bankAccountNumber: '',
			bankAccountName: ''
		},
		
		//register
		
        userRole: 'free',
        showLoginModal: false,
        showLeadModal: false,
		
// PDF.js reader - hanya data tampilan yang reaktif.

                ...window.IdeBisnisProModules.ebookCatalog(),

        //menu item
        menuItems: [
            { id: 'home', label: 'Home' },
            { id: 'ebook', label: 'Ebook' },
            { id: 'artikel', label: 'Artikel' },
            { id: 'berita', label: 'Berita Pagi' },
            { id: 'forum', label: 'Forum' },
            { id: 'agen', label: 'Program Agen' }
        ],
		
		//dash menu
        dashMenus: [
            {
                id: 'overview',
                label: 'Overview & Saldo',
                icon: 'fa-solid fa-chart-pie',
                agentOnly: false
            },
            {
                id: 'library',
                label: 'Perpustakaan Ebook',
                icon: 'fa-solid fa-book',
                agentOnly: false
            },
            {
                id: 'marketing',
                label: 'Marketing Kit',
                icon: 'fa-solid fa-bullhorn',
                agentOnly: false
            },
            {
                id: 'referral',
                label: 'Referral & Bonus',
                icon: 'fa-solid fa-users',
                agentOnly: false
            },
            {
                id: 'agent',
                label: 'Status Kemitraan',
                icon: 'fa-solid fa-crown',
                agentOnly: true
            },
            {
                id: 'tools',
                label: 'Tools Bisnis',
                icon: 'fa-solid fa-screwdriver-wrench',
                agentOnly: false
            },
			{
                id: 'vouchers',
                label: 'Voucher Diskon',
                icon: 'fa-solid fa-ticket',
                agentOnly: false
            },
            {
                id: 'settings',
                label: 'Pengaturan',
                icon: 'fa-solid fa-gear',
                agentOnly: false
            }
        ],
		
		//levels
        levels: [
            {
                title: '1. Pemula',
                desc: 'Fundamental bisnis, validasi ide pasar, dan membangun MVP (Minimum Viable Product) pertama Anda tanpa modal besar.',
                icon: 'fa-solid fa-seedling',
                bgColor: 'bg-green-100',
                textColor: 'text-green-600'
            },
            {
                title: '2. Autopilot',
                desc: 'Sistemisasi operasional, standard operating procedure (SOP), delegasi tugas, dan membangun tim inti yang solid.',
                icon: 'fa-solid fa-gears',
                bgColor: 'bg-blue-100',
                textColor: 'text-blue-600'
            },
            {
                title: '3. Ekspansi',
                desc: 'Strategi skalabilitas, membuka cabang baru, waralaba, dan penetrasi ke pasar atau demografi yang lebih luas.',
                icon: 'fa-solid fa-chart-line',
                bgColor: 'bg-purple-100',
                textColor: 'text-purple-600'
            },
            {
                title: '4. Go to IPO',
                desc: 'Tata kelola perusahaan (GCG), audit finansial, legalitas, dan persiapan mental menuju penawaran umum di pasar modal.',
                icon: 'fa-solid fa-building-columns',
                bgColor: 'bg-amber-100',
                textColor: 'text-amber-600'
            }
        ],
		
		//testimonial
        testimonials: [
            {
                name: 'Rina Wijaya',
                role: 'Owner, Rina Catering',
                initials: 'RW',
                quote: 'Ebook Level 1 & 2 sangat membuka mata saya. Saya berhasil men-delegasikan 80% operasional dapur dan fokus ke ekspansi cabang.'
            },
            {
                name: 'Bambang S.',
                role: 'Founder, TechStart ID',
                initials: 'BS',
                quote: 'Fitur referralnya mudah digunakan. Saya dapat membagikan materi bisnis yang relevan kepada orang-orang di sekitar saya.'
            },
            {
                name: 'Dewi Kusuma',
                role: 'Agen Ultimate',
                initials: 'DK',
                quote: 'Upgrade ke Agen Ultimate adalah keputusan terbaik. Cashback 30% sangat terasa, dan tools bisnisnya sangat membantu analisa HPP.'
            }
        ],
		
		//statistik mybook
		myBooks: [],
		myBooksLoading: false,
		myBooksError: '',
		myBooksFilter: 'all',
		libraryActionLoadingId: '',
		
		// Statistik dashboard member
		totalDownline: 0,
		statsLoading: false,
		statsError: '',
		
		
		// Daftar anggota referral
		referralLevels: [],
		referralMembers: [],
		referralPosition: null,
		referralLoading: false,
		referralError: '',
		totalReferralMembers: 0,
		activeReferralMembers: 0,

		
		// Statistik komisi member
		retailReferralBonus: 0,
		agentReferralBonus: 0,
		totalBonus: 0,
		totalKomisi: 0,
        totalMonthlyPersonalBonus: 0,
        bonusVoucherWallet: { earned: 0, available: 0, maxVoucherBase: 0, spentOnVouchers: 0, reservedForVouchers: 0 },
        bonusVouchers: [],
        bonusVoucherLoading: false,
        bonusVoucherSubmitting: false,
        bonusVoucherError: '',
        bonusVoucherMessage: '',
        bonusVoucherForm: { bonusBaseAmount: '', discountRate: 10, expiryDays: 30 },
		commissionLoading: false,
		commissionError: '',

                saldoAkhir: 0,
                totalCashOut: 0,

                transactionHistoryOpen: false,
                transactionHistory: [],
                transactionHistoryLoading: false,
                transactionHistoryError: '',
                transactionHistoryPage: 1,
                transactionHistoryPageSize: 10,
                transactionHistoryTotal: 0,
                transactionHistoryTotalPages: 1,
		
		commissionHistory: [],
		historyLoading: false,
		historyError: '',
		
		// Penarikan saldo member
        withdrawalModalOpen: false,
        withdrawalLoading: false,
        withdrawalSubmitting: false,
        withdrawalError: '',
        withdrawalMessage: '',
        withdrawalAmount: '',
        withdrawalBalance: 0,
        withdrawalMinimum: 50000,
        withdrawalHistory: [],
		withdrawalShowAllHistory: false,

		        ...window.IdeBisnisProModules.contentPublishing(),
        ...window.IdeBisnisProModules.news(),
        ...window.IdeBisnisProModules.forum(),
async init() {
    this.captureReferralCode();
    await this.loadBusinessMode();
	
    // Baca parameter URL.
    const urlParams = new URLSearchParams(window.location.search);
    const articleSlug = urlParams.get('article');
    const newsSlug = urlParams.get('news');
    const ebookSlug = urlParams.get('ebook');
    const action = urlParams.get('action');

    try {
        const response = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        if (response.ok) {
            const result = await response.json();

            if (result.success && result.authenticated && result.user) {
                // Admin tetap diarahkan ke halaman admin.
                if (result.user.role === 'ADMIN') {
                    window.location.replace('/admin');
                    return;
                }

                // Pulihkan sesi member.
                this.currentUser = result.user;
                this.isLoggedIn = true;
                this.userRole = result.user.memberStatus === 'AKTIF'
                    ? 'active'
                    : 'free';

                // Muat data dashboard.
                await Promise.all([
                    this.loadMyBooks(),
                    this.loadMemberStats(),
					this.loadAgentStatus(),
                    this.loadMemberCommission(),
                    this.loadCommissionHistory()
                ]);
				
			
            } else {
                this.isLoggedIn = false;
                this.currentUser = null;
            }
        } else {
            this.isLoggedIn = false;
            this.currentUser = null;
        }
    } catch (error) {
        console.error('Gagal memulihkan sesi login:', error);
        this.isLoggedIn = false;
        this.currentUser = null;
    }
	
	    // PRIORITAS KHUSUS: Verifikasi email akun Facebook.
    const oauthVerify = urlParams.get('oauth_verify');
    const oauthEmail = urlParams.get('email');

    if (
        oauthVerify === 'facebook' &&
        oauthEmail &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(oauthEmail)
    ) {
        this.registrationOtpSource = 'facebook';
        this.registrationPendingEmail = oauthEmail.trim().toLowerCase();
        this.registrationOtp = '';
        this.registrationOtpRequired = true;
        this.showLoginModal = true;
        this.showRegisterForm = false;

        // Bersihkan parameter verifikasi dari alamat browser.
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete('oauth_verify');
        cleanUrl.searchParams.delete('email');

        window.history.replaceState(
            {},
            document.title,
            cleanUrl.pathname + cleanUrl.search + cleanUrl.hash
        );

        return;
    }

    // PRIORITAS 1: Pulihkan detail berita secara mandiri.
    if (newsSlug) {
        this.currentView = 'berita-detail';
        await this.$nextTick();
        await new Promise((resolve) => requestAnimationFrame(resolve));
        await this.openNews(newsSlug);
        return;
    }

    // PRIORITAS 2: Pulihkan halaman artikel.
    if (articleSlug) {
        this.currentView = 'artikel-detail';

        await this.$nextTick();

        await new Promise((resolve) => {
            requestAnimationFrame(resolve);
        });

        await this.openArticle(articleSlug);
        return;
    }

    // PRIORITAS 3: Buka checkout dari landing page ebook.
    if (ebookSlug && action === 'buy') {
        this.currentView = 'ebook';

        try {
            // Muat katalog ebook.
            await this.loadEbooks();

            // Tunggu jika pemuatan katalog sudah dimulai
            // oleh x-init halaman katalog.
            if (this.ebooksLoading) {
                await new Promise((resolve) => {
                    const checkLoading = () => {
                        if (!this.ebooksLoading) {
                            resolve();
                        } else {
                            requestAnimationFrame(checkLoading);
                        }
                    };

                    checkLoading();
                });
            }

            // Jika pemuatan pertama gagal, coba sekali lagi.
            if (!this.ebooksLoaded) {
                await this.loadEbooks();
            }

            if (this.ebooksLoading) {
                await new Promise((resolve) => {
                    const checkLoading = () => {
                        if (!this.ebooksLoading) {
                            resolve();
                        } else {
                            requestAnimationFrame(checkLoading);
                        }
                    };

                    checkLoading();
                });
            }

            if (!this.ebooksLoaded) {
                alert(
                    'Katalog ebook gagal dimuat. Silakan muat ulang halaman.'
                );
                return;
            }

            // Cari ebook berdasarkan slug.
            const selectedBook = this.ebooks.find(
                (book) => book.slug === ebookSlug
            );

            if (!selectedBook) {
                alert(
                    'Ebook tidak ditemukan. Silakan pilih ebook dari katalog.'
                );
                return;
            }

            // Gunakan fungsi checkout yang sudah ada.
            // CTA landing page mengutamakan pendaftaran akun baru.
			this.showRegisterForm = !this.isLoggedIn;

			this.openCheckout(selectedBook);
        } catch (error) {
            console.error('Gagal membuka checkout ebook:', error);

            alert(
                'Terjadi kesalahan saat membuka checkout. Silakan coba kembali.'
            );
        }

        return;
    }

    // PRIORITAS 4: Pulihkan etalase ebook yang diminta dari URL checkout.
    // Harus diperiksa sebelum dashboard agar sesi member tidak menimpa view=ebook.
    if (urlParams.get('view') === 'ebook') {
        this.currentView = 'ebook';
        await this.$nextTick();
        await this.loadEbooks();
        return;
    }

    // PRIORITAS 5: Dashboard member.
    if (this.isLoggedIn) {
        this.currentView = 'dashboard';
        this.dashView = 'overview';
    }
},

// ================= ETALASE CTA HALAMAN HOME =================
async loadReferralLevels() {
    if (this.referralLoading) return;

    this.referralLoading = true;
    this.referralError = '';

    try {
        const response = await fetch('/api/referrals', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Daftar anggota referral gagal dimuat.'
            );
        }

        const data = result.data || result;

        this.referralLevels = Array.isArray(data.levels) ? data.levels : [];
        this.referralMembers = this.referralLevels.flatMap(group => group.members || []);
        this.referralPosition = data.position || null;

        this.totalReferralMembers = Number(data.total || 0);
        this.activeReferralMembers = Number(data.active || 0);

    } catch (error) {
        console.error('Gagal memuat daftar anggota referral:', error);
        this.referralError =
            error.message || 'Daftar anggota referral gagal dimuat.';
    } finally {
        this.referralLoading = false;
    }
},


async loadBonusVouchers() {
    if (this.bonusVoucherLoading) return;
    this.bonusVoucherLoading = true;
    this.bonusVoucherError = '';
    try {
        const response = await fetch('/api/member/bonus-vouchers', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Data voucher gagal dimuat.');
        }
        this.bonusVoucherWallet = result.data.wallet || this.bonusVoucherWallet;
        this.bonusVouchers = result.data.vouchers || [];
        if (!this.bonusVoucherForm.bonusBaseAmount && this.bonusVoucherWallet.maxVoucherBase > 0) {
            this.bonusVoucherForm.bonusBaseAmount = this.bonusVoucherWallet.maxVoucherBase;
        }
    } catch (error) {
        this.bonusVoucherError = error.message || 'Data voucher gagal dimuat.';
    } finally {
        this.bonusVoucherLoading = false;
    }
},

async createBonusVoucher() {
    if (this.bonusVoucherSubmitting) return;
    this.bonusVoucherSubmitting = true;
    this.bonusVoucherError = '';
    this.bonusVoucherMessage = '';
    try {
        const response = await fetch('/api/member/bonus-vouchers', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json'
            },
            body: JSON.stringify(this.bonusVoucherForm)
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Voucher gagal dibuat.');
        }
        this.bonusVoucherMessage = result.message || 'Voucher berhasil dibuat.';
        this.bonusVoucherForm.bonusBaseAmount = '';
        await this.loadBonusVouchers();
        if (typeof this.loadCommissionData === 'function') this.loadCommissionData();
    } catch (error) {
        this.bonusVoucherError = error.message || 'Voucher gagal dibuat.';
    } finally {
        this.bonusVoucherSubmitting = false;
    }
},

async deactivateBonusVoucher(voucherId) {
    if (!voucherId || !window.confirm('Nonaktifkan voucher ini? Pesanan yang sudah memakai voucher tetap diproses.')) return;
    this.bonusVoucherError = '';
    this.bonusVoucherMessage = '';
    try {
        const response = await fetch('/api/member/bonus-vouchers', {
            method: 'PATCH',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json'
            },
            body: JSON.stringify({ voucherId })
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Voucher gagal dinonaktifkan.');
        }
        this.bonusVoucherMessage = result.message || 'Voucher dinonaktifkan.';
        await this.loadBonusVouchers();
        if (typeof this.loadCommissionData === 'function') this.loadCommissionData();
    } catch (error) {
        this.bonusVoucherError = error.message || 'Voucher gagal dinonaktifkan.';
    }
},

async copyBonusVoucher(code) {
    try {
        await navigator.clipboard.writeText(code);
        this.bonusVoucherMessage = 'Kode voucher berhasil disalin.';
    } catch (error) {
        this.bonusVoucherError = 'Kode voucher tidak dapat disalin otomatis.';
    }
},

async loadSettings() {
    if (this.settingsLoading) return;

    this.settingsLoading = true;
    this.settingsMessage = '';

    try {
        const response = await fetch('/api/member/settings', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                Accept: 'application/json'
            }
        });

        const result = await response.json();

        if (!response.ok || !result.success || !result.user) {
            this.settingsMessage =
                result.message || 'Gagal memuat pengaturan profil.';
            this.settingsMessageType = 'error';
            return;
        }

        this.profileForm = {
            name: result.user.name || '',
            email: result.user.email || '',
            phone: result.user.phone || '',
            address: result.user.address || '',
            bankName: result.user.bankName || '',
            bankAccountNumber: result.user.bankAccountNumber || '',
            bankAccountName: result.user.bankAccountName || ''
        };
    } catch (error) {
        console.error('Gagal memuat pengaturan profil:', error);
        this.settingsMessage = 'Tidak dapat menghubungi server.';
        this.settingsMessageType = 'error';
    } finally {
        this.settingsLoading = false;
    }
},

async saveSettings() {
    if (this.settingsSaving) return;

    this.settingsSaving = true;
    this.settingsMessage = '';

    try {
        const response = await fetch('/api/member/settings', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json'
            },
            body: JSON.stringify({
                name: this.profileForm.name,
                phone: this.profileForm.phone,
                address: this.profileForm.address,
                bankName: this.profileForm.bankName,
                bankAccountNumber: this.profileForm.bankAccountNumber,
                bankAccountName: this.profileForm.bankAccountName
            })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            this.settingsMessage =
                result.message || 'Gagal menyimpan pengaturan profil.';
            this.settingsMessageType = 'error';
            return;
        }

        this.profileForm.name = result.user.name || '';
        this.profileForm.phone = result.user.phone || '';
        this.profileForm.address = result.user.address || '';
        this.profileForm.bankName = result.user.bankName || '';
        this.profileForm.bankAccountNumber =
            result.user.bankAccountNumber || '';
        this.profileForm.bankAccountName =
            result.user.bankAccountName || '';

        this.currentUser = {
            ...this.currentUser,
            name: result.user.name
        };

        this.settingsMessage = result.message ||
            'Pengaturan profil berhasil disimpan.';
        this.settingsMessageType = 'success';
    } catch (error) {
        console.error('Gagal menyimpan pengaturan profil:', error);
        this.settingsMessage = 'Tidak dapat menghubungi server.';
        this.settingsMessageType = 'error';
    } finally {
        this.settingsSaving = false;
    }
},



async claimFreeEbook(book) {
    if (!book || !book.id) {
        alert('Data ebook tidak valid. Silakan muat ulang katalog.');
        return;
    }
    if (!this.isLoggedIn) {
        this.checkoutItem = book;
        this.showLoginModal = true;
        return;
    }
    this.libraryActionLoadingId = book.id;
    try {
        const response = await fetch('/api/member/library', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ action: 'ADD_FREE', ebookId: book.id })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Ebook gratis gagal ditambahkan.');
        await this.loadMyBooks();
        alert(result.message || 'Ebook berhasil ditambahkan ke perpustakaan.');
    } catch (error) {
        console.error('Gagal mengambil ebook gratis:', error);
        alert(error instanceof Error ? error.message : 'Ebook gratis gagal ditambahkan.');
    } finally {
        this.libraryActionLoadingId = '';
    }
},

visibleMyBooks() {
    if (this.myBooksFilter === 'favorites') return this.myBooks.filter(book => book.isFavorite && !book.isHidden);
    if (this.myBooksFilter === 'hidden') return this.myBooks.filter(book => book.isHidden);
    return this.myBooks.filter(book => !book.isHidden);
},

async updateLibraryBook(book, payload) {
    if (!book || !book.id) return false;
    this.libraryActionLoadingId = book.id;
    try {
        const response = await fetch('/api/member/library', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ ebookId: book.id, ...payload })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Perubahan perpustakaan gagal disimpan.');
        await this.loadMyBooks();
        return true;
    } catch (error) {
        console.error('Gagal memperbarui perpustakaan:', error);
        alert(error instanceof Error ? error.message : 'Perubahan perpustakaan gagal disimpan.');
        return false;
    } finally {
        this.libraryActionLoadingId = '';
    }
},

async toggleEbookFavorite(book) {
    const nextValue = !book.isFavorite;
    const success = await this.updateLibraryBook(book, { action: 'FAVORITE', isFavorite: nextValue });
    if (success) alert(nextValue ? 'Ebook ditambahkan ke daftar favorit.' : 'Ebook dihapus dari daftar favorit.');
},

async hideLibraryEbook(book) {
    if (!book || book.isHidden) return;
    const confirmed = window.confirm(
        'Yakin ingin menghapus "' + book.title + '" dari tampilan perpustakaan?\n\nEbook hanya disembunyikan dari perpustakaan. Data produk dan hak akses pembelian Anda tidak dihapus. Anda dapat mengembalikannya melalui tab Tersembunyi.'
    );
    if (!confirmed) return;
    const success = await this.updateLibraryBook(book, { action: 'HIDE' });
    if (success) alert('Ebook berhasil disembunyikan dari perpustakaan.');
},

async restoreLibraryEbook(book) {
    const success = await this.updateLibraryBook(book, { action: 'RESTORE' });
    if (success) alert('Ebook dikembalikan ke perpustakaan.');
},

async loadMyBooks() {
    this.myBooksLoading = true;
    this.myBooksError = '';

    try {
        const response = await fetch('/api/member/library', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Perpustakaan gagal dimuat.'
            );
        }

        this.myBooks = (result.data || []).map(book => ({
            id: book.id,
            title: book.title,
            type: book.isFree ? 'Gratis' : 'Premium (Dibeli)',
            slug: book.slug,
            coverUrl: book.coverUrl,
            pdfUrl: book.pdfUrl || '',
            htmlUrl: book.htmlUrl || '',
            isFree: Boolean(book.isFree),
            isFavorite: Boolean(book.isFavorite),
            isHidden: Boolean(book.isHidden)
        }));

    } catch (error) {
        console.error('Gagal memuat perpustakaan:', error);
        this.myBooksError =
            error.message || 'Perpustakaan gagal dimuat.';
    } finally {
        this.myBooksLoading = false;
    }
},



async loadMemberStats() {
    this.statsLoading = true;
    this.statsError = '';

    try {
        const response = await fetch('/api/member/stats', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Statistik member gagal dimuat.'
            );
        }

        this.totalDownline = result.data.totalDownline ?? 0;
    } catch (error) {
        console.error('Gagal memuat statistik member:', error);
        this.statsError = error.message || 'Statistik gagal dimuat.';
    } finally {
        this.statsLoading = false;
    }
},


async loadBusinessMode() {
    try {
        const response = await fetch('/api/agent/packages', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });
        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Mode bisnis gagal dimuat.');
        }

        this.businessMode = result.activeReferralMode === 'LEVEL_4'
            ? 'LEVEL_4'
            : 'LEVEL_1';
        this.agentProgramEnabled = result.agentProgramEnabled === true;
    } catch (error) {
        console.warn('Mode bisnis belum dapat dimuat:', error);
        this.businessMode = 'LEVEL_1';
        this.agentProgramEnabled = false;
    }
},


async loadAgentStatus() {
    this.agentStatusLoading = true;
    this.agentStatusError = '';

    try {
        const response = await fetch('/api/agent/status', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Status kemitraan gagal dimuat.'
            );
        }

        this.agentStatus = result;

        await this.loadBusinessMode();

        // Perbarui role tampilan berdasarkan kontrak aktif.
        if (result.hasActiveContract && result.currentContract) {
            const level = String(
                result.currentContract.packageLevel || ''
            ).toLowerCase();

            this.userRole = `agent-${level}`;
        } else {
            this.userRole =
                this.currentUser?.memberStatus === 'AKTIF'
                    ? 'active'
                    : 'free';
        }

    } catch (error) {
        console.error('Gagal memuat status agen:', error);

        this.agentStatus = null;
        this.agentStatusError =
            error.message || 'Status kemitraan gagal dimuat.';
    } finally {
        this.agentStatusLoading = false;
    }
},


async loadMemberCommission() {
    this.commissionLoading = true;
    this.commissionError = '';

    try {
        const response = await fetch('/api/member/commission', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Saldo bonus gagal dimuat.'
            );
        }

        this.totalBonus = result.data.totalBonus ?? 0;
        this.totalKomisi = result.data.totalKomisi ?? 0;
        this.totalMonthlyPersonalBonus = result.data.totalMonthlyPersonalBonus ?? 0;
        this.saldoAkhir = result.data.saldoAkhir ?? 0;
        this.totalCashOut = result.data.totalCashOut ?? 0;
    } catch (error) {
        console.error('Gagal memuat saldo bonus:', error);
        this.commissionError =
            error.message || 'Saldo bonus gagal dimuat.';
    } finally {
        this.commissionLoading = false;
    }
},


openTransactionHistory() {
    this.transactionHistoryOpen = true;
    this.loadTransactionHistory(1);
},

closeTransactionHistory() {
    this.transactionHistoryOpen = false;
},

async loadTransactionHistory(page = 1) {
    this.transactionHistoryLoading = true;
    this.transactionHistoryError = '';

    try {
        const response = await fetch(
            `/api/member/transactions?page=${page}&limit=${this.transactionHistoryPageSize}`,
            {
                method: 'GET',
                credentials: 'same-origin',
                cache: 'no-store'
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Riwayat transaksi gagal dimuat.'
            );
        }

        this.transactionHistory = Array.isArray(result.data)
            ? result.data
            : [];

        const pagination = result.pagination || {};

        this.transactionHistoryPage = pagination.page ?? page;
        this.transactionHistoryTotal = pagination.total ?? 0;
        this.transactionHistoryTotalPages =
            pagination.totalPages ?? 1;

    } catch (error) {
        console.error('Gagal memuat riwayat transaksi:', error);

        this.transactionHistoryError =
            error.message || 'Riwayat transaksi gagal dimuat.';
    } finally {
        this.transactionHistoryLoading = false;
    }
},

previousTransactionPage() {
    if (this.transactionHistoryPage > 1) {
        this.loadTransactionHistory(
            this.transactionHistoryPage - 1
        );
    }
},

nextTransactionPage() {
    if (
        this.transactionHistoryPage <
        this.transactionHistoryTotalPages
    ) {
        this.loadTransactionHistory(
            this.transactionHistoryPage + 1
        );
    }
},

async loadCommissionHistory() {
    this.historyLoading = true;
    this.historyError = '';

    try {
        const response = await fetch(
            '/api/member/commission/history',
            {
                method: 'GET',
                credentials: 'same-origin',
                cache: 'no-store'
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Riwayat komisi gagal dimuat.'
            );
        }

        this.commissionHistory = result.data || [];
        this.retailReferralBonus = Number(result.summary?.retailReferralBonus || 0);
        this.agentReferralBonus = Number(result.summary?.agentReferralBonus || 0);
    } catch (error) {
        console.error('Gagal memuat riwayat komisi:', error);
        this.historyError =
            error.message || 'Riwayat komisi gagal dimuat.';
    } finally {
        this.historyLoading = false;
    }
},

// =====================================
// PENARIKAN SALDO MEMBER
// =====================================

openWithdrawalModal() {
    this.withdrawalModalOpen = true;
    this.withdrawalError = '';
    this.withdrawalMessage = '';
    this.withdrawalAmount = '';

    this.loadWithdrawalData();
},

closeWithdrawalModal() {
    this.withdrawalModalOpen = false;
},

async loadWithdrawalData() {
    this.withdrawalLoading = true;
    this.withdrawalError = '';

    try {
        const response = await fetch('/api/member/withdrawals', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Data penarikan gagal dimuat.'
            );
        }

        this.withdrawalBalance =
            result.data.saldoTersedia ?? 0;

        this.withdrawalMinimum =
            result.data.minimumPenarikan ?? 50000;

        this.withdrawalHistory =
            result.data.history ?? [];
    } catch (error) {
        console.error('Gagal memuat data penarikan:', error);

        this.withdrawalError =
            error.message || 'Data penarikan gagal dimuat.';
    } finally {
        this.withdrawalLoading = false;
    }
},

async submitWithdrawal() {
    this.withdrawalSubmitting = true;
    this.withdrawalError = '';
    this.withdrawalMessage = '';

    try {
        const amount = Number(this.withdrawalAmount);

        if (
            !Number.isSafeInteger(amount) ||
            amount < this.withdrawalMinimum
        ) {
            throw new Error(
                'Minimal penarikan adalah Rp50.000.'
            );
        }

        if (amount > this.withdrawalBalance) {
            throw new Error(
                'Jumlah penarikan melebihi saldo yang tersedia.'
            );
        }

        const response = await fetch('/api/member/withdrawals', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ amount })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Pengajuan penarikan gagal.'
            );
        }

        this.withdrawalMessage =
            result.message || 'Pengajuan penarikan berhasil.';

        this.withdrawalAmount = '';

        await this.loadWithdrawalData();

        if (typeof this.loadMemberCommission === 'function') {
            await this.loadMemberCommission();
        }
    } catch (error) {
        console.error('Pengajuan penarikan gagal:', error);

        this.withdrawalError =
            error.message || 'Pengajuan penarikan gagal.';
    } finally {
        this.withdrawalSubmitting = false;
    }
},

formatWithdrawalCurrency(value) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0
    }).format(Number(value) || 0);
},


//register

...window.IdeBisnisProModules.payments(),

        ...window.IdeBisnisProModules.ebookReader(),



    };
}

