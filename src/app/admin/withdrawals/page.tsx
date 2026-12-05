
"use client";

import { useCallback, useEffect, useState } from "react";

type Withdrawal = {
  id: string;
  userId: string;
  amount: number;
  status: string;
  bankName: string;
  bankAccountNumber: string;
  bankAccountName: string;
  notes: string | null;
  processedBy: string | null;
  processedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  paidBy: string | null;
  paidAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    memberStatus: string;
  };
};

type WithdrawalAction = "APPROVE" | "REJECT" | "MARK_PAID";

const money = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);

const dateText = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "-";

export default function AdminWithdrawalsPage() {
  const [items, setItems] = useState<Withdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("PENDING");

  const loadWithdrawals = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/admin/withdrawals", {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        if (response.status === 401 || response.status === 403) {
          window.location.replace("/admin/login");
          return;
        }

        throw new Error(
          result.message || "Gagal memuat penarikan."
        );
      }

      setItems(result.data || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat penarikan."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWithdrawals();
  }, [loadWithdrawals]);

  async function processWithdrawal(
    item: Withdrawal,
    action: WithdrawalAction
  ) {
    if (
      action === "APPROVE" &&
      item.status !== "PENDING"
    ) {
      setError("Hanya pengajuan yang menunggu verifikasi yang dapat disetujui.");
      return;
    }

    if (
      action === "REJECT" &&
      item.status !== "PENDING"
    ) {
      setError("Hanya pengajuan yang menunggu verifikasi yang dapat ditolak.");
      return;
    }

    if (
      action === "MARK_PAID" &&
      item.status !== "APPROVED"
    ) {
      setError("Hanya penarikan yang sudah disetujui yang dapat dikonfirmasi pembayarannya.");
      return;
    }

    let reason = "";

    if (action === "APPROVE") {
      const confirmed = window.confirm(
        `Setujui pengajuan penarikan sebesar ${money(item.amount)} ` +
          `milik ${item.user?.name || item.bankAccountName}? ` +
          "Persetujuan ini belum berarti transfer bank sudah dilakukan."
      );

      if (!confirmed) return;
    }

    if (action === "REJECT") {
      const answer = window.prompt(
        "Masukkan alasan penolakan pengajuan:"
      );

      if (answer === null) return;

      reason = answer.trim();

      if (!reason) {
        setError("Alasan penolakan wajib diisi.");
        return;
      }

      if (reason.length > 500) {
        setError("Alasan maksimal 500 karakter.");
        return;
      }

      const confirmed = window.confirm(
        "Yakin ingin menolak pengajuan penarikan ini?"
      );

      if (!confirmed) return;
    }

    if (action === "MARK_PAID") {
      const confirmed = window.confirm(
        `Konfirmasi bahwa transfer sebesar ${money(item.amount)} ` +
          `kepada ${item.bankAccountName} melalui ${item.bankName} ` +
          `nomor rekening ${item.bankAccountNumber} ` +
          "benar-benar sudah selesai dilakukan? " +
          "Tindakan ini akan mencatat penarikan sebagai SUDAH DIBAYAR."
      );

      if (!confirmed) return;
    }

    setBusyId(item.id);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/admin/withdrawals", {
        method: "PATCH",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: item.id,
          action,
          ...(action === "REJECT" ? { reason } : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Gagal memproses penarikan."
        );
      }

      setNotice(
        result.message || "Penarikan berhasil diproses."
      );

      await loadWithdrawals();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memproses penarikan."
      );
    } finally {
      setBusyId("");
    }
  }

  const pendingItems = items.filter(
    (item) => item.status === "PENDING"
  );

  const approvedItems = items.filter(
    (item) => item.status === "APPROVED"
  );

  const paidItems = items.filter(
    (item) => item.status === "PAID"
  );

  const rejectedItems = items.filter(
    (item) => item.status === "REJECTED"
  );

  const pendingAmount = pendingItems.reduce(
    (sum, item) => sum + item.amount,
    0
  );

  const approvedAmount = approvedItems.reduce(
    (sum, item) => sum + item.amount,
    0
  );

  const paidAmount = paidItems.reduce(
    (sum, item) => sum + item.amount,
    0
  );

  const visibleItems = items.filter((item) => {
    if (filter === "PENDING") return item.status === "PENDING";
    if (filter === "APPROVED") return item.status === "APPROVED";
    if (filter === "PAID") return item.status === "PAID";
    if (filter === "REJECTED") return item.status === "REJECTED";
    return true;
  });

  return (
    <div className="withdraw-page">
      <header className="withdraw-page-header">
        <div>
          <div className="withdraw-breadcrumb">
            ADMINISTRATOR / KEUANGAN
          </div>
          <h1 className="withdraw-page-title">
            Penarikan Saldo Member
          </h1>
          <p className="withdraw-page-subtitle">
            Kelola persetujuan penarikan dan konfirmasi transfer kepada member.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadWithdrawals()}
          disabled={loading || busyId !== ""}
          className="withdraw-refresh"
        >
          {loading ? "Memuat..." : "↻ Muat Ulang"}
        </button>
      </header>

      {error && (
        <div role="alert" className="withdraw-alert withdraw-alert-error">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="withdraw-alert withdraw-alert-success">
          {notice}
        </div>
      )}

      <section className="withdraw-stats">
        <Stat label="Total Pengajuan Dimuat" value={items.length} />
        <Stat label="Menunggu Verifikasi" value={pendingItems.length} />
        <Stat label="Disetujui Belum Dibayar" value={approvedItems.length} />
        <Stat label="Sudah Dibayar" value={paidItems.length} />
        <Stat label="Ditolak" value={rejectedItems.length} />
        <Stat
          label="Nominal Menunggu"
          value={money(pendingAmount)}
          moneyValue
        />
        <Stat
          label="Nominal Disetujui"
          value={money(approvedAmount)}
          moneyValue
        />
        <Stat
          label="Nominal Sudah Dibayar"
          value={money(paidAmount)}
          moneyValue
        />
      </section>

      <section className="withdraw-panel">
        <div className="withdraw-panel-header">
          <div>
            <h2 className="withdraw-panel-title">
              Daftar Penarikan
            </h2>
            <p className="withdraw-panel-description">
              Setujui pengajuan terlebih dahulu. Konfirmasikan pembayaran hanya setelah transfer benar-benar selesai.
            </p>
          </div>

          <label className="withdraw-filter">
            <span>Status pengajuan</span>
            <select
              aria-label="Filter status penarikan"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="PENDING">Menunggu verifikasi</option>
              <option value="APPROVED">Disetujui, belum dibayar</option>
              <option value="PAID">Sudah dibayar</option>
              <option value="REJECTED">Ditolak</option>
              <option value="ALL">Semua status</option>
            </select>
          </label>
        </div>

        {loading && (
          <p className="withdraw-muted">Memperbarui data...</p>
        )}

        {!loading && visibleItems.length === 0 ? (
          <div className="withdraw-empty">
            Tidak ada pengajuan pada status ini.
          </div>
        ) : (
          <>
            <div className="withdraw-table-wrap">
              <table className="withdraw-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Member</th>
                    <th>Nominal</th>
                    <th>Rekening Tujuan</th>
                    <th>Status</th>
                    <th>Riwayat Pemrosesan</th>
                    <th>Tindakan</th>
                  </tr>
                </thead>

                <tbody>
                  {visibleItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {dateText(item.createdAt)}
                        <div className="withdraw-muted">
                          ID: {item.id}
                        </div>
                      </td>

                      <td>
                        <strong>{item.user?.name || "-"}</strong>
                        <div className="withdraw-muted">
                          {item.user?.email || "-"}
                        </div>
                        <div className="withdraw-muted">
                          Status member: {item.user?.memberStatus || "-"}
                        </div>
                      </td>

                      <td>
                        <strong>{money(item.amount)}</strong>
                      </td>

                      <td>
                        <strong>{item.bankAccountName}</strong>
                        <div>{item.bankName}</div>
                        <div className="withdraw-muted">
                          {item.bankAccountNumber}
                        </div>
                      </td>

                      <td>
                        <StatusBadge status={item.status} />
                        {item.status === "REJECTED" && item.notes && (
                          <div className="withdraw-muted">
                            Alasan: {item.notes}
                          </div>
                        )}
                      </td>

                      <td>
                        <ProcessHistory item={item} />
                      </td>

                      <td>
                        <WithdrawalActions
                          item={item}
                          busyId={busyId}
                          onProcess={processWithdrawal}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="withdraw-mobile-cards">
              {visibleItems.map((item) => (
                <article className="withdraw-card" key={item.id}>
                  <div className="withdraw-card-top">
                    <div className="withdraw-id">
                      <span className="withdraw-card-label">
                        ID PENGAJUAN
                      </span>
                      <strong>{item.id}</strong>
                    </div>
                    <StatusBadge status={item.status} />
                  </div>

                  <div className="withdraw-amount">
                    {money(item.amount)}
                  </div>

                  <div className="withdraw-details">
                    <Detail label="Nama Member">
                      {item.user?.name || "-"}
                    </Detail>
                    <Detail label="Email">
                      {item.user?.email || "-"}
                    </Detail>
                    <Detail label="Status Member">
                      {item.user?.memberStatus || "-"}
                    </Detail>
                    <Detail label="Tanggal Pengajuan">
                      {dateText(item.createdAt)}
                    </Detail>
                    <Detail label="Bank">
                      {item.bankName}
                    </Detail>
                    <Detail label="Nomor Rekening">
                      {item.bankAccountNumber}
                    </Detail>
                    <Detail label="Nama Pemilik Rekening">
                      {item.bankAccountName}
                    </Detail>

                    <div className="withdraw-process-mobile">
                      <span className="withdraw-card-label">
                        RIWAYAT PEMROSESAN
                      </span>
                      <ProcessHistory item={item} />
                    </div>

                    {item.status === "REJECTED" && item.notes && (
                      <Detail label="Alasan Penolakan">
                        {item.notes}
                      </Detail>
                    )}
                  </div>

                  <WithdrawalActions
                    item={item}
                    busyId={busyId}
                    onProcess={processWithdrawal}
                  />
                </article>
              ))}
            </div>
          </>
        )}

        <div className="withdraw-legend">
          <div>
            <StatusBadge status="PENDING" />
            <span>Menunggu pemeriksaan admin</span>
          </div>
          <div>
            <StatusBadge status="APPROVED" />
            <span>Sudah disetujui, transfer belum dikonfirmasi</span>
          </div>
          <div>
            <StatusBadge status="PAID" />
            <span>Transfer sudah selesai dan dikonfirmasi</span>
          </div>
          <div>
            <StatusBadge status="REJECTED" />
            <span>Pengajuan ditolak</span>
          </div>
        </div>

        <p className="withdraw-footnote">
          Persetujuan pengajuan tidak melakukan transfer bank secara otomatis.
          Pastikan transfer benar-benar telah selesai sebelum menekan
          tombol Konfirmasi Sudah Dibayar. Setelah pembayaran dikonfirmasi,
          status penarikan tidak dapat diproses ulang melalui halaman ini.
        </p>
      </section>

      <style jsx global>{`
        .withdraw-page,
        .withdraw-page * {
          box-sizing: border-box;
        }

        .withdraw-page {
          width: 100%;
          min-width: 0;
          color: #19372b;
        }

        .withdraw-page-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 25px;
        }

        .withdraw-page-header > div {
          flex: 1;
          min-width: 0;
        }

        .withdraw-breadcrumb {
          color: #718078;
          font-size: 12px;
        }

        .withdraw-page-title {
          margin: 7px 0;
          font-size: 26px;
          line-height: 1.3;
          overflow-wrap: anywhere;
        }

        .withdraw-page-subtitle {
          margin: 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.6;
        }

        .withdraw-refresh {
          min-height: 42px;
          padding: 11px 14px;
          border: 1px solid #d7e2da;
          border-radius: 8px;
          background: white;
          color: #19372b;
          font-weight: 700;
          cursor: pointer;
        }

        .withdraw-refresh:disabled {
          cursor: wait;
          opacity: 0.65;
        }

        .withdraw-alert {
          margin-bottom: 16px;
          padding: 13px;
          border-radius: 9px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .withdraw-alert-error {
          background: #fff0f0;
          color: #a52323;
        }

        .withdraw-alert-success {
          background: #e7f7ed;
          color: #176b43;
        }

        .withdraw-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
          gap: 14px;
          margin-bottom: 22px;
        }

        .withdraw-stat {
          min-width: 0;
          padding: 19px;
          border: 1px solid #e2eae4;
          border-radius: 12px;
          background: white;
        }

        .withdraw-stat-label {
          color: #718078;
          font-size: 12px;
          line-height: 1.5;
        }

        .withdraw-stat-value {
          display: block;
          margin-top: 9px;
          font-size: 26px;
          line-height: 1.3;
          overflow-wrap: anywhere;
        }

        .withdraw-panel {
          min-width: 0;
          padding: 20px;
          border: 1px solid #e2eae4;
          border-radius: 13px;
          background: white;
        }

        .withdraw-panel-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
          margin-bottom: 18px;
        }

        .withdraw-panel-title {
          margin: 0;
          font-size: 19px;
        }

        .withdraw-panel-description {
          margin: 8px 0 0;
          color: #718078;
          font-size: 13px;
          line-height: 1.6;
        }

        .withdraw-filter {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 12px;
          font-weight: 700;
        }

        .withdraw-filter select {
          max-width: 100%;
          min-height: 42px;
          padding: 10px 12px;
          border: 1px solid #d7e2da;
          border-radius: 8px;
          background: white;
          color: #19372b;
        }

        .withdraw-table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        .withdraw-table {
          width: 100%;
          min-width: 1200px;
          border-collapse: collapse;
          font-size: 12px;
        }

        .withdraw-table th {
          padding: 13px;
          border-bottom: 1px solid #e2eae4;
          background: #f3f7f4;
          text-align: left;
          white-space: nowrap;
        }

        .withdraw-table td {
          padding: 13px;
          border-bottom: 1px solid #edf1ee;
          vertical-align: top;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .withdraw-muted {
          margin-top: 5px;
          color: #718078;
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .withdraw-empty {
          padding: 28px;
          border-radius: 9px;
          background: #f7faf8;
          color: #718078;
          text-align: center;
        }

        .withdraw-mobile-cards {
          display: none;
        }

        .withdraw-footnote {
          margin-top: 18px;
          color: #718078;
          font-size: 11px;
          line-height: 1.7;
        }

        .withdraw-detail {
          display: grid;
          gap: 5px;
          min-width: 0;
          font-size: 13px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .withdraw-actions {
          display: flex;
          flex-direction: column;
          gap: 7px;
          min-width: 125px;
        }

        .withdraw-actions button {
          min-height: 36px;
          padding: 9px 11px;
          border-radius: 7px;
          font-size: 12px;
          font-weight: 700;
          line-height: 1.4;
          cursor: pointer;
        }

        .withdraw-actions button:disabled {
          cursor: wait;
          opacity: 0.6;
        }

        .withdraw-approve {
          border: 0;
          background: #176b4d;
          color: white;
        }

        .withdraw-reject {
          border: 1px solid #f2cccc;
          background: #fff0f0;
          color: #a52323;
        }

        .withdraw-paid {
          border: 0;
          background: #2563eb;
          color: white;
        }

        .withdraw-process-history {
          display: grid;
          gap: 9px;
          min-width: 150px;
        }

        .withdraw-process-item {
          display: grid;
          gap: 2px;
          line-height: 1.5;
        }

        .withdraw-process-item strong {
          font-size: 11px;
        }

        .withdraw-process-item span {
          color: #718078;
          font-size: 11px;
        }

        .withdraw-process-mobile {
          display: grid;
          gap: 9px;
          padding-top: 10px;
          border-top: 1px solid #edf1ee;
        }

        .withdraw-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 13px 20px;
          margin-top: 20px;
          padding: 15px;
          border-radius: 9px;
          background: #f7faf8;
        }

        .withdraw-legend > div {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 7px;
          color: #52645a;
          font-size: 11px;
        }

        @media (max-width: 768px) {
          .withdraw-page-header {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
            margin-bottom: 16px;
          }

          .withdraw-breadcrumb {
            display: none;
          }

          .withdraw-page-title {
            margin: 4px 0;
            font-size: 19px;
          }

          .withdraw-page-subtitle {
            font-size: 12px;
          }

          .withdraw-refresh {
            width: 100%;
            min-height: 42px;
          }

          .withdraw-stats {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 10px;
            margin-bottom: 16px;
          }

          .withdraw-stat {
            padding: 13px;
          }

          .withdraw-stat-value {
            font-size: 21px;
          }

          .withdraw-panel {
            padding: 14px;
            border-radius: 11px;
          }

          .withdraw-panel-header {
            align-items: stretch;
            flex-direction: column;
            gap: 12px;
          }

          .withdraw-panel-title {
            font-size: 18px;
          }

          .withdraw-panel-description {
            font-size: 12px;
          }

          .withdraw-filter {
            align-items: stretch;
            flex-direction: column;
            gap: 6px;
          }

          .withdraw-filter select {
            width: 100%;
            min-height: 44px;
          }

          .withdraw-table-wrap {
            display: none;
          }

          .withdraw-mobile-cards {
            display: grid;
            gap: 12px;
          }

          .withdraw-card {
            min-width: 0;
            padding: 14px;
            border: 1px solid #e2eae4;
            border-radius: 11px;
            background: white;
          }

          .withdraw-card-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 10px;
            padding-bottom: 13px;
            border-bottom: 1px solid #edf1ee;
          }

          .withdraw-id {
            display: grid;
            min-width: 0;
            gap: 5px;
          }

          .withdraw-id strong {
            font-size: 12px;
            overflow-wrap: anywhere;
          }

          .withdraw-card-label {
            color: #718078;
            font-size: 10px;
            font-weight: 700;
            letter-spacing: 0.5px;
          }

          .withdraw-amount {
            margin: 14px 0;
            color: #176b4d;
            font-size: 21px;
            font-weight: 800;
            overflow-wrap: anywhere;
          }

          .withdraw-details {
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 12px;
            padding-bottom: 14px;
          }

          .withdraw-actions {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 8px;
            padding-top: 12px;
            border-top: 1px solid #edf1ee;
          }

          .withdraw-actions button {
            min-height: 42px;
          }

          .withdraw-legend {
            display: grid;
            gap: 11px;
            padding: 12px;
          }
        }

        @media (max-width: 380px) {
          .withdraw-stats {
            grid-template-columns: minmax(0, 1fr);
          }

          .withdraw-stat-value {
            font-size: 23px;
          }

          .withdraw-panel {
            padding: 11px;
          }

          .withdraw-card {
            padding: 11px;
          }
        }
      `}</style>
    </div>
  );
}

function Stat({
  label,
  value,
  moneyValue = false,
}: {
  label: string;
  value: number | string;
  moneyValue?: boolean;
}) {
  return (
    <article className="withdraw-stat">
      <div className="withdraw-stat-label">{label}</div>
      <strong
        className="withdraw-stat-value"
        style={moneyValue ? { fontSize: 19 } : undefined}
      >
        {value}
      </strong>
    </article>
  );
}

function Detail({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="withdraw-detail">
      <span className="withdraw-card-label">{label}</span>
      <span>{children}</span>
    </div>
  );
}

function ProcessHistory({ item }: { item: Withdrawal }) {
  return (
    <div className="withdraw-process-history">
      {item.approvedAt && (
        <div className="withdraw-process-item">
          <strong>Disetujui</strong>
          <span>{dateText(item.approvedAt)}</span>
          {item.approvedBy && (
            <span>ID admin: {item.approvedBy}</span>
          )}
        </div>
      )}

      {item.paidAt && (
        <div className="withdraw-process-item">
          <strong>Sudah dibayar</strong>
          <span>{dateText(item.paidAt)}</span>
          {item.paidBy && (
            <span>ID admin: {item.paidBy}</span>
          )}
        </div>
      )}

      {item.rejectedAt && (
        <div className="withdraw-process-item">
          <strong>Ditolak</strong>
          <span>{dateText(item.rejectedAt)}</span>
          {item.rejectedBy && (
            <span>ID admin: {item.rejectedBy}</span>
          )}
        </div>
      )}

      {!item.approvedAt &&
        !item.paidAt &&
        !item.rejectedAt && (
          <div className="withdraw-process-item">
            <strong>
              {item.processedAt ? "Pemrosesan lama" : "Belum diproses"}
            </strong>
            <span>{dateText(item.processedAt)}</span>
            {item.processedBy && (
              <span>ID admin: {item.processedBy}</span>
            )}
          </div>
        )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const appearance =
    status === "PENDING"
      ? { background: "#fff4d9", color: "#8a5b00" }
      : status === "APPROVED"
        ? { background: "#e3f7e9", color: "#176b43" }
        : status === "PAID"
          ? { background: "#e5efff", color: "#1d4ed8" }
          : status === "REJECTED"
            ? { background: "#ffe8e8", color: "#a52323" }
            : { background: "#edf1ee", color: "#334155" };

  const label =
    status === "PENDING"
      ? "Menunggu"
      : status === "APPROVED"
        ? "Disetujui"
        : status === "PAID"
          ? "Sudah Dibayar"
          : status === "REJECTED"
            ? "Ditolak"
            : status;

  return (
    <span
      style={{
        display: "inline-block",
        borderRadius: 20,
        padding: "6px 9px",
        fontSize: 10,
        fontWeight: 800,
        whiteSpace: "nowrap",
        ...appearance,
      }}
    >
      {label}
    </span>
  );
}

function WithdrawalActions({
  item,
  busyId,
  onProcess,
}: {
  item: Withdrawal;
  busyId: string;
  onProcess: (
    item: Withdrawal,
    action: WithdrawalAction
  ) => void | Promise<void>;
}) {
  const isBusy = busyId === item.id;
  const anyBusy = busyId !== "";

  if (item.status === "PENDING") {
    return (
      <div className="withdraw-actions">
        <button
          type="button"
          disabled={anyBusy}
          onClick={() => void onProcess(item, "APPROVE")}
          className="withdraw-approve"
        >
          {isBusy ? "Memproses..." : "Setujui"}
        </button>

        <button
          type="button"
          disabled={anyBusy}
          onClick={() => void onProcess(item, "REJECT")}
          className="withdraw-reject"
        >
          Tolak
        </button>
      </div>
    );
  }

  if (item.status === "APPROVED") {
    return (
      <div className="withdraw-actions">
        <button
          type="button"
          disabled={anyBusy}
          onClick={() => void onProcess(item, "MARK_PAID")}
          className="withdraw-paid"
        >
          {isBusy ? "Memproses..." : "Konfirmasi Sudah Dibayar"}
        </button>
      </div>
    );
  }

  if (item.status === "PAID") {
    return (
      <span className="withdraw-muted">
        <strong>Pembayaran selesai</strong>
      </span>
    );
  }

  return (
    <span className="withdraw-muted">
      Tidak ada tindakan
    </span>
  );
}
