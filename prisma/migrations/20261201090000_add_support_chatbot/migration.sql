CREATE TYPE "SupportConversationStatus" AS ENUM ('OPEN', 'WAITING_CS', 'WAITING_USER', 'RESOLVED');
CREATE TYPE "SupportMessageSender" AS ENUM ('VISITOR', 'BOT', 'ADMIN');

CREATE TABLE "SupportKnowledgeArticle" (
  "id" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "keywords" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportKnowledgeArticle_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SupportConversation" (
  "id" TEXT NOT NULL,
  "visitorId" TEXT NOT NULL,
  "userId" TEXT,
  "visitorName" TEXT,
  "visitorEmail" TEXT,
  "visitorPhone" TEXT,
  "status" "SupportConversationStatus" NOT NULL DEFAULT 'OPEN',
  "handoffReason" TEXT,
  "lastMessageAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SupportConversationMessage" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "sender" "SupportMessageSender" NOT NULL,
  "content" TEXT NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SupportConversationMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SupportKnowledgeArticle_isPublished_category_sortOrder_idx"
  ON "SupportKnowledgeArticle"("isPublished", "category", "sortOrder");
CREATE INDEX "SupportConversation_visitorId_lastMessageAt_idx"
  ON "SupportConversation"("visitorId", "lastMessageAt");
CREATE INDEX "SupportConversation_userId_lastMessageAt_idx"
  ON "SupportConversation"("userId", "lastMessageAt");
CREATE INDEX "SupportConversation_status_lastMessageAt_idx"
  ON "SupportConversation"("status", "lastMessageAt");
CREATE INDEX "SupportConversationMessage_conversationId_createdAt_idx"
  ON "SupportConversationMessage"("conversationId", "createdAt");

ALTER TABLE "SupportConversation"
  ADD CONSTRAINT "SupportConversation_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SupportConversationMessage"
  ADD CONSTRAINT "SupportConversationMessage_conversationId_fkey"
  FOREIGN KEY ("conversationId") REFERENCES "SupportConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "SupportKnowledgeArticle" ("id","category","question","answer","keywords","sortOrder") VALUES
('support-faq-buy-ebook','Produk & Ebook','Bagaimana cara membeli ebook di IdeBisnisPro?','Buka katalog ebook, pilih produk yang ingin dibeli, baca informasi produknya, lalu lanjutkan ke checkout. Setelah pesanan dibuat, pilih metode pembayaran yang tersedia: Midtrans atau QRIS Manual. Ikuti instruksi pada halaman pembayaran.','{"beli ebook","pembelian ebook","checkout","produk","katalog"}',10),
('support-faq-access-ebook','Produk & Ebook','Di mana saya bisa membaca ebook yang sudah dibeli?','Masuk menggunakan akun yang sama dengan akun saat pembelian. Buka halaman member atau perpustakaan ebook untuk menemukan produk yang sudah menjadi hak akses akun Anda. Jika pembelian sudah berhasil tetapi ebook belum muncul, siapkan nomor pesanan dan hubungi Customer Service.','{"akses ebook","perpustakaan","ebook tidak muncul","membaca ebook","library"}',20),
('support-faq-midtrans','Pembayaran','Bagaimana pembayaran melalui Midtrans?','Pilih Midtrans pada pilihan metode pembayaran, lalu ikuti instruksi pada halaman pembayaran yang terbuka. Status pembayaran akan diperbarui melalui konfirmasi sistem pembayaran. Jangan membagikan PIN, OTP, atau data rahasia kepada siapa pun.','{"midtrans","pembayaran otomatis","bayar online","snap"}',30),
('support-faq-qris','Pembayaran','Bagaimana cara membayar menggunakan QRIS Manual?','Pilih QRIS Manual pada pilihan metode pembayaran, pindai kode QR yang ditampilkan, lalu bayar sesuai nominal pesanan. Setelah itu unggah bukti pembayaran melalui halaman pesanan jika diminta dan tunggu pemeriksaan Admin. Simpan bukti transfer sampai status pesanan diperbarui.','{"qris","qris manual","unggah bukti","bukti pembayaran","konfirmasi pembayaran"}',40),
('support-faq-points','Saldo & Poin AI','Bagaimana cara membeli poin AI?','Buka fitur AI IDE Generator atau menu isi ulang poin pada akun member. Pilih paket poin yang tersedia, buat pesanan, lalu selesaikan pembayaran menggunakan metode yang ditampilkan. Untuk pembayaran QRIS Manual, ikuti proses unggah bukti dan tunggu verifikasi.','{"poin ai","saldo ai","beli poin","isi ulang","top up"}',50),
('support-faq-ai-generator','Fitur & Tools Bisnis','Apa fungsi AI IDE Generator?','AI IDE Generator membantu menyusun dan mengembangkan ide bisnis menjadi blueprint atau panduan pengembangan bisnis. Masukkan ide dan konteks yang diminta, periksa kembali hasilnya, dan gunakan sebagai bahan pertimbangan. Hasil AI bukan jaminan keberhasilan bisnis.','{"ai ide generator","generator ide","analisis ide","blueprint bisnis"}',60),
('support-faq-business-location','Fitur & Tools Bisnis','Apa fungsi AI Lokasi Bisnis?','AI Lokasi Bisnis membantu memberikan analisis dan rekomendasi lokasi berdasarkan ide usaha serta informasi yang Anda masukkan. Rekomendasi bersifat analisis awal, bukan jaminan omzet, jumlah pelanggan, atau keberhasilan usaha. Lakukan survei langsung sebelum mengambil keputusan.','{"lokasi bisnis","rekomendasi lokasi","pasar","target konsumen","tools bisnis"}',70),
('support-faq-referral','Referral & Bonus','Bagaimana cara membagikan tautan referral?','Masuk ke akun member, buka bagian referral atau program agen yang tersedia, lalu salin tautan referral pribadi Anda untuk dibagikan. Ketentuan komisi dan bonus mengikuti kebijakan program yang sedang berlaku di platform.','{"referral","tautan referral","komisi","bonus","agen"}',80),
('support-faq-account','Akun & Keanggotaan','Bagaimana jika saya lupa kata sandi?','Gunakan fitur Lupa Kata Sandi pada halaman login dan ikuti instruksi pemulihan yang dikirimkan ke alamat email terdaftar. Jika email tidak diterima atau Anda tidak dapat mengakses akun, hubungi Customer Service.','{"lupa password","lupa kata sandi","login","akun","reset password"}',90),
('support-faq-live-cs','Layanan Pelanggan','Bagaimana cara menghubungi Customer Service?','Gunakan tombol Hubungi Customer Service di jendela chatbot untuk meneruskan percakapan ke WhatsApp. Sertakan alasan bantuan dan nomor pesanan jika berkaitan dengan transaksi. Jangan pernah mengirimkan PIN, OTP, atau kata sandi.','{"hubungi cs","customer service","whatsapp","live cs","petugas"}',100);
