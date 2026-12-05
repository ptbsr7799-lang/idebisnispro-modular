(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.ebookCatalog = function createEbookCatalogModule() {
        return {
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
            
            		        ...window.IdeBisnisProModules.contentPublishing(),
                    ...window.IdeBisnisProModules.news(),
                    ...window.IdeBisnisProModules.forum(),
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
            		
            
                    
        };
    };
})(window);
