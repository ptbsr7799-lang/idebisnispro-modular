-- Ledger bonus pribadi bulanan. Data bonus dicatat per penjual dan bulan.
CREATE TABLE IF NOT EXISTS "MonthlyPersonalBonus" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "year" INTEGER NOT NULL,
  "month" INTEGER NOT NULL,
  "turnover" INTEGER NOT NULL DEFAULT 0,
  "rate" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "amount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MonthlyPersonalBonus_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MonthlyPersonalBonus_month_check" CHECK ("month" BETWEEN 1 AND 12),
  CONSTRAINT "MonthlyPersonalBonus_year_check" CHECK ("year" BETWEEN 2000 AND 2100),
  CONSTRAINT "MonthlyPersonalBonus_turnover_check" CHECK ("turnover" >= 0),
  CONSTRAINT "MonthlyPersonalBonus_rate_check" CHECK ("rate" >= 0 AND "rate" <= 100),
  CONSTRAINT "MonthlyPersonalBonus_amount_check" CHECK ("amount" >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS "MonthlyPersonalBonus_userId_year_month_key"
  ON "MonthlyPersonalBonus"("userId", "year", "month");
CREATE INDEX IF NOT EXISTS "MonthlyPersonalBonus_year_month_idx"
  ON "MonthlyPersonalBonus"("year", "month");
CREATE INDEX IF NOT EXISTS "MonthlyPersonalBonus_userId_createdAt_idx"
  ON "MonthlyPersonalBonus"("userId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'MonthlyPersonalBonus_userId_fkey'
  ) THEN
    ALTER TABLE "MonthlyPersonalBonus"
      ADD CONSTRAINT "MonthlyPersonalBonus_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
