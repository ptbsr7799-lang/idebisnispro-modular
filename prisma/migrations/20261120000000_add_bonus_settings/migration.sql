-- Additive migration for centralized IdeBisnisPro bonus settings.
-- Safe to run once; does not alter existing bonus, order, or commission rows.
CREATE TABLE IF NOT EXISTS "BonusSetting" (
  "id" TEXT PRIMARY KEY,
  "settings" JSONB NOT NULL,
  "updatedBy" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "BonusSetting" ("id", "settings")
VALUES (
  'global',
  '{
    "activeReferralMode": "LEVEL_1",
    "retail": {
      "freeRate": 10,
      "activeCategoryRates": {
        "UMUM": 12,
        "LEVEL_1_PEMULA": 15,
        "LEVEL_2_AUTOPILOT": 18,
        "LEVEL_3_EKSPANSI": 22,
        "LEVEL_4_IPO": 25
      },
      "levelRates": [10, 5, 3, 2]
    },
    "agentReferral": {
      "packageRates": {
        "PREMIUM": { "level1Rate": 30, "levelRates": [10, 5, 3, 2] },
        "ADVANCE": { "level1Rate": 30, "levelRates": [10, 5, 3, 2] },
        "ULTIMATE": { "level1Rate": 30, "levelRates": [10, 5, 3, 2] }
      }
    },
    "agentMarginRates": {
      "PREMIUM": 15,
      "ADVANCE": 20,
      "ULTIMATE": 25
    },
    "annualIncentive": {
      "poolPercent": 10,
      "packageShares": {
        "PREMIUM": 1,
        "ADVANCE": 2,
        "ULTIMATE": 3
      }
    },
    "other": {}
  }'::jsonb
)
ON CONFLICT ("id") DO NOTHING;

-- Preserve the exact bonus configuration used when an order is verified.
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "bonusSettingsSnapshot" JSONB;
