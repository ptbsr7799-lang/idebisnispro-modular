(function (window) {
    "use strict";

    const SAFE_FALLBACK_MODULE_IDS = ["public-site", "authentication", "database", "core-platform", "admin-console"];

    const runtime = {
        enabledModuleIds: new Set(SAFE_FALLBACK_MODULE_IDS),
        loading: null,
        viewModules: {
            home: "public-site",
            dashboard: "member-dashboard",
            library: "member-library",
            marketing: "marketing-kit",
            tools: "business-tools",
            "tools-bisnis": "business-tools",
            "ai-ide-generator": "ai-ide-generator",
            ebook: "ebook",
            pdfviewer: "ebook-reader",
            artikel: "content-publishing",
            "artikel-detail": "content-publishing",
            berita: "news-publishing",
            "berita-detail": "news-publishing",
            forum: "community-forum",
            agen: "agent-referral"
        },

        async load() {
            if (this.loading) return this.loading;
            this.loading = fetch("/api/public/project-modules", {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
                headers: { Accept: "application/json" }
            })
                .then(async (response) => {
                    const result = await response.json();
                    if (!response.ok || !result.success || !Array.isArray(result.enabledModuleIds)) {
                        throw new Error(result.message || "Konfigurasi modul tidak valid.");
                    }
                    this.enabledModuleIds = new Set(result.enabledModuleIds);
                    return this.enabledModuleIds;
                })
                .catch((error) => {
                    // Fail-closed: tampilkan hanya fondasi platform jika status modul tidak dapat diverifikasi.
                    console.warn("Konfigurasi modul tidak dapat dimuat; UI menyembunyikan modul fitur.", error);
                    this.enabledModuleIds = new Set(SAFE_FALLBACK_MODULE_IDS);
                    return this.enabledModuleIds;
                });
            return this.loading;
        },

        isEnabled(moduleId) {
            if (typeof moduleId !== "string" || !moduleId.trim()) return false;
            return this.enabledModuleIds.has(moduleId);
        }
    };

    window.IdeBisnisProModuleRuntime = runtime;
})(window);
