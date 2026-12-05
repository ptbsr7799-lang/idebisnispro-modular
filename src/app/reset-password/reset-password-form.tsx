
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import styles from "./reset-password.module.css";

export default function ResetPasswordForm({
  token,
}: {
  token: string;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!token) {
      setMessage("Tautan reset password tidak valid.");
      return;
    }

    if (password.length < 8) {
      setMessage("Password minimal 8 karakter.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Konfirmasi password tidak sama.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
          password,
        }),
      });

      const data = await response.json();

      setMessage(data.message || "Terjadi kesalahan.");

      if (response.ok && data.success) {
        setSuccess(true);
        setPassword("");
        setConfirmPassword("");
      }
    } catch {
      setMessage("Koneksi bermasalah. Silakan coba kembali.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.logo}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="4" y="10" width="16" height="11" rx="2" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            <path d="M12 14v3" />
          </svg>
        </div>

        <h1 className={styles.title}>Buat Password Baru</h1>

        <p className={styles.description}>
          Masukkan password baru untuk akun IdeBisnisPro Anda.
        </p>
      </div>

      {!success && (
        <form onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label className={styles.label}>
              Password Baru
            </label>

            <div className={styles.inputWrap}>
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                maxLength={128}
                required
                autoComplete="new-password"
                placeholder="Minimal 8 karakter"
                className={`${styles.input} ${styles.inputWithToggle}`}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className={styles.toggle}
                aria-label={
                  showPassword
                    ? "Sembunyikan password"
                    : "Tampilkan password"
                }
              >
                {showPassword ? (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 3l18 18" />
                    <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                    <path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5 0 9 5 9 7a9.5 9.5 0 0 1-2.1 3.1" />
                    <path d="M6.2 6.2C3.9 7.8 3 10.2 3 12c0 2 4 7 9 7a9.8 9.8 0 0 0 3.1-.5" />
                  </svg>
                ) : (
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label}>
              Ulangi Password Baru
            </label>

            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              maxLength={128}
              required
              autoComplete="new-password"
              placeholder="Masukkan ulang password"
              className={styles.input}
            />
          </div>

          <button
            type="submit"
            disabled={loading || !token}
            className={styles.submit}
          >
            {loading ? "Menyimpan..." : "Simpan Password Baru"}
          </button>
        </form>
      )}

      {message && (
        <div
          className={`${styles.message} ${
            success ? styles.success : styles.error
          }`}
          role="status"
        >
          {message}
        </div>
      )}

      {success && (
        <Link href="/" className={styles.backLink}>
          Kembali ke Halaman Login
        </Link>
      )}

      {!token && (
        <Link href="/" className={styles.homeLink}>
          Kembali ke Beranda
        </Link>
      )}

      <p className={styles.footer}>IdeBisnisPro</p>
    </div>
  );
}
