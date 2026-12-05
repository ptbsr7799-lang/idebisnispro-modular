-- v4.01: kategori retail baru dan nilai awal bonus sesuai aturan terbaru.
-- Semua operasi bersifat additive/idempotent dan mempertahankan relasi ebook historis.

DO $$
BEGIN
  -- Ganti label kategori IPO menjadi Bisnis Corporate tanpa mengganti ID.
  IF EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "slug" = 'level-4-ipo')
     AND NOT EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "slug" = 'level-4-corporate') THEN
    UPDATE "EbookCategoryItem"
    SET "name" = 'Bisnis Corporate',
        "slug" = 'level-4-corporate',
        "description" = COALESCE("description", 'Kategori bisnis corporate')
    WHERE "slug" = 'level-4-ipo';
  ELSIF EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "slug" = 'level-4-ipo')
        AND EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "slug" = 'level-4-corporate') THEN
    -- Jika kategori Corporate sudah ada, label kategori lama diperbarui
    -- tanpa menghapus atau memindahkan ebook yang masih terhubung.
    UPDATE "EbookCategoryItem"
    SET "name" = 'Arsip Kategori IPO'
    WHERE "slug" = 'level-4-ipo'
      AND NOT EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "name" = 'Arsip Kategori IPO');
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "slug" = 'level-4-corporate' OR "name" = 'Bisnis Corporate') THEN
    INSERT INTO "EbookCategoryItem" ("id", "name", "slug", "description", "sortOrder", "isActive")
    VALUES ('cat-level-4-corporate', 'Bisnis Corporate', 'level-4-corporate', 'Kategori bisnis corporate', 40, TRUE);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "slug" = 'package-promo-1' OR "name" = 'Paket Promo 1') THEN
    INSERT INTO "EbookCategoryItem" ("id", "name", "slug", "description", "sortOrder", "isActive")
    VALUES ('cat-package-promo-1', 'Paket Promo 1', 'package-promo-1', 'Kategori produk Paket Promo 1', 50, TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "slug" = 'package-promo-2' OR "name" = 'Paket Promo 2') THEN
    INSERT INTO "EbookCategoryItem" ("id", "name", "slug", "description", "sortOrder", "isActive")
    VALUES ('cat-package-promo-2', 'Paket Promo 2', 'package-promo-2', 'Kategori produk Paket Promo 2', 60, TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "EbookCategoryItem" WHERE "slug" = 'package-promo-3' OR "name" = 'Paket Promo 3') THEN
    INSERT INTO "EbookCategoryItem" ("id", "name", "slug", "description", "sortOrder", "isActive")
    VALUES ('cat-package-promo-3', 'Paket Promo 3', 'package-promo-3', 'Kategori produk Paket Promo 3', 70, TRUE);
  END IF;
END $$;

-- Set mode awal ke Mode 1 dan sesuaikan tarif retail.
-- Pengaturan paket agen dan data historis tetap disimpan.
UPDATE "BonusSetting"
SET "settings" =
  jsonb_set(
    jsonb_set(
      jsonb_set(
        jsonb_set(
          "settings",
          '{activeReferralMode}',
          '"LEVEL_1"'::jsonb,
          TRUE
        ),
        '{agentReferralMode}',
        '"LEVEL_1"'::jsonb,
        TRUE
      ),
      '{retail}',
      COALESCE("settings"->'retail', '{}'::jsonb) ||
      jsonb_build_object(
        'freeRate', 5,
        'activeCategoryRates', jsonb_build_object(
          'UMUM', 10,
          'LEVEL_1_PEMULA', 12,
          'LEVEL_2_AUTOPILOT', 15,
          'LEVEL_3_EKSPANSI', 18,
          'LEVEL_4_CORPORATE', 20,
          'PACKAGE_PROMO_1', 25,
          'PACKAGE_PROMO_2', 30,
          'PACKAGE_PROMO_3', 35
        ),
        'levelRates', '[10,5,3,2]'::jsonb
      ),
      TRUE
    ),
    '{monthlyPersonalBonus}',
    jsonb_build_object(
      'thresholds', jsonb_build_array(
        jsonb_build_object('minimumTurnover', 1000000, 'rate', 10),
        jsonb_build_object('minimumTurnover', 5000000, 'rate', 20),
        jsonb_build_object('minimumTurnover', 10000000, 'rate', 30)
      )
    ),
    TRUE
  ),
  "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'global';
