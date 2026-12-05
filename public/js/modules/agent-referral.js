(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};

    window.IdeBisnisProModules.agentReferral = function createAgentReferralModule() {
        return {
            // Data referral dan voucher milik modul Agen & Referral.
            agentStatus: null,
            agentStatusLoading: false,
            agentProgramEnabled: false,
            businessMode: 'LEVEL_1',
            agentStatusError: '',
            retailReferralBonus: 0,
            agentReferralBonus: 0,
            totalBonus: 0,
            totalKomisi: 0,
            totalMonthlyPersonalBonus: 0,
            commissionLoading: false,
            commissionError: '',
            saldoAkhir: 0,
            totalCashOut: 0,
            commissionHistory: [],
            historyLoading: false,
            historyError: '',
            referralLevels: [],
            referralMembers: [],
            referralPosition: null,
            referralLoading: false,
            referralError: '',
            totalReferralMembers: 0,
            activeReferralMembers: 0,
            bonusVoucherWallet: { earned: 0, available: 0, maxVoucherBase: 0, spentOnVouchers: 0, reservedForVouchers: 0 },
            bonusVouchers: [],
            bonusVoucherLoading: false,
            bonusVoucherSubmitting: false,
            bonusVoucherError: '',
            bonusVoucherMessage: '',
            bonusVoucherForm: { bonusBaseAmount: '', discountRate: 10, expiryDays: 30 },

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
        };
    };
})(window);
