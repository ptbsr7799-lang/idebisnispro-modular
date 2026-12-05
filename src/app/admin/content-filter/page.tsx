
"use client";

import { useCallback, useEffect, useState } from "react";

type FilterWord = {
  id: string;
  word: string;
  category: string;
  isActive: boolean;
  createdAt: string;
};

type PendingComment = {
  id: string;
  content: string;
  createdAt: string;
  article: { title: string; slug: string };
  user: { name: string; email: string };
};

type PublishedFilteredComment = PendingComment & {
  matchedWords: string[];
};

export default function ContentFilterPage() {
  const [publishedComments, setPublishedComments] = useState<PublishedFilteredComment[]>([]);
  const [scanning, setScanning] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [scanInfo, setScanInfo] = useState("");
  const [words, setWords] = useState<FilterWord[]>([]);
  const [comments, setComments] = useState<PendingComment[]>([]);
  const [word, setWord] = useState("");
  const [category, setCategory] = useState("GENERAL");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const request = useCallback(async (url: string, init?: RequestInit) => {
    const response = await fetch(url, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });

    const result = await response.json().catch(() => null);

    if (response.status === 401 || response.status === 403) {
      throw new Error(result?.message || "Sesi admin tidak valid.");
    }

    if (!response.ok || !result?.success) {
      throw new Error(result?.message || "Permintaan gagal.");
    }

    return result;
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [wordResult, commentResult] = await Promise.all([
        request("/api/admin/content-filter-words"),
        request("/api/admin/article-comments"),
      ]);

      setWords(wordResult.data);
      setComments(commentResult.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat data.");
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function saveWord(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setMessage("");
    setError("");

    try {
      const payload = { word, category };

      if (editingId) {
        await request(`/api/admin/content-filter-words/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        setMessage("Kata filter berhasil diperbarui.");
      } else {
        await request("/api/admin/content-filter-words", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setMessage("Kata filter berhasil ditambahkan.");
      }

      setWord("");
      setCategory("GENERAL");
      setEditingId(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleWord(item: FilterWord) {
    try {
      await request(`/api/admin/content-filter-words/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      setMessage(
        item.isActive
          ? "Kata filter dinonaktifkan."
          : "Kata filter diaktifkan.",
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status.");
    }
  }

  async function deleteWord(item: FilterWord) {
    if (!window.confirm(`Hapus kata filter "${item.word}"?`)) return;

    try {
      await request(`/api/admin/content-filter-words/${item.id}`, {
        method: "DELETE",
      });
      setMessage("Kata filter berhasil dihapus.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus.");
    }
  }

  async function moderateComment(
    item: PendingComment,
    status: "APPROVED" | "HIDDEN",
  ) {
    const action = status === "APPROVED" ? "menyetujui" : "menyembunyikan";
    if (!window.confirm(`Yakin ${action} komentar ini?`)) return;

    try {
      await request("/api/admin/article-comments", {
        method: "PATCH",
        body: JSON.stringify({ id: item.id, status }),
      });
      setMessage(
        status === "APPROVED"
          ? "Komentar disetujui."
          : "Komentar disembunyikan.",
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Moderasi gagal.");
    }
  }
  
  async function scanPublishedComments() {
  setScanning(true);
  setError("");
  setMessage("");
  setScanInfo("");

  try {
    const result = await request(
      "/api/admin/published-filtered-comments",
    );

    setPublishedComments(result.data);
    setScanInfo(
      `Pemindaian selesai. ${result.total} komentar cocok dari ${result.scanned} komentar yang diperiksa.`,
    );
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Gagal memindai komentar terbit.",
    );
  } finally {
    setScanning(false);
  }
}

async function deletePublishedComment(
  item: PublishedFilteredComment,
) {
  const confirmed = window.confirm(
    `Hapus permanen komentar ini?\n\nArtikel: ${item.article.title}\nKata cocok: ${item.matchedWords.join(", ")}\n\nTindakan ini tidak dapat dibatalkan.`,
  );

  if (!confirmed || deletingId) return;

  setDeletingId(item.id);
  setError("");
  setMessage("");

  try {
    await request("/api/admin/published-filtered-comments", {
      method: "DELETE",
      body: JSON.stringify({ id: item.id }),
    });

    setPublishedComments((current) =>
      current.filter((comment) => comment.id !== item.id),
    );

    setMessage("Komentar yang melanggar filter berhasil dihapus.");
    setScanInfo("");
  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Gagal menghapus komentar.",
    );
  } finally {
    setDeletingId(null);
  }
}

  function startEdit(item: FilterWord) {
    setEditingId(item.id);
    setWord(item.word);
    setCategory(item.category);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEdit() {
    setEditingId(null);
    setWord("");
    setCategory("GENERAL");
  }

  const activeCount = words.filter((item) => item.isActive).length;

  const cardStyle: React.CSSProperties = {
    background: "#fff",
    border: "1px solid #e5e7eb",
    borderRadius: 14,
    padding: 20,
    minWidth: 0,
  };

  const buttonStyle: React.CSSProperties = {
    border: "1px solid #d1d5db",
    borderRadius: 8,
    padding: "7px 10px",
    background: "#fff",
    cursor: "pointer",
    fontSize: 13,
  };

  return (
    <div style={{ display: "grid", gap: 20, color: "#111827" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 25, fontWeight: 750 }}>
          Filter Kata & Moderasi
        </h1>
        <p style={{ margin: "7px 0 0", color: "#6b7280", fontSize: 14 }}>
          Kelola kata yang diperiksa otomatis dan tinjau komentar artikel.
        </p>
      </div>

      {message && (
        <div role="status" style={{ padding: 12, borderRadius: 8, background: "#ecfdf5", color: "#047857" }}>
          {message}
        </div>
      )}
      {error && (
        <div role="alert" style={{ padding: 12, borderRadius: 8, background: "#fef2f2", color: "#b91c1c" }}>
          {error}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 }}>
        <div style={cardStyle}>
          <div style={{ color: "#6b7280", fontSize: 13 }}>Total kata/frasa</div>
          <div style={{ fontSize: 28, fontWeight: 750 }}>{words.length}</div>
        </div>
        <div style={cardStyle}>
          <div style={{ color: "#6b7280", fontSize: 13 }}>Filter aktif</div>
          <div style={{ fontSize: 28, fontWeight: 750 }}>{activeCount}</div>
        </div>
        <div style={cardStyle}>
          <div style={{ color: "#6b7280", fontSize: 13 }}>Komentar menunggu review</div>
          <div style={{ fontSize: 28, fontWeight: 750 }}>{comments.length}</div>
        </div>
      </div>

      <section style={cardStyle}>
        <h2 style={{ margin: "0 0 16px", fontSize: 18, fontWeight: 700 }}>
          {editingId ? "Edit kata filter" : "Tambah kata filter"}
        </h2>

        <form onSubmit={saveWord} style={{ display: "grid", gap: 12 }}>
          <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
            Kata atau frasa
            <input
              value={word}
              onChange={(event) => setWord(event.target.value)}
              minLength={2}
              maxLength={100}
              required
              placeholder="Contoh: penipuan"
              style={{ width: "100%", boxSizing: "border-box", border: "1px solid #d1d5db", borderRadius: 8, padding: 11 }}
            />
          </label>

          <label style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 600 }}>
            Kategori
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              style={{ width: "100%", boxSizing: "border-box", border: "1px solid #d1d5db", borderRadius: 8, padding: 11, background: "#fff" }}
            >
              <option value="GENERAL">Umum</option>
              <option value="INSULT">Makian dan hinaan</option>
              <option value="SCAM">Penipuan dan spam</option>
              <option value="THREAT">Ancaman</option>
              <option value="CUSTOM">Kata khusus</option>
            </select>
          </label>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="submit" disabled={saving} style={{ ...buttonStyle, background: "#2563eb", color: "#fff", borderColor: "#2563eb", padding: "10px 15px" }}>
              {saving ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Tambah kata"}
            </button>
            {editingId && (
              <button type="button" onClick={cancelEdit} style={buttonStyle}>
                Batal edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>Daftar kata filter</h2>
          <button type="button" onClick={() => void loadData()} style={buttonStyle}>Muat ulang</button>
        </div>

        {loading ? (
          <p>Memuat data...</p>
        ) : words.length === 0 ? (
          <p style={{ color: "#6b7280" }}>Belum ada kata filter. Tambahkan kata pertama di atas.</p>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {words.map((item) => (
              <div key={item.id} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 12, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{item.word}</div>
                  <div style={{ color: "#6b7280", fontSize: 12, marginTop: 4 }}>
                    {item.category} · {item.isActive ? "Aktif" : "Nonaktif"}
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  <button type="button" onClick={() => startEdit(item)} style={buttonStyle}>Edit</button>
                  <button type="button" onClick={() => void toggleWord(item)} style={buttonStyle}>
                    {item.isActive ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                  <button type="button" onClick={() => void deleteWord(item)} style={{ ...buttonStyle, color: "#b91c1c" }}>Hapus</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h2 style={{ margin: "0 0 6px", fontSize: 18, fontWeight: 700 }}>
          Komentar menunggu moderasi
        </h2>
        <p style={{ margin: "0 0 16px", color: "#6b7280", fontSize: 13 }}>
          Komentar yang cocok dengan kata filter akan muncul di sini.
        </p>

        {loading ? (
          <p>Memuat komentar...</p>
        ) : comments.length === 0 ? (
          <p style={{ color: "#6b7280" }}>Tidak ada komentar yang menunggu pemeriksaan.</p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {comments.map((item) => (
              <article key={item.id} style={{ border: "1px solid #e5e7eb", borderRadius: 10, padding: 14 }}>
                <div style={{ fontWeight: 700 }}>{item.article.title}</div>
                <div style={{ color: "#6b7280", fontSize: 12, margin: "5px 0 12px" }}>
                  {item.user.name} · {item.user.email} · {new Date(item.createdAt).toLocaleString("id-ID")}
                </div>
                <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", margin: "0 0 14px", lineHeight: 1.6 }}>
                  {item.content}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button type="button" onClick={() => void moderateComment(item, "APPROVED")} style={{ ...buttonStyle, color: "#047857" }}>
                    Setujui & terbitkan
                  </button>
                  <button type="button" onClick={() => void moderateComment(item, "HIDDEN")} style={{ ...buttonStyle, color: "#b91c1c" }}>
                    Sembunyikan
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
	  
	  
<section style={cardStyle}>
  <div
    style={{
      display: "flex",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
    }}
  >
    <div>
      <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
        Pemindaian Konten Terbit
      </h2>
      <p style={{ margin: "6px 0 0", color: "#6b7280", fontSize: 13 }}>
        Cari komentar yang sudah disetujui tetapi mengandung kata atau
        frasa filter aktif.
      </p>
    </div>

    <button
      type="button"
      disabled={scanning || activeCount === 0}
      onClick={() => void scanPublishedComments()}
      style={{
        ...buttonStyle,
        background: "#2563eb",
        color: "#fff",
        borderColor: "#2563eb",
        padding: "10px 14px",
        opacity: scanning || activeCount === 0 ? 0.6 : 1,
      }}
    >
      {scanning ? "Memindai..." : "Pindai Konten Terbit"}
    </button>
  </div>

  {activeCount === 0 && (
    <p style={{ color: "#92400e", fontSize: 13, marginTop: 12 }}>
      Aktifkan setidaknya satu kata filter sebelum melakukan pemindaian.
    </p>
  )}

  {scanInfo && (
    <p
      role="status"
      style={{
        background: "#eff6ff",
        color: "#1d4ed8",
        borderRadius: 8,
        padding: 12,
        margin: "14px 0 0",
        fontSize: 13,
      }}
    >
      {scanInfo}
    </p>
  )}

  {publishedComments.length > 0 && (
    <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
      {publishedComments.map((item) => (
        <article
          key={item.id}
          style={{
            border: "1px solid #fecaca",
            borderRadius: 10,
            padding: 14,
            minWidth: 0,
          }}
        >
          <div style={{ fontWeight: 700, overflowWrap: "anywhere" }}>
            {item.article.title}
          </div>

          <div
            style={{
              color: "#6b7280",
              fontSize: 12,
              margin: "5px 0 12px",
            }}
          >
            {item.user.name} · {item.user.email} ·{" "}
            {new Date(item.createdAt).toLocaleString("id-ID")}
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              marginBottom: 12,
            }}
          >
            {item.matchedWords.map((matchedWord) => (
              <span
                key={matchedWord}
                style={{
                  background: "#fef2f2",
                  color: "#b91c1c",
                  border: "1px solid #fecaca",
                  borderRadius: 20,
                  padding: "4px 9px",
                  fontSize: 12,
                  fontWeight: 600,
                  overflowWrap: "anywhere",
                }}
              >
                Cocok: {matchedWord}
              </span>
            ))}
          </div>

          <p
            style={{
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              margin: "0 0 14px",
              lineHeight: 1.6,
            }}
          >
            {item.content}
          </p>

          <button
            type="button"
            disabled={deletingId !== null}
            onClick={() => void deletePublishedComment(item)}
            style={{
              ...buttonStyle,
              color: "#fff",
              background: "#dc2626",
              borderColor: "#dc2626",
              padding: "9px 13px",
              opacity: deletingId !== null ? 0.6 : 1,
            }}
          >
            {deletingId === item.id
              ? "Menghapus..."
              : "Hapus Komentar Terbit"}
          </button>
        </article>
      ))}
    </div>
  )}

  {scanInfo && publishedComments.length === 0 && (
    <p style={{ color: "#047857", marginTop: 14, fontSize: 14 }}>
      Tidak ada komentar terbit yang cocok dengan filter aktif.
    </p>
  )}
</section>

	  
    </div>
  );
}
