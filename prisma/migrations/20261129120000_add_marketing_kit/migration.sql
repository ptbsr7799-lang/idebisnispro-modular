CREATE TYPE "MarketingAssetType" AS ENUM (
  'EBOOK_MOCKUP',
  'QUOTE_POSTER',
  'SHORT_VIDEO',
  'INSTAGRAM_CAPTION',
  'X_THREAD',
  'WHATSAPP_BROADCAST',
  'REVIEW_SCRIPT',
  'LEAD_MAGNET'
);

CREATE TABLE "MarketingAsset" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "type" "MarketingAssetType" NOT NULL,
  "content" TEXT,
  "fileUrl" TEXT,
  "thumbnailUrl" TEXT,
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "MarketingAsset_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MarketingAsset_isPublished_type_sortOrder_idx"
ON "MarketingAsset"("isPublished", "type", "sortOrder");
