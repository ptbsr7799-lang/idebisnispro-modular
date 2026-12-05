"use client";

import "./admin-shell.css";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";


type AdminMenuItem = {
  label: string;
  href: string;
  icon: string;
  moduleId?: string;
  core?: boolean;
};

type AdminMenuGroup = { label: string; items: AdminMenuItem[] };

const menuGroups: AdminMenuGroup[] = [
  { label: "SUPER ADMIN", items: [
    { label: "Dashboard Admin", href: "/admin", icon: "01", moduleId: "admin-console", core: true },
    { label: "Struktur & Progres Proyek", href: "/admin/struktur-proyek", icon: "25", moduleId: "admin-console", core: true },
    { label: "Jabatan & Hak Akses Admin", href: "/admin/admin-positions", icon: "02", moduleId: "admin-console", core: true },
    { label: "Penyedia AI", href: "/admin/ai-providers", icon: "03", moduleId: "ai-provider" },
    { label: "Manajemen Database", href: "/admin/database", icon: "04", moduleId: "database", core: true },
    { label: "Basis Pengetahuan Chatbot", href: "/admin/help-center", icon: "23", moduleId: "customer-support" },
  ]},
  { label: "ADMIN OPERASIONAL", items: [
    { label: "Autopilot Operasional", href: "/admin/autopilot", icon: "05", moduleId: "admin-console", core: true },
    { label: "Filter Kata & Konten", href: "/admin/content-filter", icon: "06", moduleId: "admin-console", core: true },
  ]},
  { label: "ADMIN KEUANGAN", items: [
    { label: "Transaksi", href: "/admin/transactions", icon: "07", moduleId: "payments" },
    { label: "Pengaturan AI & Poin", href: "/admin/points", icon: "08", moduleId: "ai-ide-generator" },
    { label: "Pengaturan Bonus & Komisi", href: "/admin/bonus-settings", icon: "09", moduleId: "agent-referral" },
    { label: "Pembagian Hasil Agen", href: "/admin/yearly-royalty", icon: "10", moduleId: "agent-referral" },
    { label: "Penarikan Saldo", href: "/admin/withdrawals", icon: "11", moduleId: "member-dashboard" },
    { label: "Laporan Keuangan", href: "/admin/financial-reports", icon: "12", moduleId: "admin-console", core: true },
  ]},
  { label: "ADMIN PRODUK & EBOOK", items: [
    { label: "Manajemen Ebook", href: "/admin/ebooks", icon: "13", moduleId: "ebook" },
    { label: "Kategori Ebook", href: "/admin/ebook-categories", icon: "14", moduleId: "ebook" },
    { label: "Rating & Testimonial", href: "/admin/ebook-reviews", icon: "15", moduleId: "ebook" },
    { label: "Analitik & Performa Ebook", href: "/admin/ebook-analytics", icon: "16", moduleId: "ebook" },
    { label: "Hak Akses Tools Bisnis", href: "/admin/tools-business", icon: "17", moduleId: "business-tools" },
    { label: "Kuota AI Lokasi Bisnis", href: "/admin/tools-business/lokasi-bisnis", icon: "18", moduleId: "business-tools" },
  ]},
  { label: "ADMIN MARKETING", items: [
    { label: "Artikel", href: "/admin/articles", icon: "19", moduleId: "content-publishing" },
    { label: "Berita", href: "/admin/news", icon: "20", moduleId: "news-publishing" },
    { label: "Marketing Kit", href: "/admin/marketing-kit", icon: "21", moduleId: "marketing-kit" },
  ]},
  { label: "ADMIN CUSTOMER SERVICE", items: [
    { label: "Moderasi Forum", href: "/admin/forum-moderation", icon: "22", moduleId: "community-forum" },
    { label: "Percakapan Live CS", href: "/admin/customer-support", icon: "24", moduleId: "customer-support" },
  ]},
];


export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [enabledModuleIds, setEnabledModuleIds] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;

    fetch("/api/public/project-modules", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || result.success !== true || !Array.isArray(result.enabledModuleIds)) {
          throw new Error("Manifest modul Admin tidak valid.");
        }
        if (active) setEnabledModuleIds(result.enabledModuleIds.filter((id: unknown): id is string => typeof id === "string"));
      })
      .catch(() => {
        // Fail-closed: hanya menu pemulihan inti yang tetap terlihat.
        if (active) setEnabledModuleIds([]);
      });

    return () => {
      active = false;
    };
  }, []);


  // Halaman login berdiri sendiri tanpa sidebar admin.
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  async function logout() {
    if (loggingOut) return;

    if (!window.confirm("Apakah Anda ingin keluar dari dashboard admin?")) {
      return;
    }

    setLoggingOut(true);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });

      if (!response.ok) {
        throw new Error("Gagal keluar. Silakan coba kembali.");
      }

      window.location.replace("/admin/login");
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat keluar."
      );
      setLoggingOut(false);
    }
  }

  function closeMobileMenu() {
    setMobileMenuOpen(false);
  }

  
const pageTitle =
  pathname.startsWith("/admin/struktur-proyek")
    ? "Struktur & Progres Proyek"
    : pathname.startsWith("/admin/help-center")
    ? "Basis Pengetahuan Chatbot"
    : pathname.startsWith("/admin/customer-support")
      ? "Percakapan Live CS"
      : pathname.startsWith("/admin/admin-positions")
    ? "Jabatan Admin"
    : pathname === "/admin"
    ? "Dashboard"
    : pathname.startsWith("/admin/articles")
      ? "Artikel"
      : pathname.startsWith("/admin/news")
        ? "Berita"
        : pathname.startsWith("/admin/forum-moderation")
        ? "Moderasi Forum"
        : pathname.startsWith("/admin/content-filter")
        ? "Filter Kata"
        : pathname.startsWith("/admin/ebook-categories")
          ? "Kategori Ebook"
          : pathname.startsWith("/admin/ebooks")
            ? "Manajemen Ebook"
            : pathname.startsWith("/admin/ebook-reviews")
              ? "Rating & Testimonial"
              : pathname.startsWith("/admin/ebook-analytics")
                ? "Analitik & Performa Ebook"
                : pathname.startsWith("/admin/transactions")
              ? "Transaksi"
              : pathname.startsWith("/admin/withdrawals")
              ? "Penarikan Saldo"
              : pathname.startsWith("/admin/database")
                ? "Manajemen Database"
                : pathname.startsWith("/admin/financial-reports")
				  ? "Laporan Keuangan"
				  : pathname.startsWith("/admin/yearly-royalty")
					? "Pembagian Hasil Agen"
					                    : pathname.startsWith("/admin/tools-business/lokasi-bisnis")
                      ? "Kuota AI Lokasi Bisnis"
                      : pathname.startsWith("/admin/tools-business")
                      ? "Hak Akses Tools Bisnis"
                       : pathname.startsWith("/admin/ai-providers")
                        ? "Penyedia AI"
                      : pathname.startsWith("/admin/points")
                        ? "AI IDEBISNIS GENERATOR"
                      : pathname.startsWith("/admin/bonus-settings")
                        ? "Pengaturan Bonus"
                      : "Panel Administrasi";


  const visibleMenuGroups = menuGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.core === true ||
        (enabledModuleIds !== null && Boolean(item.moduleId) && enabledModuleIds.includes(item.moduleId!))
      ),
    }))
    .filter((group) => group.items.length > 0);


  return (
    <div className="shared-admin-layout">
      {mobileMenuOpen && (
        <button
          type="button"
          className="shared-admin-overlay"
          aria-label="Tutup menu navigasi"
          onClick={closeMobileMenu}
        />
      )}

      <aside
        className={`shared-admin-sidebar ${
          mobileMenuOpen ? "is-open" : ""
        }`}
        aria-label="Navigasi administrator"
      >
        <Link
          href="/admin"
          className="shared-admin-brand"
          onClick={closeMobileMenu}
        >
          <span className="shared-admin-logo">IB</span>
          <span className="shared-admin-brand-text">
            <strong>IdeBisnisPro</strong>
            <small>ADMINISTRATION</small>
          </span>
        </Link>

        <nav className="shared-admin-nav" aria-label="Menu administrasi">
          {visibleMenuGroups.map((group) => (
            <section className="shared-admin-nav-group" key={group.label}>
              <div className="shared-admin-nav-label">{group.label}</div>
              {group.items.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`shared-admin-nav-link ${active ? "active" : ""}`}
                    aria-current={active ? "page" : undefined}
                    onClick={closeMobileMenu}
                  >
                    <span className="shared-admin-nav-icon" aria-hidden="true">{item.icon}</span>
                    <span>{item.label}</span>
                    {active && <span className="shared-admin-active-dot" />}
                  </Link>
                );
              })}
            </section>
          ))}
        </nav>

        <div className="shared-admin-sidebar-bottom">
          <div className="shared-admin-sidebar-info">
            <span className="shared-admin-online-dot" />
            <span>
              <strong>Sistem Admin</strong>
              <small>Panel pengelolaan website</small>
            </span>
          </div>

          <button
            type="button"
            className="shared-admin-logout"
            onClick={() => void logout()}
            disabled={loggingOut}
          >
            <span className="shared-admin-logout-icon">↪</span>
            {loggingOut ? "Sedang keluar..." : "Keluar dari Admin"}
          </button>
        </div>
      </aside>

      <div className="shared-admin-main">
        <header className="shared-admin-header">
          <button
            type="button"
            className="shared-admin-mobile-button"
            aria-label={mobileMenuOpen ? "Tutup menu" : "Buka menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span className="shared-admin-hamburger" aria-hidden="true">
              {mobileMenuOpen ? "×" : "☰"}
            </span>
            {mobileMenuOpen ? "Tutup" : "Menu"}
          </button>

          <div className="shared-admin-header-title">
            <strong>{pageTitle}</strong>
            <span>Kelola website IdeBisnisPro dari satu tempat.</span>
          </div>

          <div className="shared-admin-header-status">
            <span className="shared-admin-status-dot" />
            <span>Admin Panel</span>
          </div>
        </header>

        <main className="shared-admin-content">{children}</main>

        <footer className="shared-admin-footer">
          <span>(c) {new Date().getFullYear()} IdeBisnisPro</span>
          <span>Panel Administrasi</span>
        </footer>
      </div>
    </div>
  );
}