ALTER TABLE "BusinessToolAnalysisJob"
ADD COLUMN "stageModels" JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE "AIProviderConfig" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "baseUrl" TEXT,
  "model" TEXT NOT NULL,
  "encryptedApiKey" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT false,
  "priority" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "AIProviderConfig_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "AIProviderConfig_isActive_priority_idx"
ON "AIProviderConfig" ("isActive", "priority");

ALTER TABLE "AIProviderConfig" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "AIProviderConfig" FROM anon, authenticated;
