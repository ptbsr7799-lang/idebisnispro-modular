(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.forum = function createForumModule() {
        return {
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
            
            
        };
    };
})(window);
