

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
        currentView: new URLSearchParams(window.location.search).get('view') === 'ebook' ? 'ebook' : 'home',
		// Navigasi halaman sekaligus membersihkan URL detail artikel.
		// Membuka checkout dari halaman landing ebook.
        
		
navigateToView(view) {
    // Dashboard member tidak boleh dipilih dari URL atau navigasi sebelum sesi terverifikasi.
    if (view === 'dashboard' && !this.isLoggedIn) {
        this.currentView = 'home';
        this.showLoginModal = true;
        return;
    }

    const runtime = window.IdeBisnisProModuleRuntime;
    if (!runtime) {
        if (view !== "home") return;
    } else {
        const moduleId = runtime.viewModules?.[view];
        if (!moduleId || !runtime.isEnabled(moduleId)) return;
    }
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
                ...window.IdeBisnisProModules.businessTools(),
        mobileMenuOpen: false,
        ...window.IdeBisnisProModules.authentication(),
        isLoggedIn: false,
		

		// Lupa password

		
		// Status kemitraan agen
		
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
        ...window.IdeBisnisProModules.agentReferral(),
        ...window.IdeBisnisProModules.memberDashboard(),

        ...window.IdeBisnisProModules.contentPublishing(),
        ...window.IdeBisnisProModules.news(),
        ...window.IdeBisnisProModules.forum(),
async init() {
    if (window.IdeBisnisProModuleRuntime) {
        await window.IdeBisnisProModuleRuntime.load();
        const runtime = window.IdeBisnisProModuleRuntime;
        const viewModule = runtime.viewModules[this.currentView];
        if (viewModule && !runtime.isEnabled(viewModule)) this.currentView = 'home';
        this.menuItems = this.menuItems.filter((item) => {
            const moduleByView = runtime.viewModules[item.id];
            return Boolean(moduleByView && runtime.isEnabled(moduleByView));
        });
        const dashboardModules = {
            overview: "member-dashboard",
            library: "member-library",
            marketing: "marketing-kit",
            referral: "agent-referral",
            agent: "agent-referral",
            tools: "business-tools",
            vouchers: "member-dashboard",
            settings: "member-dashboard",
        };
        this.dashMenus = this.dashMenus.filter((item) => {
            const moduleId = dashboardModules[item.id];
            return Boolean(moduleId && runtime.isEnabled(moduleId));
        });
    } else {
        // Jika runtime modul gagal dimuat, hanya halaman publik utama yang tetap dapat dibuka.
        this.currentView = "home";
        this.menuItems = this.menuItems.filter((item) => item.id === "home");
        this.dashMenus = [];
    }
    const moduleRuntime = window.IdeBisnisProModuleRuntime;
    const moduleIsEnabled = (moduleId) => Boolean(moduleRuntime && moduleRuntime.isEnabled(moduleId));

    this.captureReferralCode();
    if (moduleIsEnabled('agent-referral')) await this.loadBusinessMode();
	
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
                const memberModuleTasks = [];
                if (moduleIsEnabled("member-library")) memberModuleTasks.push(this.loadMyBooks());
                if (moduleIsEnabled("member-dashboard")) memberModuleTasks.push(this.loadMemberStats());
                if (moduleIsEnabled("agent-referral")) {
                    memberModuleTasks.push(
                        this.loadAgentStatus(),
                        this.loadMemberCommission(),
                        this.loadCommissionHistory()
                    );
                }
                await Promise.all(memberModuleTasks);
				
			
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
        if (!moduleIsEnabled("news-publishing")) {
            this.currentView = "home";
            return;
        }
        this.currentView = 'berita-detail';
        await this.$nextTick();
        await new Promise((resolve) => requestAnimationFrame(resolve));
        await this.openNews(newsSlug);
        return;
    }

    // PRIORITAS 2: Pulihkan halaman artikel.
    if (articleSlug) {
        if (!moduleIsEnabled("content-publishing")) {
            this.currentView = "home";
            return;
        }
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
        if (!moduleIsEnabled("ebook") || !moduleIsEnabled("payments")) {
            this.currentView = "home";
            return;
        }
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
        if (!moduleIsEnabled("ebook")) {
            this.currentView = "home";
            return;
        }
        this.currentView = 'ebook';
        await this.$nextTick();
        await this.loadEbooks();
        return;
    }

    // PRIORITAS 5: Dashboard member.
    if (this.isLoggedIn && moduleIsEnabled("member-dashboard")) {
        this.currentView = 'dashboard';
        this.dashView = 'overview';
    } else if (this.isLoggedIn) {
        // Akun tetap terautentikasi; jangan tampilkan modal login jika dashboard dinonaktifkan.
        this.currentView = 'home';
    } else if (urlParams.get('view') === 'dashboard') {
        // Query string bukan bukti autentikasi; kembalikan ke halaman publik.
        this.currentView = 'home';
        this.showLoginModal = true;
    }
},

// ================= ETALASE CTA HALAMAN HOME =================
...window.IdeBisnisProModules.payments(),

        ...window.IdeBisnisProModules.ebookReader(),



    };
}

