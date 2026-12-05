CREATE TABLE IF NOT EXISTS public."BusinessToolAnalysisJob" (
  "id" text PRIMARY KEY,
  "userId" text NOT NULL,
  "toolKey" text NOT NULL DEFAULT 'tools-bisnis-bmc-validasi',
  "title" text NOT NULL,
  "inputData" jsonb NOT NULL,
  "currentStage" integer NOT NULL DEFAULT 1 CHECK ("currentStage" BETWEEN 1 AND 5),
  "status" text NOT NULL DEFAULT 'QUEUED',
  "stage1Result" jsonb,
  "stage2Result" jsonb,
  "stage3Result" jsonb,
  "stage4Result" jsonb,
  "finalResult" jsonb,
  "pointReferenceId" text NOT NULL UNIQUE,
  "pointsCost" integer NOT NULL CHECK ("pointsCost" > 0),
  "freePointsDebited" integer NOT NULL DEFAULT 0 CHECK ("freePointsDebited" >= 0),
  "purchasedPointsDebited" integer NOT NULL DEFAULT 0 CHECK ("purchasedPointsDebited" >= 0),
  "attemptCount" integer NOT NULL DEFAULT 0,
  "nextRunAt" timestamptz(6) NOT NULL DEFAULT now(),
  "lockedUntil" timestamptz(6),
  "lastError" text,
  "refundedAt" timestamptz(6),
  "workspaceId" text,
  "completedAt" timestamptz(6),
  "createdAt" timestamptz(6) NOT NULL DEFAULT now(),
  "updatedAt" timestamptz(6) NOT NULL DEFAULT now(),
  CONSTRAINT "BusinessToolAnalysisJob_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "BusinessToolAnalysisJob_userId_createdAt_idx"
  ON public."BusinessToolAnalysisJob" ("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "BusinessToolAnalysisJob_status_nextRunAt_idx"
  ON public."BusinessToolAnalysisJob" ("status", "nextRunAt");
CREATE INDEX IF NOT EXISTS "BusinessToolAnalysisJob_lockedUntil_idx"
  ON public."BusinessToolAnalysisJob" ("lockedUntil");
ALTER TABLE public."BusinessToolAnalysisJob" ENABLE ROW LEVEL SECURITY;
