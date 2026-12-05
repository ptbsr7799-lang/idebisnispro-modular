CREATE TABLE IF NOT EXISTS "ProjectModuleSetting" (
  "id" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectModuleSetting_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ProjectModuleSetting_enabled_idx"
  ON "ProjectModuleSetting"("enabled");

-- Module runtime settings are server-managed; no anon/authenticated policy is created.
ALTER TABLE "ProjectModuleSetting" ENABLE ROW LEVEL SECURITY;
