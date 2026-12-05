-- Voucher diskon konsumen yang didanai dari bonus pribadi anggota.
-- Perubahan bersifat additive; data order dan voucher agen lama tidak diubah.
CREATE TABLE IF NOT EXISTS "PersonalBonusVoucher" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "bonusBaseAmount" INTEGER NOT NULL,
  "discountRate" DOUBLE PRECISION NOT NULL,
  "maxDiscountAmount" INTEGER NOT NULL,
  "usedDiscountAmount" INTEGER NOT NULL DEFAULT 0,
  "reservedDiscountAmount" INTEGER NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT TRUE,
  "expiresAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PersonalBonusVoucher_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PersonalBonusVoucher_base_check" CHECK ("bonusBaseAmount" > 0),
  CONSTRAINT "PersonalBonusVoucher_rate_check" CHECK ("discountRate" > 0 AND "discountRate" <= 100),
  CONSTRAINT "PersonalBonusVoucher_max_check" CHECK ("maxDiscountAmount" > 0),
  CONSTRAINT "PersonalBonusVoucher_used_check" CHECK ("usedDiscountAmount" >= 0),
  CONSTRAINT "PersonalBonusVoucher_reserved_check" CHECK ("reservedDiscountAmount" >= 0),
  CONSTRAINT "PersonalBonusVoucher_balance_check" CHECK ("usedDiscountAmount" + "reservedDiscountAmount" <= "maxDiscountAmount")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PersonalBonusVoucher_code_key"
  ON "PersonalBonusVoucher"("code");
CREATE INDEX IF NOT EXISTS "PersonalBonusVoucher_userId_isActive_createdAt_idx"
  ON "PersonalBonusVoucher"("userId", "isActive", "createdAt");

CREATE TABLE IF NOT EXISTS "PersonalBonusVoucherUsage" (
  "id" TEXT NOT NULL,
  "voucherId" TEXT NOT NULL,
  "orderId" TEXT NOT NULL,
  "discountAmount" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RESERVED',
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PersonalBonusVoucherUsage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PersonalBonusVoucherUsage_discount_check" CHECK ("discountAmount" > 0),
  CONSTRAINT "PersonalBonusVoucherUsage_status_check" CHECK ("status" IN ('RESERVED', 'REDEEMED', 'RELEASED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS "PersonalBonusVoucherUsage_orderId_key"
  ON "PersonalBonusVoucherUsage"("orderId");
CREATE INDEX IF NOT EXISTS "PersonalBonusVoucherUsage_voucherId_status_idx"
  ON "PersonalBonusVoucherUsage"("voucherId", "status");

ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "personalBonusVoucherId" TEXT,
  ADD COLUMN IF NOT EXISTS "personalBonusVoucherCode" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PersonalBonusVoucher_userId_fkey') THEN
    ALTER TABLE "PersonalBonusVoucher"
      ADD CONSTRAINT "PersonalBonusVoucher_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PersonalBonusVoucherUsage_voucherId_fkey') THEN
    ALTER TABLE "PersonalBonusVoucherUsage"
      ADD CONSTRAINT "PersonalBonusVoucherUsage_voucherId_fkey"
      FOREIGN KEY ("voucherId") REFERENCES "PersonalBonusVoucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PersonalBonusVoucherUsage_orderId_fkey') THEN
    ALTER TABLE "PersonalBonusVoucherUsage"
      ADD CONSTRAINT "PersonalBonusVoucherUsage_orderId_fkey"
      FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Order_personalBonusVoucherId_fkey') THEN
    ALTER TABLE "Order"
      ADD CONSTRAINT "Order_personalBonusVoucherId_fkey"
      FOREIGN KEY ("personalBonusVoucherId") REFERENCES "PersonalBonusVoucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
