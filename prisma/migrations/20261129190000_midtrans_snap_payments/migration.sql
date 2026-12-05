ALTER TABLE "Order"
  ADD COLUMN "midtransToken" TEXT,
  ADD COLUMN "midtransRedirectUrl" TEXT,
  ADD COLUMN "midtransTransactionId" TEXT,
  ADD COLUMN "midtransTransactionStatus" TEXT,
  ADD COLUMN "midtransPaymentType" TEXT,
  ADD COLUMN "midtransPaidAt" TIMESTAMPTZ(6),
  ADD COLUMN "midtransLastNotificationAt" TIMESTAMPTZ(6),
  ADD COLUMN "midtransRequestLockedAt" TIMESTAMPTZ(6);

ALTER TABLE "PointPurchase"
  ADD COLUMN "midtransToken" TEXT,
  ADD COLUMN "midtransRedirectUrl" TEXT,
  ADD COLUMN "midtransTransactionId" TEXT,
  ADD COLUMN "midtransTransactionStatus" TEXT,
  ADD COLUMN "midtransPaymentType" TEXT,
  ADD COLUMN "midtransPaidAt" TIMESTAMPTZ(6),
  ADD COLUMN "midtransLastNotificationAt" TIMESTAMPTZ(6),
  ADD COLUMN "midtransRequestLockedAt" TIMESTAMPTZ(6);
