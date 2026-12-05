(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.memberLibrary = function createMemberLibraryModule() {
        return {
            //statistik mybook
            		myBooks: [],
            		myBooksLoading: false,
            		myBooksError: '',
            		myBooksFilter: 'all',
            		libraryActionLoadingId: '',
            		
            		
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
            
            
            
            
        };
    };
})(window);
