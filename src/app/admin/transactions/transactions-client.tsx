"use client";

import { useCallback, useEffect, useState } from "react";

type Order = {
  id: string;
  totalAmount: number;
  status: string;
  proofImageUrl: string | null;
  createdAt: string;
  orderType?: "EBOOK" | "AGENT_PACKAGE";
  package?: {
    level: string;
    price: number;
    quota: number;
    status: string;
    startAt: string;
    endAt: string;
  } | null;
  user: {
    name: string;
    email: string;
    memberStatus: string;
  };
};

const money = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const dateText = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  });

const canVerifyOrder = (status: string) =>
  status === "PENDING_QRIS" ||
  status === "WAITING_ADMIN_VERIFICATION";

const isAgentOrder = (order: Order) =>
  order.orderType === "AGENT_PACKAGE" || Boolean(order.package);

export default function AdminTransactionsPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [accessChecking, setAccessChecking] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("PENDING");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setAccessChecking(true);
    setError("");

    try {
      const response = await fetch("/api/admin/orders", {
        cache: "no-store",
        credentials: "same-origin",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        if (response.status === 401 || response.status === 403) {
          window.location.replace("/admin/login");
          return;
        }

        throw new Error(result.message || "Gagal memuat order.");
      }

      setOrders(result.data || []);
      setAccessChecking(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
      setAccessChecking(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function verifyOrder(order: Order) {
    const orderDescription = isAgentOrder(order)
      ? `paket agen ${order.package?.level ?? ""}`
      : "ebook";

    const confirmed = window.confirm(
      `Pastikan pembayaran ${orderDescription} dengan ID ${order.id} sebesar ${money(
        order.totalAmount
      )} benar-benar telah diterima. Lanjutkan verifikasi?`
    );

    if (!confirmed) return;

    setBusyId(order.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/orders/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ orderId: order.id }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Verifikasi gagal.");
      }

      setNotice(
        `Pembayaran berhasil diverifikasi. Komisi dibuat: ${
          result.data?.commissionsCreated ?? 0
        }.`
      );

      await loadOrders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Verifikasi gagal."
      );
    } finally {
      setBusyId("");
    }
  }

  async function rejectOrder(order: Order) {
    const reasonInput = window.prompt(
      `Masukkan alasan penolakan order ${order.id}.\n\nKosongkan jika tidak ingin memberikan alasan.`
    );

    if (reasonInput === null) return;

    const reason = reasonInput.trim();

    if (reason.length > 500) {
      setError("Alasan penolakan maksimal 500 karakter.");
      return;
    }

    const confirmed = window.confirm(
      `Tolak pembayaran order ${order.id} sebesar ${money(
        order.totalAmount
      )}?\n\nPesanan ${
        isAgentOrder(order) ? "paket agen" : "ebook"
      } akan ditolak. Reservasi kuota agen akan dilepaskan jika tersedia.`
    );

    if (!confirmed) return;

    setBusyId(order.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/orders/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          orderId: order.id,
          reason,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Penolakan order gagal.");
      }

      setNotice(result.message || "Order berhasil ditolak.");

      await loadOrders();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Penolakan order gagal."
      );
    } finally {
      setBusyId("");
    }
  }

  const pending = orders.filter((order) =>
    canVerifyOrder(order.status)
  );

  const paid = orders.filter((order) => order.status === "PAID");

  const rejected = orders.filter(
    (order) => order.status === "REJECTED"
  );

  const visible = orders.filter((order) => {
    if (filter === "PENDING") return canVerifyOrder(order.status);
    if (filter === "PAID") return order.status === "PAID";
    if (filter === "REJECTED") return order.status === "REJECTED";
    return true;
  });

  if (accessChecking) {
    return (
      <div className="dashboard-loading">
        <span className="dashboard-spinner" />
        <p>Memeriksa akses administrator...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <div className="dashboard-heading">
        <div>
          <div className="dashboard-eyebrow">
            ADMINISTRATOR / KEUANGAN / TRANSAKSI
          </div>
          <h1>Transaksi</h1>
          <p>Kelola, periksa, dan verifikasi transaksi pembayaran member.</p>
        </div>

        <button
          type="button"
          className="dashboard-refresh"
          onClick={() => void loadOrders()}
          disabled={loading || busyId !== ""}
        >
          {loading ? "Memuat..." : "↻ Muat Ulang"}
        </button>
      </div>

      {error && (
        <div className="dashboard-alert dashboard-alert-error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="dashboard-alert dashboard-alert-success" role="status">
          {notice}
        </div>
      )}

      <div className="dashboard-stats">
        <Stat
          label="Menunggu Verifikasi"
          value={pending.length}
          icon="◷"
        />
        <Stat
          label="Pembayaran PAID"
          value={paid.length}
          icon="✓"
        />
        <Stat
          label="Order Ditolak"
          value={rejected.length}
          icon="×"
        />
        <Stat
          label="Total Order Dimuat"
          value={orders.length}
          icon="▤"
        />
      </div>

      <section className="dashboard-panel">
        <div className="dashboard-panel-header">
          <div>
            <h2>Daftar Pembayaran</h2>
            <p>
              Periksa bukti transaksi sebelum mengonfirmasi pembayaran.
            </p>
          </div>

          <select
            aria-label="Filter status pembayaran"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="PENDING">Menunggu Verifikasi</option>
            <option value="PAID">Sudah PAID</option>
            <option value="REJECTED">Ditolak</option>
            <option value="ALL">Semua Order</option>
          </select>
        </div>

        {loading ? (
          <div className="dashboard-empty">Memuat data transaksi...</div>
        ) : visible.length === 0 ? (
          <div className="dashboard-empty">
            Tidak ada order pada kategori ini.
          </div>
        ) : (
          <>
            <div className="dashboard-table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>ID Order / Tanggal</th>
                    <th>Pembeli</th>
                    <th>Jenis Pesanan</th>
                    <th>Nominal</th>
                    <th>Status</th>
                    <th>Bukti</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>

                <tbody>
                  {visible.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <strong>{order.id}</strong>
                        <span className="dashboard-muted">
                          {dateText(order.createdAt)}
                        </span>
                      </td>

                      <td>
                        <strong>{order.user.name}</strong>
                        <span className="dashboard-muted">
                          {order.user.email}
                        </span>
                        <span className="dashboard-muted">
                          Member: {order.user.memberStatus}
                        </span>
                      </td>

                      <td>
                        <OrderTypeInfo order={order} />
                      </td>

                      <td>
                        <strong>{money(order.totalAmount)}</strong>
                      </td>

                      <td>
                        <StatusBadge status={order.status} />
                      </td>

                      <td>
                        <ProofLink url={order.proofImageUrl} />
                      </td>

                      <td>
                        <OrderAction
                          order={order}
                          busyId={busyId}
                          onVerify={verifyOrder}
                          onReject={rejectOrder}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="dashboard-mobile-orders">
              {visible.map((order) => (
                <article className="dashboard-order-card" key={order.id}>
                  <div className="dashboard-order-card-top">
                    <div className="dashboard-order-id">
                      <span className="dashboard-label">ID ORDER</span>
                      <strong>{order.id}</strong>
                    </div>
                    <StatusBadge status={order.status} />
                  </div>

                  <div className="dashboard-order-details">
                    <div>
                      <span className="dashboard-label">JENIS PESANAN</span>
                      <OrderTypeInfo order={order} />
                    </div>

                    <div>
                      <span className="dashboard-label">PEMBELI</span>
                      <strong>{order.user.name}</strong>
                      <span className="dashboard-muted">
                        {order.user.email}
                      </span>
                    </div>

                    <div>
                      <span className="dashboard-label">NOMINAL</span>
                      <strong className="dashboard-amount">
                        {money(order.totalAmount)}
                      </strong>
                    </div>

                    <div>
                      <span className="dashboard-label">STATUS MEMBER</span>
                      <span>{order.user.memberStatus}</span>
                    </div>

                    <div>
                      <span className="dashboard-label">TANGGAL</span>
                      <span>{dateText(order.createdAt)}</span>
                    </div>
                  </div>

                  <div className="dashboard-order-actions">
                    <ProofLink url={order.proofImageUrl} />
                    <OrderAction
                      order={order}
                      busyId={busyId}
                      onVerify={verifyOrder}
                      onReject={rejectOrder}
                    />
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        <p className="dashboard-footnote">
          Verifikasi pembayaran hanya setelah dana benar-benar diterima.
          Penolakan order akan melepaskan reservasi kuota agen jika tersedia.
          Setiap tindakan tetap divalidasi oleh API di server.
        </p>
      </section>

      <PointPurchasesPanel />

      <style jsx global>{`
        .dashboard-page {
          width: 100%;
          min-width: 0;
          color: #19372b;
        }

        .dashboard-loading {
          min-height: 260px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          color: #718078;
          font-size: 13px;
        }

        .dashboard-spinner {
          width: 28px;
          height: 28px;
          border: 3px solid #dce9df;
          border-top-color: #176b4d;
          border-radius: 50%;
          animation: dashboard-spin 0.8s linear infinite;
        }

        @keyframes dashboard-spin {
          to { transform: rotate(360deg); }
        }

        .dashboard-heading {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          margin-bottom: 24px;
        }

        .dashboard-eyebrow {
          color: #718078;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 1px;
        }

        .dashboard-heading h1 {
          margin: 8px 0;
          font-size: 27px;
          line-height: 1.25;
          overflow-wrap: anywhere;
        }

        .dashboard-heading p,
        .dashboard-panel-header p {
          margin: 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.6;
        }

        .dashboard-refresh {
          flex-shrink: 0;
          min-height: 42px;
          padding: 10px 14px;
          border: 1px solid #d7e2da;
          border-radius: 8px;
          background: #fff;
          color: #19372b;
          font-weight: 700;
          cursor: pointer;
        }

        .dashboard-refresh:disabled {
          cursor: wait;
          opacity: 0.65;
        }

        .dashboard-alert {
          margin-bottom: 16px;
          padding: 13px 15px;
          border-radius: 9px;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .dashboard-alert-error {
          color: #a52323;
          background: #fff0f0;
        }

        .dashboard-alert-success {
          color: #176b43;
          background: #e7f7ed;
        }

        .dashboard-stats {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 15px;
          margin-bottom: 22px;
        }

        .dashboard-stat {
          min-width: 0;
          padding: 20px;
          border: 1px solid #e2eae4;
          border-radius: 12px;
          background: #fff;
        }

        .dashboard-stat-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 8px;
          color: #718078;
          font-size: 13px;
        }

        .dashboard-stat-icon {
          display: grid;
          width: 32px;
          height: 32px;
          flex-shrink: 0;
          place-items: center;
          border-radius: 9px;
          background: #e8f4ed;
          color: #176b4d;
          font-size: 17px;
          font-weight: 800;
        }

        .dashboard-stat-value {
          margin-top: 10px;
          font-size: 29px;
          font-weight: 800;
        }

        .dashboard-panel {
          min-width: 0;
          padding: 20px;
          border: 1px solid #e2eae4;
          border-radius: 13px;
          background: #fff;
        }

        .dashboard-panel-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 18px;
        }

        .dashboard-panel-header h2 {
          margin: 0 0 7px;
          font-size: 19px;
        }

        .dashboard-panel-header select {
          max-width: 100%;
          min-height: 42px;
          padding: 9px 12px;
          border: 1px solid #d7e2da;
          border-radius: 8px;
          background: #fff;
          color: #19372b;
        }

        .dashboard-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        .dashboard-table {
          width: 100%;
          min-width: 1050px;
          border-collapse: collapse;
          font-size: 12px;
        }

        .dashboard-table th {
          padding: 13px;
          border-bottom: 1px solid #e2eae4;
          background: #f3f7f4;
          text-align: left;
          white-space: nowrap;
        }

        .dashboard-table td {
          padding: 13px;
          border-bottom: 1px solid #edf1ee;
          vertical-align: top;
        }

        .dashboard-muted {
          display: block;
          margin-top: 5px;
          color: #718078;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .dashboard-badge {
          display: inline-block;
          max-width: 100%;
          padding: 6px 9px;
          border-radius: 20px;
          font-size: 10px;
          font-weight: 800;
          white-space: nowrap;
        }

        .dashboard-order-type {
          display: inline-block;
          padding: 6px 9px;
          border-radius: 6px;
          background: #eaf2ff;
          color: #2457a6;
          font-size: 10px;
          font-weight: 800;
          white-space: nowrap;
        }

        .dashboard-order-type-agent {
          background: #fff3df;
          color: #955b00;
        }

        .dashboard-package-info {
          display: grid;
          gap: 5px;
          min-width: 110px;
        }

        .dashboard-package-info strong {
          font-size: 12px;
        }

        .dashboard-package-info span {
          color: #718078;
          font-size: 11px;
        }

        .dashboard-proof {
          color: #176b4d;
          font-size: 12px;
          font-weight: 700;
        }

        .dashboard-action-group {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 7px;
        }

        .dashboard-action {
          min-height: 38px;
          padding: 9px 11px;
          border: 0;
          border-radius: 7px;
          background: #176b4d;
          color: #fff;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }

        .dashboard-action-reject {
          background: #fff0f0;
          color: #b42323;
          border: 1px solid #f3cccc;
        }

        .dashboard-action:disabled {
          cursor: wait;
          opacity: 0.6;
        }

        .dashboard-empty {
          padding: 28px 16px;
          border-radius: 9px;
          background: #f7faf8;
          color: #718078;
          text-align: center;
          font-size: 13px;
        }

        .dashboard-footnote {
          margin: 18px 0 0;
          color: #718078;
          font-size: 11px;
          line-height: 1.7;
        }

        .dashboard-mobile-orders {
          display: none;
        }

        @media (max-width: 1000px) {
          .dashboard-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 768px) {
          .dashboard-heading {
            align-items: flex-start;
            flex-direction: column;
            gap: 13px;
            margin-bottom: 18px;
          }

          .dashboard-heading h1 {
            font-size: 22px;
          }

          .dashboard-heading p {
            font-size: 12px;
          }

          .dashboard-refresh {
            width: 100%;
          }

          .dashboard-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
            margin-bottom: 16px;
          }

          .dashboard-stat {
            padding: 14px;
          }

          .dashboard-stat-top {
            font-size: 12px;
            line-height: 1.5;
          }

          .dashboard-stat-icon {
            width: 28px;
            height: 28px;
          }

          .dashboard-stat-value {
            font-size: 25px;
          }

          .dashboard-panel {
            padding: 14px;
            border-radius: 11px;
          }

          .dashboard-panel-header {
            align-items: stretch;
            flex-direction: column;
            gap: 12px;
          }

          .dashboard-panel-header h2 {
            font-size: 18px;
          }

          .dashboard-panel-header p {
            font-size: 12px;
          }

          .dashboard-panel-header select {
            width: 100%;
            min-height: 44px;
          }

          .dashboard-table-wrap {
            display: none;
          }

          .dashboard-mobile-orders {
            display: grid;
            gap: 12px;
          }

          .dashboard-order-card {
            min-width: 0;
            padding: 14px;
            border: 1px solid #e2eae4;
            border-radius: 11px;
            background: #fff;
          }

          .dashboard-order-card-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 10px;
            padding-bottom: 13px;
            border-bottom: 1px solid #edf1ee;
          }

          .dashboard-order-id {
            display: grid;
            min-width: 0;
            gap: 5px;
          }

          .dashboard-order-id strong {
            font-size: 12px;
            overflow-wrap: anywhere;
          }

          .dashboard-label {
            display: block;
            color: #718078;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.6px;
          }

          .dashboard-order-details {
            display: grid;
            gap: 13px;
            padding: 14px 0;
          }

          .dashboard-order-details > div {
            display: grid;
            gap: 5px;
            min-width: 0;
            font-size: 13px;
            overflow-wrap: anywhere;
          }

          .dashboard-amount {
            color: #176b4d;
            font-size: 19px;
          }

          .dashboard-order-actions {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding-top: 12px;
            border-top: 1px solid #edf1ee;
          }

          .dashboard-order-actions a,
          .dashboard-order-actions button {
            min-height: 42px;
            display: inline-flex;
            align-items: center;
          }

          .dashboard-action-group {
            width: 100%;
          }

          .dashboard-action-group button {
            flex: 1;
          }
        }

        @media (max-width: 380px) {
          .dashboard-stats {
            grid-template-columns: minmax(0, 1fr);
          }

          .dashboard-panel {
            padding: 11px;
          }

          .dashboard-order-card {
            padding: 11px;
          }

          .dashboard-order-card-top {
            flex-wrap: wrap;
          }

          .dashboard-action-group {
            flex-direction: column;
          }

          .dashboard-action-group button {
            width: 100%;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-spinner {
            animation: none;
          }
        }
      `}</style>
    </div>
  );
}


type PointPurchase = {
  id: string;
  packageName: string;
  points: number;
  amount: number;
  paymentReference: string | null;
  proofUrl: string | null;
  paymentMethod?: string | null;
  createdAt: string;
  user: { name: string; email: string };
};

function PointPurchasesPanel() {
  const [purchases, setPurchases] = useState<PointPurchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPurchases = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/points", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Pembelian poin gagal dimuat.");
      }
      setPurchases(result.data?.purchases ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPurchases();
  }, [loadPurchases]);

  async function processPurchase(purchase: PointPurchase, action: "VERIFY" | "REJECT") {
    let reason = "";
    if (action === "REJECT") {
      const value = window.prompt("Masukkan alasan penolakan pembelian poin.");
      if (value === null) return;
      reason = value.trim();
      if (reason.length > 500) {
        setError("Alasan penolakan maksimal 500 karakter.");
        return;
      }
    }
    const confirmed = window.confirm(
      action === "VERIFY"
        ? `Pastikan pembayaran pembelian ${purchase.points} poin sebesar ${money(purchase.amount)} benar-benar diterima. Lanjutkan?`
        : `Tolak pembelian ${purchase.points} poin sebesar ${money(purchase.amount)}?`
    );
    if (!confirmed) return;

    setBusyId(purchase.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/points", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          purchaseId: purchase.id,
          action,
          reason,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Pembelian poin gagal diproses.");
      }
      setNotice(
        action === "VERIFY"
          ? `Pembelian berhasil diverifikasi. ${result.data?.points ?? purchase.points} poin telah ditambahkan.`
          : "Pembelian poin berhasil ditolak."
      );
      await loadPurchases();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <section className="point-purchase-panel">
      <div className="point-purchase-heading">
        <div>
          <h2>Pembelian Poin AI</h2>
          <p>Transaksi pembelian poin AI yang menunggu pembayaran atau pemeriksaan Admin.</p>
        </div>
        <button type="button" onClick={() => void loadPurchases()} disabled={loading || busyId !== ""}>
          {loading ? "Memuat..." : "Muat ulang"}
        </button>
      </div>
      {error && <p className="point-purchase-alert is-error" role="alert">{error}</p>}
      {notice && <p className="point-purchase-alert is-success" role="status">{notice}</p>}
      {loading ? (
        <div className="point-purchase-empty">Memuat pembelian poin...</div>
      ) : purchases.length === 0 ? (
        <div className="point-purchase-empty">Tidak ada pembelian poin yang menunggu proses.</div>
      ) : (
        <div className="point-purchase-list">
          {purchases.map((purchase) => {
            const automatic = purchase.paymentMethod === "MIDTRANS";
            return (
              <article className="point-purchase-row" key={purchase.id}>
                <div className="point-purchase-member">
                  <strong>{purchase.user.name || "Anggota"}</strong>
                  <span>{purchase.user.email}</span>
                  <small>{purchase.packageName} · {purchase.points.toLocaleString("id-ID")} poin</small>
                  {purchase.paymentReference && <small>Referensi: {purchase.paymentReference}</small>}
                  {purchase.proofUrl && <a href={purchase.proofUrl} target="_blank" rel="noreferrer">Lihat bukti pembayaran</a>}
                </div>
                <div className="point-purchase-value">
                  <strong>{money(purchase.amount)}</strong>
                  <span>{new Date(purchase.createdAt).toLocaleString("id-ID")}</span>
                  <small>{automatic ? "Midtrans · diproses otomatis" : "QRIS manual"}</small>
                </div>
                <div className="point-purchase-actions">
                  {automatic ? (
                    <span className="point-purchase-automatic">Menunggu konfirmasi Midtrans</span>
                  ) : (
                    <>
                      <button type="button" disabled={busyId !== ""} onClick={() => void processPurchase(purchase, "VERIFY")}>
                        {busyId === purchase.id ? "Memproses..." : "Verifikasi"}
                      </button>
                      <button type="button" className="is-reject" disabled={busyId !== ""} onClick={() => void processPurchase(purchase, "REJECT")}>
                        Tolak
                      </button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      <style jsx>{`
        .point-purchase-panel { margin-top: 22px; padding: 20px; border: 1px solid #e2eae4; border-radius: 13px; background: #fff; color: #19372b; }
        .point-purchase-heading { display:flex; align-items:center; justify-content:space-between; gap:14px; margin-bottom:15px; }
        .point-purchase-heading h2 { margin:0 0 6px; font-size:19px; }
        .point-purchase-heading p { margin:0; color:#718078; font-size:12px; line-height:1.6; }
        .point-purchase-heading button,.point-purchase-actions button { min-height:38px; padding:8px 12px; border:1px solid #d7e2da; border-radius:7px; background:#fff; color:#19372b; font-size:12px; font-weight:700; cursor:pointer; }
        .point-purchase-actions button:first-child { border-color:#176b4d; background:#176b4d; color:#fff; }
        .point-purchase-actions .is-reject { border-color:#f3cccc; background:#fff0f0; color:#a52323; }
        .point-purchase-actions button:disabled,.point-purchase-heading button:disabled { opacity:.55; cursor:wait; }
        .point-purchase-empty { padding:20px; border-radius:9px; background:#f7faf8; color:#718078; text-align:center; font-size:13px; }
        .point-purchase-alert { margin:0 0 12px; padding:10px 12px; border-radius:8px; font-size:12px; }
        .point-purchase-alert.is-error { background:#fff0f0; color:#a52323; }
        .point-purchase-alert.is-success { background:#e7f7ed; color:#176b43; }
        .point-purchase-row { display:grid; grid-template-columns:minmax(0,1.4fr) minmax(150px,.7fr) auto; align-items:center; gap:16px; padding:15px 0; border-top:1px solid #edf1ee; }
        .point-purchase-member>* ,.point-purchase-value>* { display:block; }
        .point-purchase-member strong,.point-purchase-value strong { font-size:13px; }
        .point-purchase-member span,.point-purchase-member small,.point-purchase-value span,.point-purchase-value small { margin-top:4px; color:#718078; font-size:11px; }
        .point-purchase-member a { margin-top:6px; color:#176b4d; font-size:11px; font-weight:700; }
        .point-purchase-actions { display:flex; flex-wrap:wrap; gap:7px; justify-content:flex-end; }
        .point-purchase-automatic { color:#718078; font-size:11px; font-weight:700; }
        @media(max-width:760px) { .point-purchase-row { grid-template-columns:1fr 1fr; gap:10px; } .point-purchase-actions { grid-column:1/-1; justify-content:flex-start; } }
        @media(max-width:520px) { .point-purchase-panel { padding:14px; } .point-purchase-heading { align-items:stretch; flex-direction:column; } .point-purchase-heading button { width:100%; } .point-purchase-row { grid-template-columns:1fr; } .point-purchase-actions { grid-column:auto; } }
      `}</style>
    </section>
  );
}

function OrderTypeInfo({ order }: { order: Order }) {
  if (!isAgentOrder(order)) {
    return (
      <span className="dashboard-order-type">
        PEMBELIAN EBOOK
      </span>
    );
  }

  return (
    <div className="dashboard-package-info">
      <span className="dashboard-order-type dashboard-order-type-agent">
        PAKET AGEN
      </span>
      <strong>{order.package?.level ?? "Paket Agen"}</strong>
      <span>
        Kuota: {order.package?.quota?.toLocaleString("id-ID") ?? "-"} ebook
      </span>
      <span>
        Harga: {money(order.package?.price ?? order.totalAmount)}
      </span>
    </div>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: string;
}) {
  return (
    <article className="dashboard-stat">
      <div className="dashboard-stat-top">
        <span>{label}</span>
        <span className="dashboard-stat-icon" aria-hidden="true">
          {icon}
        </span>
      </div>
      <div className="dashboard-stat-value">{value}</div>
    </article>
  );
}

function StatusBadge({ status }: { status: string }) {
  let background = "#edf1ee";
  let color = "#52635a";

  if (canVerifyOrder(status)) {
    background = "#fff0d3";
    color = "#875800";
  } else if (status === "PAID") {
    background = "#e1f5e8";
    color = "#176b43";
  } else if (status === "REJECTED") {
    background = "#fff0f0";
    color = "#b42323";
  } else if (status === "EXPIRED") {
    background = "#edf1ee";
    color = "#68766e";
  }

  return (
    <span
      className="dashboard-badge"
      style={{ background, color }}
    >
      {status}
    </span>
  );
}

function ProofLink({ url }: { url: string | null }) {
  if (!url) {
    return <span className="dashboard-muted">Belum tersedia</span>;
  }

  return (
    <a
      className="dashboard-proof"
      href={url}
      target="_blank"
      rel="noreferrer"
    >
      Lihat Bukti
    </a>
  );
}

function OrderAction({
  order,
  busyId,
  onVerify,
  onReject,
}: {
  order: Order;
  busyId: string;
  onVerify: (order: Order) => void | Promise<void>;
  onReject: (order: Order) => void | Promise<void>;
}) {
  if (!canVerifyOrder(order.status)) {
    return <span className="dashboard-muted">Tidak ada tindakan</span>;
  }

  const busy = busyId === order.id;
  const anotherOrderBusy = busyId !== "" && !busy;

  return (
    <div className="dashboard-action-group">
      <button
        type="button"
        className="dashboard-action"
        disabled={busyId !== ""}
        onClick={() => void onVerify(order)}
      >
        {busy ? "Memproses..." : "Verifikasi"}
      </button>

      <button
        type="button"
        className="dashboard-action dashboard-action-reject"
        disabled={anotherOrderBusy || busy}
        onClick={() => void onReject(order)}
      >
        {busy ? "Memproses..." : "Tolak"}
      </button>
    </div>
  );
}