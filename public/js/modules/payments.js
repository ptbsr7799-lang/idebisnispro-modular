(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.payments = function createPaymentsModule() {
        return {
            showCheckoutModal: false,
            showAlreadyOwnedModal: false,
            checkoutItem: null,
            qrisImageUrl: 'https://oueeehmoihvdlijfhpdg.supabase.co/storage/v1/object/public/ptbsr-QR/ptbsr-qris.svg',
            paymentStatus: 'IDLE',
            currentOrder: null,
            orderLoading: false,
            orderError: '',
            paymentStep: 'CHOICE',
            manualProofFile: null,
            orders: [],
            ordersLoading: false,
            ordersError: '',
            paymentNow: Date.now(),
            ordersPage: 1,
            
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
            
            
                    
        };
    };
})(window);
