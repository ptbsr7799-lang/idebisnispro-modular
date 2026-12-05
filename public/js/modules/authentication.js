(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    function isProjectModuleEnabled(moduleId) {
        const runtime = window.IdeBisnisProModuleRuntime;
        return Boolean(runtime && runtime.isEnabled(moduleId));
    }

    window.IdeBisnisProModules.authentication = function createAuthenticationModule() {
        return {
            loginEmail: '',
            loginPassword: '',
            loginPasswordVisible: false,
            registerPasswordVisible: false,
            registrationOtpRequired: false,
            registrationOtp: '',
            registrationPendingEmail: '',
            registrationOtpLoading: false,
            registrationOtpSource: '',
            showForgotPasswordForm: false,
            forgotPasswordEmail: '',
            forgotPasswordLoading: false,
            forgotPasswordMessage: '',
            forgotPasswordResetUrl: '',
            currentUser: null,
            referralLinkCopied: false,
            showRegisterForm: false,
            registerName: '',
            registerEmail: '',
            registerPassword: '',
            referralCodeInput: '',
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
                    this.currentView = isProjectModuleEnabled("member-dashboard") ? "dashboard" : "home";
                    if (this.currentView === "dashboard") this.dashView = "overview";
                    const moduleTasks = [];
                    if (isProjectModuleEnabled("member-library")) moduleTasks.push(this.loadMyBooks());
                    if (isProjectModuleEnabled("member-dashboard")) moduleTasks.push(this.loadMemberStats());
                    if (isProjectModuleEnabled("agent-referral")) {
                        moduleTasks.push(this.loadAgentStatus(), this.loadMemberCommission(), this.loadCommissionHistory());
                    }
                    if (isProjectModuleEnabled("payments")) moduleTasks.push(this.loadOrders());
                    await Promise.all(moduleTasks);
            		
            		
            		
                    this.loginPassword = '';

                    if (this.checkoutItem && !isProjectModuleEnabled("payments")) {
                        this.checkoutItem = null;
                        return;
                    }
                    if (
                        this.checkoutItem &&
                        (
                            this.checkoutItem.isFree ||
                            Number(this.checkoutItem.priceValue) === 0
                        )
                    ) {
                        if (!isProjectModuleEnabled("member-library")) {
                            this.checkoutItem = null;
                            return;
                        }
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
                const meResponse = await fetch('/api/auth/me', {
                    method: 'GET',
                    credentials: 'same-origin',
                    cache: 'no-store'
                });
                const meResult = await meResponse.json();
                if (!meResponse.ok || !meResult.success || !meResult.authenticated || !meResult.user) {
                    alert('Email berhasil diverifikasi. Silakan login menggunakan akun yang baru dibuat.');
                    this.loginEmail = email;
                    this.loginPassword = '';
                    this.registerPassword = '';
                    this.showRegisterForm = false;
                    return;
                }

                const user = meResult.user;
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
                this.currentView = isProjectModuleEnabled("member-dashboard") ? "dashboard" : "home";
                if (this.currentView === "dashboard") this.dashView = "overview";

                const moduleTasks = [];
                if (isProjectModuleEnabled("member-library")) moduleTasks.push(this.loadMyBooks());
                if (isProjectModuleEnabled("member-dashboard")) moduleTasks.push(this.loadMemberStats());
                if (isProjectModuleEnabled("agent-referral")) {
                    moduleTasks.push(this.loadAgentStatus(), this.loadMemberCommission(), this.loadCommissionHistory());
                }
                if (isProjectModuleEnabled("payments")) moduleTasks.push(this.loadOrders());
                await Promise.all(moduleTasks);

                if (this.checkoutItem) {
                    if (!isProjectModuleEnabled("payments")) {
                        this.checkoutItem = null;
                        return;
                    }
                    if (this.checkoutItem.isFree || Number(this.checkoutItem.priceValue) === 0) {
                        if (!isProjectModuleEnabled("member-library")) {
                            this.checkoutItem = null;
                            return;
                        }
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
                            
        };
    };
})(window);
