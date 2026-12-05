-- Hierarki kategori ebook: kategori utama (root) dan subkategori (leaf).
-- Migrasi ini mempertahankan ID dan relasi Ebook.categoryId yang sudah ada.

ALTER TABLE public."EbookCategoryItem"
  ADD COLUMN IF NOT EXISTS "parentId" TEXT;

ALTER TABLE public."EbookCategoryItem"
  DROP CONSTRAINT IF EXISTS "EbookCategoryItem_name_key";

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public."EbookCategoryItem"'::regclass
      AND conname = 'EbookCategoryItem_parentId_name_key'
  ) THEN
    ALTER TABLE public."EbookCategoryItem"
      ADD CONSTRAINT "EbookCategoryItem_parentId_name_key"
      UNIQUE ("parentId", "name");
  END IF;
END $migration$;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public."EbookCategoryItem"'::regclass
      AND conname = 'EbookCategoryItem_parentId_fkey'
  ) THEN
    ALTER TABLE public."EbookCategoryItem"
      ADD CONSTRAINT "EbookCategoryItem_parentId_fkey"
      FOREIGN KEY ("parentId")
      REFERENCES public."EbookCategoryItem"("id")
      ON DELETE RESTRICT
      ON UPDATE CASCADE;
  END IF;
END $migration$;

CREATE INDEX IF NOT EXISTS "EbookCategoryItem_parentId_sortOrder_idx"
  ON public."EbookCategoryItem" ("parentId", "sortOrder");

INSERT INTO public."EbookCategoryItem"
  ("id", "name", "slug", "description", "parentId", "sortOrder", "isActive", "createdAt", "updatedAt")
VALUES
  ('ebook-main-edukasi-bisnis', 'Edukasi Bisnis', 'edukasi-bisnis', 'Kumpulan materi untuk membangun dan mengembangkan bisnis.', NULL, 1, TRUE, NOW(), NOW()),
  ('ebook-main-umum', 'Umum', 'umum-koleksi', 'Kumpulan ebook dan referensi dari berbagai bidang umum.', NULL, 2, TRUE, NOW(), NOW())
ON CONFLICT ("id") DO NOTHING;

UPDATE public."EbookCategoryItem"
SET "parentId" = CASE
  WHEN "id" IN (
    'ebook-cat-level-1',
    'ebook-cat-level-2',
    'ebook-cat-level-3',
    'ebook-cat-level-4',
    'cat-package-promo-1',
    'cat-package-promo-2',
    'cat-package-promo-3'
  ) THEN 'ebook-main-edukasi-bisnis'
  WHEN "id" IN ('ebook-cat-umum', 'ac794cfc-43ba-41bf-843f-81dc58418cf2')
    THEN 'ebook-main-umum'
  ELSE "parentId"
END
WHERE "id" IN (
  'ebook-cat-level-1',
  'ebook-cat-level-2',
  'ebook-cat-level-3',
  'ebook-cat-level-4',
  'cat-package-promo-1',
  'cat-package-promo-2',
  'cat-package-promo-3',
  'ebook-cat-umum',
  'ac794cfc-43ba-41bf-843f-81dc58418cf2'
);
