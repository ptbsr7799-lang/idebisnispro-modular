

// Menyimpan objek PDF.js di luar reaktivitas Alpine.
// Penyimpanan PDF bersama agar tidak bergantung
// pada identitas objek proxy Alpine.
const pdfViewerPrivateStore = {
    pdfDocument: null,
    pdfRenderTask: null,
    renderId: 0,
    pdfjsLib: null,
    textLayer: null,
    textLayerPage: 0,
    textContent: null,
    audioHighlightStyle: null
};

//function getPdfViewerPrivateStore(component) {
//    return pdfViewerPrivateStore;
//}
function getPdfViewerPrivateStore() {
    return pdfViewerPrivateStore;
}

function getRawPdfObject(value) {
    if (
        window.Alpine &&
        typeof window.Alpine.raw === "function"
    ) {
        return window.Alpine.raw(value);
    }

    return value;
}

function getRawPdfObject(value) {
    if (
        window.Alpine &&
        typeof window.Alpine.raw === "function"
    ) {
        return window.Alpine.raw(value);
    }

    return value;
}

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
        marketingAssets: [],
        marketingAssetsLoading: false,
        marketingAssetsLoaded: false,
        marketingAssetsError: '',
        marketingShareAssetId: '',
        marketingProducts: [],
        marketingSelectedProductId: '',
        marketingGeneratedMaterials: [],
        marketingSelectedMaterialId: '',
        marketingProductSearch: '',
        marketingProduct: null,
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
        isLoggedIn: false,
		
		loginEmail: '',
		loginPassword: '',
		loginPasswordVisible: false,
		registerPasswordVisible: false,
		registrationOtpRequired: false,
		registrationOtp: '',
		registrationPendingEmail: '',
		registrationOtpLoading: false,
		registrationOtpSource: '',

		// Lupa password
		showForgotPasswordForm: false,
		forgotPasswordEmail: '',
		forgotPasswordLoading: false,
		forgotPasswordMessage: '',
		forgotPasswordResetUrl: '',

		currentUser: null,		
		referralLinkCopied: false,
		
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
		showRegisterForm: false,
		registerName: '',
		registerEmail: '',
		registerPassword: '',
		referralCodeInput: '',
		
        userRole: 'free',
        showLoginModal: false,
        showCheckoutModal: false,
		showAlreadyOwnedModal: false,
        showLeadModal: false,
        checkoutItem: null,
        currentPdfTitle: '',
		currentPdfUrl: '',
		isHtmlEbook: false,
		pdfLoading: false,
		pdfError: '',
		
// PDF.js reader - hanya data tampilan yang reaktif.
pdfPageNumber: 1,
pdfTotalPages: 0,
pdfScale: 1,
pdfRendering: false,
        currentEbookId: '',
        readingProgress: null,
        readingProgressLabel: '',
        audioPreparing: false,
        audioPlaying: false,
        audioPaused: false,
        audioSpeed: 1,
        audioStatus: '',
        audioChunks: [],
        audioChunkIndex: 0,
        audioNextTimer: null,
        audioStopped: false,
        audioCurrentText: "",
        audioCharOffset: 0,
        audioRewindAnchorChunkIndex: null,
        audioRewindDepth: 0,

        // QRIS pembayaran milik Anda di Supabase.
        qrisImageUrl:
            'https://oueeehmoihvdlijfhpdg.supabase.co/storage/v1/object/public/ptbsr-QR/ptbsr-qris.svg',

        // Status pembayaran hanya untuk tampilan.
        // Status PAID harus ditetapkan oleh server setelah verifikasi admin.
        paymentStatus: 'IDLE',
		currentOrder: null,
		orderLoading: false,
		orderError: '',
		paymentStep: 'CHOICE',
		manualProofFile: null,
		
		// Riwayat dan status pembayaran di dashboard.
		orders: [],
		ordersLoading: false,
		ordersError: '',
		paymentNow: Date.now(),
                ordersPage: 1,
		
		
		// ================= EBOOK =================
        ebooks: [],
        ebooksLoading: false,
        ebooksError: '',
        ebooksLoaded: false,
		        // ================= KATEGORI EBOOK =================
                ebookCategories: ['Semua Ebook'],
                selectedEbookCategory: 'Semua Ebook',

                // ================= ETALASE EBOOK DINAMIS =================
                storefrontCategories: [],
                storefrontFilters: {},
                storefrontPages: {},
                storefrontPerPage: 8,
                // Etalase pilihan dari CTA halaman Home
                showHomeEbookShelf: false,
                homeShelfLoading: false,
                homeShelfError: '',
                homeShelfMode: 'all',
                homeShelfTitle: 'Katalog Ebook IdeBisnisPro',
                homeShelfDescription: 'Pilih materi yang sesuai dengan kebutuhan bisnis Anda.',
                homeShelfCategoryId: '',
                homeShelfMainCategoryId: '',
                selectedBusinessEbookCategory: 'ALL',

                // Filter Ebook Umum
                generalEbookCategories: ['ALL'],
                selectedGeneralEbookCategory: 'ALL',

                // Pagination etalase ebook bisnis
                businessEbookPage: 1,
                businessEbookPerPage: 8,

                // Pagination etalase ebook umum
                generalEbookPage: 1,
                generalEbookPerPage: 8,

// Modal detail ebook
showEbookDetailModal: false,
ebookDetailItem: null,
ebookReviews: [],
ebookReviewsLoading: false,
ebookReviewCanSubmit: false,
ebookReviewRating: 5,
ebookReviewText: '',
ebookReviewMessage: '',
ebookReviewLoading: false,

trackEbookEvent(book, eventType) {
    if (!book || !book.slug || !['PRODUCT_CLICK', 'BUY_CLICK'].includes(eventType)) return;

    try {
        let search = window.location.search || '';
        try {
            if (window.parent && window.parent !== window && window.parent.location.search) {
                search = window.parent.location.search;
            }
        } catch (_) {}

        const params = new URLSearchParams(search);
        const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
        const currentCampaign = {};
        keys.forEach(key => {
            const value = params.get(key);
            if (value) currentCampaign[key] = value.slice(0, 120);
        });

        let savedCampaign = {};
        try {
            savedCampaign = JSON.parse(localStorage.getItem('ibp_ebook_utm') || '{}');
        } catch (_) {}

        if (Object.keys(currentCampaign).length) {
            savedCampaign = { ...currentCampaign };
            try {
                localStorage.setItem('ibp_ebook_utm', JSON.stringify(savedCampaign));
            } catch (_) {}
        }

        const campaign = { ...savedCampaign, ...currentCampaign };
        const payload = {
            eventType,
            source: campaign.utm_source || null,
            medium: campaign.utm_medium || null,
            campaign: campaign.utm_campaign || null,
            term: campaign.utm_term || null,
            content: campaign.utm_content || null,
            referrer: document.referrer || null
        };

        fetch('/api/ebooks/' + encodeURIComponent(book.slug) + '/events', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            keepalive: true,
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify(payload)
        }).catch(error => console.warn('Gagal mencatat analitik ebook:', error));
    } catch (error) {
        console.warn('Analitik ebook tidak dapat dikirim:', error);
    }
},

async openEbookDetail(book) {
    this.trackEbookEvent(book, 'PRODUCT_CLICK');
    if (!book || !book.id || !book.slug) {
        alert('Data ebook tidak valid. Silakan muat ulang halaman.');
        return;
    }
    this.ebookDetailItem = { ...book };
    this.ebookReviews = [];
    this.ebookReviewCanSubmit = false;
    this.ebookReviewRating = 5;
    this.ebookReviewText = '';
    this.ebookReviewMessage = '';
    this.showEbookDetailModal = true;
    document.body.classList.add('overflow-hidden');
    try {
        const response = await fetch('/api/ebooks/' + encodeURIComponent(book.slug) + '/view', {
            method: 'POST', credentials: 'same-origin', cache: 'no-store'
        });
        const result = await response.json();
        if (response.ok && result.success) {
            this.ebookDetailItem.views = Number(result.views || this.ebookDetailItem.views || 0);
            this.ebooks = this.ebooks.map(item => item.id === book.id
                ? { ...item, views: this.ebookDetailItem.views } : item);
        }
    } catch (error) { console.warn('Gagal mencatat view ebook:', error); }
    await this.loadEbookReviews(book.slug);
},

// Membagikan link detail ebook.
async shareEbookDetail() {
    const book = this.ebookDetailItem;

    if (!book || !book.slug) {
        alert('Link ebook tidak tersedia.');
        return;
    }

    const shareUrl = `${window.location.origin}/ebook/${encodeURIComponent(book.slug)}`;

    const shareData = {
        title: book.title || 'Ebook IdeBisnisPro',
        text: `Yuk, baca ebook ${book.title || 'ini'} di IdeBisnisPro.`,
        url: shareUrl
    };

    try {
        if (navigator.share) {
            await navigator.share(shareData);
        } else if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(shareUrl);
            alert('Link ebook berhasil disalin!');
        } else {
            window.prompt('Salin link ebook berikut:', shareUrl);
        }
    } catch (error) {
        if (error.name !== 'AbortError') {
            console.error('Gagal membagikan ebook:', error);
            alert('Gagal membagikan link ebook.');
        }
    }
},

closeEbookDetail() {
    this.showEbookDetailModal = false;
    this.ebookDetailItem = null;

    document.body.classList.remove('overflow-hidden');
},

loadEbookReviews(slug) {
    if (!slug) return Promise.resolve();
    this.ebookReviewsLoading = true;
    this.ebookReviewMessage = '';
    return fetch('/api/ebooks/' + encodeURIComponent(slug) + '/reviews', {
        method: 'GET', credentials: 'same-origin', cache: 'no-store',
        headers: { Accept: 'application/json' }
    }).then(async response => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Gagal memuat testimonial.');
        const data = result.data || {};
        this.ebookReviews = Array.isArray(data.reviews) ? data.reviews : [];
        this.ebookReviewCanSubmit = Boolean(data.canReview);
        if (data.myReview) {
            this.ebookReviewRating = Number(data.myReview.rating || 5);
            this.ebookReviewText = data.myReview.content || '';
            if (data.myReview.status === 'PENDING') this.ebookReviewMessage = 'Testimonial Anda sedang menunggu pemeriksaan admin.';
        }
        if (this.ebookDetailItem) {
            this.ebookDetailItem.averageRating = Number(data.averageRating || 0);
            this.ebookDetailItem.ratingCount = Number(data.ratingCount || 0);
            this.ebookDetailItem.reviewsEnabled = Boolean(data.reviewsEnabled);
            this.ebookDetailItem.showRating = Boolean(data.showRating);
            this.ebookDetailItem.showTestimonials = Boolean(data.showTestimonials);
            this.ebooks = this.ebooks.map(item => item.id === this.ebookDetailItem.id
                ? { ...item, averageRating: this.ebookDetailItem.averageRating, ratingCount: this.ebookDetailItem.ratingCount,
                    reviewsEnabled: this.ebookDetailItem.reviewsEnabled, showRating: this.ebookDetailItem.showRating,
                    showTestimonials: this.ebookDetailItem.showTestimonials } : item);
        }
    }).catch(error => {
        this.ebookReviewMessage = error instanceof Error ? error.message : 'Gagal memuat testimonial.';
    }).finally(() => { this.ebookReviewsLoading = false; });
},

async submitEbookReview() {
    const book = this.ebookDetailItem;
    if (!book || this.ebookReviewLoading) return;
    if (!this.isLoggedIn) { this.showLoginModal = true; return; }
    const content = String(this.ebookReviewText || '').trim();
    if (content.length < 10 || content.length > 1500) {
        this.ebookReviewMessage = 'Testimonial harus 10–1.500 karakter.';
        return;
    }
    this.ebookReviewLoading = true;
    this.ebookReviewMessage = '';
    try {
        const response = await fetch('/api/ebooks/' + encodeURIComponent(book.slug) + '/reviews', {
            method: 'POST', credentials: 'same-origin', cache: 'no-store',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ rating: this.ebookReviewRating, content })
        });
        const result = await response.json();
        if (response.status === 401) {
            this.isLoggedIn = false; this.currentUser = null; this.showLoginModal = true; return;
        }
        if (!response.ok || !result.success) throw new Error(result.message || 'Testimonial gagal dikirim.');
        this.ebookReviewMessage = result.message || 'Testimonial menunggu pemeriksaan admin.';
        await this.loadEbookReviews(book.slug);
        this.ebookReviewMessage = result.message || this.ebookReviewMessage;
    } catch (error) {
        this.ebookReviewMessage = error instanceof Error ? error.message : 'Testimonial gagal dikirim.';
    } finally { this.ebookReviewLoading = false; }
},



buyEbookFromDetail() {
    const book = this.ebookDetailItem;

    if (!book) return;

    // Tutup modal detail sebelum menjalankan alur order lama.
    this.closeEbookDetail();

    // Gunakan fungsi checkout yang sudah ada.
    this.openCheckout(book);
},
		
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

		//statistik artikel
		// ================= DETAIL ARTIKEL =================
		articleDetail: null,
		articleDetailLoading: false,
		articleDetailError: '',
		articleDetailSlug: '',
		articleShareMessage: '',
		
		articleLikeLoading: false,
		articleCommentText: '',
		articleCommentLoading: false,
		articleCommentMessage: '',
		articleCommentMessageType: '',

        // Statistik dan data artikel dari API
        articles: [],
        articlesLoading: false,
        articlesError: '',
        articleSearchQuery: '',
        articleSelectedCategory: '',
        articlePage: 1,
        articlePagination: {
            page: 1,
            limit: 5,
            total: 0,
            totalPages: 1
        },
        articleCategories: [
            { value: 'PASAR_SAHAM', label: 'Pasar Saham' },
            { value: 'HARGA_SEMBAKO', label: 'Harga Sembako' },
            { value: 'RESEP_MASAKAN', label: 'Resep Masakan' },
            { value: 'EDUKASI', label: 'Edukasi' },
            { value: 'DUNIA_USAHA', label: 'Dunia Usaha' }
        ],


        // Data Berita Pagi berasal dari API berita, terpisah dari Artikel.
        newsList: [],
        featuredNews: null,
        newsLoading: false,
        newsError: '',
        newsDetail: null,
        newsDetailSlug: '',
        newsDetailLoading: false,
        newsDetailError: '',
        newsShareMessage: '',
        newsRelatedArticles: [],
        newsRelatedArticlesLoading: false,

        forumThreads: [],
        forumLoading: false,
        forumError: '',
        forumNotice: '',
        forumSearch: '',
        forumSort: 'latest',
        forumPage: 1,
        forumPagination: { page: 1, total: 0, totalPages: 1 },
        forumSelectedThread: null,
        forumDetailLoading: false,
        forumDetailError: '',
        forumShowCreate: false,
        forumNewTitle: '',
        forumNewBody: '',
        forumCreateLoading: false,
        forumCreateMessage: '',
        forumCommentText: '',
        forumCommentLoading: false,
        forumCommentMessage: '',
        forumReplyTo: null,
        forumReplyText: '',
        forumReplyLoading: false,
        forumReplyMessage: '',

		// ================= FORUM DISKUSI =================
async loadForum(page = 1) {
    if (this.forumLoading) return;
    this.forumLoading = true;
    this.forumError = '';
    try {
        const params = new URLSearchParams({
            page: String(page),
            limit: '10',
            sort: this.forumSort
        });
        if (this.forumSearch.trim()) params.set('search', this.forumSearch.trim());
        const response = await fetch(`/api/forum?${params.toString()}`, {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Gagal memuat diskusi.');
        this.forumThreads = Array.isArray(result.data) ? result.data : [];
        this.forumPagination = result.pagination || { page: 1, total: 0, totalPages: 1 };
        this.forumPage = Number(this.forumPagination.page || page);
    } catch (error) {
        this.forumError = error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat Forum.';
        this.forumThreads = [];
    } finally {
        this.forumLoading = false;
    }
},

searchForum() {
    this.forumSelectedThread = null;
    this.loadForum(1);
},

sortForum(sort) {
    this.forumSort = sort;
    this.forumSelectedThread = null;
    this.loadForum(1);
},

async openForumThread(slug) {
    if (!slug || this.forumDetailLoading) return;
    this.forumSelectedThread = null;
    this.forumDetailLoading = true;
    this.forumDetailError = '';
    this.forumCommentMessage = '';
    try {
        const response = await fetch(`/api/forum/${encodeURIComponent(slug)}`, {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Diskusi tidak ditemukan.');
        this.forumSelectedThread = result.data;
    } catch (error) {
        this.forumDetailError = error instanceof Error ? error.message : 'Gagal membuka diskusi.';
    } finally {
        this.forumDetailLoading = false;
    }
},

startForumThread() {
    if (!this.isLoggedIn) {
        this.showLoginModal = true;
        return;
    }
    this.forumNewTitle = '';
    this.forumNewBody = '';
    this.forumCreateMessage = '';
    this.forumShowCreate = true;
},

async submitForumThread() {
    if (!this.isLoggedIn) {
        this.showLoginModal = true;
        return;
    }
    if (this.forumCreateLoading) return;
    this.forumCreateLoading = true;
    this.forumCreateMessage = '';
    try {
        const response = await fetch('/api/forum', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: this.forumNewTitle, body: this.forumNewBody })
        });
        const result = await response.json();
        if (response.status === 401) {
            this.isLoggedIn = false;
            this.currentUser = null;
            this.showLoginModal = true;
            return;
        }
        if (!response.ok || !result.success) throw new Error(result.message || 'Diskusi gagal dibuat.');
        this.forumShowCreate = false;
        this.forumNewTitle = '';
        this.forumNewBody = '';
        if (result.status === 'PENDING') {
            this.forumNotice = result.message || 'Diskusi menunggu pemeriksaan admin.';
            await this.loadForum(1);
            return;
        }
        this.forumNotice = '';
        await this.loadForum(1);
        await this.openForumThread(result.data.slug);
    } catch (error) {
        this.forumCreateMessage = error instanceof Error ? error.message : 'Gagal membuat diskusi.';
    } finally {
        this.forumCreateLoading = false;
    }
},

async submitForumComment() {
    if (!this.isLoggedIn) {
        this.showLoginModal = true;
        return;
    }
    if (!this.forumSelectedThread || this.forumCommentLoading) return;
    const body = String(this.forumCommentText || '').trim();
    if (body.length < 3 || body.length > 3000) {
        this.forumCommentMessage = 'Komentar harus 3–3.000 karakter.';
        return;
    }
    this.forumCommentLoading = true;
    this.forumCommentMessage = '';
    try {
        const response = await fetch(`/api/forum/${encodeURIComponent(this.forumSelectedThread.slug)}/posts`, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ body })
        });
        const result = await response.json();
        if (response.status === 401) {
            this.isLoggedIn = false;
            this.currentUser = null;
            this.showLoginModal = true;
            return;
        }
        if (!response.ok || !result.success) throw new Error(result.message || 'Komentar gagal dikirim.');
        this.forumCommentText = '';
        if (result.status === 'PENDING') {
            this.forumCommentMessage = result.message || 'Komentar menunggu pemeriksaan admin.';
            return;
        }
        await this.openForumThread(this.forumSelectedThread.slug);
        await this.loadForum(this.forumPage);
        this.forumCommentMessage = result.message || 'Komentar berhasil diterbitkan.';
    } catch (error) {
        this.forumCommentMessage = error instanceof Error ? error.message : 'Gagal mengirim komentar.';
    } finally {
        this.forumCommentLoading = false;
    }
},
startForumReply(postId) {
    if (!this.isLoggedIn) {
        this.showLoginModal = true;
        return;
    }
    this.forumReplyTo = postId;
    this.forumReplyText = '';
    this.forumReplyMessage = '';
},

cancelForumReply() {
    this.forumReplyTo = null;
    this.forumReplyText = '';
    this.forumReplyMessage = '';
},

getForumReplies(postId) {
    return (this.forumSelectedThread?.posts || []).filter(post => post.parentId === postId);
},

async submitForumReply(parentId) {
    if (!this.isLoggedIn) {
        this.showLoginModal = true;
        return;
    }
    if (!this.forumSelectedThread || this.forumReplyLoading) return;
    const body = String(this.forumReplyText || '').trim();
    if (body.length < 3 || body.length > 3000) {
        this.forumReplyMessage = 'Balasan harus 3–3.000 karakter.';
        return;
    }
    this.forumReplyLoading = true;
    this.forumReplyMessage = '';
    const slug = this.forumSelectedThread.slug;
    try {
        const response = await fetch(`/api/forum/${encodeURIComponent(slug)}/posts`, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ body, parentId })
        });
        const result = await response.json();
        if (response.status === 401) {
            this.isLoggedIn = false;
            this.currentUser = null;
            this.showLoginModal = true;
            return;
        }
        if (!response.ok || !result.success) throw new Error(result.message || 'Balasan gagal dikirim.');
        this.forumReplyText = '';
        if (result.status === 'PENDING') {
            this.forumReplyMessage = result.message || 'Balasan menunggu pemeriksaan admin.';
            return;
        }
        this.cancelForumReply();
        await this.openForumThread(slug);
        await this.loadForum(this.forumPage);
    } catch (error) {
        this.forumReplyMessage = error instanceof Error ? error.message : 'Gagal mengirim balasan.';
    } finally {
        this.forumReplyLoading = false;
    }
},


formatForumDate(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    }).format(date);
},

backToForumList() {
    this.forumSelectedThread = null;
    this.forumCommentMessage = '';
    this.loadForum(this.forumPage);
},

// ================= MEMBUKA DETAIL ARTIKEL =================

// ================= BERITA PAGI: DATA DAN DETAIL =================

async loadNews() {
    if (this.newsLoading) return;
    this.newsLoading = true;
    this.newsError = '';
    try {
        const response = await fetch('/api/news?page=1&limit=12', {
            method: 'GET', credentials: 'same-origin', cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Gagal memuat berita.');
        this.featuredNews = result.featured || null;
        this.newsList = Array.isArray(result.data) ? result.data : [];
    } catch (error) {
        this.newsError = error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat berita.';
        this.featuredNews = null;
        this.newsList = [];
    } finally {
        this.newsLoading = false;
    }
},

getNewsShareUrl() {
    const slug = this.newsDetailSlug || this.newsDetail?.slug;
    if (!slug) return window.location.href;
    return `${window.location.origin}/?news=${encodeURIComponent(slug)}`;
},

async copyNewsLink() {
    const url = this.getNewsShareUrl();
    const copied = await this.copyTextToClipboard(url);
    this.newsShareMessage = copied
        ? 'Tautan berita berhasil disalin.'
        : 'Tautan belum berhasil disalin. Silakan salin dari alamat browser.';
},

shareNews(platform) {
    const url = this.getNewsShareUrl();
    const title = this.newsDetail?.title || 'Berita IdeBisnisPro';
    const text = `${title} — baca selengkapnya di IdeBisnisPro`;
    const shareUrls = {
        whatsapp: `https://wa.me/?text=${encodeURIComponent(text + '\n' + url)}`,
        facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
        twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`
    };
    const target = shareUrls[platform];
    if (!target) return;
    window.open(target, '_blank', 'noopener,noreferrer');
},

newsReadingMinutes(content) {
    const plainText = String(content || '')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;|&#160;/gi, ' ');
    const words = plainText.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
},

async loadNewsRelatedArticles(currentSlug, category) {
    this.newsRelatedArticlesLoading = true;
    try {
        const response = await fetch('/api/articles?page=1&limit=20', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Gagal memuat artikel terkait.');
        }
        const articles = Array.isArray(result.data)
            ? result.data
            : Array.isArray(result.data?.articles) ? result.data.articles : [];
        const available = articles.filter(article => article.slug !== currentSlug);
        const sameCategory = available.filter(article => article.category === category);
        const otherCategory = available.filter(article => article.category !== category);
        this.newsRelatedArticles = [...sameCategory, ...otherCategory].slice(0, 2);
    } catch (error) {
        console.error('Gagal memuat artikel untuk Baca Juga:', error);
        this.newsRelatedArticles = [];
    } finally {
        this.newsRelatedArticlesLoading = false;
    }
},

newsLatestList() {
    const allNews = [
        ...(this.featuredNews ? [this.featuredNews] : []),
        ...(Array.isArray(this.newsList) ? this.newsList : [])
    ];
    const unique = allNews.filter((item, index, items) =>
        item && item.slug !== this.newsDetailSlug &&
        items.findIndex(other => other?.slug === item.slug) === index
    );
    return unique
        .sort((a, b) => new Date(b.publishedAt || b.createdAt || 0).getTime()
            - new Date(a.publishedAt || a.createdAt || 0).getTime())
        .slice(0, 4);
},

newsCategoryLabel(category) {
    const labels = {
        PASAR_SAHAM: 'Pasar Saham',
        HARGA_SEMBAKO: 'Harga Sembako',
        RESEP_MASAKAN: 'Resep Masakan',
        EDUKASI: 'Edukasi',
        DUNIA_USAHA: 'Dunia Usaha'
    };
    return labels[category] || category || 'Berita';
},

formatNewsDate(value) {
    if (!value) return 'Tanggal tidak tersedia';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Tanggal tidak tersedia';
    return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    }).format(date);
},

async openNews(slug) {
    if (!slug) {
        this.newsDetailError = 'Tautan berita tidak valid.';
        this.newsDetail = null;
        this.currentView = 'berita-detail';
        return;
    }
    this.newsDetailSlug = slug;
    this.newsDetail = null;
    this.newsDetailError = '';
    this.newsDetailLoading = true;
    this.currentView = 'berita-detail';

    const newsUrl = new URL(window.location.href);
    newsUrl.searchParams.set('news', slug);
    newsUrl.searchParams.delete('article');
    window.history.pushState({ newsSlug: slug }, '', newsUrl.pathname + newsUrl.search + newsUrl.hash);

    if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'IDEBISNISPRO_NEWS', slug }, window.location.origin);
    }

    try {
        const response = await fetch('/api/news/' + encodeURIComponent(slug), {
            method: 'GET', credentials: 'same-origin', cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !result.data) {
            throw new Error(result.message || 'Berita tidak dapat ditemukan.');
        }
        this.newsDetail = result.data;
        this.newsShareMessage = '';
        if (!this.featuredNews && this.newsList.length === 0) {
            await this.loadNews();
        }
        await this.loadNewsRelatedArticles(result.data.slug, result.data.category);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
        this.newsDetailError = error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat berita.';
    } finally {
        this.newsDetailLoading = false;
    }
},

backToNews() {
    const url = new URL(window.location.href);
    url.searchParams.delete('news');
    window.history.replaceState(window.history.state || {}, '', url.pathname + url.search + url.hash);
    if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'IDEBISNISPRO_CLEAR_NEWS' }, window.location.origin);
    }
    this.newsDetail = null;
    this.newsDetailSlug = '';
    this.currentView = 'berita';
    this.loadNews();
    this.scrollToTop();
},

async openArticle(slug) {
    if (!slug) {
        this.articleDetailError = 'Tautan artikel tidak valid.';
        this.articleDetail = null;
        this.currentView = 'artikel-detail';
        return;
    }

    this.articleDetailSlug = slug;
    this.articleDetail = null;
    this.articleDetailError = '';
    this.articleDetailLoading = true;
    this.currentView = 'artikel-detail';
    
    // Simpan artikel aktif ke alamat browser.
    const articleUrl = new URL(window.location.href);
    articleUrl.searchParams.set('article', slug);

    window.history.pushState(
        { articleSlug: slug },
        '',
        articleUrl.pathname + articleUrl.search + articleUrl.hash
    );
	// Beri tahu halaman utama Next.js tentang artikel yang dibuka.
if (window.parent && window.parent !== window) {
    window.parent.postMessage(
        {
            type: 'IDEBISNISPRO_ARTICLE',
            slug: slug
        },
        window.location.origin
    );
}

    try {
        const response = await fetch(
            `/api/articles/${encodeURIComponent(slug)}`,
            {
                method: 'GET',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: {
                    Accept: 'application/json'
                }
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success || !result.data) {
            throw new Error(
                result.message || 'Artikel tidak dapat ditemukan.'
            );
        }

        this.articleDetail = result.data;

        // Bangun daftar isi setelah detail artikel tersedia.
        await this.$nextTick();

        if (typeof this.buildArticleToc === 'function') {
            this.buildArticleToc();
        }

        // Muat artikel terkait jika fungsi tersedia.
        if (typeof this.loadArticleRelated === 'function') {
            await this.loadArticleRelated(
                result.data.slug,
                result.data.category
            );
        }

        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    } catch (error) {
        this.articleDetailError =
            error instanceof Error
                ? error.message
                : 'Terjadi kesalahan saat memuat artikel.';
    } finally {
        this.articleDetailLoading = false;
    }
},


// State tambahan detail artikel
articleReadingProgress: 0,
articleToc: [],
articleRelated: [],
articleRelatedLoading: false,

articleCategoryLabel(category) {
    const labels = {
        PASAR_SAHAM: 'Pasar Saham',
        HARGA_SEMBAKO: 'Harga Sembako',
        RESEP_MASAKAN: 'Resep Masakan',
        EDUKASI: 'Edukasi',
        DUNIA_USAHA: 'Dunia Usaha'
    };

    return labels[category] || category || 'Artikel';
},

formatArticleDate(value) {
    if (!value) return 'Tanggal tidak tersedia';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return 'Tanggal tidak tersedia';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
    }).format(date);
},

articleReadingMinutes(content) {
    const text = String(content || '').replace(/<[^>]*>/g, ' ');
    const words = text.trim().split(/\s+/).filter(Boolean).length;

    return Math.max(1, Math.ceil(words / 200));
},

articleExcerpt(content) {
    return String(content || '')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 240);
},


async loadArticleRelated(currentSlug, category) {
  this.articleRelatedLoading = true;

  try {
    const response = await fetch(
      "/api/articles?page=1&limit=20",
      {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { Accept: "application/json" }
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Gagal memuat artikel lainnya.");
    }

    const articles = Array.isArray(result.data)
      ? result.data
      : Array.isArray(result.data?.articles)
        ? result.data.articles
        : [];

    const available = articles
      .filter(article => article.slug !== currentSlug)
      .sort((a, b) => {
        return new Date(b.publishedAt || b.createdAt || 0).getTime()
          - new Date(a.publishedAt || a.createdAt || 0).getTime();
      });

    const sameCategory = available.filter(
      article => article.category === category
    );

    const otherCategory = available.filter(
      article => article.category !== category
    );

    this.articleRelated = [
      ...sameCategory,
      ...otherCategory
    ].slice(0, 4);
  } catch (error) {
    console.error("Gagal memuat artikel terkait:", error);
    this.articleRelated = [];
  } finally {
    this.articleRelatedLoading = false;
  }
},


buildArticleToc() {
    this.articleToc = [];

    // Tunggu sampai konten detail dirender Alpine.
    this.$nextTick(() => {
        const root = document.getElementById('article-body');

        if (!root) return;

        const headings = root.querySelectorAll('h2, h3');
        const usedIds = new Set();

        this.articleToc = Array.from(headings)
            .map((heading, index) => {
                const text = (heading.textContent || '').trim();

                if (!text) return null;

                let id = heading.id || (
                    'artikel-bagian-' +
                    text.toLowerCase()
                        .normalize('NFD')
                        .replace(/[\u0300-\u036f]/g, '')
                        .replace(/[^a-z0-9]+/g, '-')
                        .replace(/^-|-$/g, '')
                );

                if (!id) id = `artikel-bagian-${index + 1}`;

                const originalId = id;
                let suffix = 2;

                while (usedIds.has(id) || document.getElementById(id) && document.getElementById(id) !== heading) {
                    id = `${originalId}-${suffix++}`;
                }

                usedIds.add(id);
                heading.id = id;

                return {
                    id,
                    text,
                    level: heading.tagName === 'H3' ? 3 : 2
                };
            })
            .filter(Boolean);
    });
},

jumpToArticleHeading(id) {
    this.$nextTick(() => {
        const heading = document.getElementById(id);

        if (heading) {
            heading.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
},


getArticleShareUrl() {
  const slug = this.articleDetailSlug || this.articleDetail?.slug;

  if (!slug) return window.location.href;

  return `${window.location.origin}/artikel/${encodeURIComponent(slug)}`;
},

async copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();

    const copied = document.execCommand("copy");
    textarea.remove();

    return copied;
  } catch (error) {
    console.error("Gagal menyalin tautan:", error);
    return false;
  }
},

async copyArticleLink() {
  const url = this.getArticleShareUrl();
  const copied = await this.copyTextToClipboard(url);

  this.articleShareMessage = copied
    ? "Tautan artikel berhasil disalin."
    : "Tautan belum berhasil disalin. Silakan salin dari alamat browser.";

  return copied;
},

async shareArticle(platform) {
  const url = this.getArticleShareUrl();
  const title = this.articleDetail?.title || "Artikel IdeBisnisPro";
  const text = `${title} â€” baca selengkapnya di IdeBisnisPro`;

  const shareUrls = {
    whatsapp:
      `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`,

    facebook:
      `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,

    twitter:
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`
  };

  this.articleShareMessage = "";

  if (platform === "instagram") {
    const copied = await this.copyTextToClipboard(url);

    this.articleShareMessage = copied
      ? "Tautan disalin. Buka Instagram lalu tempelkan tautan tersebut."
      : "Gagal menyalin tautan. Silakan salin alamat artikel secara manual.";

    if (copied) {
      window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    }

    return;
  }

  const shareUrl = shareUrls[platform];

  if (!shareUrl) {
    this.articleShareMessage = "Platform berbagi tidak dikenali.";
    return;
  }

  window.open(shareUrl, "_blank", "noopener,noreferrer");
},




async toggleArticleLike() {
    if (!this.articleDetail || this.articleLikeLoading) return;

    if (!this.isLoggedIn) {
        this.showLoginModal = true;
        return;
    }

    this.articleLikeLoading = true;
    this.articleShareMessage = '';

    try {
        const response = await fetch(
            `/api/articles/${encodeURIComponent(this.articleDetailSlug)}/like`,
            {
                method: 'POST',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({})
            }
        );

        const result = await response.json();

        if (response.status === 401) {
            this.isLoggedIn = false;
            this.currentUser = null;
            this.showLoginModal = true;
            return;
        }

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || 'Gagal memperbarui suka artikel.'
            );
        }

        this.articleDetail = {
            ...this.articleDetail,
            isLiked: Boolean(result.data.isLiked),
            likesCount: Number(result.data.likesCount || 0)
        };
    } catch (error) {
        this.articleShareMessage =
            error instanceof Error
                ? error.message
                : 'Terjadi kesalahan saat menyukai artikel.';
    } finally {
        this.articleLikeLoading = false;
    }
},


async submitArticleComment() {
    if (!this.articleDetail || this.articleCommentLoading) return;

    if (!this.isLoggedIn) {
        this.showLoginModal = true;
        return;
    }

    const content = String(this.articleCommentText || '').trim();

    if (content.length < 3) {
        this.articleCommentMessage = 'Komentar minimal 3 karakter.';
        this.articleCommentMessageType = 'error';
        return;
    }

    if (content.length > 2000) {
        this.articleCommentMessage = 'Komentar maksimal 2.000 karakter.';
        this.articleCommentMessageType = 'error';
        return;
    }

    this.articleCommentLoading = true;
    this.articleCommentMessage = '';

    try {
        const response = await fetch(
            `/api/articles/${encodeURIComponent(this.articleDetailSlug)}/comments`,
            {
                method: 'POST',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ content })
            }
        );

        const result = await response.json();

        if (response.status === 401) {
            this.isLoggedIn = false;
            this.currentUser = null;
            this.showLoginModal = true;
            throw new Error('Sesi login berakhir. Silakan login kembali.');
        }

        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Gagal mengirim komentar.');
        }

        this.articleCommentText = '';

        const status = String(result.status || '').toUpperCase();

        if (status === 'APPROVED') {
            // Ambil ulang artikel agar daftar komentar sesuai data server.
            const detailResponse = await fetch(
                `/api/articles/${encodeURIComponent(this.articleDetailSlug)}`,
                {
                    method: 'GET',
                    credentials: 'same-origin',
                    cache: 'no-store',
                    headers: { Accept: 'application/json' }
                }
            );

            const detailResult = await detailResponse.json();

            if (
                detailResponse.ok &&
                detailResult.success &&
                detailResult.data &&
                this.articleDetailSlug === detailResult.data.slug
            ) {
                this.articleDetail = detailResult.data;
            }

            this.articleCommentMessage =
                'Komentar berhasil diterbitkan.';
        } else {
            this.articleCommentMessage =
                result.message ||
                'Komentar terkirim dan menunggu persetujuan admin.';
        }

        this.articleCommentMessageType = 'success';

    } catch (error) {
        this.articleCommentMessage =
            error instanceof Error
                ? error.message
                : 'Terjadi kesalahan saat mengirim komentar.';

        this.articleCommentMessageType = 'error';
    } finally {
        this.articleCommentLoading = false;
    }
},




backToArticles() {
    const articleUrl = new URL(window.location.href);
    articleUrl.searchParams.delete('article');

    window.history.replaceState(
        window.history.state || {},
        '',
        articleUrl.pathname + articleUrl.search + articleUrl.hash
    );

    // Bersihkan juga URL utama browser, bukan hanya URL iframe.
    if (window.parent && window.parent !== window) {
        window.parent.postMessage(
            { type: 'IDEBISNISPRO_CLEAR_ARTICLE' },
            window.location.origin
        );
    }

    this.currentView = 'artikel';
    this.loadArticles(1);
},



// ================= KEMBALI KE DAFTAR ARTIKEL =================
		
        // Memuat daftar artikel dari API Next.js dan Supabase
        async loadArticles(page = 1) {
            if (this.articlesLoading) return;

            this.articlesLoading = true;
            this.articlesError = '';

            try {
                const params = new URLSearchParams({
                    page: String(page),
                    limit: '5'
                });

                const keyword = this.articleSearchQuery.trim();

                if (keyword) {
                    params.set('q', keyword);
                }

                if (this.articleSelectedCategory) {
                    params.set('category', this.articleSelectedCategory);
                }

                const response = await fetch(
                    `/api/articles?${params.toString()}`,
                    {
                        method: 'GET',
                        credentials: 'same-origin',
                        cache: 'no-store'
                    }
                );

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || 'Gagal memuat artikel.'
                    );
                }

                this.articles = (result.data || []).map((item) => {
                    const plainContent = String(item.content || '')
                        .replace(/<[^>]*>/g, ' ')
                        .replace(/&nbsp;/g, ' ')
                        .replace(/&amp;/g, '&')
                        .replace(/&quot;/g, '"')
                        .replace(/&#39;/g, "'")
                        .replace(/\s+/g, ' ')
                        .trim();

                    let formattedDate = '-';

                    if (item.publishedAt) {
                        formattedDate = new Intl.DateTimeFormat('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                        }).format(new Date(item.publishedAt));
                    }

                    const categoryLabels = {
                        PASAR_SAHAM: 'Pasar Saham',
                        HARGA_SEMBAKO: 'Harga Sembako',
                        RESEP_MASAKAN: 'Resep Masakan',
                        EDUKASI: 'Edukasi',
                        DUNIA_USAHA: 'Dunia Usaha'
                    };

                    return {
                        id: item.id,
                        slug: item.slug,
                        title: item.title,
                        category:
                            categoryLabels[item.category] || item.category,
                        categoryValue: item.category,
                        date: formattedDate,
                        
                        excerpt: item.excerpt || (
                            plainContent.length > 180
                                ? plainContent.slice(0, 180) + '...'
                                : plainContent
                        ),

                        image: item.imageUrl ||
                            'https://placehold.co/600x400/e2e8f0/475569?text=Artikel',
                        viewsCount: item.viewsCount || 0,
                        likesCount: item.likesCount || 0,
						commentsCount: Number(
						item.commentsCount ?? item.approvedCommentsCount ?? 0
						)
                    };
                });

                const pagination = result.pagination || {};

                this.articlePage = Number(pagination.page || page);
                this.articlePagination = {
                    page: Number(pagination.page || page),
                    limit: Number(pagination.limit || 5),
                    total: Number(pagination.total || 0),
                    totalPages: Math.max(
                        1,
                        Number(pagination.totalPages || 1)
                    )
                };
            } catch (error) {
                console.error('Gagal memuat artikel:', error);
                this.articlesError =
                    error.message || 'Terjadi kesalahan saat memuat artikel.';
            } finally {
                this.articlesLoading = false;
            }
        },

        // Pencarian artikel
        searchArticles() {
            this.loadArticles(1);
        },

        // Filter kategori artikel
        filterArticles(category) {
            this.articleSelectedCategory = category;
            this.loadArticles(1);
        },

        // Berpindah halaman daftar artikel
        changeArticlePage(page) {
            const totalPages = this.articlePagination.totalPages || 1;

            if (
                page < 1 ||
                page > totalPages ||
                page === this.articlePage
            ) {
                return;
            }

            this.loadArticles(page);
        },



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
async openHomeEbookShelf(mode = 'all') {
    const configs = {
        all: ['Semua Ebook IdeBisnisPro', 'Jelajahi seluruh koleksi ebook dari berbagai kategori.', 'all'],
        pemula: ['Ebook Edukasi Bisnis Level Pemula', 'Materi untuk memahami dasar bisnis, menemukan arah, dan memulai usaha.', 'stage'],
        autopilot: ['Ebook Edukasi Bisnis Level Autopilot', 'Materi untuk membangun proses, SOP, tim, dan sistem operasional.', 'stage'],
        ekspansi: ['Ebook Edukasi Bisnis Level Ekspansi Usaha', 'Materi untuk mengembangkan pasar, kapasitas, dan pertumbuhan usaha.', 'stage'],
        corporate: ['Ebook Corporate to IPO', 'Materi untuk memahami tata kelola dan kesiapan perusahaan bertumbuh ke skala korporasi.', 'stage'],
        ideProduk: ['Ebook Ide Produk Baru', 'Inspirasi produk dan peluang usaha yang dapat dievaluasi sesuai kebutuhan pasar.', 'category'],
        masalahSolusi: ['Ebook Masalah dan Solusi', 'Materi untuk melihat masalah sebagai peluang dan merancang solusi.', 'category'],
        umum: ['Ebook Umum', 'Koleksi bacaan umum untuk menambah wawasan.', 'category'],
        gratis: ['Ebook Gratis', 'Pilih ebook gratis yang tersedia dan tambahkan ke perpustakaan Anda.', 'free']
    };
    const config = configs[mode] || configs.all;
    this.homeShelfMode = mode;
    this.homeShelfTitle = config[0];
    this.homeShelfDescription = config[1];
    this.homeShelfCategoryId = '';
    this.homeShelfMainCategoryId = '';
    this.homeShelfError = '';
    this.showHomeEbookShelf = true;
    this.homeShelfLoading = true;
    document.body.classList.add('overflow-hidden');

    if (!this.ebooksLoaded && !this.ebooksLoading) {
        await this.loadEbooks();
    } else if (this.ebooksLoading) {
        while (this.ebooksLoading) {
            await new Promise(resolve => setTimeout(resolve, 80));
        }
    }

    this.homeShelfLoading = false;
    if (!this.ebooksLoaded) {
        this.homeShelfError = this.ebooksError || 'Katalog ebook belum dapat dimuat. Silakan coba lagi.';
        return;
    }

    const normalize = value => String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
    const roots = Array.isArray(this.storefrontCategories) ? this.storefrontCategories : [];
    const allCategories = roots.flatMap(root => [
        { ...root, isMain: true },
        ...(Array.isArray(root.children) ? root.children.map(child => ({ ...child, parentId: root.id, parentName: root.name, parentSlug: root.slug, isMain: false })) : [])
    ]);
    const findCategory = predicate => allCategories.find(predicate);

    if (mode === 'all' || mode === 'gratis') return;

    let target = null;
    if (mode === 'pemula' || mode === 'autopilot' || mode === 'ekspansi' || mode === 'corporate') {
        const stagePattern = {
            pemula: /level-1|pemula/,
            autopilot: /level-2|autopilot/,
            ekspansi: /level-3|ekspansi/,
            corporate: /level-4|corporate|ipo/
        }[mode];
        const businessRoot = roots.find(root => normalize(root.slug) === 'edukasi-bisnis' || normalize(root.name) === 'edukasi-bisnis');
        if (businessRoot) {
            const children = Array.isArray(businessRoot.children) ? businessRoot.children : [];
            const child = children.find(item => stagePattern.test(normalize(item.slug) + '-' + normalize(item.name)));
            if (child) target = { ...child, isMain: false, parentId: businessRoot.id };
        }
    } else if (mode === 'ideProduk') {
        target = findCategory(item => /ide-produk|produk-baru|ide-produk-baru/.test(normalize(item.slug) + '-' + normalize(item.name)));
    } else if (mode === 'masalahSolusi') {
        target = findCategory(item => /masalah|solusi|problem/.test(normalize(item.slug) + '-' + normalize(item.name)));
    } else if (mode === 'umum') {
        target = roots.find(item => normalize(item.slug) === 'umum-koleksi' || normalize(item.name) === 'umum')
            || findCategory(item => normalize(item.name) === 'umum');
    }

    if (!target) {
        this.homeShelfError = 'Kategori untuk pilihan ini belum tersedia atau belum memiliki pengaturan kategori aktif. Anda tetap dapat melihat semua ebook melalui tombol katalog.';
        return;
    }

    if (target.isMain) {
        this.homeShelfMainCategoryId = target.id;
    } else {
        this.homeShelfCategoryId = target.id;
        this.homeShelfMainCategoryId = target.parentId || '';
    }
},

homeShelfBooks() {
    let books = Array.isArray(this.ebooks) ? this.ebooks : [];
    if (this.homeShelfMode === 'gratis') return books.filter(book => book.isFree);
    if (this.homeShelfMode === 'all') return books;

    if (this.homeShelfCategoryId) {
        books = books.filter(book => book.categoryId === this.homeShelfCategoryId);
    } else if (this.homeShelfMainCategoryId) {
        books = books.filter(book => book.mainCategoryId === this.homeShelfMainCategoryId);
    } else {
        return [];
    }
    return books;
},

closeHomeEbookShelf() {
    this.showHomeEbookShelf = false;
    document.body.classList.remove('overflow-hidden');
},

openHomeShelfDetail(book) {
    this.closeHomeEbookShelf();
    this.openEbookDetail(book);
},

openHomeShelfCheckout(book) {
    this.closeHomeEbookShelf();
    this.openCheckout(book);
},

// Etalase dibentuk sepenuhnya dari kategori utama dan subkategori aktif di database.
storefrontSubcategories(mainCategoryId) {
    const main = this.storefrontCategories.find(item => item.id === mainCategoryId);
    return Array.isArray(main?.children) ? main.children : [];
},

storefrontEbooks(mainCategoryId) {
    const selected = this.storefrontFilters[mainCategoryId] || 'ALL';
    return this.ebooks.filter(book =>
        book.mainCategoryId === mainCategoryId &&
        (selected === 'ALL' || book.categoryId === selected)
    );
},

paginatedStorefrontEbooks(mainCategoryId) {
    const page = this.storefrontPages[mainCategoryId] || 1;
    const start = (page - 1) * this.storefrontPerPage;
    return this.storefrontEbooks(mainCategoryId).slice(start, start + this.storefrontPerPage);
},

storefrontPageCount(mainCategoryId) {
    return Math.max(1, Math.ceil(this.storefrontEbooks(mainCategoryId).length / this.storefrontPerPage));
},

changeStorefrontPage(mainCategoryId, page) {
    const next = Math.max(1, Math.min(Number(page) || 1, this.storefrontPageCount(mainCategoryId)));
    this.storefrontPages = { ...this.storefrontPages, [mainCategoryId]: next };
},

selectStorefrontCategory(mainCategoryId, categoryId) {
    this.storefrontFilters = { ...this.storefrontFilters, [mainCategoryId]: categoryId };
    this.storefrontPages = { ...this.storefrontPages, [mainCategoryId]: 1 };
},

// ================= PAGINATION EBOOK =================

// ================= PAGINATION EBOOK =================

isBusinessEbook(book) {
    const slug = String(book.categorySlug || '').toLowerCase();
    const code = String(book.categoryCode || '').toUpperCase();

    return slug.startsWith('level-') ||
        slug.startsWith('package-promo-') ||
        /LEVEL_[1-4]|PEMULA|AUTOPILOT|EKSPANSI|CORPORATE|PACKAGE_PROMO/.test(code);
},

businessEbooks() {
    return this.ebooks.filter(book => this.isBusinessEbook(book));
},

businessEbookCategoryOptions() {
    const seen = new Set();
    return this.businessEbooks()
        .filter(book => book.categorySlug && book.categoryName)
        .filter(book => {
            if (seen.has(book.categorySlug)) return false;
            seen.add(book.categorySlug);
            return true;
        })
        .map(book => ({ slug: book.categorySlug, name: book.categoryName }));
},

generalEbooks() {
    const books = this.ebooks.filter(book => !this.isBusinessEbook(book));

    if (this.selectedGeneralEbookCategory === 'ALL') return books;

    return books.filter(book => book.categorySlug === this.selectedGeneralEbookCategory);
},

generalEbookCategoryOptions() {
    const seen = new Set();
    return this.generalEbooksAllCategories()
        .filter(book => book.categorySlug && book.categoryName)
        .filter(book => {
            if (seen.has(book.categorySlug)) return false;
            seen.add(book.categorySlug);
            return true;
        })
        .map(book => ({ slug: book.categorySlug, name: book.categoryName }));
},

generalEbooksAllCategories() {
    return this.ebooks.filter(book => !this.isBusinessEbook(book));
},

selectGeneralEbookCategory(category) {
    this.selectedGeneralEbookCategory = category;
    this.generalEbookPage = 1;
},

businessEbooksByCategory() {
    const categorySlug = this.selectedBusinessEbookCategory;
    if (categorySlug === 'ALL') return this.businessEbooks();
    return this.businessEbooks().filter(book => book.categorySlug === categorySlug);
},

selectBusinessEbookCategory(category) {
    this.selectedBusinessEbookCategory = category;
    this.businessEbookPage = 1;
},

paginatedBusinessEbooks() {
    const start =
        (this.businessEbookPage - 1) * this.businessEbookPerPage;

    return this.businessEbooksByCategory().slice(
        start,
        start + this.businessEbookPerPage
    );
},

paginatedGeneralEbooks() {
    const start =
        (this.generalEbookPage - 1) * this.generalEbookPerPage;

    return this.generalEbooks().slice(
        start,
        start + this.generalEbookPerPage
    );
},

businessEbookPageCount() {
    return Math.ceil(
        this.businessEbooksByCategory().length /
        this.businessEbookPerPage
    );
},

generalEbookPageCount() {
    return Math.ceil(
        this.generalEbooks().length /
        this.generalEbookPerPage
    );
},

businessEbookPageNumbers() {
    return Array.from(
        { length: this.businessEbookPageCount() },
        (_, i) => i + 1
    );
},

generalEbookPageNumbers() {
    return Array.from(
        { length: this.generalEbookPageCount() },
        (_, i) => i + 1
    );
},

changeBusinessEbookPage(page) {
    const maxPage = Math.max(1, this.businessEbookPageCount());

    this.businessEbookPage = Math.max(
        1,
        Math.min(Number(page) || 1, maxPage)
    );

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
},

changeGeneralEbookPage(page) {
    const maxPage = Math.max(1, this.generalEbookPageCount());

    this.generalEbookPage = Math.max(
        1,
        Math.min(Number(page) || 1, maxPage)
    );

    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
},

// filter
filterEbooksByCategory(category) {
    this.selectedEbookCategory = category;
},

filteredEbooks() {
    if (this.selectedEbookCategory === 'Semua Ebook') {
        return this.ebooks;
    }

    return this.ebooks.filter(
        (book) => book.level === this.selectedEbookCategory
    );
},

        // Memuat ebook dari API Next.js yang terhubung ke Supabase.
        async loadEbooks() {
            if (this.ebooksLoaded || this.ebooksLoading) return;

            this.ebooksLoading = true;
            this.ebooksError = '';

            try {
                const response = await fetch('/api/ebooks', {
                    method: 'GET',
                    headers: {
                        Accept: 'application/json'
                    },
                    cache: 'no-store'
                });

                if (!response.ok) {
                    throw new Error(
                        'API mengembalikan HTTP ' + response.status
                    );
                }

                const result = await response.json();

                if (!result.success || !Array.isArray(result.data)) {
                    throw new Error('Format data API ebook tidak sesuai.');
                }

                const rupiah = (value) => {
                    const number = Number(value ?? 0);

                    return new Intl.NumberFormat('id-ID', {
                        style: 'currency',
                        currency: 'IDR',
                        maximumFractionDigits: 0
                    }).format(Number.isFinite(number) ? number : 0);
                };

                
                const categoryInfo = (category, dynamicCategory = null) => {
                    const key = String(category || '').toUpperCase();
                    const slug = String(dynamicCategory?.slug || '').toLowerCase();
                    const dynamicName = String(dynamicCategory?.name || '');

                    if (slug.startsWith('package-promo-')) {
                        return { level: dynamicName || slug.replaceAll('-', ' '), levelColor: 'bg-rose-100 text-rose-700' };
                    }

                    if (slug.startsWith('level-4-')) {
                        return { level: dynamicName || 'Bisnis Corporate', levelColor: 'bg-amber-100 text-amber-700' };
                    }

                    if (slug.startsWith('level-1-')) {
                        return { level: dynamicName || 'Level 1: Pemula', levelColor: 'bg-green-100 text-green-700' };
                    }

                    if (slug.startsWith('level-2-')) {
                        return { level: dynamicName || 'Level 2: Autopilot', levelColor: 'bg-blue-100 text-blue-700' };
                    }

                    if (slug.startsWith('level-3-')) {
                        return { level: dynamicName || 'Level 3: Ekspansi Usaha', levelColor: 'bg-purple-100 text-purple-700' };
                    }

                    if (dynamicName) {
                        return { level: dynamicName, levelColor: 'bg-slate-100 text-slate-700' };
                    }

                    if (key.includes('LEVEL_1') || key.includes('PEMULA')) {
                        return {
                            level: 'Level 1: Pemula',
                            levelColor: 'bg-green-100 text-green-700'
                        };
                    }

                    if (key.includes('LEVEL_2') || key.includes('AUTOPILOT')) {
                        return {
                            level: 'Level 2: Autopilot',
                            levelColor: 'bg-blue-100 text-blue-700'
                        };
                    }

                    if (key.includes('LEVEL_3') || key.includes('EKSPANSI')) {
                        return {
                            level: 'Level 3: Ekspansi Usaha',
                            levelColor: 'bg-purple-100 text-purple-700'
                        };
                    }

                    if (
                        key.includes('LEVEL_4') ||
                        key.includes('CORPORATE') ||
                         key.includes('IPO') ||
                        key.includes('CORPORATE') ||
                        key.includes('SCALEUP')
                    ) {
                        return {
                            level: 'Bisnis Corporate',
                            levelColor: 'bg-amber-100 text-amber-700'
                        };
                    }

                    return {
                        level: 'Umum',
                        levelColor: 'bg-slate-100 text-slate-700'
                    };
                };


                
                this.storefrontCategories = Array.isArray(result.categories) ? result.categories : [];
                this.storefrontFilters = {};
                this.storefrontPages = {};

                this.ebooks = result.data.map((book) => {
                    const priceValue = Number(book.price ?? 0);

                    const discountValue = book.discountPrice == null
                        ? null
                        : Number(book.discountPrice);

                    const hasDiscount =
                        discountValue !== null &&
                        Number.isFinite(discountValue) &&
                        discountValue > 0 &&
                        discountValue < priceValue;

                    const category = categoryInfo(book.category, book.categoryInfo);

                    return {
                        id: book.id,
                        title: book.title || 'Ebook tanpa judul',
                        level: category.level,
                        levelColor: category.levelColor,
                        desc: book.description || 'Belum ada deskripsi ebook.',
                        productType: book.productType === 'BUNDLE' ? 'BUNDLE' : 'SINGLE',
                        bundleProductIds: Array.isArray(book.bundleProductIds) ? book.bundleProductIds : [],
                        bundleProducts: Array.isArray(book.bundleProducts) ? book.bundleProducts : [],
                        bundleFeatures: Array.isArray(book.bundleFeatures) ? book.bundleFeatures : [],
                        price: book.isFree
                            ? 'Gratis'
                            : rupiah(hasDiscount ? discountValue : priceValue),
                        originalPrice: hasDiscount ? rupiah(priceValue) : '',
                        image: book.coverUrl ||
                            'https://oueeehmoihvdlijfhpdg.supabase.co/storage/v1/object/public/images/placeholder-ebook.svg',
                        category: book.categoryInfo?.name || book.category || 'UMUM',
                        categoryCode: book.category || '',
                        categoryId: book.categoryInfo?.id || '',
                        categoryName: book.categoryInfo?.name || book.category || 'Umum',
                        categorySlug: book.categoryInfo?.slug || '',
                        mainCategoryId: book.categoryInfo?.parent?.id || '',
                        mainCategoryName: book.categoryInfo?.parent?.name || '',
                        mainCategorySlug: book.categoryInfo?.parent?.slug || '',
                        isFree: Boolean(book.isFree),
                        priceValue: book.isFree
                            ? 0
                            : (hasDiscount ? discountValue : priceValue),
                        slug: book.slug || '',
                        pdfUrl: book.pdfUrl || '',
                        htmlUrl: book.htmlUrl || '',
                        views: Number(book.views ?? 0),
                        likes: Number(book.likes ?? 0),
                        salesCount: Number(book.salesCount ?? 0),
                        averageRating: Number(book.averageRating ?? 0),
                        ratingCount: Number(book.ratingCount ?? 0),
                        showViews: true,
                        showSales: Number(book.salesCount ?? 0) > 0,
                        showRating: Number(book.ratingCount ?? 0) > 0,
                        cornerBadgeEnabled: Boolean(book.cornerBadgeEnabled),
                        cornerBadgeText: book.cornerBadgeText || '',
                        showTestimonials: book.showTestimonials !== false,
                        reviewsEnabled: book.reviewsEnabled !== false
                    };
                });

                // Reset pagination setiap kali data ebook dimuat ulang.
                this.businessEbookPage = 1;
                this.generalEbookPage = 1;

                // Reset filter kategori Ebook Umum.
                this.selectedGeneralEbookCategory = 'ALL';

                // Ambil kategori Ebook Umum dari database.
                this.generalEbookCategories = [
                    'ALL',
                    ...new Set(this.generalEbooksAllCategories().map(book => book.categorySlug).filter(Boolean))
                ];

                // Daftar kategori ebook secara keseluruhan.
                this.ebookCategories = [
                    'Semua Ebook',
                    ...new Set(this.ebooks.map(book => book.level))
                ];

                if (!this.ebookCategories.includes(this.selectedEbookCategory)) {
                    this.selectedEbookCategory = 'Semua Ebook';
                }


                this.ebooksLoaded = true;

                console.log(
                    'Berhasil memuat ebook dari API:',
                    this.ebooks.length,
                    'ebook'
                );
            } catch (error) {
                console.error('Gagal mengambil data ebook:', error);

                this.ebooksError =
                    'Katalog ebook gagal dimuat. Periksa koneksi dan coba muat ulang.';

                this.ebooksLoaded = false;
            } finally {
                this.ebooksLoading = false;
            }
        },

       
		

        // Login api.
		

async login(provider) {
    // Login sosial Google dan Facebook melalui OAuth.
    if (provider === 'google' || provider === 'facebook') {
        let referralCode = '';
        try {
            const savedReferral = JSON.parse(localStorage.getItem('idebisnispro_referral') || 'null');
            if (savedReferral && savedReferral.code && savedReferral.expiresAt > Date.now()) {
                referralCode = String(savedReferral.code).trim();
            }
        } catch (error) {
            console.warn('Data referral tidak dapat dibaca:', error);
        }
        const target = '/api/auth/' + provider;
        const oauthUrl = referralCode
		? target + '?ref=' + encodeURIComponent(referralCode)
		: target;

		window.top.location.href = oauthUrl;
        return;
    }
    const email = String(this.loginEmail || '').trim().toLowerCase();
    const password = String(this.loginPassword || '');
    const turnstileToken = String(window.ibpTurnstileToken || '');    

    if (!email || !password) {
    alert('Silakan masukkan email dan password.');
    return;
}

if (!turnstileToken) {
    alert('Silakan selesaikan verifikasi CAPTCHA terlebih dahulu.');
    return;
}

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify({
    email,
    password,
    turnstileToken
})
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
    window.ibpResetTurnstile();

    alert(result.message || 'Login gagal. Periksa email dan password.');
    return;
}

window.ibpResetTurnstile();
        // Pastikan cookie sesi berhasil dibuat dan terbaca.
        const meResponse = await fetch('/api/auth/me', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        const meResult = await meResponse.json();

        if (
            !meResponse.ok ||
            !meResult.success ||
            !meResult.authenticated ||
            !meResult.user
        ) {
            alert('Login belum dapat diverifikasi. Silakan coba kembali.');
            return;
        }

        const user = meResult.user;
		
		// Admin diarahkan langsung ke halaman admin.
        if (user.role === 'ADMIN') {
            this.loginPassword = '';
            this.showLoginModal = false;
            window.location.replace('/admin');
            return;
        }

        // Login pengguna biasa.		
        this.isLoggedIn = true;
        this.currentUser = user;
        this.userRole =
            user.memberStatus === 'AKTIF' ? 'active' : 'free';

        this.showLoginModal = false;
        this.currentView = 'dashboard';
        this.dashView = 'overview';
		await Promise.all([
			this.loadMyBooks(),
			this.loadMemberStats(),
			this.loadAgentStatus(),
			this.loadMemberCommission(),
			this.loadCommissionHistory(),
			this.loadOrders()
		]);
		
		
		
        this.loginPassword = '';

        if (
            this.checkoutItem &&
            (
                this.checkoutItem.isFree ||
                Number(this.checkoutItem.priceValue) === 0
            )
        ) {
            await this.claimFreeEbook(this.checkoutItem);
            return;
        }

        if (this.checkoutItem) {
            this.showCheckoutModal = true;
        }

    } catch (error) {
        console.error('Login error:', error);
        alert(
            'Tidak dapat menghubungi server. ' +
            'Periksa koneksi dan server Next.js.'
        );
    }
},

// Permintaan reset password
async requestPasswordReset() {
    const email = String(this.forgotPasswordEmail || '')
        .trim()
        .toLowerCase();

    this.forgotPasswordMessage = '';
    this.forgotPasswordResetUrl = '';

    if (!email) {
        this.forgotPasswordMessage = 'Silakan masukkan alamat email Anda.';
        return;
    }

    this.forgotPasswordLoading = true;

    try {
        const response = await fetch('/api/auth/forgot-password', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify({ email })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            this.forgotPasswordMessage =
                result.message || 'Permintaan gagal. Silakan coba kembali.';
            return;
        }

        this.forgotPasswordMessage = result.message;

        // Tautan hanya tersedia saat pengujian development/localhost.
        this.forgotPasswordResetUrl =
            result.developmentResetUrl || '';

    } catch (error) {
        console.error('Forgot password error:', error);

        this.forgotPasswordMessage =
            'Tidak dapat menghubungi server. Silakan coba kembali.';
    } finally {
        this.forgotPasswordLoading = false;
    }
},


captureReferralCode() {
    const STORAGE_KEY = 'idebisnispro_referral';
    const DURATION = 30 * 24 * 60 * 60 * 1000;

    try {
        // Prioritaskan kode dari URL jika tersedia.
        
		const search = window.location.search ||
			(window.parent !== window ? window.parent.location.search : '');
		const params = new URLSearchParams(search);

		
        const urlCode = params.get('ref');

        if (urlCode && urlCode.trim()) {
            const code = urlCode.trim().toUpperCase();

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    code: code,
                    expiresAt: Date.now() + DURATION
                })
            );

            this.referralCodeInput = code;
        } else {
            // Jika URL tidak memiliki ref, periksa penyimpanan.
            const saved = localStorage.getItem(STORAGE_KEY);

            if (!saved) {
                this.referralCodeInput = '';
                return;
            }

            const data = JSON.parse(saved);

            if (
                !data.code ||
                !data.expiresAt ||
                Date.now() >= data.expiresAt
            ) {
                localStorage.removeItem(STORAGE_KEY);
                this.referralCodeInput = '';
                return;
            }

            this.referralCodeInput = data.code;
        }

        console.log('[REFERRAL FRONTEND]', {
            referralCodeInput: this.referralCodeInput,
            tersimpanSampai: new Date(
                JSON.parse(
                    localStorage.getItem(STORAGE_KEY)
                ).expiresAt
            ).toLocaleString('id-ID')
        });
    } catch (error) {
        console.error('Gagal menyimpan kode referral:', error);
    }
},


getReferralLink() {
    const code = this.currentUser?.referralCode;

    if (!code || typeof window === 'undefined') {
        return '';
    }

    return `${window.location.origin}/?ref=${encodeURIComponent(code)}`;
},

async copyReferralLink() {
    const link = this.getReferralLink();

    if (!link) {
        alert('Kode referral belum tersedia. Silakan login kembali.');
        return;
    }

    try {
        await navigator.clipboard.writeText(link);
    } catch {
        const input = document.createElement('textarea');
        input.value = link;
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();

        const copied = document.execCommand('copy');
        input.remove();

        if (!copied) {
            alert('Link belum berhasil disalin. Silakan salin secara manual.');
            return;
        }
    }

    this.referralLinkCopied = true;

    setTimeout(() => {
        this.referralLinkCopied = false;
    }, 2000);
},


async loadMarketingAssets(force = false) {
    if (this.marketingAssetsLoading || (this.marketingAssetsLoaded && !force)) return;
    this.marketingAssetsLoading = true;
    this.marketingAssetsError = '';
    try {
        const response = await fetch('/api/member/marketing-kit', { method: 'GET', credentials: 'same-origin', cache: 'no-store' });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || 'Marketing Kit gagal dimuat.');
        this.marketingAssets = Array.isArray(result.data) ? result.data : [];
        this.marketingProducts = Array.isArray(result.products) ? result.products : [];
        if (this.marketingSelectedProductId) {
            const selected = this.marketingProducts.find(item => item.id === this.marketingSelectedProductId);
            if (selected) this.selectMarketingProduct(selected);
        }
        this.marketingAssetsLoaded = true;
    } catch (error) {
        this.marketingAssetsError = error instanceof Error ? error.message : 'Marketing Kit gagal dimuat.';
    } finally { this.marketingAssetsLoading = false; }
},
selectMarketingProduct(product) {
    if (!product) return;
    this.marketingProduct = product;
    this.marketingSelectedProductId = product.id;
    const title = String(product.title || 'Ebook IdeBisnisPro').trim();
    // Ambil hanya paragraf pertama deskripsi agar materi promosi tetap ringkas.
    const description = String(product.description || '')
        .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, '\n\n')
        .replace(/<br\s*\/?\s*>/gi, '\n')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .split(/\n\s*\n/)
        .map(paragraph => paragraph.replace(/\s+/g, ' ').trim())
        .find(Boolean) || '';
    const category = String(product.categoryLabel || 'Edukasi Bisnis').trim();
    const priceValue = Number(product.discountPrice || product.price || 0);
    const priceText = product.isFree ? 'Gratis' : (priceValue > 0 ? 'Rp' + priceValue.toLocaleString('id-ID') : 'Lihat harga di etalase');
    const link = String(product.productLink || product.referralLink || window.location.origin);
    const benefit = description || 'Temukan materi belajar bisnis yang sesuai dengan kebutuhan Anda.';
    const hashtag = '#IdeBisnisPro #EdukasiBisnis #BelajarBisnis';
    const materials = [
        { id: 'instagram', label: 'Caption Instagram', content: title + '\n\n' + benefit + '\n\n' + 'Lihat detail produk dan informasi pembelian: ' + link + '\n\n' + hashtag },
        { id: 'whatsapp', label: 'Pesan WhatsApp', content: 'Halo! Saya ingin berbagi rekomendasi materi bisnis: ' + title + '.\n\n' + benefit + '\n\n' + 'Informasi lengkap: ' + link },
        { id: 'x-thread', label: 'Thread X / Twitter', content: '1/ Sedang mencari materi untuk mengembangkan pengetahuan bisnis?\n\n2/ ' + title + '\n\n3/ ' + benefit + '\n\n4/ Detail produk: ' + link + '\n\n' + hashtag },
        { id: 'soft-selling', label: 'Skrip Soft-selling', content: 'Pernah merasa ingin meningkatkan kemampuan bisnis tetapi belum tahu materi yang tepat?\n\nSaya menemukan materi berjudul ' + title + '.\n\n' + benefit + '\n\nJika ingin melihat detail dan kecocokannya dengan kebutuhan Anda, silakan cek di sini: ' + link },
        { id: 'poster-copy', label: 'Teks Poster Promosi', content: title + '\n\n' + benefit + '\n\n' + priceText + '\n' + link }
    ];
    this.marketingGeneratedMaterials = materials;
    this.marketingSelectedMaterialId = materials[0]?.id || '';
},
getMarketingMaterial(id) {
    return this.marketingGeneratedMaterials.find(item => item.id === id) || null;
},
async copyMarketingGeneratedMaterial(material) {
    if (!material || !material.content) return;
    try {
        await navigator.clipboard.writeText(material.content);
        alert(material.label + ' berhasil disalin.');
    } catch {
        window.prompt('Salin materi promosi berikut:', material.content);
    }
},
async shareMarketingGeneratedMaterial(platform, material) {
    if (!material || !this.marketingProduct) return;
    const content = String(material.content || '');
    const link = String(this.marketingProduct.productLink || this.marketingProduct.referralLink || '');
    const encoded = encodeURIComponent(content);
    const encodedLink = encodeURIComponent(link);
    if (platform === 'facebook') {
        const destination = 'https://www.facebook.com/sharer/sharer.php?u=' + encodedLink + '&quote=' + encoded;
        window.open(destination, '_blank', 'noopener,noreferrer');
        try {
            await navigator.clipboard.writeText(content);
            alert('Teks promosi sudah disalin. Jika belum muncul di Facebook, tempelkan teks tersebut pada kolom posting.');
        } catch {
            window.prompt('Salin teks promosi untuk ditempel di Facebook:', content);
        }
        return;
    }
    const destinations = {
        whatsapp: 'https://wa.me/?text=' + encoded,
        telegram: 'https://t.me/share/url?url=' + encodedLink + '&text=' + encoded,
        x: 'https://twitter.com/intent/tweet?text=' + encoded
    };
    const destination = destinations[platform];
    if (destination) window.open(destination, '_blank', 'noopener,noreferrer');
    else await this.copyMarketingGeneratedMaterial(material);
},
async copyMarketingContent(asset) {
    const text = String(asset && asset.content || '').trim();
    if (!text) return;
    try { await navigator.clipboard.writeText(text); alert('Materi berhasil disalin.'); }
    catch { alert('Tidak dapat menyalin materi. Silakan salin secara manual.'); }
},
async shareMarketingAsset(asset) {
    if (!asset) return;
    this.marketingShareAssetId = this.marketingShareAssetId === asset.id ? '' : asset.id;
},
async shareMarketingAssetTo(platform, asset) {
    if (!asset) return;
    const referralLink = String(asset.referralLink || '').trim();
    let message = String(asset.content || '').trim();
    if (!message) message = [asset.title, asset.description].filter(Boolean).join('\n\n');
    if (referralLink && !message.includes(referralLink)) {
        message = (message ? message + '\n\n' : '') + 'Lihat selengkapnya di sini: ' + referralLink;
    }
    const encodedMessage = encodeURIComponent(message);
    const encodedLink = encodeURIComponent(referralLink || window.location.origin);
    if (platform === 'facebook') {
        const destination = 'https://www.facebook.com/sharer/sharer.php?u=' + encodedLink + '&quote=' + encodeURIComponent(message);
        window.open(destination, '_blank', 'noopener,noreferrer');
        try {
            await navigator.clipboard.writeText(message);
            alert('Teks promosi sudah disalin. Jika belum muncul di Facebook, tempelkan teks tersebut pada kolom posting.');
        } catch {
            window.prompt('Salin teks promosi untuk ditempel di Facebook:', message);
        }
        return;
    }
    const destinations = {
        whatsapp: 'https://wa.me/?text=' + encodedMessage,
        telegram: 'https://t.me/share/url?url=' + encodedLink + '&text=' + encodedMessage,
        x: 'https://twitter.com/intent/tweet?text=' + encodedMessage,
        instagram: 'https://www.instagram.com/',
        tiktok: 'https://www.tiktok.com/upload',
        youtube: 'https://studio.youtube.com/'
    };
    const destination = destinations[platform];
    if (!destination) return;

    // Buka tab saat klik masih berlangsung agar tidak dianggap pop-up otomatis.
    window.open(destination, '_blank', 'noopener,noreferrer');

    if (['instagram', 'tiktok', 'youtube'].includes(platform)) {
        try {
            await navigator.clipboard.writeText(message);
            alert('Caption dan link referral sudah disalin. Silakan unggah file promosi yang diunduh dari Marketing Kit pada platform yang terbuka.');
        } catch {
            window.prompt('Salin caption dan link referral berikut, lalu unggah file promosi:', message);
        }
    }
},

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

async register() {
    const name = String(this.registerName || '').trim();
    const email = String(this.registerEmail || '').trim().toLowerCase();
    const password = String(this.registerPassword || '');
    const STORAGE_KEY = 'idebisnispro_referral';
    let savedReferralCode = '';
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const data = JSON.parse(saved);
            if (data.code && data.expiresAt && Date.now() < data.expiresAt) {
                savedReferralCode = String(data.code).trim().toUpperCase();
            }
        }
    } catch (error) { console.error('Gagal membaca kode referral:', error); }

    const referralCodeToSend = savedReferralCode || this.referralCodeInput || '';
    if (!name || !email || !password) return alert('Nama, email, dan password wajib diisi.');
    if (name.length < 2 || name.length > 100) return alert('Nama harus terdiri dari 2â€“100 karakter.');
    if (password.length < 8 || password.length > 128) return alert('Password harus terdiri dari 8â€“128 karakter.');

    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ name, email, password, referralCode: referralCodeToSend })
        });
        const result = await response.json();
        if (!response.ok || !result.success || !result.otpRequired) {
            alert(result.message || 'Pendaftaran gagal. Silakan coba kembali.');
            return;
        }
        this.registrationPendingEmail = email;
		this.registrationOtp = '';
		this.registrationOtpSource = 'register';
		this.registrationOtpRequired = true;
        alert(result.message || 'Kode OTP telah dikirim ke email Anda.');
    } catch (error) {
        console.error('Register OTP error:', error);
        alert('Tidak dapat menghubungi server. Periksa koneksi dan server Next.js.');
    }
},

async verifyRegistrationOtp() {
    const email = String(this.registrationPendingEmail || '').trim().toLowerCase();
    const code = String(this.registrationOtp || '').trim();
    if (!/^\d{6}$/.test(code)) return alert('Masukkan kode OTP 6 digit yang dikirim ke email Anda.');
    if (this.registrationOtpLoading) return;
    this.registrationOtpLoading = true;
    try {
        const response = await fetch('/api/auth/verify-email', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ email, code })
        });
        const result = await response.json();
        if (!response.ok || !result.success) return alert(result.message || 'Verifikasi OTP gagal.');
        this.registrationOtpRequired = false;
		this.registrationOtp = '';
		this.registrationPendingEmail = '';
		this.registrationOtpSource = '';
		await this.finishVerifiedRegistration(email);
    } catch (error) {
        console.error('Verify registration OTP error:', error);
        alert('Tidak dapat menghubungi server untuk memverifikasi OTP.');
    } finally { this.registrationOtpLoading = false; }
},

async resendRegistrationOtp() {
    const email = String(this.registrationPendingEmail || '').trim().toLowerCase();
    if (!email || this.registrationOtpLoading) return;
    this.registrationOtpLoading = true;
    try {
        const response = await fetch('/api/auth/resend-verification', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ email })
        });
        const result = await response.json();
        alert(result.message || (response.ok ? 'OTP dikirim ulang.' : 'Gagal mengirim OTP.'));
    } catch (error) {
        console.error('Resend OTP error:', error);
        alert('Tidak dapat mengirim ulang OTP.');
    } finally { this.registrationOtpLoading = false; }
},

async finishVerifiedRegistration(email) {
    const meResponse = await fetch('/api/auth/me', { method: 'GET', credentials: 'same-origin', cache: 'no-store' });
    const meResult = await meResponse.json();
    if (!meResponse.ok || !meResult.success || !meResult.authenticated || !meResult.user) {
        alert('Email berhasil diverifikasi. Silakan login menggunakan akun yang baru dibuat.');
        this.loginEmail = email;
        this.loginPassword = '';
        this.registerPassword = '';
        this.showRegisterForm = false;
        this.showLoginModal = true;
        return;
    }

    const user = meResult.user;
    if (user.role === 'ADMIN') {
        this.showLoginModal = false;
        window.location.replace('/admin');
        return;
    }
    this.currentUser = user;
    this.isLoggedIn = true;
    this.userRole = user.memberStatus === 'AKTIF' ? 'active' : 'free';
    try { localStorage.removeItem('idebisnispro_referral'); }
    catch (error) { console.error('Gagal menghapus kode referral:', error); }

    this.referralCodeInput = '';
    this.registerName = '';
    this.registerEmail = '';
    this.registerPassword = '';
    this.loginEmail = email;
    this.loginPassword = '';
    this.registrationOtp = '';
	this.registrationOtpRequired = false;
	this.registrationPendingEmail = '';
	this.registrationOtpSource = '';
	this.showLoginModal = false;
    this.showRegisterForm = false;
    this.currentView = 'dashboard';
    this.dashView = 'overview';
    await Promise.all([
        this.loadMyBooks(), this.loadMemberStats(), this.loadAgentStatus(),
        this.loadMemberCommission(), this.loadCommissionHistory(), this.loadOrders()
    ]);
    if (this.checkoutItem) {
        if (this.checkoutItem.isFree || Number(this.checkoutItem.priceValue) === 0) {
            await this.claimFreeEbook(this.checkoutItem);
            return;
        }
        this.showCheckoutModal = true;
        return;
    }
    alert('Email berhasil diverifikasi. Selamat datang di IdeBisnisPro!');
},

async logout() {
    try {
        // Hapus sesi login di server.
        const response = await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        if (!response.ok) {
            alert('Logout gagal. Silakan coba kembali.');
            return;
        }
		
		
        // Bersihkan status login di browser.
        this.isLoggedIn = false;
        this.currentUser = null;
        this.userRole = 'free';

        this.showCheckoutModal = false;
        this.showLoginModal = false;
        this.showRegisterForm = false;
        this.checkoutItem = null;
        this.paymentStatus = 'IDLE';

        // Kembali ke halaman utama.
        this.currentView = 'home';
        this.dashView = 'overview';

        // Bersihkan data pribadi di memori aplikasi.
        this.myBooks = [];
        this.myBooksError = '';
        this.totalDownline = 0;
        this.statsError = '';
    } catch (error) {
        console.error('Logout gagal:', error);
        alert('Tidak dapat menghubungi server untuk logout.');
    }
},

		
		
        // Memuat riwayat dan status pembayaran dari server.
        async loadOrders() {
            if (!this.isLoggedIn || this.ordersLoading) return;

            this.ordersLoading = true;
            this.ordersError = '';

            try {
                const response = await fetch('/api/orders', {
                    method: 'GET',
                    credentials: 'same-origin',
                    cache: 'no-store'
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error(
                        result.message || 'Gagal memuat status pembayaran.'
                    );
                }

                this.orders = Array.isArray(result.data)
                    ? [...result.data].sort((a, b) =>
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                    )
                    : [];

                this.ordersPage = 1;

                // Sinkronkan pesanan checkout yang sedang dibuka.
                if (this.currentOrder) {
                    const latest = this.orders.find(
                        order => order.id === this.currentOrder.id
                    );

                    if (latest) {
                        this.currentOrder = latest;
                    }
                }
            } catch (error) {
                console.error('Gagal memuat pesanan:', error);

                this.ordersError =
                    error instanceof Error
                        ? error.message
                        : 'Gagal memuat status pembayaran.';
            } finally {
                this.ordersLoading = false;
            }
        },

        // Memperbarui waktu dan memeriksa kedaluwarsa dari server.
        async refreshPaymentStatus() {
            this.paymentNow = Date.now();
            await this.loadOrders();
        },

        // Mengubah sisa waktu menjadi format jam, menit, dan detik.
        formatCountdown(deadline) {
            const remaining = Math.max(
                0,
                new Date(deadline).getTime() - this.paymentNow
            );

            const totalSeconds = Math.floor(remaining / 1000);
            const hours = Math.floor(totalSeconds / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;

            return (
                String(hours).padStart(2, '0') + ':' +
                String(minutes).padStart(2, '0') + ':' +
                String(seconds).padStart(2, '0')
            );
        },

        // Label status untuk pengguna.
        orderStatusLabel(status) {
            const labels = {
                PENDING_QRIS: 'Menunggu Pembayaran',
                WAITING_ADMIN_VERIFICATION: 'Menunggu Verifikasi Admin',
                PAID: 'Pembayaran Berhasil',
                REJECTED: 'Pembayaran Ditolak',
                EXPIRED: 'Kedaluwarsa'
            };

            return labels[status] || status || 'Status Tidak Diketahui';
        },

        // Warna label status.
        orderStatusClass(status) {
            const classes = {
                PENDING_QRIS: 'bg-amber-100 text-amber-800',
                WAITING_ADMIN_VERIFICATION: 'bg-blue-100 text-blue-800',
                PAID: 'bg-green-100 text-green-800',
                REJECTED: 'bg-red-100 text-red-800',
                EXPIRED: 'bg-slate-100 text-slate-600'
            };

            return classes[status] || 'bg-slate-100 text-slate-600';
        },


        // Format nominal untuk ditampilkan pada checkout.
        formatRupiah(value) {
            return new Intl.NumberFormat('id-ID', {
                style: 'currency',
                currency: 'IDR',
                maximumFractionDigits: 0
            }).format(Number(value ?? 0));
        },

        // Panggil fungsi ini dari tombol "Buka QRIS" bila diperlukan.
        openQris() {
            if (!this.checkoutItem) {
                alert('Silakan pilih ebook terlebih dahulu.');
                return;
            }

            window.open(
                this.qrisImageUrl,
                '_blank',
                'noopener,noreferrer'
            );
        },

        // Jangan menganggap pembayaran berhasil hanya karena tombol ditekan.
        // Pembuatan order dan unggah bukti perlu API server.
       
async processPayment(method = 'MIDTRANS') {
    if (!this.checkoutItem) {
        this.orderError = 'Silakan pilih ebook terlebih dahulu.';
        return;
    }
    if (!['MIDTRANS', 'MANUAL_QRIS'].includes(method)) {
        this.orderError = 'Metode pembayaran tidak valid.';
        return;
    }
    if (!this.isLoggedIn) {
        this.showCheckoutModal = false;
        this.showLoginModal = true;
        return;
    }
    if (this.orderLoading) return;

    this.orderLoading = true;
    this.orderError = '';

    try {
        // Gunakan pesanan yang sudah ada bila pelanggan kembali ke checkout.
        if (!this.currentOrder) {
            const createResponse = await fetch('/api/orders', {
                method: 'POST',
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ebookId: this.checkoutItem.id,
                    paymentMethod: method
                })
            });
            let created = await createResponse.json();

            if (createResponse.status === 409 && created.code !== 'ALREADY_OWNED') {
                // API menjaga satu pesanan aktif per ebook. Ambil pesanan aktif itu,
                // jangan membuat order kedua hanya karena pelanggan membuka modal lagi.
                const listResponse = await fetch('/api/orders', {
                    credentials: 'same-origin',
                    cache: 'no-store'
                });
                const listResult = await listResponse.json().catch(() => ({}));
                const existing = listResult.data?.find(order =>
                    ['PENDING_QRIS', 'WAITING_ADMIN_VERIFICATION'].includes(order.status) &&
                    order.items?.some(item => item.ebookId === this.checkoutItem.id)
                );
                if (existing) {
                    this.currentOrder = existing;
                } else {
                    throw new Error(created.message || 'Pesanan aktif tidak ditemukan. Periksa Dashboard.');
                }
            } else if (created.code === 'ALREADY_OWNED') {
                this.showCheckoutModal = false;
                this.showAlreadyOwnedModal = true;
                return;
            } else if (!createResponse.ok || !created.success || !created.data) {
                throw new Error(created.message || 'Pesanan gagal dibuat.');
            } else {
                this.currentOrder = created.data;
            }
        }

        if (method === 'MANUAL_QRIS') {
            if (this.currentOrder.midtransPaymentStarted) {
                throw new Error('Transaksi Midtrans untuk pesanan ini sudah dimulai. QRIS manual tidak dapat digunakan pada pesanan yang sama.');
            }
            if (this.currentOrder.status === 'WAITING_ADMIN_VERIFICATION' && this.currentOrder.proofImageUrl) {
                this.paymentStep = 'DONE';
                return;
            }
            this.paymentStep = 'MANUAL_PROOF';
            this.manualProofFile = null;
            return;
        }

        // Midtrans hanya boleh dipakai jika pesanan belum dikunci oleh QRIS manual.
        const paymentResponse = await fetch('/api/orders/' + encodeURIComponent(this.currentOrder.id) + '/payment', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store'
        });
        const paymentResult = await paymentResponse.json().catch(() => ({}));
        if (!paymentResponse.ok || !paymentResult.success || !paymentResult.redirectUrl) {
            this.paymentStep = 'CHOICE';
            throw new Error(paymentResult.message || 'Midtrans belum dapat menyiapkan pembayaran. Anda dapat mencoba QRIS manual jika transaksi Midtrans belum dimulai.');
        }

        this.paymentStep = 'MIDTRANS_REDIRECT';
        window.location.assign(paymentResult.redirectUrl);
    } catch (error) {
        console.error('Checkout payment error:', error);
        this.orderError = error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses pembayaran.';
    } finally {
        this.orderLoading = false;
    }
},

async submitManualProof() {
    if (!this.currentOrder?.id) {
        this.orderError = 'Pesanan belum tersedia. Silakan pilih metode pembayaran kembali.';
        return;
    }
    if (!(this.manualProofFile instanceof File)) {
        this.orderError = 'Pilih file bukti pembayaran terlebih dahulu.';
        return;
    }
    if (this.manualProofFile.size > 5 * 1024 * 1024) {
        this.orderError = 'Ukuran bukti pembayaran maksimal 5 MB.';
        return;
    }

    this.orderLoading = true;
    this.orderError = '';
    try {
        const form = new FormData();
        form.append('proof', this.manualProofFile);
        const response = await fetch('/api/orders/' + encodeURIComponent(this.currentOrder.id) + '/manual-payment', {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            body: form
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) {
            throw new Error(result.message || 'Bukti pembayaran gagal dikirim.');
        }
        this.currentOrder.status = 'WAITING_ADMIN_VERIFICATION';
        this.currentOrder.paymentMethod = 'MANUAL_QRIS';
        this.paymentStep = 'DONE';
        this.paymentStatus = 'WAITING_ADMIN_VERIFICATION';
        this.manualProofFile = null;
    } catch (error) {
        console.error('Manual QRIS proof upload error:', error);
        this.orderError = error instanceof Error ? error.message : 'Bukti pembayaran gagal dikirim.';
    } finally {
        this.orderLoading = false;
    }
},

// open checkout 
openCheckout(book) {
    this.trackEbookEvent(book, 'BUY_CLICK');
    if (!book || !book.id) {
        alert('Data ebook tidak valid. Silakan muat ulang halaman.');
        return;
    }

    // Simpan ebook yang dipilih dari katalog.
    this.checkoutItem = book;
    this.currentOrder = null;
    this.orderError = '';
    this.orderLoading = false;
    this.paymentStatus = 'IDLE';
    this.paymentStep = 'CHOICE';
    this.manualProofFile = null;

    // Ebook gratis diarahkan ke alur akses gratis.
    if (book.isFree || Number(book.priceValue) === 0) {
        if (!this.isLoggedIn) {
            this.showLoginModal = true;
            return;
        }

        this.claimFreeEbook(book);
        return;
    }

    // Semua pembelian ebook berbayar dari halaman utama diarahkan ke
    // halaman checkout khusus agar ringkasan, voucher, dan total diskon
    // ditampilkan sebelum pilihan metode pembayaran.
    if (book.slug) {
        window.location.assign('/checkout/ebook/' + encodeURIComponent(book.slug));
        return;
    }

    // Fallback untuk data katalog lama yang belum memiliki slug.
    if (!this.isLoggedIn) {
        this.showLoginModal = true;
        return;
    }

    this.showCheckoutModal = true;
},


// ================= EBOOK VIEWER =================

async openPdfViewer(book) {
    if (!book || !book.id) {
        this.pdfError = "Data ebook tidak valid.";
        return;
    }

    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);

    // Hentikan render sebelumnya.
    if (privateState.pdfRenderTask) {
        try {
            privateState.pdfRenderTask.cancel();
        } catch {}

        privateState.pdfRenderTask = null;
    }

    // Hancurkan dokumen sebelumnya.
    if (privateState.pdfDocument) {
        try {
            await getRawPdfObject(
			privateState.pdfDocument
			).destroy();
        } catch {}

        privateState.pdfDocument = null;
    }

    this.stopTextAudio();
    this.audioChunks = []; this.audioChunkIndex = 0; this.audioCharOffset = 0; this.audioStopped = false; this.audioRewindAnchorChunkIndex = null; this.audioRewindDepth = 0;
    this.currentEbookId = book.id;
    this.readingProgress = null;
    this.readingProgressLabel = '';
    this.currentPdfTitle = book.title || "Ebook";
    this.currentPdfUrl = "";

    document.getElementById("ibp-html-audio-rewind-button")?.remove();
    this.isHtmlEbook = Boolean(
        book.htmlUrl && book.htmlUrl.trim()
    );

    this.pdfPageNumber = 1;
    this.pdfTotalPages = 0;
    this.pdfScale = 1;
    this.pdfRendering = false;
    this.pdfError = "";
    this.pdfLoading = true;

    this.currentView = "pdfviewer";
    // Tombol mundur bacaan hanya dipasang pada HTML Viewer.
    if (this.isHtmlEbook) this.$nextTick(() => this.installHtmlAudioRewindButton());

    const ebookId = encodeURIComponent(book.id);
    try {
        const progressResponse = await fetch(`/api/member/library/${ebookId}/progress`, {
            credentials: "same-origin", cache: "no-store"
        });
        const progressResult = await progressResponse.json();
        if (progressResponse.ok && progressResult.success) {
            this.readingProgress = progressResult.data || null;
        }
    } catch (progressError) {
        console.warn("Riwayat baca belum dapat dimuat:", progressError);
    }

    if (this.isHtmlEbook) {
        this.currentPdfUrl =
            `/api/member/library/${ebookId}/html`;

        return;
    }

    this.currentPdfUrl =
        `/api/member/library/${ebookId}/pdf`;

    await this.$nextTick();

    await this.loadPdfDocument();
},




async loadPdfDocument() {
	 const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
	
    try {
        this.pdfLoading = true;
        this.pdfError = "";

        // Ambil PDF melalui API privat.
        const response = await fetch(this.currentPdfUrl, {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        if (!response.ok) {
            let message = "PDF gagal dimuat.";

            try {
                const result = await response.json();
                message = result.message || message;
            } catch {}

            throw new Error(message);
        }

        const contentType =
    response.headers.get("content-type") || "(kosong)";

if (!contentType.toLowerCase().includes("application/pdf")) {
    const responsePreview = await response.clone()
        .text()
        .catch(() => "(respons tidak dapat dibaca)");

    throw new Error(
        "Respons API bukan PDF. " +
        "HTTP: " + response.status +
        " | Content-Type: " + contentType +
        " | Isi respons: " + responsePreview.substring(0, 200)
    );
}

        const arrayBuffer = await response.arrayBuffer();

        // Muat PDF.js lokal.
        const pdfjsLib = await import(
            "/vendor/pdfjs/pdf.min.mjs"
        );
        privateState.pdfjsLib = pdfjsLib;

        pdfjsLib.GlobalWorkerOptions.workerSrc =
            "/vendor/pdfjs/pdf.worker.min.mjs";

        const loadingTask = pdfjsLib.getDocument({
            data: new Uint8Array(arrayBuffer)
        });

        privateState.pdfDocument = getRawPdfObject(
    await loadingTask.promise
);

this.pdfTotalPages = privateState.pdfDocument.numPages;
const savedPage = Number(this.readingProgress?.pageNumber || 1);
this.pdfPageNumber = Math.min(this.pdfTotalPages, Math.max(1, savedPage));
if (this.readingProgress?.contentType === "PDF" && savedPage > 1) {
    this.readingProgressLabel = `Melanjutkan dari halaman ${this.pdfPageNumber}`;
}

await this.$nextTick();

// Sesuaikan ukuran awal dengan lebar layar.
const page = await privateState.pdfDocument.getPage(this.pdfPageNumber);
		
        const baseViewport = page.getViewport({ scale: 1 });

        const container = this.$refs.pdfContainer;
        const availableWidth = container
            ? container.clientWidth - 24
            : window.innerWidth - 24;

        this.pdfScale = Math.min(
            1.5,
            Math.max(0.4, availableWidth / baseViewport.width)
        );

        this.pdfLoading = false;

        await this.renderPdfPage();

    } catch (error) {
        console.error("PDF.js error:", error);

        this.pdfLoading = false;
        this.pdfError =
            error instanceof Error
                ? error.message
                : "Ebook PDF gagal dibuka.";
    }
},


async renderPdfPage() {
    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);

    if (!privateState.pdfDocument) {
        return;
    }

    // Setiap permintaan render memiliki nomor unik.
    const renderId = (privateState.renderId || 0) + 1;
    privateState.renderId = renderId;

    // Batalkan render sebelumnya jika masih berjalan.
    const previousTask = privateState.pdfRenderTask;

    if (previousTask) {
        try {
            getRawPdfObject(previousTask).cancel();
        } catch {}

        try {
            await previousTask.promise;
        } catch {}
    }

    // Abaikan render lama jika sudah ada permintaan baru.
    if (renderId !== privateState.renderId) {
        return;
    }

    this.pdfRendering = true;
    this.pdfError = "";

    try {
        const canvas = this.$refs.pdfCanvas;

        if (!canvas) {
            throw new Error("Area pembaca PDF tidak ditemukan.");
        }

        const pdfDocument = getRawPdfObject(
            privateState.pdfDocument
        );

        const page = await pdfDocument.getPage(
            this.pdfPageNumber
        );

        // Pastikan permintaan ini masih yang terbaru.
        if (renderId !== privateState.renderId) {
            return;
        }

        const outputScale = Math.min(
            window.devicePixelRatio || 1,
            2
        );

        const viewport = page.getViewport({
            scale: this.pdfScale
        });

        const renderViewport = page.getViewport({
            scale: this.pdfScale * outputScale
        });

        const context = canvas.getContext("2d");

        if (!context) {
            throw new Error("Canvas PDF tidak tersedia.");
        }

        canvas.width = Math.ceil(renderViewport.width);
        canvas.height = Math.ceil(renderViewport.height);

        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        const task = page.render({
            canvasContext: context,
            viewport: renderViewport
        });

        privateState.pdfRenderTask = task;

        await task.promise;

        // Lapisan teks transparan PDF.js untuk sorotan dan posisi bacaan audio.
        const textLayerContainer = this.$refs.pdfTextLayer;
        if (textLayerContainer && privateState.pdfjsLib?.TextLayer) {
            textLayerContainer.replaceChildren();
            textLayerContainer.style.width = `${viewport.width}px`;
            textLayerContainer.style.height = `${viewport.height}px`;
            textLayerContainer.style.setProperty("--scale-factor", String(viewport.scale));
            const textContent = await page.getTextContent();
            const textLayer = new privateState.pdfjsLib.TextLayer({
                textContentSource: textContent,
                container: textLayerContainer,
                viewport
            });
            await textLayer.render();
            privateState.textLayer = textLayer;
            privateState.textLayerPage = this.pdfPageNumber;
            privateState.textContent = textContent;
        }

    } catch (error) {
        if (
            error?.name !== "RenderingCancelledException" &&
            renderId === privateState.renderId
        ) {
            console.error("PDF render error:", error);
            this.pdfError = "Halaman PDF gagal ditampilkan.";
        }
    } finally {
        // Jangan biarkan render lama mengubah status render baru.
        if (renderId === privateState.renderId) {
            privateState.pdfRenderTask = null;
            this.pdfRendering = false;
        }
    }
},

async previousPdfPage() {
    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);

    if (
        !privateState.pdfDocument ||
        this.pdfPageNumber <= 1
    ) {
        return;
    }

    this.pdfPageNumber--;

    await this.renderPdfPage();
    this.queueReadingProgressSave();
},

async nextPdfPage() {
    const privateState = getPdfViewerPrivateStore(); // getPdfViewerPrivateStore(this);

    if (!privateState.pdfDocument) {
        console.error("PDF DOCUMENT TIDAK DITEMUKAN");
        return;
    }

    if (this.pdfPageNumber >= this.pdfTotalPages) {
        console.error("SUDAH HALAMAN TERAKHIR");
        return;
    }

    this.pdfPageNumber++;

    console.log("Halaman setelah klik:", this.pdfPageNumber);

    await this.renderPdfPage();
    this.queueReadingProgressSave();
},

async zoomInPdf() {
	
    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);

    if (!privateState.pdfDocument) {
        return;
    }

    this.pdfScale = Math.min(
        2.5,
        this.pdfScale + 0.15
    );

    await this.renderPdfPage();
},

async zoomOutPdf() {
    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);

    if (!privateState.pdfDocument) {
        return;
    }

    this.pdfScale = Math.max(
        0.4,
        this.pdfScale - 0.15
    );

    await this.renderPdfPage();
},


async saveReadingProgress() {
    if (!this.currentEbookId) return;
    const payload = this.isHtmlEbook
        ? { contentType: "HTML", pageNumber: 1, scrollPercent: this.getHtmlScrollPercent() }
        : { contentType: "PDF", pageNumber: Math.max(1, this.pdfPageNumber), scrollPercent: 0 };
    try {
        const response = await fetch(`/api/member/library/${encodeURIComponent(this.currentEbookId)}/progress`, {
            method: "POST", credentials: "same-origin", cache: "no-store",
            headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error("HTTP " + response.status);
        this.readingProgress = payload;
    } catch (error) {
        console.warn("Gagal menyimpan posisi baca:", error);
    }
},

queueReadingProgressSave() {
    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
    if (privateState.progressSaveTimer) clearTimeout(privateState.progressSaveTimer);
    privateState.progressSaveTimer = setTimeout(() => {
        privateState.progressSaveTimer = null;
        this.saveReadingProgress();
    }, 900);
},

getHtmlScrollPercent() {
    try {
        const frame = this.$refs.htmlEbookFrame;
        const doc = frame?.contentDocument;
        const el = doc?.scrollingElement || doc?.documentElement || doc?.body;
        if (!el) return 0;
        const max = Math.max(1, el.scrollHeight - (frame.contentWindow?.innerHeight || el.clientHeight));
        return Math.min(1, Math.max(0, el.scrollTop / max));
    } catch { return 0; }
},

getHtmlAudioStartBlockIndex(blocks, doc) {
    if (!Array.isArray(blocks) || !blocks.length || !doc) return 0;
    try {
        const win = doc.defaultView;
        const scrollTop = Number(win?.scrollY ?? doc.scrollingElement?.scrollTop ?? doc.documentElement?.scrollTop ?? 0);
        const viewportHeight = Number(win?.innerHeight || doc.documentElement?.clientHeight || 0);
        if (!Number.isFinite(scrollTop) || scrollTop <= 1) return 0;

        // Mulai dari blok pertama yang masih berada di bawah/di dalam viewport
        // saat tombol audio ditekan. Ini mengikuti posisi history yang dipulihkan.
        let firstVisibleIndex = -1;
        let firstAfterViewportIndex = -1;
        for (let index = 0; index < blocks.length; index++) {
            const element = blocks[index]?.element;
            if (!element || !doc.body.contains(element)) continue;
            const rect = element.getBoundingClientRect();
            if (rect.bottom > 8 && firstVisibleIndex < 0) firstVisibleIndex = index;
            if (viewportHeight > 0 && rect.top >= viewportHeight && firstAfterViewportIndex < 0) {
                firstAfterViewportIndex = index;
            }
        }
        if (firstVisibleIndex >= 0) return firstVisibleIndex;
        if (firstAfterViewportIndex >= 0) return firstAfterViewportIndex;
        // Jika posisi scroll berada sesudah seluruh blok (mis. halaman paling bawah),
        // jangan kembali ke awal; mulai dari blok terakhir yang tersedia.
        return blocks.length - 1;
    } catch (error) {
        console.warn("Tidak dapat menentukan posisi awal audio HTML:", error);
        return 0;
    }
},

onHtmlViewerLoad(frame) {
    this.pdfLoading = false;
    this.pdfError = '';
    try {
        const doc = frame.contentDocument;
        const win = frame.contentWindow;
        if (!doc || !win) return;
        const oldHandler = getPdfViewerPrivateStore().htmlScrollHandler; //getPdfViewerPrivateStore(this).htmlScrollHandler;
        if (oldHandler) win.removeEventListener("scroll", oldHandler);
        const saved = this.readingProgress;
        if (saved?.contentType === "HTML" && Number(saved.scrollPercent) > 0) {
            const percent = Math.min(1, Math.max(0, Number(saved.scrollPercent)));
            requestAnimationFrame(() => {
                const el = doc.scrollingElement || doc.documentElement || doc.body;
                const max = Math.max(0, el.scrollHeight - win.innerHeight);
                win.scrollTo(0, max * percent);
            });
            this.readingProgressLabel = "Melanjutkan dari posisi terakhir";
        }
        const handler = () => this.queueReadingProgressSave();
        getPdfViewerPrivateStore().htmlScrollHandler = handler; //getPdfViewerPrivateStore(this).htmlScrollHandler = handler;
        win.addEventListener("scroll", handler, { passive: true });

        // Mengurangi penyalinan langsung dari area isi ebook HTML.
        // Kontrol form dan elemen editable tetap dapat digunakan.
        if (!doc.getElementById("ibp-html-copy-protection-style")) {
            const protectionStyle = doc.createElement("style");
            protectionStyle.id = "ibp-html-copy-protection-style";
            protectionStyle.textContent = `
                body, body * {
                    -webkit-user-select: none !important;
                    user-select: none !important;
                    -webkit-touch-callout: none !important;
                }
                input, textarea, select, [contenteditable="true"],
                [contenteditable="true"] * {
                    -webkit-user-select: text !important;
                    user-select: text !important;
                    -webkit-touch-callout: default !important;
                }
            `;
            (doc.head || doc.documentElement).appendChild(protectionStyle);
        }
        const isEditableTarget = (target) => !!target?.closest?.(
            'input, textarea, select, [contenteditable="true"]'
        );
        const blockCopyAction = (event) => {
            if (!isEditableTarget(event.target)) event.preventDefault();
        };
        const blockCopyShortcut = (event) => {
            if (isEditableTarget(event.target)) return;
            const key = String(event.key || "").toLowerCase();
            if ((event.ctrlKey || event.metaKey) && ["a", "c", "x"].includes(key)) {
                event.preventDefault();
                event.stopPropagation();
            }
        };
        const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
        if (privateState.htmlCopyProtectionHandlers) {
            const old = privateState.htmlCopyProtectionHandlers;
            ["copy", "cut", "contextmenu", "selectstart", "dragstart"].forEach((name) => {
                doc.removeEventListener(name, old.block);
            });
            doc.removeEventListener("keydown", old.keydown, true);
        }
        ["copy", "cut", "contextmenu", "selectstart", "dragstart"].forEach((name) => {
            doc.addEventListener(name, blockCopyAction);
        });
        doc.addEventListener("keydown", blockCopyShortcut, true);
        privateState.htmlCopyProtectionHandlers = { block: blockCopyAction, keydown: blockCopyShortcut };
    } catch (error) {
        console.warn("Tidak dapat memulihkan posisi HTML:", error);
    }
},

extractHtmlAudioBlocks(doc) {
    if (!doc?.body) return [];
    const blocks = [];
    // Footer halaman / footer dokumen tidak ikut antrean audio.
    // Beberapa ebook memakai <div class="footer"> alih-alih tag <footer>.
    const ignored = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "CANVAS", "NAV", "FOOTER"]);
    const semanticBlocks = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "LI", "BLOCKQUOTE", "PRE", "FIGCAPTION", "DT", "DD", "ADDRESS"]);
    const isFooterElement = (element) => {
        if (!element) return false;
        if (element.tagName === "FOOTER" || String(element.getAttribute?.("role") || "").toLowerCase() === "contentinfo") return true;
        const marker = `${element.id || ""} ${typeof element.className === "string" ? element.className : ""}`.toLowerCase();
        return /(^|[\s_-])(page[-_ ]?)?footer([\s_-]|$)/.test(marker) || /(^|[\s_-])footer[-_ ]?(content|area|section|wrapper)([\s_-]|$)/.test(marker);
    };
    const cleanText = (value) => String(value || "").replace(/[\u00a0\u200b\ufeff]/g, " ").replace(/[\t\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
    const push = (value, type = "paragraph", element = null, extra = {}) => {
        const text = cleanText(value);
        // Jangan menghapus blok yang teksnya kebetulan sama. Dua bagian berbeda
        // bisa memuat istilah/kalimat identik dan tetap harus dibaca berurutan.
        if (text) blocks.push({ text, type, contentType: "HTML", element, blockIndex: blocks.length, ...extra });
    };
    const walk = (element) => {
        if (!element || ignored.has(element.tagName) || isFooterElement(element)) return;
        const tag = element.tagName;
        if (tag === "TABLE") {
            // Baca tabel per baris dari kiri ke kanan, lalu lanjut ke baris berikutnya.
            // Setiap sel tetap menjadi blok tersendiri agar highlight mengikuti sel
            // yang sedang dibacakan. Tidak menambahkan narasi seperti "kolom berikutnya".
            const rows = Array.from(element.rows || []);
            const rowCells = rows.map((row) => Array.from(row.cells || []));
            const headerCells = rowCells[0] || [];
            rowCells.forEach((cells) => {
                cells.forEach((cell, columnIndex) => {
                    if (!cell) return;
                    const columnHeader = cleanText(headerCells[columnIndex]?.innerText || headerCells[columnIndex]?.textContent || "");
                    const isRupiahColumn = /(?:\bRp\b|\bIDR\b|rupiah)/i.test(columnHeader);
                    const cellText = cleanText(cell.innerText || cell.textContent);
                    if (cellText) push(cellText, "table", cell, { isRupiahColumn });
                });
            });
            return;
        }
        if (tag === "HEADER" || tag === "FOOTER") {
            // Header/footer yang merupakan bagian isi dokumen tetap dibaca.
            const text = cleanText(element.innerText || element.textContent);
            if (text) push(text, tag.toLowerCase(), element);
            return;
        }
        if (semanticBlocks.has(tag)) {
            push(element.innerText || element.textContent, /^H[1-6]$/.test(tag) ? "heading" : tag === "LI" ? "list" : "paragraph", element);
            return;
        }
        const directTextNodes = Array.from(element.childNodes || []).filter((node) => node.nodeType === 3);
        const directText = directTextNodes.map((node) => node.nodeValue || "").join(" ");
        if (cleanText(directText)) push(directText, "paragraph", element);
        const children = Array.from(element.children || []);
        if (!children.length && !cleanText(directText)) push(element.innerText || element.textContent, "paragraph", element);
        else children.forEach(walk);
    };
    walk(doc.body);
    return blocks;
},

extractPdfAudioBlocks(pdfPage, pageNumber = 1) {
    const items = (pdfPage?.items || []).filter((item) => typeof item.str === "string" && item.str.trim());
    if (!items.length) return [];
    const lines = [];
    let current = null;
    for (const item of items) {
        const transform = item.transform || [];
        const x = Number(transform[4]) || 0;
        const y = Number(transform[5]) || 0;
        const text = String(item.str || "").replace(/\s+/g, " ").trim();
        if (!text) continue;
        if (!current || Math.abs(y - current.y) > 2.5) {
            if (current?.text.trim()) lines.push(current.text.trim());
            current = { y, lastX: x, text };
        } else {
            const gap = x - current.lastX;
            current.text += (gap > 28 ? ", " : " ") + text;
            current.lastX = x;
        }
        if (item.hasEOL && current?.text.trim()) { lines.push(current.text.trim()); current = null; }
    }
    if (current?.text.trim()) lines.push(current.text.trim());
    return lines.map((text) => ({ text, type: "pdf-line", contentType: "PDF", pageNumber }));
},

detectAudioWordLanguage(word) {
    const normalized = String(word || "").toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");
    if (!normalized) return null;
    // Istilah Inggris yang sering muncul dalam materi bisnis berbahasa Indonesia.
    const englishTerms = new Set([
        "framework", "autopilot", "level", "multi-unit", "multiunit", "unit", "business",
        "management", "manager", "managerial", "leadership", "strategy", "strategic",
        "marketing", "branding", "brand", "market", "customer", "customers", "sales",
        "profit", "revenue", "income", "cashflow", "cashflow", "cash", "flow", "growth",
        "scale", "scaling", "startup", "startups", "founder", "founders", "founding",
        "team", "teams", "system", "systems", "process", "processes", "operation",
        "operations", "operational", "standard", "standardization", "performance", "target",
        "targets", "planning", "plan", "model", "models", "concept", "concepts", "mindset",
        "workflow", "workflows", "online", "offline", "digital", "platform", "platforms",
        "content", "training", "coaching", "mentor", "mentoring", "profile", "dashboard",
        "software", "hardware", "website", "webinar", "ecommerce", "e-commerce", "franchise",
        "franchising", "holding", "investment", "investor", "investors", "partner", "partnership",
        "partnerships", "performance", "review", "feedback", "upgrade", "premium", "ultimate",
        "advance", "basic", "core", "teamwork", "leader", "leaders", "leadership", "multi"
    ]);
    const indonesianTerms = new Set([
        "manajerial", "manajemen", "pengelolaan", "kepemimpinan", "perusahaan", "pengusaha",
        "wirausaha", "kewirausahaan", "strategi", "pemasaran", "penjualan", "pelanggan",
        "keuntungan", "pendapatan", "pertumbuhan", "pengembangan", "operasional", "organisasi",
        "anggota", "jaringan", "kemitraan", "kemampuan", "keuangan", "modal", "usaha", "bisnis",
        "sistem", "proses", "standar", "kinerja", "sasaran", "rencana", "konsep", "pelatihan",
        "pendampingan", "pembelajaran", "digitalisasi", "berkelanjutan", "multiunit"
    ]);
    if (englishTerms.has(normalized)) return "en-US";
    if (indonesianTerms.has(normalized)) return "id-ID";
    // Petunjuk morfologi untuk kata Inggris umum; kata Indonesia yang dikenal
    // di atas selalu diprioritaskan agar tidak salah dialihkan.
    if (/(tion|sion|ment|ness|ship|able|ible|ical|ively|ously|ating|ated|izer|izing|ology|graphy)$/.test(normalized)) return "en-US";
    return "id-ID";
},

splitAudioLanguageRuns(text) {
    // Semua teks menggunakan suara Indonesia. Istilah Inggris tetap dibaca
    // sebagai kata dengan aksen Indonesia, bukan berpindah ke voice en-US.
    const value = String(text || "");
    return value.trim() ? [{ text: value, lang: "id-ID" }] : [];
},

indonesianNumberWords(value) {
    const n = Math.floor(Number(value));
    if (!Number.isFinite(n) || n < 0) return String(value);
    if (n === 0) return "nol";
    const small = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
    const spell = (num) => {
        if (num < 12) return small[num];
        if (num < 20) return spell(num - 10) + " belas";
        if (num < 100) return spell(Math.floor(num / 10)) + " puluh" + (num % 10 ? " " + spell(num % 10) : "");
        if (num < 200) return "seratus" + (num > 100 ? " " + spell(num - 100) : "");
        if (num < 1000) return spell(Math.floor(num / 100)) + " ratus" + (num % 100 ? " " + spell(num % 100) : "");
        if (num < 2000) return "seribu" + (num > 1000 ? " " + spell(num - 1000) : "");
        if (num < 1000000) return spell(Math.floor(num / 1000)) + " ribu" + (num % 1000 ? " " + spell(num % 1000) : "");
        if (num < 1000000000) return spell(Math.floor(num / 1000000)) + " juta" + (num % 1000000 ? " " + spell(num % 1000000) : "");
        if (num < 1000000000000) return spell(Math.floor(num / 1000000000)) + " miliar" + (num % 1000000000 ? " " + spell(num % 1000000000) : "");
        return spell(Math.floor(num / 1000000000000)) + " triliun" + (num % 1000000000000 ? " " + spell(num % 1000000000000) : "");
    };
    return spell(n);
},

normalizeRupiahForSpeech(text) {
    const parseAmount = (raw) => {
        let value = String(raw || "").replace(/\s/g, "").replace(/,-$/, "");
        if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(value)) value = value.replace(/\./g, "").replace(/,.*$/, "");
        else if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(value)) value = value.replace(/,/g, "").replace(/\..*$/, "");
        else value = value.replace(/[.,]/g, "");
        const amount = Number(value);
        return Number.isFinite(amount) ? amount : null;
    };
    const words = (raw) => {
        const amount = parseAmount(raw);
        return amount === null ? raw : this.indonesianNumberWords(amount);
    };
    let value = String(text || "").replace(/[\u00a0\u202f]/g, " ");
    // Rentang nominal: Rp20.000-Rp35.000 maupun Rp20.000-35.000.
    value = value.replace(/(^|[^A-Za-z0-9])(?:Rp\.?|IDR)\s*([0-9]+(?:[.,][0-9]{3})*(?:,-)?)\s*(?:-|â€“|â€”|sampai)\s*(?:(?:Rp\.?|IDR)\s*)?([0-9]+(?:[.,][0-9]{3})*(?:,-)?)/gi,
        (_match, prefix, first, second) => `${prefix}${words(first)} rupiah sampai ${words(second)} rupiah`);
    // Nominal tunggal dengan simbol/kode mata uang.
    value = value.replace(/(^|[^A-Za-z0-9])(?:Rp\.?|IDR)\s*([0-9]+(?:[.,][0-9]{3})*(?:,-)?)/gi,
        (_match, prefix, amount) => `${prefix}${words(amount)} rupiah`);
    value = value.replace(/\b([0-9]+(?:[.,][0-9]{3})*(?:,-)?)\s*rupiah\b/gi,
        (_match, amount) => `${words(amount)} rupiah`);
    return value;
},

toIndonesianSpeechText(text, isRupiahColumn = false) {
    // Kolom berjudul Rp/IDR dapat berisi angka tanpa awalan mata uang.
    // Tambahkan konteks hanya untuk audio; teks dan highlight asli tidak berubah.
    let source = String(text || "");
    if (isRupiahColumn && /^\s*[0-9]+(?:[.,][0-9]{3})*(?:,-)?\s*$/.test(source)) source = `Rp ${source.trim()}`;
    return this.normalizeRupiahForSpeech(source).replace(/\b[A-Z][A-Z0-9-]{2,}\b/g, (word) => word.toLowerCase());
},

makeAudioChunks(blocks) {
    const sourceBlocks = Array.isArray(blocks) ? blocks : [blocks];
    const chunks = [];
    const finishBlock = (block, sourceIndex) => {
        const meta = typeof block === "object" && block !== null ? block : { text: block };
        const blockText = String(meta.text || "").replace(/[\u00a0\u200b\ufeff]/g, " ").replace(/[\t\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
        if (!blockText) return;
        let text = blockText;
        if (!/[.!?â€¦;:]$/.test(text)) text += ".";
        // Lindungi titik pemisah ribuan (contoh 6.000.000) agar tidak dianggap akhir kalimat.
        const protectedText = text.replace(/(?<=\d)\.(?=\d)/g, "\uE000");
        const sentences = (protectedText.match(/[^.!?â€¦;:]+[.!?â€¦;:]*/g) || [protectedText])
            .map((sentence) => sentence.replace(/\uE000/g, "."));
        let part = ""; const sentenceParts = [];
        for (const sentence of sentences) {
            const next = (part + " " + sentence).trim();
            if (part && next.length > 420) { sentenceParts.push(part.trim()); part = sentence.trim(); } else part = next;
        }
        if (part.trim()) sentenceParts.push(part.trim());

        let sentenceSearchFrom = 0;
        sentenceParts.forEach((sentence) => {
            let sentenceStart = text.indexOf(sentence, sentenceSearchFrom);
            if (sentenceStart < 0) sentenceStart = sentenceSearchFrom;
            sentenceSearchFrom = sentenceStart + sentence.length;
            const runs = this.splitAudioLanguageRuns(sentence);
            let runSearchFrom = 0;
            runs.forEach((run, index) => {
                const spokenText = String(run.text || "").trim();
                if (!spokenText) return;
                let runOffset = sentence.indexOf(spokenText, runSearchFrom);
                if (runOffset < 0) runOffset = runSearchFrom;
                runSearchFrom = runOffset + spokenText.length;
                const last = index === runs.length - 1;
                const basePause = meta.type === "heading" ? 1050 : meta.type === "table" ? 650 : meta.type === "list" ? 520 : 430;
                chunks.push({
                    text: spokenText,
                    speechText: this.toIndonesianSpeechText(spokenText, meta.isRupiahColumn === true),
                    lang: "id-ID",
                    pauseAfter: last ? basePause : 150,
                    pageNumber: meta.pageNumber || null,
                    contentType: meta.contentType || null,
                    blockType: meta.type || "paragraph",
                    // Referensi elemen + offset lokal menjaga highlight tetap di
                    // blok asal, bukan mencari kata yang sama dari awal dokumen.
                    htmlElement: meta.contentType === "HTML" ? meta.element || null : null,
                    htmlBlockIndex: meta.contentType === "HTML" ? (meta.blockIndex ?? sourceIndex) : null,
                    htmlBlockOffset: meta.contentType === "HTML" ? sentenceStart + runOffset : null
                });
            });
        });
    };
    sourceBlocks.forEach((block, index) => finishBlock(block, index));
    return chunks;
},
async startTextToAudio() {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
        alert("Fitur audio belum didukung browser ini. Silakan gunakan Chrome atau Edge versi terbaru."); return;
    }
    // Jika antrean masih tersimpan setelah tombol Hentikan, lanjutkan dari bagian aktif.
    if (this.audioChunks.length && this.audioStopped) {
        this.audioStopped = false; this.audioPlaying = true; this.audioPaused = false;
        this.audioStatus = "Melanjutkan bacaan dari posisi terakhir...";
        this.speakAudioChunk(); return;
    }
    if (this.audioPlaying || this.audioPreparing) return;
    this.audioPreparing = true; this.audioStatus = "Menyiapkan teks untuk dibacakan...";
    try {
        let audioBlocks = [];
        if (this.isHtmlEbook) {
            const doc = this.$refs.htmlEbookFrame?.contentDocument;
            audioBlocks = this.extractHtmlAudioBlocks(doc);
            if (audioBlocks.length) {
                const startBlockIndex = this.getHtmlAudioStartBlockIndex(audioBlocks, doc);
                audioBlocks = audioBlocks.slice(startBlockIndex);
            }
        } else {
            const state = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this); 
			const pdf = state.pdfDocument;
            if (!pdf) throw new Error("Dokumen PDF belum siap.");
            for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
                const page = await pdf.getPage(pageNo);
                const content = await page.getTextContent();
                const pageBlocks = this.extractPdfAudioBlocks(content, pageNo);
                if (pageBlocks.length) audioBlocks.push(...pageBlocks);
                this.audioStatus = `Mengenali susunan teks halaman ${pageNo} dari ${pdf.numPages}...`;
            }
        }
        this.audioChunks = this.makeAudioChunks(audioBlocks);
        if (!this.audioChunks.length) throw new Error("Teks ebook tidak dapat ditemukan untuk dibacakan.");
        this.audioChunkIndex = 0; this.audioCharOffset = 0; this.audioStopped = false; this.audioPlaying = true; this.audioPaused = false;
        this.audioStatus = `Audio dimulai Â· ${this.audioChunks.length} bagian`;
        this.speakAudioChunk();
    } catch (error) { this.audioPlaying = false; this.audioStatus = error.message || "Audio gagal disiapkan."; }
    finally { this.audioPreparing = false; }
},

async highlightAudioChunk(chunk) {
    this.audioCurrentText = chunk?.text || "";
    if (chunk?.contentType === "HTML" || this.isHtmlEbook) {
        try {
            const frame = this.$refs.htmlEbookFrame;
            const doc = frame?.contentDocument;
            const win = frame?.contentWindow;
            if (!doc || !win || !chunk?.text) return true;

            // Hanya cari di elemen sumber blok audio yang sedang dibaca.
            // Ini mencegah istilah berulang (mis. AUTOPILOT) melompat ke bagian awal.
            const sourceElement = chunk.htmlElement && doc.body.contains(chunk.htmlElement)
                ? chunk.htmlElement
                : null;
            if (!sourceElement) return true;

            if (win.CSS?.highlights && win.Highlight) {
                const old = doc.getElementById("ibp-audio-highlight-style");
                if (!old) {
                    const style = doc.createElement("style");
                    style.id = "ibp-audio-highlight-style";
                    style.textContent = "::highlight(ibp-audio-current){background:rgba(250,204,21,.72);color:#111827;text-decoration:underline;text-decoration-color:#f59e0b;text-decoration-thickness:2px}";
                    doc.head.appendChild(style);
                }

                const normalize = (value) => String(value || "")
                    .replace(/[\u00a0\u200b\ufeff]/g, " ")
                    .replace(/[\t\r\n]+/g, " ")
                    .replace(/\s{2,}/g, " ")
                    .toLowerCase();
                const needle = normalize(String(chunk.text).trim().replace(/[.!?â€¦;:,]+$/, "")).trim();
                if (!needle) return true;

                // Gabungkan teks node sambil menyimpan peta offset ke DOM asli,
                // sehingga frasa yang terpecah oleh <strong>/<em> tetap bisa disorot.
                const walker = doc.createTreeWalker(sourceElement, win.NodeFilter.SHOW_TEXT, {
                    acceptNode: (node) => node.parentElement?.closest("script,style,noscript,svg")
                        ? win.NodeFilter.FILTER_REJECT : win.NodeFilter.FILTER_ACCEPT
                });
                let flat = "";
                const map = [];
                let textNode;
                while ((textNode = walker.nextNode())) {
                    const value = textNode.nodeValue || "";
                    for (let i = 0; i < value.length; i++) {
                        const char = /[\s\u00a0\u200b\ufeff]/.test(value[i]) ? " " : value[i].toLowerCase();
                        if (char === " " && flat.endsWith(" ")) {
                            const previous = map[map.length - 1];
                            previous.endNode = textNode;
                            previous.endOffset = i + 1;
                            continue;
                        }
                        flat += char;
                        map.push({ startNode: textNode, startOffset: i, endNode: textNode, endOffset: i + 1 });
                    }
                }
                flat = flat.trimEnd();
                const startAt = Math.max(0, Number(chunk.htmlBlockOffset) || 0);
                let at = flat.indexOf(needle, startAt);
                // Offset sumber dapat bergeser sedikit karena whitespace HTML;
                // fallback tetap dibatasi di elemen yang sama, bukan seluruh dokumen.
                if (at < 0) at = flat.indexOf(needle);
                if (at >= 0 && map[at] && map[at + needle.length - 1]) {
                    const first = map[at];
                    const last = map[at + needle.length - 1];
                    const range = doc.createRange();
                    range.setStart(first.startNode, first.startOffset);
                    range.setEnd(last.endNode, last.endOffset);
                    win.CSS.highlights.set("ibp-audio-current", new win.Highlight(range));
                    const target = range.startContainer.parentElement || sourceElement;
                    target.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
                }
            } else {
                // Browser lama: setidaknya arahkan viewport ke blok aktif.
                sourceElement.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
            }
        } catch (error) { console.debug("Sorotan HTML audio tidak tersedia:", error); }
        return true;
    }

    if (!chunk?.pageNumber) return true;
    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
    const targetPage = Number(chunk.pageNumber);
    // Token ini mencegah render halaman lama menyelesaikan navigasi setelah
    // audio sudah bergerak ke halaman/chunk berikutnya.
    const navigationToken = (privateState.audioPageNavigationToken || 0) + 1;
    privateState.audioPageNavigationToken = navigationToken;

    if (targetPage !== this.pdfPageNumber || privateState.textLayerPage !== targetPage) {
        this.pdfPageNumber = targetPage;
        await this.renderPdfPage();
        if (privateState.audioPageNavigationToken !== navigationToken) return false;
        if (this.pdfPageNumber !== targetPage || privateState.textLayerPage !== targetPage) return false;
        const container = this.$refs.pdfContainer;
        if (container) container.scrollTop = 0;
    }

    if (privateState.audioPageNavigationToken !== navigationToken || this.pdfPageNumber !== targetPage) return false;
    this.highlightPdfText(chunk, targetPage);
    return true;
},

highlightPdfText(chunk, expectedPage = this.pdfPageNumber) {
    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
    const layer = this.$refs.pdfTextLayer;
    if (!layer || privateState.textLayerPage !== Number(expectedPage) || this.pdfPageNumber !== Number(expectedPage)) return false;
    layer.querySelectorAll(".ibp-audio-active").forEach((el) => el.classList.remove("ibp-audio-active"));
    const normalize = (value) => String(value || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").trim();
    const needle = normalize(chunk?.text);
    if (!needle) return false;
    const spans = Array.from(layer.querySelectorAll("span"));
    const match = spans.find((span) => normalize(span.textContent) === needle)
        || spans.find((span) => needle.length >= 5 && normalize(span.textContent).includes(needle));
    if (match) {
        match.classList.add("ibp-audio-active");
        match.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
        return true;
    }
    // Jika PDF.js memecah satu istilah ke beberapa span, sorot span-span
    // yang membentuk kata/frasa secara berurutan, bukan mencocokkan substring
    // pendek yang bisa menunjuk ke lokasi yang salah.
    const words = String(chunk?.text || "").match(/[\p{L}\p{N}]+/gu) || [];
    if (words.length > 1) {
        const wanted = words.map(normalize).filter(Boolean);
        const values = spans.map((span) => normalize(span.textContent));
        for (let i = 0; i <= values.length - wanted.length; i++) {
            if (wanted.every((word, offset) => values[i + offset] === word)) {
                const selected = spans.slice(i, i + wanted.length);
                selected.forEach((span) => span.classList.add("ibp-audio-active"));
                selected[0]?.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
                return true;
            }
        }
    }
    return false;
},

async speakAudioChunk() {
    if (!this.audioPlaying || this.audioChunkIndex >= this.audioChunks.length) {
        this.audioPlaying = false; this.audioPaused = false; this.audioStopped = false; this.audioStatus = "Selesai membaca ebook."; return;
    }
    const chunkIndexAtStart = this.audioChunkIndex;
    const chunk = this.audioChunks[chunkIndexAtStart];
    const pageReady = await this.highlightAudioChunk(chunk);
    // Jangan mulai mengucapkan chunk bila render/highlight sudah tertinggal
    // dari antrean audio atau pengguna telah menghentikan bacaan.
    if (!pageReady || !this.audioPlaying || this.audioChunkIndex !== chunkIndexAtStart) return;
    const speechText = String(chunk.speechText || chunk.text || "");
    const resumeOffset = Math.max(0, Math.min(speechText.length, Number(this.audioCharOffset) || 0));
    const utterance = new SpeechSynthesisUtterance(speechText.slice(resumeOffset)); utterance.lang = "id-ID";
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((item) => item.lang?.toLowerCase() === utterance.lang.toLowerCase()) || voices.find((item) => item.lang?.toLowerCase().startsWith(utterance.lang.slice(0, 2).toLowerCase()));
    if (voice) utterance.voice = voice;
    utterance.rate = Math.min(1.5, Math.max(0.6, Number(this.audioSpeed) || 0.85));
    utterance.pitch = 1;
    this.audioStatus = `Membaca bagian ${this.audioChunkIndex + 1} dari ${this.audioChunks.length}`;
    utterance.onboundary = (event) => {
        if (this.audioChunkIndex !== chunkIndexAtStart || !this.audioPlaying) return;
        if (Number.isFinite(event.charIndex)) this.audioCharOffset = resumeOffset + event.charIndex;
    };
    utterance.onend = () => {
        if (!this.audioPlaying || this.audioChunkIndex !== chunkIndexAtStart) return;
        this.audioChunkIndex++; this.audioCharOffset = 0;
        // Lepas titik acuan setelah bacaan kembali melewati posisi semula.
        if (this.audioRewindAnchorChunkIndex !== null && this.audioChunkIndex > this.audioRewindAnchorChunkIndex) {
            this.audioRewindAnchorChunkIndex = null;
            this.audioRewindDepth = 0;
        }
        this.audioNextTimer = window.setTimeout(() => { this.audioNextTimer = null; if (this.audioPlaying) this.speakAudioChunk(); }, Number(chunk.pauseAfter) || 430);
    };
    utterance.onerror = (event) => { if (this.audioChunkIndex === chunkIndexAtStart && event.error !== "canceled" && event.error !== "interrupted") { this.audioStatus = "Audio terhenti: " + event.error; this.audioPlaying = false; } };
    window.speechSynthesis.speak(utterance);
},

installHtmlAudioRewindButton() {
    if (!this.isHtmlEbook || !this.$refs?.htmlEbookFrame) return;
    const existing = document.getElementById("ibp-html-audio-rewind-button");
    if (existing) existing.remove();

    // Letakkan tombol tepat di samping tombol mulai audio yang sudah ada.
    const startButton = Array.from(document.querySelectorAll("button")).find((button) =>
        Array.from(button.attributes || []).some((attribute) =>
            /(?:startTextToAudio|start-text-to-audio)/i.test(`${attribute.name} ${attribute.value}`)
        )
    );
    const button = document.createElement("button");
    button.id = "ibp-html-audio-rewind-button";
    button.type = "button";
    button.textContent = "â†¶ Ulangi 1 blok";
    button.title = "Klik sekali untuk mengulang 1 blok sebelumnya. Klik lagi untuk mundur 1 blok tambahan.";
    button.setAttribute("aria-label", button.title);
    button.style.cssText = "display:inline-flex;align-items:center;justify-content:center;gap:6px;margin:4px;padding:8px 12px;border:1px solid #2563eb;border-radius:8px;background:#eff6ff;color:#1d4ed8;font-family:inherit;font-size:13px;font-weight:600;line-height:1.2;cursor:pointer;";
    button.addEventListener("click", () => this.rewindHtmlAudioBlocks(1));

    if (startButton?.parentElement) {
        startButton.insertAdjacentElement("afterend", button);
    } else {
        // Fallback jika markup tombol audio dibuat secara dinamis.
        button.style.cssText += ";position:fixed;right:18px;bottom:22px;z-index:10050;box-shadow:0 3px 12px rgba(0,0,0,.18);";
        document.body.appendChild(button);
    }
},

rewindHtmlAudioBlocks(count = 1) {
    if (!this.isHtmlEbook || !Array.isArray(this.audioChunks) || !this.audioChunks.length) {
        this.audioStatus = "Mulai audio terlebih dahulu untuk mengulang bacaan.";
        return;
    }

    const wasPaused = this.audioPaused || window.speechSynthesis.paused;
    const currentIndex = Math.min(Math.max(0, this.audioChunkIndex), this.audioChunks.length - 1);
    if (this.audioRewindAnchorChunkIndex === null) {
        this.audioRewindAnchorChunkIndex = currentIndex;
        this.audioRewindDepth = 0;
    }

    // Kelompokkan potongan audio berdasarkan blok HTML asal. Satu blok bisa
    // memiliki beberapa potongan karena kalimat panjang atau pergantian bahasa.
    const groups = [];
    this.audioChunks.forEach((chunk, index) => {
        const key = chunk?.htmlBlockIndex !== null && chunk?.htmlBlockIndex !== undefined
            ? `html:${chunk.htmlBlockIndex}`
            : `chunk:${index}`;
        const previous = groups[groups.length - 1];
        if (!previous || previous.key !== key) groups.push({ key, firstIndex: index });
    });

    const anchorIndex = this.audioRewindAnchorChunkIndex;
    let anchorGroupIndex = -1;
    for (let i = 0; i < groups.length; i++) {
        if (groups[i].firstIndex <= anchorIndex && (i === groups.length - 1 || groups[i + 1].firstIndex > anchorIndex)) {
            anchorGroupIndex = i;
            break;
        }
    }
    if (anchorGroupIndex < 1) {
        this.audioStatus = "Tidak ada blok bacaan sebelumnya.";
        this.audioRewindAnchorChunkIndex = null;
        this.audioRewindDepth = 0;
        return;
    }

    this.audioRewindDepth += Math.max(1, Number(count) || 1);
    const targetGroupIndex = Math.max(0, anchorGroupIndex - this.audioRewindDepth);
    const targetIndex = groups[targetGroupIndex]?.firstIndex;
    if (!Number.isInteger(targetIndex)) return;

    if (this.audioNextTimer) {
        window.clearTimeout(this.audioNextTimer);
        this.audioNextTimer = null;
    }
    window.speechSynthesis.cancel();
    this.audioChunkIndex = targetIndex;
    this.audioCharOffset = 0;
    this.audioPlaying = true;
    this.audioPaused = false;
    this.audioStopped = false;
    this.audioStatus = `Mengulang ${this.audioRewindDepth} blok sebelumnya...`;
    this.speakAudioChunk();
    if (wasPaused) {
        window.speechSynthesis.pause();
        this.audioPaused = true;
    }
},

toggleTextAudio() {
    if (!this.audioPlaying) return;
    if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); this.audioPaused = false; }
    else { window.speechSynthesis.pause(); this.audioPaused = true; }
},

updateAudioSpeed() {
    if (!this.audioPlaying) return;
    const wasPaused = this.audioPaused;
    if (this.audioNextTimer) { window.clearTimeout(this.audioNextTimer); this.audioNextTimer = null; }
    window.speechSynthesis.cancel(); this.audioPaused = false;
    // Jangan menaikkan indeks; ulangi hanya potongan yang sedang berlangsung.
    this.speakAudioChunk();
    if (wasPaused) { window.speechSynthesis.pause(); this.audioPaused = true; }
},

stopTextAudio() {
    if (this.audioNextTimer) { window.clearTimeout(this.audioNextTimer); this.audioNextTimer = null; }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    const hadQueue = this.audioChunks.length > 0 && this.audioChunkIndex < this.audioChunks.length;
    this.audioPlaying = false; this.audioPaused = false; this.audioPreparing = false;
    this.audioStopped = hadQueue;
    if (this.audioStatus && this.audioStatus !== "Selesai membaca ebook.") this.audioStatus = hadQueue ? "Audio dihentikan Â· posisi bacaan tersimpan" : "Audio dihentikan.";
},

async closePdfViewer() {
    await this.saveReadingProgress();
    document.getElementById("ibp-html-audio-rewind-button")?.remove();
    this.stopTextAudio();
    this.audioChunks = []; this.audioChunkIndex = 0; this.audioCharOffset = 0; this.audioStopped = false; this.audioRewindAnchorChunkIndex = null; this.audioRewindDepth = 0;
    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
    if (privateState.progressSaveTimer) { clearTimeout(privateState.progressSaveTimer); privateState.progressSaveTimer = null; }
    if (privateState.htmlScrollHandler) {
        try { this.$refs.htmlEbookFrame?.contentWindow?.removeEventListener("scroll", privateState.htmlScrollHandler); } catch {}
        privateState.htmlScrollHandler = null;
    }

    if (privateState.pdfRenderTask) {
        try {
            getRawPdfObject(
                privateState.pdfRenderTask
            ).cancel();
        } catch {}

        privateState.pdfRenderTask = null;
    }

    if (privateState.pdfDocument) {
        try {
            await getRawPdfObject(
                privateState.pdfDocument
            ).destroy();
        } catch {}

        privateState.pdfDocument = null;
    }

    this.currentView = "dashboard";
    this.currentPdfUrl = "";
    this.pdfPageNumber = 1;
    this.pdfTotalPages = 0;
    this.pdfRendering = false;
    this.pdfError = "";
    this.pdfLoading = false;
    this.isHtmlEbook = false;
    this.currentEbookId = '';
    this.readingProgress = null;
    this.readingProgressLabel = '';
},



    };
}

