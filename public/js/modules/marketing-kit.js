(function (window) {
    "use strict";
    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.marketingKit = function createMarketingKitModule() {
        return {
            marketingAssets: [],
            marketingAssetsLoading: false,
            marketingAssetsLoaded: false,
            marketingAssetsError: '',
            marketingShareAssetId: '',
            marketingProducts: [],
            marketingSelectedProductId: '',
            marketingGeneratedMaterials: [],
            marketingSelectedMaterialId: '',
            marketingProductSearch: '',
            marketingProduct: null,
            async loadMarketingAssets(force = false) {
                if (this.marketingAssetsLoading || (this.marketingAssetsLoaded && !force)) return;
                this.marketingAssetsLoading = true;
                this.marketingAssetsError = '';
                try {
                    const response = await fetch('/api/member/marketing-kit', { method: 'GET', credentials: 'same-origin', cache: 'no-store' });
                    const result = await response.json();
                    if (!response.ok || !result.success) throw new Error(result.message || 'Marketing Kit gagal dimuat.');
                    this.marketingAssets = Array.isArray(result.data) ? result.data : [];
                    this.marketingProducts = Array.isArray(result.products) ? result.products : [];
                    if (this.marketingSelectedProductId) {
                        const selected = this.marketingProducts.find(item => item.id === this.marketingSelectedProductId);
                        if (selected) this.selectMarketingProduct(selected);
                    }
                    this.marketingAssetsLoaded = true;
                } catch (error) {
                    this.marketingAssetsError = error instanceof Error ? error.message : 'Marketing Kit gagal dimuat.';
                } finally { this.marketingAssetsLoading = false; }
            },
            selectMarketingProduct(product) {
                if (!product) return;
                this.marketingProduct = product;
                this.marketingSelectedProductId = product.id;
                const title = String(product.title || 'Ebook IdeBisnisPro').trim();
                // Ambil hanya paragraf pertama deskripsi agar materi promosi tetap ringkas.
                const description = String(product.description || '')
                    .replace(/<\/(?:p|div|li|h[1-6])\s*>/gi, '\n\n')
                    .replace(/<br\s*\/?\s*>/gi, '\n')
                    .replace(/<[^>]*>/g, ' ')
                    .replace(/&nbsp;/gi, ' ')
                    .replace(/&amp;/gi, '&')
                    .replace(/&quot;/gi, '"')
                    .replace(/&#39;|&apos;/gi, "'")
                    .replace(/&lt;/gi, '<')
                    .replace(/&gt;/gi, '>')
                    .split(/\n\s*\n/)
                    .map(paragraph => paragraph.replace(/\s+/g, ' ').trim())
                    .find(Boolean) || '';
                const category = String(product.categoryLabel || 'Edukasi Bisnis').trim();
                const priceValue = Number(product.discountPrice || product.price || 0);
                const priceText = product.isFree ? 'Gratis' : (priceValue > 0 ? 'Rp' + priceValue.toLocaleString('id-ID') : 'Lihat harga di etalase');
                const link = String(product.productLink || product.referralLink || window.location.origin);
                const benefit = description || 'Temukan materi belajar bisnis yang sesuai dengan kebutuhan Anda.';
                const hashtag = '#IdeBisnisPro #EdukasiBisnis #BelajarBisnis';
                const materials = [
                    { id: 'instagram', label: 'Caption Instagram', content: title + '\n\n' + benefit + '\n\n' + 'Lihat detail produk dan informasi pembelian: ' + link + '\n\n' + hashtag },
                    { id: 'whatsapp', label: 'Pesan WhatsApp', content: 'Halo! Saya ingin berbagi rekomendasi materi bisnis: ' + title + '.\n\n' + benefit + '\n\n' + 'Informasi lengkap: ' + link },
                    { id: 'x-thread', label: 'Thread X / Twitter', content: '1/ Sedang mencari materi untuk mengembangkan pengetahuan bisnis?\n\n2/ ' + title + '\n\n3/ ' + benefit + '\n\n4/ Detail produk: ' + link + '\n\n' + hashtag },
                    { id: 'soft-selling', label: 'Skrip Soft-selling', content: 'Pernah merasa ingin meningkatkan kemampuan bisnis tetapi belum tahu materi yang tepat?\n\nSaya menemukan materi berjudul ' + title + '.\n\n' + benefit + '\n\nJika ingin melihat detail dan kecocokannya dengan kebutuhan Anda, silakan cek di sini: ' + link },
                    { id: 'poster-copy', label: 'Teks Poster Promosi', content: title + '\n\n' + benefit + '\n\n' + priceText + '\n' + link }
                ];
                this.marketingGeneratedMaterials = materials;
                this.marketingSelectedMaterialId = materials[0]?.id || '';
            },
            getMarketingMaterial(id) {
                return this.marketingGeneratedMaterials.find(item => item.id === id) || null;
            },
            async copyMarketingGeneratedMaterial(material) {
                if (!material || !material.content) return;
                try {
                    await navigator.clipboard.writeText(material.content);
                    alert(material.label + ' berhasil disalin.');
                } catch {
                    window.prompt('Salin materi promosi berikut:', material.content);
                }
            },
            async shareMarketingGeneratedMaterial(platform, material) {
                if (!material || !this.marketingProduct) return;
                const content = String(material.content || '');
                const link = String(this.marketingProduct.productLink || this.marketingProduct.referralLink || '');
                const encoded = encodeURIComponent(content);
                const encodedLink = encodeURIComponent(link);
                if (platform === 'facebook') {
                    const destination = 'https://www.facebook.com/sharer/sharer.php?u=' + encodedLink + '&quote=' + encoded;
                    window.open(destination, '_blank', 'noopener,noreferrer');
                    try {
                        await navigator.clipboard.writeText(content);
                        alert('Teks promosi sudah disalin. Jika belum muncul di Facebook, tempelkan teks tersebut pada kolom posting.');
                    } catch {
                        window.prompt('Salin teks promosi untuk ditempel di Facebook:', content);
                    }
                    return;
                }
                const destinations = {
                    whatsapp: 'https://wa.me/?text=' + encoded,
                    telegram: 'https://t.me/share/url?url=' + encodedLink + '&text=' + encoded,
                    x: 'https://twitter.com/intent/tweet?text=' + encoded
                };
                const destination = destinations[platform];
                if (destination) window.open(destination, '_blank', 'noopener,noreferrer');
                else await this.copyMarketingGeneratedMaterial(material);
            },
            async copyMarketingContent(asset) {
                const text = String(asset && asset.content || '').trim();
                if (!text) return;
                try { await navigator.clipboard.writeText(text); alert('Materi berhasil disalin.'); }
                catch { alert('Tidak dapat menyalin materi. Silakan salin secara manual.'); }
            },
            async shareMarketingAsset(asset) {
                if (!asset) return;
                this.marketingShareAssetId = this.marketingShareAssetId === asset.id ? '' : asset.id;
            },
            async shareMarketingAssetTo(platform, asset) {
                if (!asset) return;
                const referralLink = String(asset.referralLink || '').trim();
                let message = String(asset.content || '').trim();
                if (!message) message = [asset.title, asset.description].filter(Boolean).join('\n\n');
                if (referralLink && !message.includes(referralLink)) {
                    message = (message ? message + '\n\n' : '') + 'Lihat selengkapnya di sini: ' + referralLink;
                }
                const encodedMessage = encodeURIComponent(message);
                const encodedLink = encodeURIComponent(referralLink || window.location.origin);
                if (platform === 'facebook') {
                    const destination = 'https://www.facebook.com/sharer/sharer.php?u=' + encodedLink + '&quote=' + encodeURIComponent(message);
                    window.open(destination, '_blank', 'noopener,noreferrer');
                    try {
                        await navigator.clipboard.writeText(message);
                        alert('Teks promosi sudah disalin. Jika belum muncul di Facebook, tempelkan teks tersebut pada kolom posting.');
                    } catch {
                        window.prompt('Salin teks promosi untuk ditempel di Facebook:', message);
                    }
                    return;
                }
                const destinations = {
                    whatsapp: 'https://wa.me/?text=' + encodedMessage,
                    telegram: 'https://t.me/share/url?url=' + encodedLink + '&text=' + encodedMessage,
                    x: 'https://twitter.com/intent/tweet?text=' + encodedMessage,
                    instagram: 'https://www.instagram.com/',
                    tiktok: 'https://www.tiktok.com/upload',
                    youtube: 'https://studio.youtube.com/'
                };
                const destination = destinations[platform];
                if (!destination) return;
            
                // Buka tab saat klik masih berlangsung agar tidak dianggap pop-up otomatis.
                window.open(destination, '_blank', 'noopener,noreferrer');
            
                if (['instagram', 'tiktok', 'youtube'].includes(platform)) {
                    try {
                        await navigator.clipboard.writeText(message);
                        alert('Caption dan link referral sudah disalin. Silakan unggah file promosi yang diunduh dari Marketing Kit pada platform yang terbuka.');
                    } catch {
                        window.prompt('Salin caption dan link referral berikut, lalu unggah file promosi:', message);
                    }
                }
            },
            
            
        };
    };
})(window);
