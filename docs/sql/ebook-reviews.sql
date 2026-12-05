-- IdeBisnisPro: fitur views, rating, dan testimonial ebook
-- Jalankan sekali melalui Supabase SQL Editor.
-- SQL ini hanya menambah kolom/tabel; tidak menghapus atau mengubah data lama.

DO $$
BEGIN
  CREATE TYPE "EbookReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Ebook"
  ADD COLUMN IF NOT EXISTS "showViews" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS "showSales" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS "showRating" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS "showTestimonials" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS "reviewsEnabled" BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS "EbookReview" (
  "id" TEXT PRIMARY KEY,
  "ebookId" TEXT NOT NULL REFERENCES "Ebook"("id") ON DELETE CASCADE,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE,
  "rating" INTEGER NOT NULL CHECK ("rating" BETWEEN 1 AND 5),
  "content" TEXT NOT NULL,
  "status" "EbookReviewStatus" NOT NULL DEFAULT 'PENDING',
  "moderatedAt" TIMESTAMPTZ(6),
  "moderatedById" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "EbookReview_ebookId_userId_key" UNIQUE ("ebookId", "userId")
);

CREATE INDEX IF NOT EXISTS "EbookReview_ebookId_status_createdAt_idx"
  ON "EbookReview" ("ebookId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "EbookReview_userId_createdAt_idx"
  ON "EbookReview" ("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "EbookView" (
  "id" TEXT PRIMARY KEY,
  "ebookId" TEXT NOT NULL REFERENCES "Ebook"("id") ON DELETE CASCADE,
  "visitorKey" TEXT NOT NULL,
  "viewedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
  CONSTRAINT "EbookView_ebookId_visitorKey_key" UNIQUE ("ebookId", "visitorKey")
);

CREATE INDEX IF NOT EXISTS "EbookView_ebookId_viewedAt_idx"
  ON "EbookView" ("ebookId", "viewedAt");

ALTER TABLE "EbookReview" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EbookView" ENABLE ROW LEVEL SECURITY;
