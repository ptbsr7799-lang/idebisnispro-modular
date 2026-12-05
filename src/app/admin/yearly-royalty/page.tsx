
"use client";

import { useCallback, useEffect, useState } from "react";

type Agent = {
  agentId: string;
  name: string;
  email: string;
  contractId: string;
  packageLevel: string;
  packageName: string;
  profitShareUnits: number;
  amount: number;
};

type RoyaltyData = {
  year: number;
  determinationAt: string;
  determinationDate: string;
  financial: {
    totalCashIn: number;
    totalCommissionExpense: number;
    totalOperatingExpense: number;
    totalNetProfit: number;
  };
  profitSharing: {
    percentage: number;
    totalPool: number;
    totalShares: number;
    valuePerShare: number;
    totalAllocated: number;
    roundingRemainder: number;
    eligibleAgentCount: number;
  };
  agents: Agent[];
  finalization: {
    isFinalized: boolean;
    distributedAt: string | null;
    finalizedBy: string | null;
  };
};

const formatRupiah = (value: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value || 0);

const formatNumber = (value: number) =>
  new Intl.NumberFormat("id-ID").format(value || 0);

const formatDateTime = (value: string | null) => {
  if (!value) return "-";

  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value));
};

export default function YearlyRoyaltyPage() {
  const currentYear = new Date().getFullYear();

  const [year, setYear] = useState(currentYear);
  const [determinationDate, setDeterminationDate] = useState(
    `${currentYear}-12-31`
  );

  const [data, setData] = useState<RoyaltyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [finalizing, setFinalizing] = useState(false);
  const [error, setError] = useState("");

  const loadData = useCallback(
    async (selectedYear: number, selectedDate: string) => {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          year: String(selectedYear),
          determinationDate: selectedDate,
        });

        const response = await fetch(
          `/api/admin/yearly-royalty?${params.toString()}`,
          {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Gagal mengambil data pembagian hasil."
          );
        }

        const responseData = result.data as RoyaltyData;

        setData(responseData);

        // Jika sudah final, gunakan tanggal yang tersimpan.
        if (
          responseData.finalization.isFinalized &&
          responseData.determinationDate !== selectedDate
        ) {
          setDeterminationDate(responseData.determinationDate);
        }
      } catch (err) {
        setData(null);
        setError(
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengambil data."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadData(year, determinationDate);
  }, [year, determinationDate, loadData]);

  async function handleFinalize() {
    if (!data || data.finalization.isFinalized || finalizing) {
      return;
    }

    const confirmed = window.confirm(
      `Apakah Anda yakin ingin memfinalisasi pembagian hasil agen tahun ${year}?\n\n` +
        `Dana pembagian hasil: ${formatRupiah(
          data.profitSharing.totalPool
        )}\n` +
        `Jumlah agen: ${data.profitSharing.eligibleAgentCount}\n\n` +
        "Setelah difinalisasi, hasil akan dikunci dan tidak dapat dihitung ulang."
    );

    if (!confirmed) return;

    setFinalizing(true);
    setError("");

    try {
      const response = await fetch("/api/admin/yearly-royalty", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          year,
          determinationDate,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Finalisasi pembagian hasil gagal."
        );
      }

      window.alert(
        result.message ||
          "Pembagian hasil berhasil difinalisasi dan dikunci."
      );

      await loadData(year, determinationDate);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat finalisasi.";

      setError(message);
      window.alert(message);
    } finally {
      setFinalizing(false);
    }
  }

  const finalized = Boolean(data?.finalization.isFinalized);

  return (
    <div className="royalty-page">
      <div className="royalty-heading">
        <div>
          <h1>Pembagian Hasil Agen</h1>
          <p>
            Perhitungan dan pembagian hasil tahunan berdasarkan
            jumlah saham agen yang memenuhi syarat.
          </p>
        </div>

        <button
          type="button"
          className="royalty-refresh"
          onClick={() => void loadData(year, determinationDate)}
          disabled={loading || finalizing}
        >
          ↻ Perbarui Data
        </button>
      </div>

      <section className="royalty-filter">
        <div className="royalty-field">
          <label htmlFor="royalty-year">Tahun Laporan</label>
          <select
            id="royalty-year"
            value={year}
            disabled={finalized || loading || finalizing}
            onChange={(event) => {
              const selectedYear = Number(event.target.value);
              setYear(selectedYear);
              setDeterminationDate(`${selectedYear}-12-31`);
              setData(null);
            }}
          >
            {Array.from(
              { length: 8 },
              (_, index) => currentYear - index
            ).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>

        <div className="royalty-field">
          <label htmlFor="royalty-date">
            Tanggal Penentuan Hak Agen
          </label>
          <input
            id="royalty-date"
            type="date"
            value={determinationDate}
            min={`${year}-01-01`}
            max={`${year}-12-31`}
            disabled={finalized || loading || finalizing}
            onChange={(event) =>
              setDeterminationDate(event.target.value)
            }
          />
        </div>

        <div className="royalty-date-info">
          <span>Waktu penentuan</span>
          <strong>23:59 WIB</strong>
          <small>
            Hak agen ditentukan berdasarkan kontrak yang berlaku
            pada akhir tanggal tersebut.
          </small>
        </div>
      </section>

      {error && (
        <div className="royalty-error">
          <strong>Terjadi kesalahan</strong>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void loadData(year, determinationDate)}
          >
            Coba Lagi
          </button>
        </div>
      )}

      {loading && (
        <div className="royalty-loading">
          <div className="royalty-spinner" />
          <p>Menghitung data pembagian hasil...</p>
        </div>
      )}

      {!loading && data && (
        <>
          <section
            className={`royalty-status ${
              finalized ? "is-finalized" : "is-preview"
            }`}
          >
            <div className="royalty-status-icon">
              {finalized ? "✓" : "i"}
            </div>

            <div className="royalty-status-content">
              <strong>
                {finalized
                  ? "Pembagian Hasil Sudah Difinalisasi"
                  : "Pratinjau Pembagian Hasil"}
              </strong>

              <p>
                {finalized
                  ? "Data pembagian hasil sudah dikunci. Nilai ditampilkan dari catatan audit finalisasi."
                  : "Data masih berupa pratinjau dan dapat berubah mengikuti data keuangan serta kontrak agen."}
              </p>

              {finalized && (
                <small>
                  Difinalisasi:{" "}
                  {formatDateTime(data.finalization.distributedAt)}
                  {" · "}
                  ID Admin: {data.finalization.finalizedBy || "-"}
                </small>
              )}
            </div>
          </section>

          <div className="royalty-section-title">
            <div>
              <h2>Ringkasan Keuangan Tahunan</h2>
              <p>
                Dasar perhitungan laba bersih perusahaan tahun {year}.
              </p>
            </div>
          </div>

          <section className="royalty-financial-grid">
            <div className="royalty-card">
              <span>Total Pemasukan</span>
              <strong>
                {formatRupiah(data.financial.totalCashIn)}
              </strong>
              <small>Order dengan status PAID</small>
            </div>

            <div className="royalty-card">
              <span>Beban Komisi</span>
              <strong>
                {formatRupiah(
                  data.financial.totalCommissionExpense
                )}
              </strong>
              <small>Komisi referral dan penjualan agen</small>
            </div>

            <div className="royalty-card">
              <span>Biaya Operasional</span>
              <strong>
                {formatRupiah(
                  data.financial.totalOperatingExpense
                )}
              </strong>
              <small>Pengeluaran operasional tahunan</small>
            </div>

            <div className="royalty-card royalty-card-profit">
              <span>Laba Bersih</span>
              <strong>
                {formatRupiah(data.financial.totalNetProfit)}
              </strong>
              <small>
                Pemasukan dikurangi komisi dan operasional
              </small>
            </div>
          </section>

          <div className="royalty-section-title">
            <div>
              <h2>Perhitungan Pembagian Hasil</h2>
              <p>
                Alokasi dana sebesar{" "}
                {data.profitSharing.percentage}% dari laba bersih
                positif.
              </p>
            </div>
          </div>

          <section className="royalty-pool-card">
            <div className="royalty-pool-main">
              <span>Total Dana Pembagian Hasil</span>
              <strong>
                {formatRupiah(data.profitSharing.totalPool)}
              </strong>
              <small>
                {data.profitSharing.percentage}% dari laba bersih
                positif perusahaan.
              </small>
            </div>

            <div className="royalty-pool-details">
              <div>
                <span>Total Saham</span>
                <strong>
                  {formatNumber(data.profitSharing.totalShares)}
                </strong>
              </div>

              <div>
                <span>Nilai per Saham</span>
                <strong>
                  {formatRupiah(
                    data.profitSharing.valuePerShare
                  )}
                </strong>
              </div>

              <div>
                <span>Total Dialokasikan</span>
                <strong>
                  {formatRupiah(
                    data.profitSharing.totalAllocated
                  )}
                </strong>
              </div>

              <div>
                <span>Sisa Pembulatan</span>
                <strong>
                  {formatRupiah(
                    data.profitSharing.roundingRemainder
                  )}
                </strong>
              </div>
            </div>
          </section>

          <div className="royalty-section-title royalty-agent-title">
            <div>
              <h2>Daftar Agen Penerima</h2>
              <p>
                {formatNumber(
                  data.profitSharing.eligibleAgentCount
                )}{" "}
                agen memenuhi persyaratan pada tanggal penentuan.
              </p>
            </div>

            <div className="royalty-agent-count">
              {data.profitSharing.eligibleAgentCount} Agen
            </div>
          </div>

          {data.agents.length > 0 ? (
            <>
              <div className="royalty-table-wrap">
                <table className="royalty-table">
                  <thead>
                    <tr>
                      <th>No.</th>
                      <th>Nama Agen</th>
                      <th>Paket</th>
                      <th>Jumlah Saham</th>
                      <th>Hak Pembagian Hasil</th>
                    </tr>
                  </thead>

                  <tbody>
                    {data.agents.map((agent, index) => (
                      <tr key={agent.agentId}>
                        <td>{index + 1}</td>
                        <td>
                          <strong>{agent.name}</strong>
                          <small>{agent.email}</small>
                        </td>
                        <td>
                          <span
                            className={`royalty-package royalty-${agent.packageLevel.toLowerCase()}`}
                          >
                            {agent.packageName}
                          </span>
                        </td>
                        <td>
                          <strong>
                            {formatNumber(agent.profitShareUnits)}
                          </strong>
                          <small>saham</small>
                        </td>
                        <td className="royalty-amount">
                          {formatRupiah(agent.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>

                  <tfoot>
                    <tr>
                      <td colSpan={3}>Total</td>
                      <td>
                        {formatNumber(
                          data.profitSharing.totalShares
                        )}{" "}
                        saham
                      </td>
                      <td>
                        {formatRupiah(
                          data.profitSharing.totalAllocated
                        )}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div className="royalty-mobile-agents">
                {data.agents.map((agent, index) => (
                  <div
                    className="royalty-mobile-agent"
                    key={agent.agentId}
                  >
                    <div className="royalty-mobile-agent-top">
                      <span>#{index + 1}</span>
                      <span
                        className={`royalty-package royalty-${agent.packageLevel.toLowerCase()}`}
                      >
                        {agent.packageName}
                      </span>
                    </div>

                    <strong>{agent.name}</strong>
                    <small>{agent.email}</small>

                    <div className="royalty-mobile-agent-bottom">
                      <div>
                        <span>Jumlah Saham</span>
                        <strong>
                          {formatNumber(agent.profitShareUnits)}
                        </strong>
                      </div>

                      <div>
                        <span>Hak Pembagian</span>
                        <strong className="royalty-amount">
                          {formatRupiah(agent.amount)}
                        </strong>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="royalty-empty">
              <div>◎</div>
              <strong>Belum Ada Agen yang Memenuhi Syarat</strong>
              <p>
                Tidak ditemukan kontrak agen yang memenuhi
                persyaratan pada tanggal penentuan tersebut.
              </p>
            </div>
          )}

          <section className="royalty-finalize-panel">
            <div>
              <h3>
                {finalized
                  ? "Finalisasi Telah Selesai"
                  : "Finalisasi Pembagian Hasil"}
              </h3>

              <p>
                {finalized
                  ? "Hasil pembagian tahun ini telah tersimpan dan terkunci. Tidak ada pembayaran otomatis yang dilakukan."
                  : "Periksa kembali seluruh data sebelum melakukan finalisasi. Setelah dikunci, hasil tidak dapat difinalisasi ulang."}
              </p>
            </div>

            <button
              type="button"
              className="royalty-finalize-button"
              onClick={() => void handleFinalize()}
              disabled={
                finalized ||
                finalizing ||
                loading ||
                data.profitSharing.totalShares <= 0
              }
            >
              {finalizing
                ? "Memproses Finalisasi..."
                : finalized
                  ? "✓ Sudah Difinalisasi"
                  : "Finalisasi dan Kunci Hasil"}
            </button>

            {!finalized &&
              data.profitSharing.totalShares <= 0 && (
                <small className="royalty-finalize-warning">
                  Finalisasi belum dapat dilakukan karena belum
                  ada agen yang memenuhi syarat.
                </small>
              )}
          </section>

          <section className="royalty-notes">
            <h3>Catatan Perhitungan</h3>
            <ul>
              <li>
                Dana pembagian hasil adalah 10% dari laba bersih
                positif.
              </li>
              <li>
                Hak saham mengacu pada nilai{" "}
                <code>profitShareUnits</code> di database paket agen.
              </li>
              <li>
                Agen harus memiliki kontrak yang telah diaktifkan
                dan berlaku pada tanggal penentuan.
              </li>
              <li>
                Kontrak berstatus ACTIVE maupun EXPIRED dapat
                memenuhi syarat jika masa kontraknya mencakup
                tanggal penentuan.
              </li>
              <li>
                Nilai per saham dibulatkan ke bawah ke rupiah
                penuh. Sisa pembulatan tidak dialokasikan.
              </li>
              <li>
                Finalisasi hanya menyimpan hak pembagian hasil,
                bukan melakukan transfer atau pembayaran otomatis.
              </li>
            </ul>
          </section>
        </>
      )}

      <style jsx global>{`
        .royalty-page {
          color: #172033;
          width: 100%;
          max-width: 1500px;
          margin: 0 auto;
          padding: 4px 0 30px;
        }

        .royalty-heading {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 20px;
          margin-bottom: 24px;
        }

        .royalty-heading h1 {
          margin: 0 0 7px;
          font-size: 25px;
          font-weight: 800;
          letter-spacing: -0.6px;
        }

        .royalty-heading p,
        .royalty-section-title p {
          margin: 0;
          color: #748094;
          font-size: 13px;
          line-height: 1.6;
        }

        .royalty-refresh {
          border: 1px solid #dce3ed;
          background: #fff;
          color: #344256;
          border-radius: 9px;
          padding: 10px 15px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }

        .royalty-refresh:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .royalty-filter {
          display: grid;
          grid-template-columns: 180px 220px minmax(200px, 1fr);
          gap: 16px;
          align-items: end;
          padding: 18px;
          margin-bottom: 22px;
          background: #fff;
          border: 1px solid #e8edf3;
          border-radius: 13px;
        }

        .royalty-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .royalty-field label {
          color: #647187;
          font-size: 11px;
          font-weight: 700;
        }

        .royalty-field input,
        .royalty-field select {
          width: 100%;
          height: 41px;
          border: 1px solid #dce3ed;
          border-radius: 8px;
          padding: 0 11px;
          background: #fff;
          color: #172033;
          font-size: 13px;
          outline: none;
        }

        .royalty-field input:focus,
        .royalty-field select:focus {
          border-color: #2563eb;
        }

        .royalty-field input:disabled,
        .royalty-field select:disabled {
          background: #f3f5f8;
          cursor: not-allowed;
        }

        .royalty-date-info {
          display: flex;
          flex-direction: column;
          gap: 3px;
          padding: 2px 5px 3px;
        }

        .royalty-date-info span,
        .royalty-date-info small {
          color: #748094;
          font-size: 11px;
        }

        .royalty-date-info strong {
          color: #2563eb;
          font-size: 14px;
        }

        .royalty-error {
          padding: 16px;
          margin-bottom: 20px;
          background: #fff5f5;
          border: 1px solid #fecaca;
          border-radius: 10px;
          color: #991b1b;
        }

        .royalty-error p {
          font-size: 13px;
        }

        .royalty-error button {
          padding: 7px 12px;
          border: 0;
          border-radius: 6px;
          background: #991b1b;
          color: white;
          cursor: pointer;
        }

        .royalty-loading {
          min-height: 230px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          color: #718096;
          font-size: 13px;
        }

        .royalty-spinner {
          width: 30px;
          height: 30px;
          border: 3px solid #e3eaf4;
          border-top-color: #2563eb;
          border-radius: 50%;
          animation: royalty-spin 0.8s linear infinite;
        }

        @keyframes royalty-spin {
          to {
            transform: rotate(360deg);
          }
        }

        .royalty-status {
          display: flex;
          align-items: flex-start;
          gap: 13px;
          padding: 16px 18px;
          margin-bottom: 25px;
          border-radius: 11px;
        }

        .royalty-status.is-preview {
          background: #eff6ff;
          border: 1px solid #dbeafe;
        }

        .royalty-status.is-finalized {
          background: #ecfdf5;
          border: 1px solid #bbf7d0;
        }

        .royalty-status-icon {
          width: 28px;
          height: 28px;
          flex: 0 0 28px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          font-weight: 800;
          background: #dbeafe;
          color: #1d4ed8;
        }

        .is-finalized .royalty-status-icon {
          background: #d1fae5;
          color: #047857;
        }

        .royalty-status-content strong {
          display: block;
          font-size: 13px;
          margin-bottom: 5px;
        }

        .royalty-status-content p {
          margin: 0;
          color: #647187;
          font-size: 12px;
          line-height: 1.6;
        }

        .royalty-status-content small {
          display: block;
          margin-top: 7px;
          color: #047857;
          font-size: 11px;
        }

        .royalty-section-title {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 15px;
          margin: 27px 0 14px;
        }

        .royalty-section-title h2 {
          margin: 0 0 5px;
          font-size: 17px;
          font-weight: 800;
          color: #1e293b;
        }

        .royalty-financial-grid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 13px;
        }

        .royalty-card {
          min-width: 0;
          padding: 18px 16px;
          background: #fff;
          border: 1px solid #e8edf3;
          border-radius: 12px;
        }

        .royalty-card span {
          display: block;
          color: #748094;
          font-size: 11px;
          font-weight: 600;
          margin-bottom: 12px;
        }

        .royalty-card strong {
          display: block;
          color: #1e293b;
          font-size: clamp(15px, 1.5vw, 20px);
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .royalty-card small {
          display: block;
          margin-top: 8px;
          color: #98a2b3;
          font-size: 10px;
          line-height: 1.5;
        }

        .royalty-card-profit {
          background: #f0fdf4;
          border-color: #bbf7d0;
        }

        .royalty-card-profit strong {
          color: #15803d;
        }

        .royalty-pool-card {
          display: grid;
          grid-template-columns: minmax(230px, 0.9fr) 1.5fr;
          gap: 25px;
          padding: 23px;
          background: #fff;
          border: 1px solid #e8edf3;
          border-radius: 13px;
        }

        .royalty-pool-main {
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding-right: 22px;
          border-right: 1px solid #e8edf3;
        }

        .royalty-pool-main span {
          color: #748094;
          font-size: 12px;
          font-weight: 600;
          margin-bottom: 11px;
        }

        .royalty-pool-main strong {
          color: #2563eb;
          font-size: clamp(23px, 3vw, 32px);
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .royalty-pool-main small {
          color: #98a2b3;
          font-size: 11px;
          margin-top: 9px;
        }

        .royalty-pool-details {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 20px;
        }

        .royalty-pool-details div {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .royalty-pool-details span {
          color: #748094;
          font-size: 11px;
        }

        .royalty-pool-details strong {
          color: #25334a;
          font-size: 15px;
          font-weight: 800;
          overflow-wrap: anywhere;
        }

        .royalty-agent-title {
          margin-top: 30px;
        }

        .royalty-agent-count {
          padding: 7px 12px;
          border-radius: 20px;
          background: #eff6ff;
          color: #2563eb;
          font-size: 11px;
          font-weight: 800;
          white-space: nowrap;
        }

        .royalty-table-wrap {
          width: 100%;
          overflow-x: auto;
          background: #fff;
          border: 1px solid #e8edf3;
          border-radius: 12px;
        }

        .royalty-table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
          min-width: 700px;
        }

        .royalty-table th {
          padding: 14px 15px;
          background: #f7f9fc;
          color: #647187;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }

        .royalty-table td {
          padding: 14px 15px;
          border-top: 1px solid #edf0f5;
          color: #344256;
          font-size: 12px;
        }

        .royalty-table td strong,
        .royalty-table td small {
          display: block;
        }

        .royalty-table td small {
          margin-top: 5px;
          color: #98a2b3;
          font-size: 10px;
        }

        .royalty-table tfoot td {
          background: #f8fafc;
          font-weight: 800;
          color: #25334a;
        }

        .royalty-package {
          display: inline-flex;
          padding: 5px 9px;
          border-radius: 6px;
          background: #eff6ff;
          color: #1d4ed8;
          font-size: 10px;
          font-weight: 800;
          white-space: nowrap;
        }

        .royalty-advance {
          background: #f3e8ff;
          color: #7e22ce;
        }

        .royalty-ultimate {
          background: #fef3c7;
          color: #92400e;
        }

        .royalty-amount {
          color: #15803d !important;
          font-weight: 800;
          white-space: nowrap;
        }

        .royalty-mobile-agents {
          display: none;
        }

        .royalty-empty {
          padding: 45px 20px;
          text-align: center;
          background: #fff;
          border: 1px solid #e8edf3;
          border-radius: 12px;
        }

        .royalty-empty div {
          font-size: 32px;
          color: #94a3b8;
          margin-bottom: 10px;
        }

        .royalty-empty strong {
          display: block;
          font-size: 14px;
          color: #344256;
        }

        .royalty-empty p {
          max-width: 430px;
          margin: 8px auto 0;
          color: #8490a3;
          font-size: 12px;
          line-height: 1.6;
        }

        .royalty-finalize-panel {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 18px;
          padding: 20px;
          margin-top: 25px;
          background: #fff;
          border: 1px solid #e8edf3;
          border-radius: 12px;
        }

        .royalty-finalize-panel > div {
          flex: 1;
          min-width: 220px;
        }

        .royalty-finalize-panel h3 {
          margin: 0 0 6px;
          font-size: 14px;
          font-weight: 800;
        }

        .royalty-finalize-panel p {
          margin: 0;
          color: #748094;
          font-size: 11px;
          line-height: 1.7;
        }

        .royalty-finalize-button {
          min-height: 42px;
          padding: 0 19px;
          border: 0;
          border-radius: 8px;
          background: #2563eb;
          color: #fff;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
        }

        .royalty-finalize-button:hover:not(:disabled) {
          background: #1d4ed8;
        }

        .royalty-finalize-button:disabled {
          background: #aab5c5;
          cursor: not-allowed;
        }

        .royalty-finalize-warning {
          width: 100%;
          color: #b45309;
          font-size: 11px;
        }

        .royalty-notes {
          margin-top: 20px;
          padding: 18px 20px;
          background: #f8fafc;
          border: 1px solid #e8edf3;
          border-radius: 11px;
        }

        .royalty-notes h3 {
          margin: 0 0 11px;
          font-size: 13px;
          font-weight: 800;
        }

        .royalty-notes ul {
          margin: 0;
          padding-left: 19px;
        }

        .royalty-notes li {
          padding: 3px 0;
          color: #647187;
          font-size: 11px;
          line-height: 1.65;
        }

        .royalty-notes code {
          color: #1d4ed8;
          font-size: 10px;
        }

        @media (max-width: 1050px) {
          .royalty-financial-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .royalty-filter {
            grid-template-columns: 1fr 1fr;
          }

          .royalty-date-info {
            grid-column: 1 / -1;
          }
        }

        @media (max-width: 650px) {
          .royalty-page {
            padding-top: 0;
          }

          .royalty-heading {
            flex-direction: column;
            gap: 12px;
            margin-bottom: 17px;
          }

          .royalty-heading h1 {
            font-size: 20px;
          }

          .royalty-heading p {
            font-size: 11px;
          }

          .royalty-refresh {
            width: 100%;
            min-height: 38px;
          }

          .royalty-filter {
            grid-template-columns: 1fr;
            gap: 13px;
            padding: 14px;
            margin-bottom: 17px;
          }

          .royalty-date-info {
            grid-column: auto;
            padding: 4px 0;
          }

          .royalty-section-title {
            margin-top: 22px;
          }

          .royalty-section-title h2 {
            font-size: 15px;
          }

          .royalty-section-title p {
            font-size: 11px;
          }

          .royalty-financial-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 9px;
          }

          .royalty-card {
            padding: 13px 11px;
          }

          .royalty-card span {
            font-size: 10px;
            margin-bottom: 9px;
          }

          .royalty-card strong {
            font-size: 15px;
          }

          .royalty-card small {
            font-size: 9px;
          }

          .royalty-pool-card {
            grid-template-columns: 1fr;
            gap: 19px;
            padding: 17px;
          }

          .royalty-pool-main {
            padding: 0 0 17px;
            border-right: 0;
            border-bottom: 1px solid #e8edf3;
          }

          .royalty-pool-main strong {
            font-size: 25px;
          }

          .royalty-pool-details {
            gap: 16px 10px;
          }

          .royalty-pool-details strong {
            font-size: 13px;
          }

          .royalty-table-wrap {
            display: none;
          }

          .royalty-mobile-agents {
            display: flex;
            flex-direction: column;
            gap: 10px;
          }

          .royalty-mobile-agent {
            padding: 14px;
            background: #fff;
            border: 1px solid #e8edf3;
            border-radius: 10px;
          }

          .royalty-mobile-agent-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 10px;
            color: #94a3b8;
            font-size: 10px;
            font-weight: 700;
          }

          .royalty-mobile-agent > strong {
            display: block;
            font-size: 13px;
            color: #25334a;
          }

          .royalty-mobile-agent > small {
            display: block;
            margin-top: 4px;
            color: #94a3b8;
            font-size: 10px;
          }

          .royalty-mobile-agent-bottom {
            display: grid;
            grid-template-columns: 0.7fr 1.3fr;
            gap: 10px;
            padding-top: 12px;
            margin-top: 12px;
            border-top: 1px solid #edf0f5;
          }

          .royalty-mobile-agent-bottom div {
            display: flex;
            flex-direction: column;
            gap: 6px;
          }

          .royalty-mobile-agent-bottom span {
            color: #8490a3;
            font-size: 10px;
          }

          .royalty-mobile-agent-bottom strong {
            font-size: 12px;
            overflow-wrap: anywhere;
          }

          .royalty-finalize-panel {
            align-items: stretch;
            padding: 16px;
          }

          .royalty-finalize-button {
            width: 100%;
          }

          .royalty-status {
            padding: 13px;
          }

          .royalty-status-content p {
            font-size: 11px;
          }

          .royalty-notes {
            padding: 15px;
          }
        }
      `}</style>
    </div>
  );
}
