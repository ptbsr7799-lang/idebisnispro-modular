(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.contentPublishing = function createContentPublishingModule() {
        return {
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
            
            
                    
            async openArticle(slug) {
                const runtime = window.IdeBisnisProModuleRuntime;
                if (!runtime || !runtime.isEnabled("content-publishing")) {
                    this.currentView = "home";
                    return;
                }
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
            
            
            
            
        };
    };
})(window);
