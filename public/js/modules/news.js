(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.news = function createNewsModule() {
        return {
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
                const runtime = window.IdeBisnisProModuleRuntime;
                if (!runtime || !runtime.isEnabled("news-publishing")) {
                    this.currentView = "home";
                    return;
                }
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
            
            
        };
    };
})(window);
