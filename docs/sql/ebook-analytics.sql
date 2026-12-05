-- IdeBisnisPro: Analitik & Performa Ebook
-- SQL additive. Jalankan melalui Supabase SQL Editor setelah fitur Ebook Review.
-- Tidak menghapus atau mengubah data/tabel yang sudah ada.

DO $$
BEGIN
  CREATE TYPE "EbookAnalyticsEventType" AS ENUM (
    'PRODUCT_CLICK',
    'BUY_CLICK',
    'CHECKOUT_STARTED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "EbookAnalyticsEvent" (
  "id" TEXT PRIMARY KEY,
  "ebookId" TEXT NOT NULL REFERENCES "Ebook"("id") ON DELETE CASCADE,
  "eventType" "EbookAnalyticsEventType" NOT NULL,
  "visitorKey" TEXT NOT NULL,
  "orderId" TEXT REFERENCES "Order"("id") ON DELETE SET NULL,
  "source" TEXT,
  "medium" TEXT,
  "campaign" TEXT,
  "term" TEXT,
  "content" TEXT,
  "referrer" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "EbookAnalyticsEvent_ebookId_eventType_createdAt_idx"
  ON "EbookAnalyticsEvent" ("ebookId", "eventType", "createdAt");
CREATE INDEX IF NOT EXISTS "EbookAnalyticsEvent_visitorKey_createdAt_idx"
  ON "EbookAnalyticsEvent" ("visitorKey", "createdAt");
CREATE INDEX IF NOT EXISTS "EbookAnalyticsEvent_orderId_idx"
  ON "EbookAnalyticsEvent" ("orderId");
CREATE INDEX IF NOT EXISTS "EbookAnalyticsEvent_source_medium_campaign_createdAt_idx"
  ON "EbookAnalyticsEvent" ("source", "medium", "campaign", "createdAt");

ALTER TABLE "EbookAnalyticsEvent" ENABLE ROW LEVEL SECURITY;
