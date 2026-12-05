import type { Metadata } from "next";
import Link from "next/link";
import "./ai-ide-generator.css";

export const metadata: Metadata = {
  title: "AI IDE GENERATOR | Business Blueprint - IdeBisnisPro",
  description: "Ubah ide sederhana menjadi blueprint bisnis praktis: peluang, modal, operasional, penjualan, risiko, dan peta aksi.",
};

const pillars = [
  { number: "01", title: "HOW TO FUND", subtitle: "Modal & keuangan", description: "Pahami kebutuhan modal, alokasi biaya, pilihan sumber dana, harga jual, margin, dan gambaran titik impas." },
  { number: "02", title: "HOW TO OPERATE", subtitle: "Operasional bisnis", description: "Ketahui apa yang perlu disiapkan, sumber daya yang dibutuhkan, alur kerja, pemasok, dan cara menjaga kualitas." },
  { number: "03", title: "HOW TO SELL", subtitle: "Pemasaran & penjualan", description: "Tentukan pelanggan prioritas, cara menawarkan produk, kanal penjualan, dan strategi mendapatkan pembeli pertama." },
  { number: "04", title: "RISK MITIGATION", subtitle: "Risiko, masalah & solusi", description: "Kenali tantangan yang mungkin muncul, cara mencegahnya, tanda peringatan, dan langkah penanganannya." },
];

export default function AiIdeGeneratorLandingPage() {
  return (
    <main className="aig-landing">
      <header className="aig-nav">
        <Link href="/" className="aig-brand"><span className="aig-brand-icon" aria-hidden="true">🚀</span><span>IdeBisnis<span>Pro</span></span></Link>
        <Link href="/tools-bisnis/bmc-validasi" className="aig-nav-cta">Buat Blueprint <span>→</span></Link>
      </header>

      <section className="aig-hero">
        <div className="aig-hero-copy">
          <span className="aig-eyebrow"><i /> AI BUSINESS BLUEPRINT · IDEBISNISPRO</span>
          <h1>Punya ide bisnis, tapi belum tahu <em>harus mulai dari mana?</em></h1>
          <p className="aig-hero-lead">Ubah ide sederhana menjadi gambaran bisnis yang lebih jelas—mulai dari peluang, kebutuhan modal, cara menjalankan, strategi menjual, sampai langkah nyata untuk memulainya.</p>
          <div className="aig-hero-actions">
            <Link href="/tools-bisnis/bmc-validasi" className="aig-primary-cta">Buat Blueprint Bisnis Saya <span>→</span></Link>
            <span className="aig-cta-note">Mulai dari ide yang Anda punya. Tidak harus sudah paham bisnis.</span>
          </div>
          <div className="aig-proof-points"><span>✓ Bahasa sederhana</span><span>✓ Rekomendasi sesuai ide</span><span>✓ Fokus pada tindakan</span></div>
        </div>
        <div className="aig-hero-visual" aria-label="Ilustrasi business blueprint">
          <div className="aig-orbit aig-orbit-one" /><div className="aig-orbit aig-orbit-two" />
          <div className="aig-blueprint-card">
            <div className="aig-blueprint-top"><span>BUSINESS BLUEPRINT</span><b>AI</b></div>
            <div className="aig-blueprint-title">IDE <span>→</span> BISNIS</div>
            <div className="aig-blueprint-line" />
            <div className="aig-blueprint-row"><i>01</i><span>FUND</span><b>Modal</b></div>
            <div className="aig-blueprint-row"><i>02</i><span>OPERATE</span><b>Operasional</b></div>
            <div className="aig-blueprint-row"><i>03</i><span>SELL</span><b>Penjualan</b></div>
            <div className="aig-blueprint-row"><i>04</i><span>PROTECT</span><b>Mitigasi risiko</b></div>
            <div className="aig-blueprint-foot">YOUR FIRST BUSINESS ROADMAP</div>
          </div>
          <span className="aig-floating-star">✦</span>
          <span className="aig-floating-label">Dari ide ke aksi nyata</span>
        </div>
      </section>

      <section className="aig-problem">
        <span className="aig-section-kicker">IDE SAJA BELUM CUKUP</span>
        <h2>Yang sering membuat orang berhenti bukan kekurangan ide, tetapi tidak tahu cara menjalankannya.</h2>
        <p>Berapa modal yang dibutuhkan? Apa yang harus disiapkan? Bagaimana mendapatkan pelanggan? Apa yang bisa salah? AI IDE GENERATOR membantu menyusun gambaran awal agar Anda tidak memulai dengan menebak-nebak.</p>
      </section>

      <section className="aig-pillars-section">
        <div className="aig-section-heading"><span className="aig-section-kicker">EMPAT PONDASI BISNIS</span><h2>Ketahui empat hal penting sebelum bisnis dijalankan.</h2><p>Blueprint disusun berdasarkan ide Anda, bukan sekadar template bisnis yang sama untuk semua orang.</p></div>
        <div className="aig-pillars-grid">
          {pillars.map((pillar) => <article className="aig-pillar-card" key={pillar.number}><span className="aig-pillar-number">{pillar.number}</span><h3>{pillar.title}</h3><strong>{pillar.subtitle}</strong><p>{pillar.description}</p></article>)}
        </div>
        <div className="aig-opportunity-note"><span>+</span><p><b>Dimulai dari peluang bisnis.</b> AI membantu melihat siapa yang mungkin membutuhkan ide Anda, masalah apa yang diselesaikan, nilai apa yang ditawarkan, dan bagaimana bisnis menghasilkan uang. Kerangka BMC menjadi referensi di dalamnya—bukan laporan yang rumit.</p></div>
      </section>

      <section className="aig-output">
        <div className="aig-output-copy"><span className="aig-section-kicker">HASIL YANG ANDA DAPATKAN</span><h2>Bukan puluhan halaman teori. Satu blueprint yang membantu Anda bergerak.</h2><p>Hasil analisis dirangkum menjadi dokumen praktis yang bisa dibaca, dicetak, dan dijadikan panduan awal.</p><ul><li><b>Ringkasan peluang:</b> gambaran bisnis dan arah yang disarankan.</li><li><b>Rencana modal:</b> kebutuhan awal, biaya, dan simulasi keuangan.</li><li><b>Rencana operasional:</b> apa yang disiapkan dan bagaimana alur kerjanya.</li><li><b>Rencana penjualan:</b> pelanggan, penawaran, dan cara mendapatkan pembeli.</li><li><b>Mitigasi dan peta aksi:</b> risiko, solusi, dan prioritas 30 hari.</li></ul></div>
        <div className="aig-report-preview"><div className="aig-report-cover"><span>BUSINESS BLUEPRINT</span><b>DARI IDE<br/>MENJADI BISNIS</b><i>IDE BISNIS PRO · AI GENERATOR</i><div>FUND → OPERATE → SELL</div></div><div className="aig-report-pages"><span>BLUEPRINT ANDA</span><b>01 · Peluang bisnis</b><b>02 · How to Fund</b><b>03 · How to Operate</b><b>04 · How to Sell</b><b>05 · Risk Mitigation</b><b>06 · Action Blueprint</b></div></div>
      </section>

      <section className="aig-how">
        <div className="aig-section-heading"><span className="aig-section-kicker">CARA KERJA</span><h2>Tiga langkah sederhana.</h2></div>
        <div className="aig-steps"><article><i>1</i><h3>Ceritakan ide Anda</h3><p>Tulis ide sederhana, produk atau jasa yang terpikir, serta hal yang sudah atau belum Anda ketahui.</p></article><article><i>2</i><h3>AI menyusun blueprint</h3><p>AI menganalisis peluang dan menyusun rekomendasi modal, operasional, penjualan, serta risiko.</p></article><article><i>3</i><h3>Mulai bertindak</h3><p>Baca peta aksi, uji asumsi dengan calon pelanggan, lalu jalankan langkah awal secara bertahap.</p></article></div>
      </section>

      <section className="aig-final-cta"><span className="aig-section-kicker">LANGKAH PERTAMA DIMULAI DARI IDE</span><h2>Jangan biarkan ide hanya menjadi angan-angan.</h2><p>Mulai susun gambaran bisnis Anda. Tidak harus sempurna untuk memulai—yang penting tahu apa yang perlu diuji dan dikerjakan lebih dulu.</p><Link href="/tools-bisnis/bmc-validasi" className="aig-primary-cta">Mulai AI IDE GENERATOR <span>→</span></Link><small>Hasil adalah panduan awal. Keputusan dan proyeksi tetap perlu diuji dengan data serta pelanggan nyata.</small></section>

      <footer className="aig-footer"><Link href="/" className="aig-brand"><span className="aig-brand-icon" aria-hidden="true">🚀</span><span>IdeBisnis<span>Pro</span></span></Link><span>AI IDE GENERATOR · Dari ide sederhana menjadi bisnis nyata.</span></footer>
    </main>
  );
}
