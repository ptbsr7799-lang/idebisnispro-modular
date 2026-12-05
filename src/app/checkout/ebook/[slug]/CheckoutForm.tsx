
"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

type Ebook = {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverUrl: string;
  price: number;
  discountPrice: number | null;
  finalPrice: number;
  isFree: boolean;
};

type Order = {
  id: string;
  totalAmount: number;
  status: string;
  createdAt: string;
  deadline: string;
  remainingMs: number;
  paymentMethod?: string | null;
  proofImageUrl?: string | null;
  midtransPaymentStarted?: boolean;
  voucherCode?: string | null;
  voucherDiscountAmount?: number;
};

type PendingOrderItem = {
  ebookId: string;
};

type PendingApiOrder = {
  id: string;
  totalAmount: number | string;
  status: string;
  createdAt: string;
  deadline?: string | null;
  remainingMs?: number;
  paymentMethod?: string | null;
  proofImageUrl?: string | null;
  midtransPaymentStarted?: boolean;
  voucherCode?: string | null;
  voucherDiscountAmount?: number | string | null;
  items?: PendingOrderItem[];
};

type Props = {
  ebook: Ebook;
};

export default function CheckoutForm({ ebook }: Props) {
  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);

  const [error, setError] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [showQrisModal, setShowQrisModal] = useState(false);
  const [showAlreadyOwnedModal, setShowAlreadyOwnedModal] = useState(false);

  const [remainingMs, setRemainingMs] = useState(0);
  const [voucherCode, setVoucherCode] = useState("");
  const [startingPayment, setStartingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [checkingPaymentReturn, setCheckingPaymentReturn] = useState(false);
  const [manualProofFile, setManualProofFile] = useState<File | null>(null);
  const [manualProofUploading, setManualProofUploading] = useState(false);
  const [manualProofSubmitted, setManualProofSubmitted] = useState(false);

  function formatRupiah(value: number) {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(value);
  }

  function formatRemainingTime(milliseconds: number) {
    if (milliseconds <= 0) return "00:00:00";

    const totalSeconds = Math.floor(milliseconds / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return [
      String(hours).padStart(2, "0"),
      String(minutes).padStart(2, "0"),
      String(seconds).padStart(2, "0"),
    ].join(":");
  }

  // Mencari pesanan yang masih menunggu pembayaran.
  const findPendingOrder = useCallback(async () => {
    try {
      const response = await fetch("/api/orders", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success || !Array.isArray(result.data)) {
        return null;
      }

      const orders = result.data as PendingApiOrder[];

      const pendingOrder = orders.find(
        (item) =>
          (item.status === "PENDING_QRIS" ||
            item.status === "WAITING_ADMIN_VERIFICATION") &&
          Array.isArray(item.items) &&
          item.items.some(
            (orderItem) => orderItem.ebookId === ebook.id
          )
      );

      if (!pendingOrder) return null;

      return {
        id: pendingOrder.id,
        totalAmount: Number(pendingOrder.totalAmount),
        status: pendingOrder.status,
        createdAt: pendingOrder.createdAt,
        deadline:
          pendingOrder.deadline ||
          new Date(
            new Date(pendingOrder.createdAt).getTime() +
              24 * 60 * 60 * 1000
          ).toISOString(),
        remainingMs: Number(pendingOrder.remainingMs || 0),
        paymentMethod: pendingOrder.paymentMethod || null,
        proofImageUrl: pendingOrder.proofImageUrl || null,
        midtransPaymentStarted: Boolean(pendingOrder.midtransPaymentStarted),
        voucherCode: pendingOrder.voucherCode || null,
        voucherDiscountAmount: Number(
          pendingOrder.voucherDiscountAmount || 0
        ),
      } as Order;
    } catch (err) {
      console.error("Gagal memeriksa pesanan:", err);
      return null;
    }
  }, [ebook.id]);

  // Memeriksa sesi login ketika halaman checkout dibuka.
  useEffect(() => {
    let active = true;

    async function checkSession() {
      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        const result = await response.json();

        if (!active) return;

        if (
          response.ok &&
          result.success &&
          result.authenticated &&
          result.user
        ) {
          if (result.user.role === "ADMIN") {
            window.location.replace("/admin");
            return;
          }

          setAuthenticated(true);
          setEmail(result.user.email || "");

          // Tangani pengguna yang kembali dari halaman pembayaran Midtrans.
          const returnParams = new URLSearchParams(window.location.search);
          const returnedOrderId = returnParams.get("order_id");
          if (returnedOrderId) {
            setCheckingPaymentReturn(true);
            try {
              const paymentResponse = await fetch(
                `/api/orders/${encodeURIComponent(returnedOrderId)}/payment`,
                { credentials: "same-origin", cache: "no-store" }
              );
              const paymentResult = await paymentResponse.json();
              if (paymentResponse.ok && paymentResult.success) {
                if (paymentResult.status === "PAID") {
                  window.location.replace("/?view=dashboard");
                  return;
                }
                setPaymentMessage(
                  paymentResult.status === "WAITING_ADMIN_VERIFICATION"
                    ? "Pembayaran diterima. Pesanan sedang menunggu pemeriksaan admin sebelum akses ebook diaktifkan."
                    : "Anda kembali dari halaman pembayaran. Status transaksi: " + (paymentResult.transactionStatus || paymentResult.status) + ". Jika pembayaran sudah dilakukan, tunggu konfirmasi otomatis."
                );
              } else {
                setPaymentMessage(
                  paymentResult.message || "Status pembayaran belum dapat dipastikan. Silakan periksa kembali beberapa saat lagi."
                );
              }
            } catch (paymentCheckError) {
              console.error("Gagal memeriksa status pembayaran:", paymentCheckError);
              setPaymentMessage(
                "Status pembayaran sedang disinkronkan. Silakan periksa kembali beberapa saat lagi."
              );
            } finally {
              setCheckingPaymentReturn(false);
            }
          }

          // Pesanan aktif ditampilkan di halaman detail checkout terlebih dahulu.
          // Member tetap melihat ringkasan pesanan; pilihan metode pembayaran
          // hanya dibuka setelah member menekan tombol "Lihat Pilihan Pembayaran".
          const existingOrder = await findPendingOrder();

          if (!active) return;

          if (existingOrder) {
            setOrder(existingOrder);
            setShowQrisModal(false);
          }
        }
      } catch (err) {
        console.error("Pemeriksaan sesi gagal:", err);
      } finally {
        if (active) setCheckingSession(false);
      }
    }

    checkSession();

    return () => {
      active = false;
    };
  }, [findPendingOrder]);

  // Hitung mundur masa berlaku pesanan.
  useEffect(() => {
    if (!order?.deadline) return;

    function updateCountdown() {
      const difference =
        new Date(order!.deadline).getTime() - Date.now();

      setRemainingMs(Math.max(0, difference));
    }

    updateCountdown();

    const interval = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(interval);
  }, [order]);

  async function startMidtransPayment(targetOrder: Order | null = order) {
    if (!targetOrder || startingPayment) return;

    setStartingPayment(true);
    setPaymentError("");
    try {
      const response = await fetch(
        `/api/orders/${encodeURIComponent(targetOrder.id)}/payment`,
        {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
        }
      );
      const result = await response.json();
      if (!response.ok || !result.success || !result.redirectUrl) {
        throw new Error(result.message || "Pembayaran belum dapat disiapkan.");
      }
      window.location.assign(result.redirectUrl);
    } catch (paymentStartError) {
      setPaymentError(
        paymentStartError instanceof Error
          ? paymentStartError.message
          : "Gagal menghubungkan ke Midtrans. Silakan coba kembali."
      );
      setStartingPayment(false);
    }
  }

  async function submitManualProof() {
    if (!order || !manualProofFile || manualProofUploading || manualProofSubmitted) return;
    setManualProofUploading(true);
    setPaymentError("");
    try {
      const form = new FormData();
      form.append("proof", manualProofFile);
      const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}/manual-payment`, { method: "POST", body: form, credentials: "same-origin", cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || "Bukti pembayaran gagal dikirim.");
      setManualProofSubmitted(true);
      setPaymentMessage(result.message || "Bukti pembayaran terkirim dan menunggu verifikasi admin.");
    } catch (err) {
      setPaymentError(err instanceof Error ? err.message : "Bukti pembayaran gagal dikirim.");
    } finally {
      setManualProofUploading(false);
    }
  }

  // Membuat pesanan langsung melalui API yang sudah ada.
  async function createOrder() {
    if (creatingOrder) return;

    setError("");
    setCreatingOrder(true);

    try {
      // Periksa dahulu apakah masih ada pesanan aktif.
      const existingOrder = await findPendingOrder();

      if (existingOrder) {
        const requestedVoucher = voucherCode.trim().toUpperCase();
        const existingVoucher = (
          existingOrder.voucherCode || ""
        ).toUpperCase();

        if (requestedVoucher && requestedVoucher !== existingVoucher) {
          setError(
            "Anda masih memiliki pesanan aktif. Selesaikan atau tunggu pesanan tersebut kedaluwarsa sebelum menggunakan voucher lain."
          );
          return;
        }

        setOrder(existingOrder);
        setShowQrisModal(false);
        return;
      }

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({
          ebookId: ebook.id,
          voucherCode: voucherCode.trim().toUpperCase() || undefined,
        }),
      });

      const result = await response.json();

      // Ebook sudah dimiliki oleh anggota.
      if (
        response.status === 409 &&
        result.code === "ALREADY_OWNED"
      ) {
        setShowQrisModal(false);
        setShowAlreadyOwnedModal(true);
        return;
      }

      // Masih ada pesanan aktif untuk ebook ini.
      if (response.status === 409) {
        setError(
          result.message ||
            "Anda masih memiliki pesanan untuk ebook ini."
        );
        return;
      }

      if (!response.ok || !result.success || !result.data) {
        setError(
          result.message ||
            "Pesanan gagal dibuat. Silakan coba kembali."
        );
        return;
      }

      const createdOrder = result.data;

      const createdAt = createdOrder.createdAt;
      const deadline = new Date(
        new Date(createdAt).getTime() + 24 * 60 * 60 * 1000
      ).toISOString();

      setOrder({
        id: createdOrder.id,
        totalAmount: Number(createdOrder.totalAmount),
        status: createdOrder.status,
        createdAt,
        deadline,
        remainingMs: Math.max(
          0,
          new Date(deadline).getTime() - Date.now()
        ),
        voucherCode: createdOrder.voucherCode || null,
        voucherDiscountAmount: Number(
          createdOrder.voucherDiscountAmount || 0
        ),
      });

      // Tetap tampilkan detail checkout setelah pesanan dibuat.
      // Pilihan pembayaran hanya dibuka saat member menekan tombolnya.
      setShowQrisModal(false);
    } catch (err) {
      console.error("Gagal membuat pesanan:", err);
      setError(
        "Tidak dapat menghubungi server. Periksa koneksi dan coba kembali."
      );
    } finally {
      setCreatingOrder(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading || creatingOrder) return;

    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    if (mode === "register") {
      if (name.trim().length < 2) {
        setError("Nama lengkap minimal 2 karakter.");
        return;
      }

      if (password.length < 8 || password.length > 128) {
        setError("Password harus terdiri dari 8–128 karakter.");
        return;
      }
    }

    setLoading(true);

    try {
      let endpoint = "/api/auth/login";

      let body: Record<string, string> = {
        email: normalizedEmail,
        password,
      };

      if (mode === "register") {
        endpoint = "/api/auth/register";

        let referralCode = "";

        try {
          const saved = localStorage.getItem("idebisnispro_referral");

          if (saved) {
            const referral = JSON.parse(saved);

            if (
              referral.code &&
              referral.expiresAt &&
              Date.now() < referral.expiresAt
            ) {
              referralCode = String(referral.code)
                .trim()
                .toUpperCase();
            }
          }
        } catch (err) {
          console.error("Gagal membaca kode referral:", err);
        }

        body = {
          name: name.trim(),
          email: normalizedEmail,
          password,
          referralCode,
        };
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify(body),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setError(
          result.message ||
            (mode === "register"
              ? "Pendaftaran gagal. Silakan coba kembali."
              : "Login gagal. Periksa email dan password Anda.")
        );
        return;
      }

      // Pastikan sesi berhasil dibuat.
      const meResponse = await fetch("/api/auth/me", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const meResult = await meResponse.json();

      if (
        !meResponse.ok ||
        !meResult.success ||
        !meResult.authenticated ||
        !meResult.user
      ) {
        setError(
          "Autentikasi berhasil, tetapi sesi belum dapat diverifikasi. Silakan coba kembali."
        );
        return;
      }

      if (meResult.user.role === "ADMIN") {
        window.location.replace("/admin");
        return;
      }

      if (mode === "register") {
        try {
          localStorage.removeItem("idebisnispro_referral");
        } catch (err) {
          console.error("Gagal menghapus kode referral:", err);
        }
      }

      setAuthenticated(true);
      setEmail(meResult.user.email || normalizedEmail);

      // LANGSUNG MEMBUAT PESANAN SETELAH REGISTER / LOGIN.
      await createOrder();
    } catch (err) {
      console.error("Checkout authentication error:", err);
      setError(
        "Tidak dapat menghubungi server. Periksa koneksi dan coba kembali."
      );
    } finally {
      setLoading(false);
    }
  }

  const hasDiscount =
    ebook.discountPrice !== null &&
    ebook.discountPrice > 0 &&
    ebook.discountPrice < ebook.price;

  return (
    <main className="checkout-page">
      <style>{`
        @keyframes checkout-payment-spin {
          to { transform: rotate(360deg); }
        }

        .checkout-page {
          min-height: 100vh;
          background: #f5f7fb;
          color: #172033;
          font-family: Arial, Helvetica, sans-serif;
        }
        .checkout-page * { box-sizing: border-box; }

        .checkout-container {
          width: min(1080px, calc(100% - 36px));
          margin: 0 auto;
        }

        .checkout-header {
          height: 70px;
          display: flex;
          align-items: center;
          background: #fff;
          border-bottom: 1px solid #e8edf5;
        }

        .checkout-brand {
          color: #2563eb;
          font-size: 21px;
          font-weight: 900;
          text-decoration: none;
        }

        .checkout-main { padding: 42px 0 65px; }

        .checkout-back-link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin: 0 0 22px;
          color: #2563eb;
          font-size: 14px;
          font-weight: 800;
          text-decoration: none;
        }

        .checkout-back-link:hover {
          color: #1d4ed8;
          text-decoration: underline;
        }

        .checkout-heading {
          margin-bottom: 28px;
          text-align: center;
        }

        .checkout-heading h1 {
          margin: 0 0 10px;
          font-size: clamp(26px, 4vw, 35px);
          line-height: 1.2;
          font-weight: 900;
          letter-spacing: -.8px;
        }

        .checkout-heading p {
          max-width: 650px;
          margin: 0 auto;
          color: #64748b;
          font-size: 15px;
          line-height: 1.7;
        }

        .checkout-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(310px, .8fr);
          align-items: start;
          gap: 25px;
        }

        .checkout-card {
          padding: 27px;
          border: 1px solid #e5eaf2;
          border-radius: 18px;
          background: #fff;
          box-shadow: 0 8px 28px rgba(15,23,42,.045);
        }

        .checkout-card h2 {
          margin: 0 0 8px;
          font-size: 20px;
          font-weight: 900;
        }

        .checkout-subtitle {
          margin: 0 0 24px;
          color: #64748b;
          font-size: 13px;
          line-height: 1.7;
        }

        .checkout-field { margin-bottom: 17px; }

        .checkout-field label {
          display: block;
          margin-bottom: 8px;
          color: #334155;
          font-size: 13px;
          font-weight: 800;
        }

        .checkout-field input {
          width: 100%;
          height: 49px;
          padding: 0 14px;
          border: 1px solid #dbe2ed;
          border-radius: 10px;
          outline: none;
          color: #172033;
          background: #fff;
          font-size: 14px;
        }

        .checkout-field input:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37,99,235,.1);
        }

        .checkout-button {
          width: 100%;
          min-height: 52px;
          margin-top: 5px;
          border: 0;
          border-radius: 11px;
          color: #fff;
          background: #2563eb;
          font-size: 14px;
          font-weight: 900;
          cursor: pointer;
        }

        .checkout-button:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .checkout-switch {
          margin: 20px 0 0;
          color: #64748b;
          text-align: center;
          font-size: 13px;
        }

        .checkout-switch button {
          padding: 0;
          border: 0;
          color: #2563eb;
          background: transparent;
          font-weight: 900;
          cursor: pointer;
        }

        .checkout-error {
          margin: 0 0 16px;
          padding: 12px 14px;
          border: 1px solid #fecaca;
          border-radius: 10px;
          color: #b91c1c;
          background: #fef2f2;
          font-size: 13px;
          line-height: 1.6;
        }

        .checkout-reasons {
          display: grid;
          gap: 13px;
          margin-top: 25px;
          padding-top: 21px;
          border-top: 1px solid #edf0f5;
        }

        .checkout-reason {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          color: #475569;
          font-size: 13px;
          line-height: 1.6;
        }

        .checkout-check {
          display: flex;
          width: 23px;
          height: 23px;
          flex: 0 0 23px;
          align-items: center;
          justify-content: center;
          border-radius: 7px;
          color: #2563eb;
          background: #eff6ff;
          font-weight: 900;
        }

        .checkout-product {
          display: flex;
          align-items: flex-start;
          gap: 16px;
        }

        .checkout-cover {
          width: 105px;
          height: 135px;
          flex: 0 0 105px;
          border: 1px solid #e5eaf2;
          border-radius: 10px;
          background: #f8fafc;
          object-fit: contain;
        }

        .checkout-product h3 {
          margin: 2px 0 8px;
          font-size: 16px;
          line-height: 1.5;
          font-weight: 900;
        }

        .checkout-product p {
          margin: 0;
          color: #64748b;
          font-size: 12px;
          line-height: 1.6;
        }

        .checkout-price {
          margin-top: 23px;
          padding-top: 19px;
          border-top: 1px solid #edf0f5;
        }

        .checkout-price-row {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 13px;
          color: #64748b;
          font-size: 13px;
        }

        .checkout-price-row strong { color: #334155; }

        .checkout-total {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          padding-top: 15px;
          border-top: 1px dashed #dbe2ed;
          color: #172033;
          font-size: 15px;
          font-weight: 900;
        }

        .checkout-total strong {
          color: #2563eb;
          font-size: 20px;
        }

        .checkout-secure {
          margin-top: 18px;
          padding: 13px;
          border-radius: 10px;
          color: #475569;
          background: #f8fafc;
          font-size: 12px;
          line-height: 1.7;
        }

        .checkout-already {
          text-align: center;
        }

        .checkout-already p {
          color: #64748b;
          font-size: 14px;
          line-height: 1.7;
        }

        .checkout-pending {
          margin-top: 20px;
          padding: 16px;
          border: 1px solid #bfdbfe;
          border-radius: 12px;
          background: #eff6ff;
        }

        .checkout-pending strong {
          display: block;
          margin-bottom: 6px;
          color: #1d4ed8;
        }

        .checkout-pending p {
          margin: 0;
          color: #475569;
          font-size: 13px;
          line-height: 1.6;
        }

        .checkout-footer {
          padding: 25px 0;
          color: #94a3b8;
          background: #0f172a;
          text-align: center;
          font-size: 12px;
        }

        /* MODAL QRIS */
        .qris-overlay {
          position: fixed;
          inset: 0;
          z-index: 99999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px;
          overflow-y: auto;
          background: rgba(15,23,42,.72);
          backdrop-filter: blur(5px);
        }

        .qris-modal {
          position: relative;
          width: 100%;
          max-width: 490px;
          max-height: calc(100vh - 36px);
          overflow-y: auto;
          padding: 27px;
          border-radius: 20px;
          background: #fff;
          box-shadow: 0 25px 80px rgba(0,0,0,.25);
          text-align: center;
        }

        .qris-close {
          position: absolute;
          top: 13px;
          right: 15px;
          display: flex;
          width: 34px;
          height: 34px;
          align-items: center;
          justify-content: center;
          border: 0;
          border-radius: 50%;
          color: #64748b;
          background: #f1f5f9;
          font-size: 22px;
          cursor: pointer;
        }

        .qris-status {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          margin: 0 0 12px;
          padding: 7px 12px;
          border-radius: 30px;
          color: #92400e;
          background: #fef3c7;
          font-size: 11px;
          font-weight: 900;
        }

        .qris-modal h2 {
          margin: 0 0 7px;
          color: #172033;
          font-size: 23px;
          font-weight: 900;
        }

        .qris-description {
          margin: 0 auto 17px;
          max-width: 350px;
          color: #64748b;
          font-size: 13px;
          line-height: 1.6;
        }

        .qris-amount-box {
          margin: 0 0 17px;
          padding: 15px;
          border: 1px solid #bfdbfe;
          border-radius: 13px;
          background: #eff6ff;
        }

        .qris-amount-label {
          display: block;
          margin-bottom: 5px;
          color: #64748b;
          font-size: 12px;
        }

        .qris-amount {
          display: block;
          color: #1d4ed8;
          font-size: 27px;
          font-weight: 900;
        }

        .qris-image-wrap {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          justify-content: flex-start;
          gap: 0;
          margin: 0 auto 15px;
          padding: 16px;
          width: 100%;
          max-width: 100%;
          box-sizing: border-box;
          border: 1px solid #e2e8f0;
          border-radius: 15px;
          background: #fff;
        }

        .qris-image-wrap > button {
          flex: 0 0 auto;
          width: 100%;
          min-width: 0;
          white-space: normal;
        }

        .qris-image-wrap img {
          height: auto;
          max-width: 100%;
          object-fit: contain;
        }

        .qris-image {
          display: block;
          width: min(320px, 75vw);
          height: auto;
          aspect-ratio: 1 / 1;
          object-fit: contain;
        }

        .qris-order {
          margin: 0 0 15px;
          padding: 11px;
          border-radius: 9px;
          background: #f8fafc;
          color: #475569;
          font-size: 11px;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .qris-instructions {
          margin: 0 0 15px;
          padding: 14px;
          border-radius: 11px;
          background: #f8fafc;
          color: #475569;
          text-align: left;
          font-size: 12px;
          line-height: 1.8;
        }

        .qris-instructions strong {
          display: block;
          margin-bottom: 5px;
          color: #172033;
        }

        .qris-countdown {
          margin: 0 0 15px;
          color: #64748b;
          font-size: 12px;
        }

        .qris-countdown strong {
          color: #dc2626;
          font-size: 15px;
          font-variant-numeric: tabular-nums;
        }

        .qris-close-button {
          width: 100%;
          min-height: 48px;
          border: 0;
          border-radius: 10px;
          color: #fff;
          background: #2563eb;
          font-size: 14px;
          font-weight: 900;
          cursor: pointer;
        }

        .qris-expired {
          margin-bottom: 15px;
          padding: 12px;
          border-radius: 10px;
          color: #991b1b;
          background: #fef2f2;
          font-size: 12px;
          line-height: 1.6;
        }

        /* MODAL EBOOK SUDAH DIMILIKI */
        .owned-overlay {
          position: fixed;
          inset: 0;
          z-index: 100000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(15, 23, 42, .72);
          backdrop-filter: blur(5px);
        }

        .owned-modal {
          width: 100%;
          max-width: 420px;
          padding: 30px 25px;
          border-radius: 20px;
          background: #fff;
          text-align: center;
          box-shadow: 0 25px 80px rgba(0,0,0,.25);
          animation: ownedModalIn .2s ease-out;
        }

        @keyframes ownedModalIn {
          from {
            opacity: 0;
            transform: translateY(12px) scale(.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .owned-icon {
          display: flex;
          width: 76px;
          height: 76px;
          align-items: center;
          justify-content: center;
          margin: 0 auto 18px;
          border-radius: 50%;
          color: #2563eb;
          background: #eff6ff;
          font-size: 34px;
        }

        .owned-modal h2 {
          margin: 0 0 12px;
          color: #172033;
          font-size: 22px;
          font-weight: 900;
        }

        .owned-modal p {
          margin: 0 0 24px;
          color: #64748b;
          font-size: 14px;
          line-height: 1.7;
        }

        .owned-dashboard-button,
        .owned-close-button {
          display: flex;
          width: 100%;
          min-height: 49px;
          align-items: center;
          justify-content: center;
          border-radius: 11px;
          font-size: 14px;
          font-weight: 900;
          text-decoration: none;
          cursor: pointer;
        }

        .owned-dashboard-button {
          border: 0;
          color: #fff;
          background: #2563eb;
        }

        .owned-dashboard-button:hover {
          background: #1d4ed8;
        }

        .owned-close-button {
          margin-top: 11px;
          border: 1px solid #e2e8f0;
          color: #475569;
          background: #fff;
        }

        .owned-close-button:hover {
          background: #f8fafc;
        }

        @media (max-width: 760px) {
          .checkout-container {
            width: min(100% - 28px, 540px);
          }

          .checkout-main { padding: 30px 0 45px; }

          .checkout-heading { text-align: left; }

          .checkout-grid { grid-template-columns: 1fr; }

          .checkout-card { padding: 21px; }

          .checkout-product { gap: 13px; }

          .checkout-cover {
            width: 88px;
            height: 116px;
            flex-basis: 88px;
          }

          .qris-modal {
            padding: 23px 17px;
            border-radius: 17px;
          }

          .qris-modal h2 { font-size: 21px; }
          .qris-image { width: min(290px, 72vw); }
        }

        .checkout-member-link {
          color: #2563eb;
          text-decoration: none;
          font-size: 13px;
          font-weight: 700;
          transition: color 0.2s ease;
          white-space: nowrap;
        }

        .checkout-member-link:hover {
          color: #1d4ed8;
          text-decoration: underline;
        }

        @media (max-width: 480px) {
          .checkout-member-link {
            font-size: 11px;
          }
        }
      `}</style>

      {checkingPaymentReturn && (
        <div
          role="status"
          aria-live="polite"
          aria-busy="true"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            background: "rgba(248, 250, 252, 0.97)",
            textAlign: "center",
          }}
        >
          <div style={{ width: "100%", maxWidth: 390 }}>
            <div
              aria-hidden="true"
              style={{
                width: 48,
                height: 48,
                margin: "0 auto 22px",
                border: "4px solid #dbeafe",
                borderTopColor: "#2563eb",
                borderRadius: "50%",
                animation: "checkout-payment-spin 0.8s linear infinite",
              }}
            />
            <h2 style={{ margin: "0 0 10px", color: "#0f172a", fontSize: 21 }}>
              Pembayaran berhasil diterima
            </h2>
            <p style={{ margin: 0, color: "#475569", lineHeight: 1.7 }}>
              Kami sedang memverifikasi transaksi dan menyiapkan akses ebook Anda.
              Mohon tunggu, Anda akan diarahkan ke Dashboard secara otomatis.
            </p>
          </div>
        </div>
      )}

      <header className="checkout-header">
        <div className="checkout-container checkout-header-inner">
          <a
            href={`/ebook/${encodeURIComponent(ebook.slug)}`}
            className="checkout-brand"
          >
            IdeBisnisPro
          </a>

          {authenticated && order && (
            <Link href="/" className="checkout-member-link">
              Masuk ke Halaman Member
            </Link>
          )}
        </div>
      </header>

      <section className="checkout-main checkout-container">
        <Link
          href="/template.html?view=ebook"
          className="checkout-back-link"
        >
          <span aria-hidden="true">←</span>
          Kembali ke Halaman Produk
        </Link>

        <div className="checkout-heading">
          <h1>Selesaikan Pembelian Ebook Anda</h1>
          <p>
            Satu langkah lagi untuk mendapatkan ebook pilihan Anda.
            Buat akun pembeli agar ebook dapat tersimpan di perpustakaan
            digital IdeBisnisPro.
          </p>
        </div>

        <div className="checkout-grid">
          <section className="checkout-card">
            {authenticated ? (
              <div className="checkout-already">
                <h2>Akun Anda Siap Digunakan</h2>
                <p>
                  Anda sudah masuk sebagai <strong>{email}</strong>.
                  {order
                    ? " Pesanan Anda sudah dibuat."
                    : " Lanjutkan untuk membuat pesanan dan membuka pembayaran."}
                </p>

                {!order && (
                  <button
                    type="button"
                    className="checkout-button"
                    onClick={createOrder}
                    disabled={creatingOrder}
                  >
                    {creatingOrder
                      ? "Membuat Pesanan..."
                      : "Buat Pesanan & Pilih Pembayaran"}
                  </button>
                )}

                {order && (
                  <div className="checkout-pending">
                    <strong>Pesanan berhasil dibuat</strong>
                    <p>
                      Nomor pesanan: {order.id}
                      <br />
                      Total: {formatRupiah(order.totalAmount)}
                    </p>

                    <button
                      type="button"
                      className="checkout-button"
                      onClick={() => setShowQrisModal(true)}
                    >
                      Lihat Pilihan Pembayaran
                    </button>
                  </div>
                )}
              </div>
            ) : checkingSession ? (
              <div className="checkout-already">
                <h2>Memeriksa akun...</h2>
                <p>Mohon tunggu sebentar.</p>
              </div>
            ) : (
              <>
                <h2>
                  {mode === "register"
                    ? "Buat Akun Pembeli"
                    : "Masuk ke Akun Anda"}
                </h2>

                <p className="checkout-subtitle">
                  {mode === "register"
                    ? "Data ini digunakan untuk membuat akun dan menghubungkan pembelian ebook dengan perpustakaan digital Anda."
                    : "Masuk menggunakan email dan password akun IdeBisnisPro Anda untuk melanjutkan pembelian."}
                </p>

                {error && (
                  <div className="checkout-error" role="alert">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit}>
                  {mode === "register" && (
                    <div className="checkout-field">
                      <label htmlFor="checkout-name">
                        Nama lengkap
                      </label>
                      <input
                        id="checkout-name"
                        type="text"
                        autoComplete="name"
                        maxLength={100}
                        placeholder="Masukkan nama lengkap"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="checkout-field">
                    <label htmlFor="checkout-email">
                      Alamat email
                    </label>
                    <input
                      id="checkout-email"
                      type="email"
                      autoComplete="email"
                      maxLength={254}
                      placeholder="nama@email.com"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>

                  <div className="checkout-field">
                    <label htmlFor="checkout-password">
                      Password
                    </label>
                    <input
                      id="checkout-password"
                      type="password"
                      autoComplete={
                        mode === "register"
                          ? "new-password"
                          : "current-password"
                      }
                      minLength={mode === "register" ? 8 : undefined}
                      maxLength={128}
                      placeholder={
                        mode === "register"
                          ? "Minimal 8 karakter"
                          : "Masukkan password akun"
                      }
                      value={password}
                      onChange={(event) =>
                        setPassword(event.target.value)
                      }
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className="checkout-button"
                    disabled={loading || creatingOrder}
                  >
                    {loading
                      ? "Memproses akun..."
                      : mode === "register"
                        ? "Daftar & Lanjutkan Checkout"
                        : "Login & Lanjutkan Checkout"}
                  </button>
                </form>

                <p className="checkout-switch">
                  {mode === "register" ? (
                    <>
                      Sudah punya akun?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setMode("login");
                          setError("");
                          setPassword("");
                        }}
                      >
                        Login di sini
                      </button>
                    </>
                  ) : (
                    <>
                      Belum punya akun?{" "}
                      <button
                        type="button"
                        onClick={() => {
                          setMode("register");
                          setError("");
                          setPassword("");
                        }}
                      >
                        Daftar sekarang
                      </button>
                    </>
                  )}
                </p>
              </>
            )}

            {error && authenticated && (
              <div className="checkout-error" role="alert">
                {error}
              </div>
            )}
            {paymentMessage && (
              <div className="checkout-success" role="status">
                {paymentMessage}
              </div>
            )}

            <div className="checkout-reasons">
              <div className="checkout-reason">
                <span className="checkout-check">✓</span>
                <span>
                  <strong>Menyimpan ebook.</strong> Ebook yang berhasil
                  dibeli akan terhubung dengan perpustakaan akun Anda.
                </span>
              </div>

              <div className="checkout-reason">
                <span className="checkout-check">✓</span>
                <span>
                  <strong>Akses kembali.</strong> Gunakan akun untuk
                  membuka ebook melalui dashboard IdeBisnisPro.
                </span>
              </div>

              <div className="checkout-reason">
                <span className="checkout-check">✓</span>
                <span>
                  <strong>Riwayat transaksi.</strong> Pesanan dan status
                  pembayaran dapat diperiksa melalui akun Anda.
                </span>
              </div>
            </div>
          </section>

          <aside className="checkout-card">
            <h2>Ringkasan Pesanan</h2>
            <p className="checkout-subtitle">
              Periksa kembali ebook yang akan Anda dapatkan.
            </p>

            <div className="checkout-product">
              <Image
                src={ebook.coverUrl}
                alt={`Cover ${ebook.title}`}
                width={700}
                height={900}
                unoptimized
                className="checkout-cover"
              />

              <div>
                <h3>{ebook.title}</h3>
                <p>
                  Ebook digital PDF
                  <br />
                  Akses melalui perpustakaan IdeBisnisPro
                </p>
              </div>
            </div>

            {/* INPUT VOUCHER DISKON KONSUMEN / AGEN */}
            <div
              style={{
                marginTop: 22,
                padding: 15,
                border: "1px solid #dbeafe",
                borderRadius: 12,
                background: "#f8fbff",
              }}
            >
              <label
                htmlFor="checkout-voucher"
                style={{
                  display: "block",
                  marginBottom: 8,
                  color: "#1e3a8a",
                  fontSize: 13,
                  fontWeight: 900,
                }}
              >
                Punya Kode Voucher Diskon?
              </label>

              <div style={{ display: "flex", gap: 8 }}>
                <input
                  id="checkout-voucher"
                  type="text"
                  value={voucherCode}
                  onChange={(event) =>
                    setVoucherCode(event.target.value.toUpperCase())
                  }
                  placeholder="Masukkan kode voucher"
                  maxLength={40}
                  disabled={!!order || creatingOrder || loading}
                  style={{
                    width: "100%",
                    minWidth: 0,
                    height: 44,
                    padding: "0 12px",
                    border: "1px solid #cbd5e1",
                    borderRadius: 9,
                    outline: "none",
                    fontSize: 13,
                    fontWeight: 700,
                    textTransform: "uppercase",
                  }}
                />
              </div>

              <p
                style={{
                  margin: "8px 0 0",
                  color: "#64748b",
                  fontSize: 11,
                  lineHeight: 1.6,
                }}
              >
                Kode voucher anggota maupun voucher agen akan diperiksa otomatis. Besaran diskon mengikuti persentase dan sisa batas diskon voucher.
              </p>

              {order?.voucherCode && (
                <div
                  style={{
                    marginTop: 10,
                    color: "#15803d",
                    fontSize: 12,
                    fontWeight: 800,
                  }}
                >
                  ✓ Voucher {order.voucherCode} berhasil diterapkan.
                </div>
              )}
            </div>

            <div className="checkout-price">
              {hasDiscount && (
                <div className="checkout-price-row">
                  <span>Harga normal</span>
                  <strong>
                    <s>{formatRupiah(ebook.price)}</s>
                  </strong>
                </div>
              )}

              {order && Number(order.voucherDiscountAmount || 0) > 0 && (
                <div className="checkout-price-row">
                  <span style={{ color: "#15803d" }}>
                    Diskon Voucher Agen
                  </span>
                  <strong style={{ color: "#15803d" }}>
                    -{formatRupiah(order.voucherDiscountAmount || 0)}
                  </strong>
                </div>
              )}

              <div className="checkout-price-row">
                <span>
                  {hasDiscount ? "Harga setelah diskon" : "Harga ebook"}
                </span>
                <strong>
                  {ebook.isFree
                    ? "Gratis"
                    : formatRupiah(
                        order ? order.totalAmount : ebook.finalPrice
                      )}
                </strong>
              </div>

              <div className="checkout-price-row">
                <span>Biaya tambahan</span>
                <strong>Rp0</strong>
              </div>

              <div className="checkout-total">
                <span>Total pembayaran</span>
                <strong>
                  {ebook.isFree
                    ? "Rp0"
                    : formatRupiah(ebook.finalPrice)}
                </strong>
              </div>
            </div>

            <div className="checkout-secure">
              <strong>Informasi penting</strong>
              <br />
              Setelah akun berhasil dibuat, pesanan akan dibuat otomatis.
              Anda dapat memilih pembayaran otomatis melalui Midtrans atau
              QRIS manual yang diverifikasi oleh admin. Ebook akan tersedia
              setelah pembayaran berhasil diverifikasi.
            </div>
          </aside>
        </div>
      </section>

      <footer className="checkout-footer">
        © {new Date().getFullYear()} IdeBisnisPro. Platform Edukasi &
        Ekosistem Bisnis.
      </footer>

      {/* MODAL EBOOK SUDAH DIMILIKI */}
      {showAlreadyOwnedModal && (
        <div
          className="owned-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="owned-modal-title"
          onClick={() => setShowAlreadyOwnedModal(false)}
        >
          <div
            className="owned-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="owned-icon">
              <span aria-hidden="true">✓</span>
            </div>

            <h2 id="owned-modal-title">
              Ebook Sudah Dimiliki
            </h2>

            <p>
              Anda sudah memiliki ebook ini di perpustakaan
              IdeBisnisPro. Silakan masuk ke dashboard member
              untuk mulai membaca ebook tersebut.
            </p>

            <Link
              href="/"
              className="owned-dashboard-button"
            >
              Kembali ke Dashboard Member
            </Link>

            <button
              type="button"
              className="owned-close-button"
              onClick={() => setShowAlreadyOwnedModal(false)}
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* MODAL PEMBAYARAN QRIS */}
      {showQrisModal && order && (
        <div
          className="qris-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="qris-title"
        >
          <div className="qris-modal">
            <button
              type="button"
              className="qris-close"
              aria-label="Tutup modal"
              onClick={() => setShowQrisModal(false)}
            >
              ×
            </button>

            <div className="qris-status">
              <span>●</span>
              {order.status === "WAITING_ADMIN_VERIFICATION" || order.proofImageUrl
                ? "BUKTI QRIS TERKIRIM"
                : "MENUNGGU PEMBAYARAN"}
            </div>

            <h2 id="qris-title">Pilih Metode Pembayaran</h2>

            <p className="qris-description">
              {order.status === "WAITING_ADMIN_VERIFICATION" || order.proofImageUrl
                ? "Bukti pembayaran QRIS Anda sudah diterima. Pesanan sedang diperiksa admin."
                : "Pesanan berhasil dibuat. Pilih Midtrans untuk konfirmasi otomatis atau QRIS manual dengan pemeriksaan admin."}
            </p>

            <div className="qris-amount-box">
              <span className="qris-amount-label">Total yang harus dibayar</span>
              <strong className="qris-amount">{formatRupiah(order.totalAmount)}</strong>
            </div>

            {order.status === "WAITING_ADMIN_VERIFICATION" || order.proofImageUrl ? (
              <div className="qris-expired" style={{ color: "#065f46", background: "#ecfdf5" }}>
                <strong>Bukti pembayaran berhasil dikirim.</strong>
                <br />
                Pesanan Anda sedang menunggu verifikasi admin. Tidak perlu mengirim bukti pembayaran lagi.
              </div>
            ) : remainingMs > 0 ? (
              <div className="qris-image-wrap">
                <button type="button" className="qris-close-button" onClick={() => void startMidtransPayment(order)} disabled={startingPayment || manualProofSubmitted} style={{ width: "100%", marginTop: 0, opacity: startingPayment ? 0.7 : 1 }}>
                  {startingPayment ? "Menghubungkan ke Midtrans..." : "Bayar Otomatis melalui Midtrans"}
                </button>
                {order.midtransPaymentStarted ? (
                  <p style={{ margin: "14px 0 0", color: "#92400e", background: "#fffbeb", borderRadius: 9, padding: 11, fontSize: 12, lineHeight: 1.6 }}>Transaksi Midtrans untuk pesanan ini sudah dibuat. Selesaikan pembayaran melalui Midtrans; QRIS manual tidak dapat dipilih untuk pesanan yang sama.</p>
                ) : (
                <div style={{ borderTop: "1px solid #e2e8f0", margin: "18px 0", paddingTop: 16 }}>
                  <p style={{ margin: "0 0 12px", color: "#334155", textAlign: "center", fontSize: 13, fontWeight: 700 }}>Atau gunakan QRIS manual</p>
                  <Image src="https://oueeehmoihvdlijfhpdg.supabase.co/storage/v1/object/public/ptbsr-QR/ptbsr-qris.svg" alt="QRIS IdeBisnisPro" width={190} height={190} unoptimized style={{ display: "block", width: 190, maxWidth: "100%", height: "auto", margin: "0 auto 12px" }} />
                  <p style={{ margin: "0 0 10px", color: "#475569", textAlign: "center", fontSize: 12 }}>Bayar tepat sesuai nominal, lalu unggah bukti pembayaran. Admin akan memeriksa pembayaran secara manual.</p>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setManualProofFile(e.target.files?.[0] || null)} disabled={manualProofSubmitted || manualProofUploading} style={{ display: "block", width: "100%", fontSize: 12, marginBottom: 10 }} />
                  <button type="button" className="qris-close-button" onClick={() => void submitManualProof()} disabled={!manualProofFile || manualProofUploading || manualProofSubmitted || startingPayment} style={{ width: "100%", marginTop: 0, background: "#0f766e", opacity: !manualProofFile || manualProofUploading || manualProofSubmitted ? 0.6 : 1 }}>
                    {manualProofUploading ? "Mengunggah bukti..." : manualProofSubmitted ? "Bukti terkirim — menunggu admin" : "Kirim Bukti QRIS Manual"}
                  </button>
                </div>
                )}
                {paymentMessage && <p role="status" style={{ color: "#047857", fontSize: 12, marginTop: 12, textAlign: "center" }}>{paymentMessage}</p>}
                {paymentError && <p role="alert" style={{ color: "#b91c1c", fontSize: 12, marginTop: 12, textAlign: "center" }}>{paymentError}</p>}
              </div>
            ) : (
              <div className="qris-expired">Waktu pembayaran pesanan ini telah berakhir. Silakan periksa status pesanan sebelum membuat pesanan baru.</div>
            )}

            <div className="qris-order">
              <strong>Nomor Pesanan</strong>
              <br />
              {order.id}
            </div>

            {order.status !== "WAITING_ADMIN_VERIFICATION" && !order.proofImageUrl && (
              <>
                <div className="qris-countdown">
                  Batas waktu pembayaran:
                  <br />
                  <strong>{formatRemainingTime(remainingMs)}</strong>
                </div>

                <div className="qris-instructions">
                  <strong>Petunjuk pembayaran</strong>
                  1. Untuk pembayaran otomatis, klik tombol Midtrans dan selesaikan transaksi di halaman penyedia pembayaran.
                  <br />
                  2. Untuk QRIS manual, pindai kode QR, bayar sesuai nominal, lalu unggah bukti pembayaran.
                  <br />
                  3. Pembayaran Midtrans dikonfirmasi otomatis; bukti QRIS manual diperiksa admin.
                </div>
              </>
            )}

            <button
              type="button"
              className="qris-close-button"
              onClick={() => setShowQrisModal(false)}
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
