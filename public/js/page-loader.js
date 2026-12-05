
(function () {
    if (window.__idebisnisproPageLoaderStarted) return;

    window.__idebisnisproPageLoaderStarted = true;

    async function loadTemplatePages() {
        const containers = document.querySelectorAll("[data-page]");

        console.log("[Page Loader] Jumlah halaman:", containers.length);

        for (const container of containers) {
            if (container.dataset.pageLoaded === "true") continue;

            const pageUrl = container.getAttribute("data-page");

            try {
                const response = await fetch(pageUrl, {
                    cache: "no-cache"
                });

                if (!response.ok) {
                    throw new Error("HTTP " + response.status);
                }

                const html = await response.text();

                if (!html.trim()) {
                    throw new Error("File HTML kosong: " + pageUrl);
                }

                // Masukkan HTML dan inisialisasi Alpine.js
                if (window.Alpine && typeof window.Alpine.mutateDom === "function") {
                    window.Alpine.mutateDom(() => {
                        container.innerHTML = html;

                        if (typeof window.Alpine.initTree === "function") {
                            window.Alpine.initTree(container);
                        }
                    });
                } else {
                    container.innerHTML = html;
                }

                container.dataset.pageLoaded = "true";

                console.log("[Page Loader] Berhasil dimuat:", pageUrl);

            } catch (error) {
                console.error("[Page Loader] Gagal memuat:", pageUrl, error);

                container.innerHTML = `
                    <div class="p-6 text-center text-red-600">
                        Halaman gagal dimuat. Silakan refresh halaman.
                    </div>
                `;
            }
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", loadTemplatePages, {
            once: true
        });
    } else {
        loadTemplatePages();
    }
})();
