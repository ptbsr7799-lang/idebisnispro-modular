(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.memberDashboard = function createMemberDashboardModule() {
        return {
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
            // Statistik dashboard member
            		totalDownline: 0,
            		statsLoading: false,
            		statsError: '',
            		
            		
            		// Statistik komisi member
            
                            transactionHistoryOpen: false,
                            transactionHistory: [],
                            transactionHistoryLoading: false,
                            transactionHistoryError: '',
                            transactionHistoryPage: 1,
                            transactionHistoryPageSize: 10,
                            transactionHistoryTotal: 0,
                            transactionHistoryTotalPages: 1,
            		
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
