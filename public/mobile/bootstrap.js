(function () {
  "use strict";

  var TEMPLATE_URL = "/template.html";
  var NAV_START = "    <!-- NAVBAR: pindahkan navbar asli ke sini secara utuh -->";
  var NAV_END = "    <!-- Jangan hapus menuItems, mobileMenuOpen, atau event Alpine -->";
  var FOOTER_START = "<!-- ================= FOOTER GLOBAL ================= -->";
  var FOOTER_END = "<!-- ================= END FOOTER GLOBAL ================= -->";

  function mobileHeader() {
    return `
<header class="ibp-mobile-header">
  <button type="button" class="ibp-mobile-brand" aria-label="Kembali ke Home" @click="navigateToView('home')">
    <span class="ibp-mobile-brand__mark"><i class="fa-solid fa-rocket"></i></span>
    <span class="ibp-mobile-brand__name">IdeBisnis<span>Pro</span></span>
  </button>
  <div class="ibp-mobile-header__actions">
    <template x-if="isLoggedIn">
      <button type="button" class="ibp-mobile-user" @click="navigateToView('dashboard')" aria-label="Buka Dashboard Member">
        <i class="fa-regular fa-user"></i>
        <span x-text="currentUser?.name || 'Akun'"></span>
      </button>
    </template>
    <template x-if="!isLoggedIn">
      <button type="button" class="ibp-mobile-login" @click="showLoginModal = true">Masuk</button>
    </template>
  </div>
</header>`;
  }

  function bottomNavigation() {
    return `
<nav class="ibp-mobile-bottom-nav" aria-label="Navigasi utama">
  <div class="ibp-mobile-bottom-nav__track">
    <button type="button" class="ibp-mobile-nav-item" :class="{ 'is-active': currentView === 'home' }" @click="navigateToView('home')">
      <i class="fa-solid fa-house"></i><span>Home</span>
    </button>
    <button type="button" class="ibp-mobile-nav-item" :class="{ 'is-active': currentView === 'ebook' }" @click="navigateToView('ebook')">
      <i class="fa-solid fa-book-open"></i><span>Ebook</span>
    </button>
    <button type="button" class="ibp-mobile-nav-item" :class="{ 'is-active': currentView === 'artikel' }" @click="navigateToView('artikel')">
      <i class="fa-regular fa-newspaper"></i><span>Artikel</span>
    </button>
    <button type="button" class="ibp-mobile-nav-item" :class="{ 'is-active': currentView === 'berita' }" @click="navigateToView('berita')">
      <i class="fa-solid fa-rss"></i><span>Berita</span>
    </button>
    <button type="button" class="ibp-mobile-nav-item" :class="{ 'is-active': currentView === 'forum' }" @click="navigateToView('forum')">
      <i class="fa-solid fa-users"></i><span>Forum</span>
    </button>
    <a class="ibp-mobile-nav-item" href="/ai-ide-generator?source=mobile">
      <i class="fa-solid fa-wand-magic-sparkles"></i><span>AI Ide</span>
    </a>
    <button type="button" class="ibp-mobile-nav-item" :class="{ 'is-active': currentView === 'dashboard' }" @click="navigateToView('dashboard')">
      <i class="fa-solid fa-table-columns"></i><span>Dashboard</span>
    </button>
  </div>
</nav>`;
  }

  function replaceOnce(source, start, end, replacement) {
    var startIndex = source.indexOf(start);
    var endIndex = source.indexOf(end, startIndex);
    if (startIndex < 0 || endIndex < 0) {
      throw new Error("Penanda template tidak ditemukan: " + start);
    }
    return source.slice(0, startIndex) + replacement + source.slice(endIndex + end.length);
  }

  function buildMobileDocument(template) {
    var html = template;
    html = html.replace("</head>", '  <link rel="stylesheet" href="/mobile/mobile.css">\n</head>');
    html = html.replace(
      '<body class="bg-slate-50 text-slate-800 font-sans antialiased"',
      '<body class="ibp-mobile-app bg-slate-50 text-slate-800 font-sans antialiased"'
    );
    html = replaceOnce(html, NAV_START, NAV_END, mobileHeader());
    html = html.replace(
      '    <div id="page-pdfviewer" data-page="/pages/pdfviewer.html"></div>',
      '    <div id="page-pdfviewer" data-page="/pages/pdfviewer.html"></div>\n    ' + bottomNavigation()
    );
    html = replaceOnce(html, FOOTER_START, FOOTER_END, '<!-- Footer desktop disembunyikan pada shell mobile. -->');
    return html;
  }

  fetch(TEMPLATE_URL, { cache: "no-cache", credentials: "same-origin" })
    .then(function (response) {
      if (!response.ok) throw new Error("Template gagal dimuat (HTTP " + response.status + ")");
      return response.text();
    })
    .then(function (template) {
      var html = buildMobileDocument(template);
      document.open();
      document.write(html);
      document.close();
    })
    .catch(function (error) {
      document.querySelector(".ibp-mobile-boot").innerHTML =
        "<strong>IdeBisnisPro Mobile belum dapat dibuka.</strong><p>" +
        String(error.message || error) +
        '</p><a href="/">Kembali ke halaman utama</a>';
    });
})();
