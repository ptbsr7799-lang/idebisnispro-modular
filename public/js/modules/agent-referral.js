(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};

    window.IdeBisnisProModules.agentReferral = function createAgentReferralModule() {
        return {
            // Data referral dan voucher milik modul Agen & Referral.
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
