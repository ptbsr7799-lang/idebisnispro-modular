(function (window) {
    "use strict";

    const runtime = {
        enabledModuleIds: null,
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
            artikel: "content-publishing",
            berita: "news-publishing",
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
                    // Fail-open sementara: API guard tetap menjadi pengaman final.
                    console.warn("Konfigurasi modul tidak dapat dimuat; UI memakai default aktif.", error);
                    this.enabledModuleIds = null;
                    return null;
                });
            return this.loading;
        },

        isEnabled(moduleId) {
            if (!moduleId || !this.enabledModuleIds) return true;
            return this.enabledModuleIds.has(moduleId);
        }
    };

    window.IdeBisnisProModuleRuntime = runtime;
})(window);
