(function (window) {
    "use strict";

    const pdfViewerPrivateStore = {
        pdfDocument: null,
        pdfRenderTask: null,
        renderId: 0,
        pdfjsLib: null,
        textLayer: null,
        textLayerPage: 0,
        textContent: null,
        audioHighlightStyle: null
    };

    function getPdfViewerPrivateStore() {
        return pdfViewerPrivateStore;
    }

    function getRawPdfObject(value) {
        if (window.Alpine && typeof window.Alpine.raw === "function") {
            return window.Alpine.raw(value);
        }
        return value;
    }

    window.IdeBisnisProModules = window.IdeBisnisProModules || {};
    window.IdeBisnisProModules.ebookReader = function createEbookReaderModule() {
        return {
            currentPdfTitle: '',
            currentPdfUrl: '',
            isHtmlEbook: false,
            pdfLoading: false,
            pdfError: '',
            pdfPageNumber: 1,
            pdfTotalPages: 0,
            pdfScale: 1,
            pdfRendering: false,
            currentEbookId: '',
            readingProgress: null,
            readingProgressLabel: '',
            audioPreparing: false,
            audioPlaying: false,
            audioPaused: false,
            audioSpeed: 1,
            audioStatus: '',
            audioChunks: [],
            audioChunkIndex: 0,
            audioNextTimer: null,
            audioStopped: false,
            audioCurrentText: "",
            audioCharOffset: 0,
            audioRewindAnchorChunkIndex: null,
            audioRewindDepth: 0,
            // ================= EBOOK VIEWER =================
            
            async openPdfViewer(book) {
                const runtime = window.IdeBisnisProModuleRuntime;
                if (!runtime || !runtime.isEnabled("ebook-reader")) {
                    this.pdfError = "Modul pembaca ebook sedang dinonaktifkan.";
                    return;
                }
                if (!book || !book.id) {
                    this.pdfError = "Data ebook tidak valid.";
                    return;
                }
            
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
            
                // Hentikan render sebelumnya.
                if (privateState.pdfRenderTask) {
                    try {
                        privateState.pdfRenderTask.cancel();
                    } catch {}
            
                    privateState.pdfRenderTask = null;
                }
            
                // Hancurkan dokumen sebelumnya.
                if (privateState.pdfDocument) {
                    try {
                        await getRawPdfObject(
            			privateState.pdfDocument
            			).destroy();
                    } catch {}
            
                    privateState.pdfDocument = null;
                }
            
                this.stopTextAudio();
                this.audioChunks = []; this.audioChunkIndex = 0; this.audioCharOffset = 0; this.audioStopped = false; this.audioRewindAnchorChunkIndex = null; this.audioRewindDepth = 0;
                this.currentEbookId = book.id;
                this.readingProgress = null;
                this.readingProgressLabel = '';
                this.currentPdfTitle = book.title || "Ebook";
                this.currentPdfUrl = "";
            
                document.getElementById("ibp-html-audio-rewind-button")?.remove();
                this.isHtmlEbook = Boolean(
                    book.htmlUrl && book.htmlUrl.trim()
                );
            
                this.pdfPageNumber = 1;
                this.pdfTotalPages = 0;
                this.pdfScale = 1;
                this.pdfRendering = false;
                this.pdfError = "";
                this.pdfLoading = true;
            
                this.currentView = "pdfviewer";
                // Tombol mundur bacaan hanya dipasang pada HTML Viewer.
                if (this.isHtmlEbook) this.$nextTick(() => this.installHtmlAudioRewindButton());
            
                const ebookId = encodeURIComponent(book.id);
                try {
                    const progressResponse = await fetch(`/api/member/library/${ebookId}/progress`, {
                        credentials: "same-origin", cache: "no-store"
                    });
                    const progressResult = await progressResponse.json();
                    if (progressResponse.ok && progressResult.success) {
                        this.readingProgress = progressResult.data || null;
                    }
                } catch (progressError) {
                    console.warn("Riwayat baca belum dapat dimuat:", progressError);
                }
            
                if (this.isHtmlEbook) {
                    this.currentPdfUrl =
                        `/api/member/library/${ebookId}/html`;
            
                    return;
                }
            
                this.currentPdfUrl =
                    `/api/member/library/${ebookId}/pdf`;
            
                await this.$nextTick();
            
                await this.loadPdfDocument();
            },
            
            
            
            
            async loadPdfDocument() {
            	 const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
            	
                try {
                    this.pdfLoading = true;
                    this.pdfError = "";
            
                    // Ambil PDF melalui API privat.
                    const response = await fetch(this.currentPdfUrl, {
                        method: "GET",
                        credentials: "same-origin",
                        cache: "no-store"
                    });
            
                    if (!response.ok) {
                        let message = "PDF gagal dimuat.";
            
                        try {
                            const result = await response.json();
                            message = result.message || message;
                        } catch {}
            
                        throw new Error(message);
                    }
            
                    const contentType =
                response.headers.get("content-type") || "(kosong)";
            
            if (!contentType.toLowerCase().includes("application/pdf")) {
                const responsePreview = await response.clone()
                    .text()
                    .catch(() => "(respons tidak dapat dibaca)");
            
                throw new Error(
                    "Respons API bukan PDF. " +
                    "HTTP: " + response.status +
                    " | Content-Type: " + contentType +
                    " | Isi respons: " + responsePreview.substring(0, 200)
                );
            }
            
                    const arrayBuffer = await response.arrayBuffer();
            
                    // Muat PDF.js lokal.
                    const pdfjsLib = await import(
                        "/vendor/pdfjs/pdf.min.mjs"
                    );
                    privateState.pdfjsLib = pdfjsLib;
            
                    pdfjsLib.GlobalWorkerOptions.workerSrc =
                        "/vendor/pdfjs/pdf.worker.min.mjs";
            
                    const loadingTask = pdfjsLib.getDocument({
                        data: new Uint8Array(arrayBuffer)
                    });
            
                    privateState.pdfDocument = getRawPdfObject(
                await loadingTask.promise
            );
            
            this.pdfTotalPages = privateState.pdfDocument.numPages;
            const savedPage = Number(this.readingProgress?.pageNumber || 1);
            this.pdfPageNumber = Math.min(this.pdfTotalPages, Math.max(1, savedPage));
            if (this.readingProgress?.contentType === "PDF" && savedPage > 1) {
                this.readingProgressLabel = `Melanjutkan dari halaman ${this.pdfPageNumber}`;
            }
            
            await this.$nextTick();
            
            // Sesuaikan ukuran awal dengan lebar layar.
            const page = await privateState.pdfDocument.getPage(this.pdfPageNumber);
            		
                    const baseViewport = page.getViewport({ scale: 1 });
            
                    const container = this.$refs.pdfContainer;
                    const availableWidth = container
                        ? container.clientWidth - 24
                        : window.innerWidth - 24;
            
                    this.pdfScale = Math.min(
                        1.5,
                        Math.max(0.4, availableWidth / baseViewport.width)
                    );
            
                    this.pdfLoading = false;
            
                    await this.renderPdfPage();
            
                } catch (error) {
                    console.error("PDF.js error:", error);
            
                    this.pdfLoading = false;
                    this.pdfError =
                        error instanceof Error
                            ? error.message
                            : "Ebook PDF gagal dibuka.";
                }
            },
            
            
            async renderPdfPage() {
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
            
                if (!privateState.pdfDocument) {
                    return;
                }
            
                // Setiap permintaan render memiliki nomor unik.
                const renderId = (privateState.renderId || 0) + 1;
                privateState.renderId = renderId;
            
                // Batalkan render sebelumnya jika masih berjalan.
                const previousTask = privateState.pdfRenderTask;
            
                if (previousTask) {
                    try {
                        getRawPdfObject(previousTask).cancel();
                    } catch {}
            
                    try {
                        await previousTask.promise;
                    } catch {}
                }
            
                // Abaikan render lama jika sudah ada permintaan baru.
                if (renderId !== privateState.renderId) {
                    return;
                }
            
                this.pdfRendering = true;
                this.pdfError = "";
            
                try {
                    const canvas = this.$refs.pdfCanvas;
            
                    if (!canvas) {
                        throw new Error("Area pembaca PDF tidak ditemukan.");
                    }
            
                    const pdfDocument = getRawPdfObject(
                        privateState.pdfDocument
                    );
            
                    const page = await pdfDocument.getPage(
                        this.pdfPageNumber
                    );
            
                    // Pastikan permintaan ini masih yang terbaru.
                    if (renderId !== privateState.renderId) {
                        return;
                    }
            
                    const outputScale = Math.min(
                        window.devicePixelRatio || 1,
                        2
                    );
            
                    const viewport = page.getViewport({
                        scale: this.pdfScale
                    });
            
                    const renderViewport = page.getViewport({
                        scale: this.pdfScale * outputScale
                    });
            
                    const context = canvas.getContext("2d");
            
                    if (!context) {
                        throw new Error("Canvas PDF tidak tersedia.");
                    }
            
                    canvas.width = Math.ceil(renderViewport.width);
                    canvas.height = Math.ceil(renderViewport.height);
            
                    canvas.style.width = `${viewport.width}px`;
                    canvas.style.height = `${viewport.height}px`;
            
                    const task = page.render({
                        canvasContext: context,
                        viewport: renderViewport
                    });
            
                    privateState.pdfRenderTask = task;
            
                    await task.promise;
            
                    // Lapisan teks transparan PDF.js untuk sorotan dan posisi bacaan audio.
                    const textLayerContainer = this.$refs.pdfTextLayer;
                    if (textLayerContainer && privateState.pdfjsLib?.TextLayer) {
                        textLayerContainer.replaceChildren();
                        textLayerContainer.style.width = `${viewport.width}px`;
                        textLayerContainer.style.height = `${viewport.height}px`;
                        textLayerContainer.style.setProperty("--scale-factor", String(viewport.scale));
                        const textContent = await page.getTextContent();
                        const textLayer = new privateState.pdfjsLib.TextLayer({
                            textContentSource: textContent,
                            container: textLayerContainer,
                            viewport
                        });
                        await textLayer.render();
                        privateState.textLayer = textLayer;
                        privateState.textLayerPage = this.pdfPageNumber;
                        privateState.textContent = textContent;
                    }
            
                } catch (error) {
                    if (
                        error?.name !== "RenderingCancelledException" &&
                        renderId === privateState.renderId
                    ) {
                        console.error("PDF render error:", error);
                        this.pdfError = "Halaman PDF gagal ditampilkan.";
                    }
                } finally {
                    // Jangan biarkan render lama mengubah status render baru.
                    if (renderId === privateState.renderId) {
                        privateState.pdfRenderTask = null;
                        this.pdfRendering = false;
                    }
                }
            },
            
            async previousPdfPage() {
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
            
                if (
                    !privateState.pdfDocument ||
                    this.pdfPageNumber <= 1
                ) {
                    return;
                }
            
                this.pdfPageNumber--;
            
                await this.renderPdfPage();
                this.queueReadingProgressSave();
            },
            
            async nextPdfPage() {
                const privateState = getPdfViewerPrivateStore(); // getPdfViewerPrivateStore(this);
            
                if (!privateState.pdfDocument) {
                    console.error("PDF DOCUMENT TIDAK DITEMUKAN");
                    return;
                }
            
                if (this.pdfPageNumber >= this.pdfTotalPages) {
                    console.error("SUDAH HALAMAN TERAKHIR");
                    return;
                }
            
                this.pdfPageNumber++;
            
                console.log("Halaman setelah klik:", this.pdfPageNumber);
            
                await this.renderPdfPage();
                this.queueReadingProgressSave();
            },
            
            async zoomInPdf() {
            	
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
            
                if (!privateState.pdfDocument) {
                    return;
                }
            
                this.pdfScale = Math.min(
                    2.5,
                    this.pdfScale + 0.15
                );
            
                await this.renderPdfPage();
            },
            
            async zoomOutPdf() {
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
            
                if (!privateState.pdfDocument) {
                    return;
                }
            
                this.pdfScale = Math.max(
                    0.4,
                    this.pdfScale - 0.15
                );
            
                await this.renderPdfPage();
            },
            
            
            async saveReadingProgress() {
                if (!this.currentEbookId) return;
                const payload = this.isHtmlEbook
                    ? { contentType: "HTML", pageNumber: 1, scrollPercent: this.getHtmlScrollPercent() }
                    : { contentType: "PDF", pageNumber: Math.max(1, this.pdfPageNumber), scrollPercent: 0 };
                try {
                    const response = await fetch(`/api/member/library/${encodeURIComponent(this.currentEbookId)}/progress`, {
                        method: "POST", credentials: "same-origin", cache: "no-store",
                        headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
                    });
                    if (!response.ok) throw new Error("HTTP " + response.status);
                    this.readingProgress = payload;
                } catch (error) {
                    console.warn("Gagal menyimpan posisi baca:", error);
                }
            },
            
            queueReadingProgressSave() {
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
                if (privateState.progressSaveTimer) clearTimeout(privateState.progressSaveTimer);
                privateState.progressSaveTimer = setTimeout(() => {
                    privateState.progressSaveTimer = null;
                    this.saveReadingProgress();
                }, 900);
            },
            
            getHtmlScrollPercent() {
                try {
                    const frame = this.$refs.htmlEbookFrame;
                    const doc = frame?.contentDocument;
                    const el = doc?.scrollingElement || doc?.documentElement || doc?.body;
                    if (!el) return 0;
                    const max = Math.max(1, el.scrollHeight - (frame.contentWindow?.innerHeight || el.clientHeight));
                    return Math.min(1, Math.max(0, el.scrollTop / max));
                } catch { return 0; }
            },
            
            getHtmlAudioStartBlockIndex(blocks, doc) {
                if (!Array.isArray(blocks) || !blocks.length || !doc) return 0;
                try {
                    const win = doc.defaultView;
                    const scrollTop = Number(win?.scrollY ?? doc.scrollingElement?.scrollTop ?? doc.documentElement?.scrollTop ?? 0);
                    const viewportHeight = Number(win?.innerHeight || doc.documentElement?.clientHeight || 0);
                    if (!Number.isFinite(scrollTop) || scrollTop <= 1) return 0;
            
                    // Mulai dari blok pertama yang masih berada di bawah/di dalam viewport
                    // saat tombol audio ditekan. Ini mengikuti posisi history yang dipulihkan.
                    let firstVisibleIndex = -1;
                    let firstAfterViewportIndex = -1;
                    for (let index = 0; index < blocks.length; index++) {
                        const element = blocks[index]?.element;
                        if (!element || !doc.body.contains(element)) continue;
                        const rect = element.getBoundingClientRect();
                        if (rect.bottom > 8 && firstVisibleIndex < 0) firstVisibleIndex = index;
                        if (viewportHeight > 0 && rect.top >= viewportHeight && firstAfterViewportIndex < 0) {
                            firstAfterViewportIndex = index;
                        }
                    }
                    if (firstVisibleIndex >= 0) return firstVisibleIndex;
                    if (firstAfterViewportIndex >= 0) return firstAfterViewportIndex;
                    // Jika posisi scroll berada sesudah seluruh blok (mis. halaman paling bawah),
                    // jangan kembali ke awal; mulai dari blok terakhir yang tersedia.
                    return blocks.length - 1;
                } catch (error) {
                    console.warn("Tidak dapat menentukan posisi awal audio HTML:", error);
                    return 0;
                }
            },
            
            onHtmlViewerLoad(frame) {
                this.pdfLoading = false;
                this.pdfError = '';
                try {
                    const doc = frame.contentDocument;
                    const win = frame.contentWindow;
                    if (!doc || !win) return;
                    const oldHandler = getPdfViewerPrivateStore().htmlScrollHandler; //getPdfViewerPrivateStore(this).htmlScrollHandler;
                    if (oldHandler) win.removeEventListener("scroll", oldHandler);
                    const saved = this.readingProgress;
                    if (saved?.contentType === "HTML" && Number(saved.scrollPercent) > 0) {
                        const percent = Math.min(1, Math.max(0, Number(saved.scrollPercent)));
                        requestAnimationFrame(() => {
                            const el = doc.scrollingElement || doc.documentElement || doc.body;
                            const max = Math.max(0, el.scrollHeight - win.innerHeight);
                            win.scrollTo(0, max * percent);
                        });
                        this.readingProgressLabel = "Melanjutkan dari posisi terakhir";
                    }
                    const handler = () => this.queueReadingProgressSave();
                    getPdfViewerPrivateStore().htmlScrollHandler = handler; //getPdfViewerPrivateStore(this).htmlScrollHandler = handler;
                    win.addEventListener("scroll", handler, { passive: true });
            
                    // Mengurangi penyalinan langsung dari area isi ebook HTML.
                    // Kontrol form dan elemen editable tetap dapat digunakan.
                    if (!doc.getElementById("ibp-html-copy-protection-style")) {
                        const protectionStyle = doc.createElement("style");
                        protectionStyle.id = "ibp-html-copy-protection-style";
                        protectionStyle.textContent = `
                            body, body * {
                                -webkit-user-select: none !important;
                                user-select: none !important;
                                -webkit-touch-callout: none !important;
                            }
                            input, textarea, select, [contenteditable="true"],
                            [contenteditable="true"] * {
                                -webkit-user-select: text !important;
                                user-select: text !important;
                                -webkit-touch-callout: default !important;
                            }
                        `;
                        (doc.head || doc.documentElement).appendChild(protectionStyle);
                    }
                    const isEditableTarget = (target) => !!target?.closest?.(
                        'input, textarea, select, [contenteditable="true"]'
                    );
                    const blockCopyAction = (event) => {
                        if (!isEditableTarget(event.target)) event.preventDefault();
                    };
                    const blockCopyShortcut = (event) => {
                        if (isEditableTarget(event.target)) return;
                        const key = String(event.key || "").toLowerCase();
                        if ((event.ctrlKey || event.metaKey) && ["a", "c", "x"].includes(key)) {
                            event.preventDefault();
                            event.stopPropagation();
                        }
                    };
                    const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
                    if (privateState.htmlCopyProtectionHandlers) {
                        const old = privateState.htmlCopyProtectionHandlers;
                        ["copy", "cut", "contextmenu", "selectstart", "dragstart"].forEach((name) => {
                            doc.removeEventListener(name, old.block);
                        });
                        doc.removeEventListener("keydown", old.keydown, true);
                    }
                    ["copy", "cut", "contextmenu", "selectstart", "dragstart"].forEach((name) => {
                        doc.addEventListener(name, blockCopyAction);
                    });
                    doc.addEventListener("keydown", blockCopyShortcut, true);
                    privateState.htmlCopyProtectionHandlers = { block: blockCopyAction, keydown: blockCopyShortcut };
                } catch (error) {
                    console.warn("Tidak dapat memulihkan posisi HTML:", error);
                }
            },
            
            extractHtmlAudioBlocks(doc) {
                if (!doc?.body) return [];
                const blocks = [];
                // Footer halaman / footer dokumen tidak ikut antrean audio.
                // Beberapa ebook memakai <div class="footer"> alih-alih tag <footer>.
                const ignored = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "CANVAS", "NAV", "FOOTER"]);
                const semanticBlocks = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "LI", "BLOCKQUOTE", "PRE", "FIGCAPTION", "DT", "DD", "ADDRESS"]);
                const isFooterElement = (element) => {
                    if (!element) return false;
                    if (element.tagName === "FOOTER" || String(element.getAttribute?.("role") || "").toLowerCase() === "contentinfo") return true;
                    const marker = `${element.id || ""} ${typeof element.className === "string" ? element.className : ""}`.toLowerCase();
                    return /(^|[\s_-])(page[-_ ]?)?footer([\s_-]|$)/.test(marker) || /(^|[\s_-])footer[-_ ]?(content|area|section|wrapper)([\s_-]|$)/.test(marker);
                };
                const cleanText = (value) => String(value || "").replace(/[\u00a0\u200b\ufeff]/g, " ").replace(/[\t\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
                const push = (value, type = "paragraph", element = null, extra = {}) => {
                    const text = cleanText(value);
                    // Jangan menghapus blok yang teksnya kebetulan sama. Dua bagian berbeda
                    // bisa memuat istilah/kalimat identik dan tetap harus dibaca berurutan.
                    if (text) blocks.push({ text, type, contentType: "HTML", element, blockIndex: blocks.length, ...extra });
                };
                const walk = (element) => {
                    if (!element || ignored.has(element.tagName) || isFooterElement(element)) return;
                    const tag = element.tagName;
                    if (tag === "TABLE") {
                        // Baca tabel per baris dari kiri ke kanan, lalu lanjut ke baris berikutnya.
                        // Setiap sel tetap menjadi blok tersendiri agar highlight mengikuti sel
                        // yang sedang dibacakan. Tidak menambahkan narasi seperti "kolom berikutnya".
                        const rows = Array.from(element.rows || []);
                        const rowCells = rows.map((row) => Array.from(row.cells || []));
                        const headerCells = rowCells[0] || [];
                        rowCells.forEach((cells) => {
                            cells.forEach((cell, columnIndex) => {
                                if (!cell) return;
                                const columnHeader = cleanText(headerCells[columnIndex]?.innerText || headerCells[columnIndex]?.textContent || "");
                                const isRupiahColumn = /(?:\bRp\b|\bIDR\b|rupiah)/i.test(columnHeader);
                                const cellText = cleanText(cell.innerText || cell.textContent);
                                if (cellText) push(cellText, "table", cell, { isRupiahColumn });
                            });
                        });
                        return;
                    }
                    if (tag === "HEADER" || tag === "FOOTER") {
                        // Header/footer yang merupakan bagian isi dokumen tetap dibaca.
                        const text = cleanText(element.innerText || element.textContent);
                        if (text) push(text, tag.toLowerCase(), element);
                        return;
                    }
                    if (semanticBlocks.has(tag)) {
                        push(element.innerText || element.textContent, /^H[1-6]$/.test(tag) ? "heading" : tag === "LI" ? "list" : "paragraph", element);
                        return;
                    }
                    const directTextNodes = Array.from(element.childNodes || []).filter((node) => node.nodeType === 3);
                    const directText = directTextNodes.map((node) => node.nodeValue || "").join(" ");
                    if (cleanText(directText)) push(directText, "paragraph", element);
                    const children = Array.from(element.children || []);
                    if (!children.length && !cleanText(directText)) push(element.innerText || element.textContent, "paragraph", element);
                    else children.forEach(walk);
                };
                walk(doc.body);
                return blocks;
            },
            
            extractPdfAudioBlocks(pdfPage, pageNumber = 1) {
                const items = (pdfPage?.items || []).filter((item) => typeof item.str === "string" && item.str.trim());
                if (!items.length) return [];
                const lines = [];
                let current = null;
                for (const item of items) {
                    const transform = item.transform || [];
                    const x = Number(transform[4]) || 0;
                    const y = Number(transform[5]) || 0;
                    const text = String(item.str || "").replace(/\s+/g, " ").trim();
                    if (!text) continue;
                    if (!current || Math.abs(y - current.y) > 2.5) {
                        if (current?.text.trim()) lines.push(current.text.trim());
                        current = { y, lastX: x, text };
                    } else {
                        const gap = x - current.lastX;
                        current.text += (gap > 28 ? ", " : " ") + text;
                        current.lastX = x;
                    }
                    if (item.hasEOL && current?.text.trim()) { lines.push(current.text.trim()); current = null; }
                }
                if (current?.text.trim()) lines.push(current.text.trim());
                return lines.map((text) => ({ text, type: "pdf-line", contentType: "PDF", pageNumber }));
            },
            
            detectAudioWordLanguage(word) {
                const normalized = String(word || "").toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");
                if (!normalized) return null;
                // Istilah Inggris yang sering muncul dalam materi bisnis berbahasa Indonesia.
                const englishTerms = new Set([
                    "framework", "autopilot", "level", "multi-unit", "multiunit", "unit", "business",
                    "management", "manager", "managerial", "leadership", "strategy", "strategic",
                    "marketing", "branding", "brand", "market", "customer", "customers", "sales",
                    "profit", "revenue", "income", "cashflow", "cashflow", "cash", "flow", "growth",
                    "scale", "scaling", "startup", "startups", "founder", "founders", "founding",
                    "team", "teams", "system", "systems", "process", "processes", "operation",
                    "operations", "operational", "standard", "standardization", "performance", "target",
                    "targets", "planning", "plan", "model", "models", "concept", "concepts", "mindset",
                    "workflow", "workflows", "online", "offline", "digital", "platform", "platforms",
                    "content", "training", "coaching", "mentor", "mentoring", "profile", "dashboard",
                    "software", "hardware", "website", "webinar", "ecommerce", "e-commerce", "franchise",
                    "franchising", "holding", "investment", "investor", "investors", "partner", "partnership",
                    "partnerships", "performance", "review", "feedback", "upgrade", "premium", "ultimate",
                    "advance", "basic", "core", "teamwork", "leader", "leaders", "leadership", "multi"
                ]);
                const indonesianTerms = new Set([
                    "manajerial", "manajemen", "pengelolaan", "kepemimpinan", "perusahaan", "pengusaha",
                    "wirausaha", "kewirausahaan", "strategi", "pemasaran", "penjualan", "pelanggan",
                    "keuntungan", "pendapatan", "pertumbuhan", "pengembangan", "operasional", "organisasi",
                    "anggota", "jaringan", "kemitraan", "kemampuan", "keuangan", "modal", "usaha", "bisnis",
                    "sistem", "proses", "standar", "kinerja", "sasaran", "rencana", "konsep", "pelatihan",
                    "pendampingan", "pembelajaran", "digitalisasi", "berkelanjutan", "multiunit"
                ]);
                if (englishTerms.has(normalized)) return "en-US";
                if (indonesianTerms.has(normalized)) return "id-ID";
                // Petunjuk morfologi untuk kata Inggris umum; kata Indonesia yang dikenal
                // di atas selalu diprioritaskan agar tidak salah dialihkan.
                if (/(tion|sion|ment|ness|ship|able|ible|ical|ively|ously|ating|ated|izer|izing|ology|graphy)$/.test(normalized)) return "en-US";
                return "id-ID";
            },
            
            splitAudioLanguageRuns(text) {
                // Semua teks menggunakan suara Indonesia. Istilah Inggris tetap dibaca
                // sebagai kata dengan aksen Indonesia, bukan berpindah ke voice en-US.
                const value = String(text || "");
                return value.trim() ? [{ text: value, lang: "id-ID" }] : [];
            },
            
            indonesianNumberWords(value) {
                const n = Math.floor(Number(value));
                if (!Number.isFinite(n) || n < 0) return String(value);
                if (n === 0) return "nol";
                const small = ["", "satu", "dua", "tiga", "empat", "lima", "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"];
                const spell = (num) => {
                    if (num < 12) return small[num];
                    if (num < 20) return spell(num - 10) + " belas";
                    if (num < 100) return spell(Math.floor(num / 10)) + " puluh" + (num % 10 ? " " + spell(num % 10) : "");
                    if (num < 200) return "seratus" + (num > 100 ? " " + spell(num - 100) : "");
                    if (num < 1000) return spell(Math.floor(num / 100)) + " ratus" + (num % 100 ? " " + spell(num % 100) : "");
                    if (num < 2000) return "seribu" + (num > 1000 ? " " + spell(num - 1000) : "");
                    if (num < 1000000) return spell(Math.floor(num / 1000)) + " ribu" + (num % 1000 ? " " + spell(num % 1000) : "");
                    if (num < 1000000000) return spell(Math.floor(num / 1000000)) + " juta" + (num % 1000000 ? " " + spell(num % 1000000) : "");
                    if (num < 1000000000000) return spell(Math.floor(num / 1000000000)) + " miliar" + (num % 1000000000 ? " " + spell(num % 1000000000) : "");
                    return spell(Math.floor(num / 1000000000000)) + " triliun" + (num % 1000000000000 ? " " + spell(num % 1000000000000) : "");
                };
                return spell(n);
            },
            
            normalizeRupiahForSpeech(text) {
                const parseAmount = (raw) => {
                    let value = String(raw || "").replace(/\s/g, "").replace(/,-$/, "");
                    if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(value)) value = value.replace(/\./g, "").replace(/,.*$/, "");
                    else if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(value)) value = value.replace(/,/g, "").replace(/\..*$/, "");
                    else value = value.replace(/[.,]/g, "");
                    const amount = Number(value);
                    return Number.isFinite(amount) ? amount : null;
                };
                const words = (raw) => {
                    const amount = parseAmount(raw);
                    return amount === null ? raw : this.indonesianNumberWords(amount);
                };
                let value = String(text || "").replace(/[\u00a0\u202f]/g, " ");
                // Rentang nominal: Rp20.000-Rp35.000 maupun Rp20.000-35.000.
                value = value.replace(/(^|[^A-Za-z0-9])(?:Rp\.?|IDR)\s*([0-9]+(?:[.,][0-9]{3})*(?:,-)?)\s*(?:-|â€“|â€”|sampai)\s*(?:(?:Rp\.?|IDR)\s*)?([0-9]+(?:[.,][0-9]{3})*(?:,-)?)/gi,
                    (_match, prefix, first, second) => `${prefix}${words(first)} rupiah sampai ${words(second)} rupiah`);
                // Nominal tunggal dengan simbol/kode mata uang.
                value = value.replace(/(^|[^A-Za-z0-9])(?:Rp\.?|IDR)\s*([0-9]+(?:[.,][0-9]{3})*(?:,-)?)/gi,
                    (_match, prefix, amount) => `${prefix}${words(amount)} rupiah`);
                value = value.replace(/\b([0-9]+(?:[.,][0-9]{3})*(?:,-)?)\s*rupiah\b/gi,
                    (_match, amount) => `${words(amount)} rupiah`);
                return value;
            },
            
            toIndonesianSpeechText(text, isRupiahColumn = false) {
                // Kolom berjudul Rp/IDR dapat berisi angka tanpa awalan mata uang.
                // Tambahkan konteks hanya untuk audio; teks dan highlight asli tidak berubah.
                let source = String(text || "");
                if (isRupiahColumn && /^\s*[0-9]+(?:[.,][0-9]{3})*(?:,-)?\s*$/.test(source)) source = `Rp ${source.trim()}`;
                return this.normalizeRupiahForSpeech(source).replace(/\b[A-Z][A-Z0-9-]{2,}\b/g, (word) => word.toLowerCase());
            },
            
            makeAudioChunks(blocks) {
                const sourceBlocks = Array.isArray(blocks) ? blocks : [blocks];
                const chunks = [];
                const finishBlock = (block, sourceIndex) => {
                    const meta = typeof block === "object" && block !== null ? block : { text: block };
                    const blockText = String(meta.text || "").replace(/[\u00a0\u200b\ufeff]/g, " ").replace(/[\t\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
                    if (!blockText) return;
                    let text = blockText;
                    if (!/[.!?â€¦;:]$/.test(text)) text += ".";
                    // Lindungi titik pemisah ribuan (contoh 6.000.000) agar tidak dianggap akhir kalimat.
                    const protectedText = text.replace(/(?<=\d)\.(?=\d)/g, "\uE000");
                    const sentences = (protectedText.match(/[^.!?â€¦;:]+[.!?â€¦;:]*/g) || [protectedText])
                        .map((sentence) => sentence.replace(/\uE000/g, "."));
                    let part = ""; const sentenceParts = [];
                    for (const sentence of sentences) {
                        const next = (part + " " + sentence).trim();
                        if (part && next.length > 420) { sentenceParts.push(part.trim()); part = sentence.trim(); } else part = next;
                    }
                    if (part.trim()) sentenceParts.push(part.trim());
            
                    let sentenceSearchFrom = 0;
                    sentenceParts.forEach((sentence) => {
                        let sentenceStart = text.indexOf(sentence, sentenceSearchFrom);
                        if (sentenceStart < 0) sentenceStart = sentenceSearchFrom;
                        sentenceSearchFrom = sentenceStart + sentence.length;
                        const runs = this.splitAudioLanguageRuns(sentence);
                        let runSearchFrom = 0;
                        runs.forEach((run, index) => {
                            const spokenText = String(run.text || "").trim();
                            if (!spokenText) return;
                            let runOffset = sentence.indexOf(spokenText, runSearchFrom);
                            if (runOffset < 0) runOffset = runSearchFrom;
                            runSearchFrom = runOffset + spokenText.length;
                            const last = index === runs.length - 1;
                            const basePause = meta.type === "heading" ? 1050 : meta.type === "table" ? 650 : meta.type === "list" ? 520 : 430;
                            chunks.push({
                                text: spokenText,
                                speechText: this.toIndonesianSpeechText(spokenText, meta.isRupiahColumn === true),
                                lang: "id-ID",
                                pauseAfter: last ? basePause : 150,
                                pageNumber: meta.pageNumber || null,
                                contentType: meta.contentType || null,
                                blockType: meta.type || "paragraph",
                                // Referensi elemen + offset lokal menjaga highlight tetap di
                                // blok asal, bukan mencari kata yang sama dari awal dokumen.
                                htmlElement: meta.contentType === "HTML" ? meta.element || null : null,
                                htmlBlockIndex: meta.contentType === "HTML" ? (meta.blockIndex ?? sourceIndex) : null,
                                htmlBlockOffset: meta.contentType === "HTML" ? sentenceStart + runOffset : null
                            });
                        });
                    });
                };
                sourceBlocks.forEach((block, index) => finishBlock(block, index));
                return chunks;
            },
            async startTextToAudio() {
                if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
                    alert("Fitur audio belum didukung browser ini. Silakan gunakan Chrome atau Edge versi terbaru."); return;
                }
                // Jika antrean masih tersimpan setelah tombol Hentikan, lanjutkan dari bagian aktif.
                if (this.audioChunks.length && this.audioStopped) {
                    this.audioStopped = false; this.audioPlaying = true; this.audioPaused = false;
                    this.audioStatus = "Melanjutkan bacaan dari posisi terakhir...";
                    this.speakAudioChunk(); return;
                }
                if (this.audioPlaying || this.audioPreparing) return;
                this.audioPreparing = true; this.audioStatus = "Menyiapkan teks untuk dibacakan...";
                try {
                    let audioBlocks = [];
                    if (this.isHtmlEbook) {
                        const doc = this.$refs.htmlEbookFrame?.contentDocument;
                        audioBlocks = this.extractHtmlAudioBlocks(doc);
                        if (audioBlocks.length) {
                            const startBlockIndex = this.getHtmlAudioStartBlockIndex(audioBlocks, doc);
                            audioBlocks = audioBlocks.slice(startBlockIndex);
                        }
                    } else {
                        const state = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this); 
            			const pdf = state.pdfDocument;
                        if (!pdf) throw new Error("Dokumen PDF belum siap.");
                        for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
                            const page = await pdf.getPage(pageNo);
                            const content = await page.getTextContent();
                            const pageBlocks = this.extractPdfAudioBlocks(content, pageNo);
                            if (pageBlocks.length) audioBlocks.push(...pageBlocks);
                            this.audioStatus = `Mengenali susunan teks halaman ${pageNo} dari ${pdf.numPages}...`;
                        }
                    }
                    this.audioChunks = this.makeAudioChunks(audioBlocks);
                    if (!this.audioChunks.length) throw new Error("Teks ebook tidak dapat ditemukan untuk dibacakan.");
                    this.audioChunkIndex = 0; this.audioCharOffset = 0; this.audioStopped = false; this.audioPlaying = true; this.audioPaused = false;
                    this.audioStatus = `Audio dimulai Â· ${this.audioChunks.length} bagian`;
                    this.speakAudioChunk();
                } catch (error) { this.audioPlaying = false; this.audioStatus = error.message || "Audio gagal disiapkan."; }
                finally { this.audioPreparing = false; }
            },
            
            async highlightAudioChunk(chunk) {
                this.audioCurrentText = chunk?.text || "";
                if (chunk?.contentType === "HTML" || this.isHtmlEbook) {
                    try {
                        const frame = this.$refs.htmlEbookFrame;
                        const doc = frame?.contentDocument;
                        const win = frame?.contentWindow;
                        if (!doc || !win || !chunk?.text) return true;
            
                        // Hanya cari di elemen sumber blok audio yang sedang dibaca.
                        // Ini mencegah istilah berulang (mis. AUTOPILOT) melompat ke bagian awal.
                        const sourceElement = chunk.htmlElement && doc.body.contains(chunk.htmlElement)
                            ? chunk.htmlElement
                            : null;
                        if (!sourceElement) return true;
            
                        if (win.CSS?.highlights && win.Highlight) {
                            const old = doc.getElementById("ibp-audio-highlight-style");
                            if (!old) {
                                const style = doc.createElement("style");
                                style.id = "ibp-audio-highlight-style";
                                style.textContent = "::highlight(ibp-audio-current){background:rgba(250,204,21,.72);color:#111827;text-decoration:underline;text-decoration-color:#f59e0b;text-decoration-thickness:2px}";
                                doc.head.appendChild(style);
                            }
            
                            const normalize = (value) => String(value || "")
                                .replace(/[\u00a0\u200b\ufeff]/g, " ")
                                .replace(/[\t\r\n]+/g, " ")
                                .replace(/\s{2,}/g, " ")
                                .toLowerCase();
                            const needle = normalize(String(chunk.text).trim().replace(/[.!?â€¦;:,]+$/, "")).trim();
                            if (!needle) return true;
            
                            // Gabungkan teks node sambil menyimpan peta offset ke DOM asli,
                            // sehingga frasa yang terpecah oleh <strong>/<em> tetap bisa disorot.
                            const walker = doc.createTreeWalker(sourceElement, win.NodeFilter.SHOW_TEXT, {
                                acceptNode: (node) => node.parentElement?.closest("script,style,noscript,svg")
                                    ? win.NodeFilter.FILTER_REJECT : win.NodeFilter.FILTER_ACCEPT
                            });
                            let flat = "";
                            const map = [];
                            let textNode;
                            while ((textNode = walker.nextNode())) {
                                const value = textNode.nodeValue || "";
                                for (let i = 0; i < value.length; i++) {
                                    const char = /[\s\u00a0\u200b\ufeff]/.test(value[i]) ? " " : value[i].toLowerCase();
                                    if (char === " " && flat.endsWith(" ")) {
                                        const previous = map[map.length - 1];
                                        previous.endNode = textNode;
                                        previous.endOffset = i + 1;
                                        continue;
                                    }
                                    flat += char;
                                    map.push({ startNode: textNode, startOffset: i, endNode: textNode, endOffset: i + 1 });
                                }
                            }
                            flat = flat.trimEnd();
                            const startAt = Math.max(0, Number(chunk.htmlBlockOffset) || 0);
                            let at = flat.indexOf(needle, startAt);
                            // Offset sumber dapat bergeser sedikit karena whitespace HTML;
                            // fallback tetap dibatasi di elemen yang sama, bukan seluruh dokumen.
                            if (at < 0) at = flat.indexOf(needle);
                            if (at >= 0 && map[at] && map[at + needle.length - 1]) {
                                const first = map[at];
                                const last = map[at + needle.length - 1];
                                const range = doc.createRange();
                                range.setStart(first.startNode, first.startOffset);
                                range.setEnd(last.endNode, last.endOffset);
                                win.CSS.highlights.set("ibp-audio-current", new win.Highlight(range));
                                const target = range.startContainer.parentElement || sourceElement;
                                target.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
                            }
                        } else {
                            // Browser lama: setidaknya arahkan viewport ke blok aktif.
                            sourceElement.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
                        }
                    } catch (error) { console.debug("Sorotan HTML audio tidak tersedia:", error); }
                    return true;
                }
            
                if (!chunk?.pageNumber) return true;
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
                const targetPage = Number(chunk.pageNumber);
                // Token ini mencegah render halaman lama menyelesaikan navigasi setelah
                // audio sudah bergerak ke halaman/chunk berikutnya.
                const navigationToken = (privateState.audioPageNavigationToken || 0) + 1;
                privateState.audioPageNavigationToken = navigationToken;
            
                if (targetPage !== this.pdfPageNumber || privateState.textLayerPage !== targetPage) {
                    this.pdfPageNumber = targetPage;
                    await this.renderPdfPage();
                    if (privateState.audioPageNavigationToken !== navigationToken) return false;
                    if (this.pdfPageNumber !== targetPage || privateState.textLayerPage !== targetPage) return false;
                    const container = this.$refs.pdfContainer;
                    if (container) container.scrollTop = 0;
                }
            
                if (privateState.audioPageNavigationToken !== navigationToken || this.pdfPageNumber !== targetPage) return false;
                this.highlightPdfText(chunk, targetPage);
                return true;
            },
            
            highlightPdfText(chunk, expectedPage = this.pdfPageNumber) {
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
                const layer = this.$refs.pdfTextLayer;
                if (!layer || privateState.textLayerPage !== Number(expectedPage) || this.pdfPageNumber !== Number(expectedPage)) return false;
                layer.querySelectorAll(".ibp-audio-active").forEach((el) => el.classList.remove("ibp-audio-active"));
                const normalize = (value) => String(value || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "").trim();
                const needle = normalize(chunk?.text);
                if (!needle) return false;
                const spans = Array.from(layer.querySelectorAll("span"));
                const match = spans.find((span) => normalize(span.textContent) === needle)
                    || spans.find((span) => needle.length >= 5 && normalize(span.textContent).includes(needle));
                if (match) {
                    match.classList.add("ibp-audio-active");
                    match.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
                    return true;
                }
                // Jika PDF.js memecah satu istilah ke beberapa span, sorot span-span
                // yang membentuk kata/frasa secara berurutan, bukan mencocokkan substring
                // pendek yang bisa menunjuk ke lokasi yang salah.
                const words = String(chunk?.text || "").match(/[\p{L}\p{N}]+/gu) || [];
                if (words.length > 1) {
                    const wanted = words.map(normalize).filter(Boolean);
                    const values = spans.map((span) => normalize(span.textContent));
                    for (let i = 0; i <= values.length - wanted.length; i++) {
                        if (wanted.every((word, offset) => values[i + offset] === word)) {
                            const selected = spans.slice(i, i + wanted.length);
                            selected.forEach((span) => span.classList.add("ibp-audio-active"));
                            selected[0]?.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
                            return true;
                        }
                    }
                }
                return false;
            },
            
            async speakAudioChunk() {
                if (!this.audioPlaying || this.audioChunkIndex >= this.audioChunks.length) {
                    this.audioPlaying = false; this.audioPaused = false; this.audioStopped = false; this.audioStatus = "Selesai membaca ebook."; return;
                }
                const chunkIndexAtStart = this.audioChunkIndex;
                const chunk = this.audioChunks[chunkIndexAtStart];
                const pageReady = await this.highlightAudioChunk(chunk);
                // Jangan mulai mengucapkan chunk bila render/highlight sudah tertinggal
                // dari antrean audio atau pengguna telah menghentikan bacaan.
                if (!pageReady || !this.audioPlaying || this.audioChunkIndex !== chunkIndexAtStart) return;
                const speechText = String(chunk.speechText || chunk.text || "");
                const resumeOffset = Math.max(0, Math.min(speechText.length, Number(this.audioCharOffset) || 0));
                const utterance = new SpeechSynthesisUtterance(speechText.slice(resumeOffset)); utterance.lang = "id-ID";
                const voices = window.speechSynthesis.getVoices();
                const voice = voices.find((item) => item.lang?.toLowerCase() === utterance.lang.toLowerCase()) || voices.find((item) => item.lang?.toLowerCase().startsWith(utterance.lang.slice(0, 2).toLowerCase()));
                if (voice) utterance.voice = voice;
                utterance.rate = Math.min(1.5, Math.max(0.6, Number(this.audioSpeed) || 0.85));
                utterance.pitch = 1;
                this.audioStatus = `Membaca bagian ${this.audioChunkIndex + 1} dari ${this.audioChunks.length}`;
                utterance.onboundary = (event) => {
                    if (this.audioChunkIndex !== chunkIndexAtStart || !this.audioPlaying) return;
                    if (Number.isFinite(event.charIndex)) this.audioCharOffset = resumeOffset + event.charIndex;
                };
                utterance.onend = () => {
                    if (!this.audioPlaying || this.audioChunkIndex !== chunkIndexAtStart) return;
                    this.audioChunkIndex++; this.audioCharOffset = 0;
                    // Lepas titik acuan setelah bacaan kembali melewati posisi semula.
                    if (this.audioRewindAnchorChunkIndex !== null && this.audioChunkIndex > this.audioRewindAnchorChunkIndex) {
                        this.audioRewindAnchorChunkIndex = null;
                        this.audioRewindDepth = 0;
                    }
                    this.audioNextTimer = window.setTimeout(() => { this.audioNextTimer = null; if (this.audioPlaying) this.speakAudioChunk(); }, Number(chunk.pauseAfter) || 430);
                };
                utterance.onerror = (event) => { if (this.audioChunkIndex === chunkIndexAtStart && event.error !== "canceled" && event.error !== "interrupted") { this.audioStatus = "Audio terhenti: " + event.error; this.audioPlaying = false; } };
                window.speechSynthesis.speak(utterance);
            },
            
            installHtmlAudioRewindButton() {
                if (!this.isHtmlEbook || !this.$refs?.htmlEbookFrame) return;
                const existing = document.getElementById("ibp-html-audio-rewind-button");
                if (existing) existing.remove();
            
                // Letakkan tombol tepat di samping tombol mulai audio yang sudah ada.
                const startButton = Array.from(document.querySelectorAll("button")).find((button) =>
                    Array.from(button.attributes || []).some((attribute) =>
                        /(?:startTextToAudio|start-text-to-audio)/i.test(`${attribute.name} ${attribute.value}`)
                    )
                );
                const button = document.createElement("button");
                button.id = "ibp-html-audio-rewind-button";
                button.type = "button";
                button.textContent = "â†¶ Ulangi 1 blok";
                button.title = "Klik sekali untuk mengulang 1 blok sebelumnya. Klik lagi untuk mundur 1 blok tambahan.";
                button.setAttribute("aria-label", button.title);
                button.style.cssText = "display:inline-flex;align-items:center;justify-content:center;gap:6px;margin:4px;padding:8px 12px;border:1px solid #2563eb;border-radius:8px;background:#eff6ff;color:#1d4ed8;font-family:inherit;font-size:13px;font-weight:600;line-height:1.2;cursor:pointer;";
                button.addEventListener("click", () => this.rewindHtmlAudioBlocks(1));
            
                if (startButton?.parentElement) {
                    startButton.insertAdjacentElement("afterend", button);
                } else {
                    // Fallback jika markup tombol audio dibuat secara dinamis.
                    button.style.cssText += ";position:fixed;right:18px;bottom:22px;z-index:10050;box-shadow:0 3px 12px rgba(0,0,0,.18);";
                    document.body.appendChild(button);
                }
            },
            
            rewindHtmlAudioBlocks(count = 1) {
                if (!this.isHtmlEbook || !Array.isArray(this.audioChunks) || !this.audioChunks.length) {
                    this.audioStatus = "Mulai audio terlebih dahulu untuk mengulang bacaan.";
                    return;
                }
            
                const wasPaused = this.audioPaused || window.speechSynthesis.paused;
                const currentIndex = Math.min(Math.max(0, this.audioChunkIndex), this.audioChunks.length - 1);
                if (this.audioRewindAnchorChunkIndex === null) {
                    this.audioRewindAnchorChunkIndex = currentIndex;
                    this.audioRewindDepth = 0;
                }
            
                // Kelompokkan potongan audio berdasarkan blok HTML asal. Satu blok bisa
                // memiliki beberapa potongan karena kalimat panjang atau pergantian bahasa.
                const groups = [];
                this.audioChunks.forEach((chunk, index) => {
                    const key = chunk?.htmlBlockIndex !== null && chunk?.htmlBlockIndex !== undefined
                        ? `html:${chunk.htmlBlockIndex}`
                        : `chunk:${index}`;
                    const previous = groups[groups.length - 1];
                    if (!previous || previous.key !== key) groups.push({ key, firstIndex: index });
                });
            
                const anchorIndex = this.audioRewindAnchorChunkIndex;
                let anchorGroupIndex = -1;
                for (let i = 0; i < groups.length; i++) {
                    if (groups[i].firstIndex <= anchorIndex && (i === groups.length - 1 || groups[i + 1].firstIndex > anchorIndex)) {
                        anchorGroupIndex = i;
                        break;
                    }
                }
                if (anchorGroupIndex < 1) {
                    this.audioStatus = "Tidak ada blok bacaan sebelumnya.";
                    this.audioRewindAnchorChunkIndex = null;
                    this.audioRewindDepth = 0;
                    return;
                }
            
                this.audioRewindDepth += Math.max(1, Number(count) || 1);
                const targetGroupIndex = Math.max(0, anchorGroupIndex - this.audioRewindDepth);
                const targetIndex = groups[targetGroupIndex]?.firstIndex;
                if (!Number.isInteger(targetIndex)) return;
            
                if (this.audioNextTimer) {
                    window.clearTimeout(this.audioNextTimer);
                    this.audioNextTimer = null;
                }
                window.speechSynthesis.cancel();
                this.audioChunkIndex = targetIndex;
                this.audioCharOffset = 0;
                this.audioPlaying = true;
                this.audioPaused = false;
                this.audioStopped = false;
                this.audioStatus = `Mengulang ${this.audioRewindDepth} blok sebelumnya...`;
                this.speakAudioChunk();
                if (wasPaused) {
                    window.speechSynthesis.pause();
                    this.audioPaused = true;
                }
            },
            
            toggleTextAudio() {
                if (!this.audioPlaying) return;
                if (window.speechSynthesis.paused) { window.speechSynthesis.resume(); this.audioPaused = false; }
                else { window.speechSynthesis.pause(); this.audioPaused = true; }
            },
            
            updateAudioSpeed() {
                if (!this.audioPlaying) return;
                const wasPaused = this.audioPaused;
                if (this.audioNextTimer) { window.clearTimeout(this.audioNextTimer); this.audioNextTimer = null; }
                window.speechSynthesis.cancel(); this.audioPaused = false;
                // Jangan menaikkan indeks; ulangi hanya potongan yang sedang berlangsung.
                this.speakAudioChunk();
                if (wasPaused) { window.speechSynthesis.pause(); this.audioPaused = true; }
            },
            
            stopTextAudio() {
                if (this.audioNextTimer) { window.clearTimeout(this.audioNextTimer); this.audioNextTimer = null; }
                if ("speechSynthesis" in window) window.speechSynthesis.cancel();
                const hadQueue = this.audioChunks.length > 0 && this.audioChunkIndex < this.audioChunks.length;
                this.audioPlaying = false; this.audioPaused = false; this.audioPreparing = false;
                this.audioStopped = hadQueue;
                if (this.audioStatus && this.audioStatus !== "Selesai membaca ebook.") this.audioStatus = hadQueue ? "Audio dihentikan Â· posisi bacaan tersimpan" : "Audio dihentikan.";
            },
            
            async closePdfViewer() {
                await this.saveReadingProgress();
                document.getElementById("ibp-html-audio-rewind-button")?.remove();
                this.stopTextAudio();
                this.audioChunks = []; this.audioChunkIndex = 0; this.audioCharOffset = 0; this.audioStopped = false; this.audioRewindAnchorChunkIndex = null; this.audioRewindDepth = 0;
                const privateState = getPdfViewerPrivateStore(); //getPdfViewerPrivateStore(this);
                if (privateState.progressSaveTimer) { clearTimeout(privateState.progressSaveTimer); privateState.progressSaveTimer = null; }
                if (privateState.htmlScrollHandler) {
                    try { this.$refs.htmlEbookFrame?.contentWindow?.removeEventListener("scroll", privateState.htmlScrollHandler); } catch {}
                    privateState.htmlScrollHandler = null;
                }
            
                if (privateState.pdfRenderTask) {
                    try {
                        getRawPdfObject(
                            privateState.pdfRenderTask
                        ).cancel();
                    } catch {}
            
                    privateState.pdfRenderTask = null;
                }
            
                if (privateState.pdfDocument) {
                    try {
                        await getRawPdfObject(
                            privateState.pdfDocument
                        ).destroy();
                    } catch {}
            
                    privateState.pdfDocument = null;
                }
            
                this.currentView = "dashboard";
                this.currentPdfUrl = "";
                this.pdfPageNumber = 1;
                this.pdfTotalPages = 0;
                this.pdfRendering = false;
                this.pdfError = "";
                this.pdfLoading = false;
                this.isHtmlEbook = false;
                this.currentEbookId = '';
                this.readingProgress = null;
                this.readingProgressLabel = '';
            },
            
        };
    };
})(window);
