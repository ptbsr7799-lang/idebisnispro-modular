(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.memberAccount = function createMemberAccountModule() {
        return {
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
            
            
        };
    };
})(window);
