"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

const TURNSTILE_SITE_KEY = "0x4AAAAAAF7UL8xJ3oMpgNb-";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState("");
  const turnstileRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
        });

        const result = await response.json();

        if (!active) return;

        if (result.authenticated && result.user?.role === "ADMIN") {
          window.location.replace("/admin");
          return;
        }
      } catch {
        // Jika pemeriksaan gagal, tampilkan formulir login.
      }

      if (active) setChecking(false);
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (checking) return;

    let active = true;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.ibpAdminTurnstile = "true";

    const renderWidget = () => {
      if (!active || !turnstileRef.current || !window.turnstile || widgetIdRef.current) {
        return;
      }

      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: "light",
        callback: (token) => {
          setTurnstileToken(token);
          setError("");
        },
        "expired-callback": () => {
          setTurnstileToken("");
        },
        "error-callback": () => {
          setTurnstileToken("");
          setError("CAPTCHA gagal dimuat. Muat ulang halaman lalu coba lagi.");
        },
      });
    };

    script.onload = renderWidget;
    script.onerror = () => {
      if (active) setError("Tidak dapat memuat CAPTCHA Cloudflare. Periksa koneksi internet.");
    };
    document.head.appendChild(script);

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      script.remove();
    };
  }, [checking]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!turnstileToken) {
      setError("Silakan selesaikan verifikasi CAPTCHA terlebih dahulu.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ email, password, turnstileToken }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Login gagal.");
      }

      if (result.user?.role !== "ADMIN") {
        await fetch("/api/auth/logout", {
          method: "POST",
          credentials: "same-origin",
        });

        throw new Error("Akun ini bukan administrator. Gunakan akun ADMIN.");
      }

      window.location.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tidak dapat login.");
      setLoading(false);
      setTurnstileToken("");
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current);
      }
    }
  }

  if (checking) {
    return (
      <main style={pageStyle}>
        <p>Memeriksa sesi administrator...</p>
      </main>
    );
  }

  return (
    <main style={pageStyle}>
      <section style={loginCard}>
        <div style={brandMark}>IB</div>

        <p style={eyebrow}>IDEBISNISPRO.COM</p>
        <h1 style={{ margin: "8px 0", fontSize: 28 }}>
          Login Administrator
        </h1>
        <p style={{ color: "#687970", lineHeight: 1.6, marginBottom: 26 }}>
          Masuk untuk mengelola pembayaran dan aktivitas platform.
        </p>

        {error && (
          <div
            role="alert"
            style={{
              padding: 12,
              borderRadius: 8,
              background: "#fff0f0",
              color: "#a52323",
              fontSize: 14,
              marginBottom: 18,
              lineHeight: 1.5,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleLogin}>
          <label style={labelStyle} htmlFor="admin-email">
            Email administrator
          </label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="admin@contoh.com"
            style={inputStyle}
          />

          <label style={labelStyle} htmlFor="admin-password">
            Password
          </label>
          <div style={passwordWrapStyle}>
            <input
              id="admin-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Masukkan password"
              style={passwordInputStyle}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              title={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              style={eyeButtonStyle}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>

          <div style={captchaWrapStyle}>
            <div ref={turnstileRef} />
          </div>

          <button type="submit" disabled={loading} style={submitStyle}>
            {loading ? "Memeriksa akun..." : "Masuk ke Dashboard"}
          </button>
        </form>

        <p
          style={{
            marginTop: 22,
            fontSize: 12,
            lineHeight: 1.6,
            color: "#78857e",
            textAlign: "center",
          }}
        >
          Halaman khusus administrator. Akses memerlukan akun dengan
          role ADMIN.
        </p>
      </section>
    </main>
  );
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m3 3 18 18" />
      <path d="M10.6 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15.7 15.7 0 0 1-4 4.8M6.2 6.2A16.2 16.2 0 0 0 2 12s3.6 7 10 7a10.7 10.7 0 0 0 4-.8" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

const pageStyle: React.CSSProperties = {
  minHeight: "100dvh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 20,
  background: "linear-gradient(145deg, #edf5ef, #f7f9f7)",
  color: "#18352a",
  fontFamily: "Arial, Helvetica, sans-serif",
};

const loginCard: React.CSSProperties = {
  width: "100%",
  maxWidth: 440,
  padding: "36px clamp(22px, 6vw, 38px)",
  background: "#fff",
  border: "1px solid #e0e9e2",
  borderRadius: 18,
  boxShadow: "0 20px 60px rgba(24,53,42,.09)",
};

const brandMark: React.CSSProperties = {
  width: 48,
  height: 48,
  display: "grid",
  placeItems: "center",
  borderRadius: 14,
  background: "#176b4d",
  color: "white",
  fontSize: 18,
  fontWeight: 800,
};

const eyebrow: React.CSSProperties = {
  color: "#176b4d",
  fontSize: 12,
  letterSpacing: 1.5,
  fontWeight: 800,
  marginTop: 24,
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 13,
  fontWeight: 700,
  marginBottom: 8,
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "13px 14px",
  border: "1px solid #d8e2db",
  borderRadius: 9,
  marginBottom: 19,
  fontSize: 15,
  outlineColor: "#176b4d",
  background: "#fff",
  color: "#18352a",
};

const passwordWrapStyle: React.CSSProperties = {
  position: "relative",
  marginBottom: 19,
};

const passwordInputStyle: React.CSSProperties = {
  ...inputStyle,
  marginBottom: 0,
  paddingRight: 48,
};

const eyeButtonStyle: React.CSSProperties = {
  position: "absolute",
  right: 8,
  top: "50%",
  transform: "translateY(-50%)",
  display: "grid",
  placeItems: "center",
  width: 36,
  height: 36,
  padding: 0,
  border: 0,
  background: "transparent",
  color: "#687970",
  cursor: "pointer",
};

const captchaWrapStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "center",
  overflow: "hidden",
  margin: "4px 0 18px",
  minHeight: 65,
};

const submitStyle: React.CSSProperties = {
  width: "100%",
  padding: 14,
  border: 0,
  borderRadius: 9,
  background: "#176b4d",
  color: "#fff",
  fontSize: 15,
  fontWeight: 700,
  cursor: "pointer",
};
