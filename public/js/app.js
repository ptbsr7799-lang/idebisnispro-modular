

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
        ...window.IdeBisnisProModules.marketingKit(),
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
		
		        ...window.IdeBisnisProModules.memberLibrary(),
        ...window.IdeBisnisProModules.memberAccount(),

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
...window.IdeBisnisProModules.payments(),

        ...window.IdeBisnisProModules.ebookReader(),



    };
}

