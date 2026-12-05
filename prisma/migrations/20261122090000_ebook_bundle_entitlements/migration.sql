ALTER TABLE "Ebook"
  ADD COLUMN "productType" TEXT NOT NULL DEFAULT 'SINGLE',
  ADD COLUMN "bundleProductIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "bundleFeatures" JSONB;

ALTER TABLE "OrderItem"
  ADD COLUMN "bundleSnapshot" JSONB;

CREATE TABLE "UserFeatureEntitlement" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "featureKey" TEXT NOT NULL,
  "featureName" TEXT NOT NULL,
  "sourceOrderId" TEXT,
  "grantedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserFeatureEntitlement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UserFeatureEntitlement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "UserFeatureEntitlement_sourceOrderId_fkey" FOREIGN KEY ("sourceOrderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "UserFeatureEntitlement_userId_featureKey_key" ON "UserFeatureEntitlement"("userId", "featureKey");
CREATE INDEX "UserFeatureEntitlement_sourceOrderId_idx" ON "UserFeatureEntitlement"("sourceOrderId");
