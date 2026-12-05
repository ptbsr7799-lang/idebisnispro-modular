CREATE TYPE "AdminPosition" AS ENUM (
  'SUPER_ADMIN',
  'OPERATIONS',
  'FINANCE',
  'PRODUCTS',
  'MARKETING',
  'CUSTOMER_SERVICE'
);

ALTER TABLE "User"
ADD COLUMN "adminPosition" "AdminPosition";

-- Preserve current access for existing administrator accounts.
-- A Super Admin can later assign a more specific job position.
UPDATE "User"
SET "adminPosition" = 'SUPER_ADMIN'
WHERE "role" = 'ADMIN';

CREATE INDEX "User_role_adminPosition_idx"
ON "User" ("role", "adminPosition");
