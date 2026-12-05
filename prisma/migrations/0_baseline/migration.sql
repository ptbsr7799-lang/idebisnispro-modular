-- CreateEnum
CREATE TYPE "AgentContractStatus" AS ENUM ('PENDING', 'ACTIVE', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "AgentContractType" AS ENUM ('NEW', 'UPGRADE', 'RENEWAL', 'DOWNGRADE', 'UPGRADE_AFTER_GRACE', 'RENEWAL_AFTER_GRACE');

-- CreateEnum
CREATE TYPE "AgentLevel" AS ENUM ('FREE', 'PREMIUM', 'ADVANCE', 'ULTIMATE');

-- CreateEnum
CREATE TYPE "AgentQuotaLedgerType" AS ENUM ('GRANT', 'USAGE', 'CARRYOVER_IN', 'CARRYOVER_OUT', 'EXPIRED', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "AgentQuotaReservationStatus" AS ENUM ('RESERVED', 'CONSUMED', 'RELEASED');

-- CreateEnum
CREATE TYPE "AgentVoucherDiscountType" AS ENUM ('PERCENTAGE', 'FIXED');

-- CreateEnum
CREATE TYPE "ArticleCommentStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "EbookAnalyticsEventType" AS ENUM ('PRODUCT_CLICK', 'BUY_CLICK', 'CHECKOUT_STARTED');

-- CreateEnum
CREATE TYPE "EbookCategory" AS ENUM ('UMUM', 'LEVEL_1_PEMULA', 'LEVEL_2_AUTOPILOT', 'LEVEL_3_EKSPANSI', 'LEVEL_4_IPO');

-- CreateEnum
CREATE TYPE "EbookReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "ForumContentStatus" AS ENUM ('PENDING', 'APPROVED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "MemberStatus" AS ENUM ('FREE', 'AKTIF');

-- CreateEnum
CREATE TYPE "NewsCategory" AS ENUM ('PASAR_SAHAM', 'HARGA_SEMBAKO', 'RESEP_MASAKAN', 'EDUKASI', 'DUNIA_USAHA');

-- CreateEnum
CREATE TYPE "NewsStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "OAuthProvider" AS ENUM ('GOOGLE', 'FACEBOOK');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING_QRIS', 'WAITING_ADMIN_VERIFICATION', 'PAID', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateTable
CREATE TABLE "AffiliatePolicyAudit" (
    "id" TEXT NOT NULL,
    "policyVersion" INTEGER NOT NULL,
    "activeSystem" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "previousConfig" JSONB,
    "newConfig" JSONB NOT NULL,
    "changedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AffiliatePolicyAudit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AffiliatePolicySetting" (
    "id" TEXT NOT NULL,
    "activeSystem" TEXT NOT NULL DEFAULT 'AFFILIATE_1_LEVEL',
    "policyVersion" INTEGER NOT NULL DEFAULT 1,
    "config" JSONB NOT NULL,
    "mlmTermsConfirmed" BOOLEAN NOT NULL DEFAULT false,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "AffiliatePolicySetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentContract" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "packageLevel" "AgentLevel" NOT NULL,
    "contractPrice" INTEGER NOT NULL,
    "startAt" TIMESTAMPTZ(6) NOT NULL,
    "endAt" TIMESTAMPTZ(6) NOT NULL,
    "renewalDeadline" TIMESTAMPTZ(6) NOT NULL,
    "quotaGranted" INTEGER NOT NULL,
    "quotaCarryIn" INTEGER NOT NULL DEFAULT 0,
    "status" "AgentContractStatus" NOT NULL DEFAULT 'PENDING',
    "paymentOrderId" TEXT,
    "activatedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "contractType" "AgentContractType",
    "profitShareUnits" INTEGER,

    CONSTRAINT "AgentContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentPackage" (
    "level" "AgentLevel" NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "quota" INTEGER NOT NULL,
    "commissionRate" INTEGER NOT NULL,
    "profitShareUnits" INTEGER NOT NULL DEFAULT 0,
    "contractMonths" INTEGER NOT NULL DEFAULT 12,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentPackage_pkey" PRIMARY KEY ("level")
);

-- CreateTable
CREATE TABLE "AgentQuotaLedger" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "orderId" TEXT,
    "type" "AgentQuotaLedgerType" NOT NULL,
    "delta" INTEGER NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentQuotaLedger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentQuotaReservation" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "contractId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "voucherId" TEXT,
    "discountAmount" INTEGER NOT NULL DEFAULT 0,
    "status" "AgentQuotaReservationStatus" NOT NULL DEFAULT 'RESERVED',
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    "resolvedAt" TIMESTAMPTZ(6),

    CONSTRAINT "AgentQuotaReservation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentVoucher" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "discountType" "AgentVoucherDiscountType" NOT NULL,
    "discountValue" INTEGER NOT NULL,
    "maxUsage" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "startsAt" TIMESTAMPTZ(6),
    "expiresAt" TIMESTAMPTZ(6),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "AgentVoucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentVoucherUsage" (
    "id" TEXT NOT NULL,
    "voucherId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "discountAmount" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentVoucherUsage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Article" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" "NewsCategory" NOT NULL,
    "publishedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "imageUrl" TEXT,
    "focusKeyword" TEXT,
    "imageAlt" TEXT,
    "internalLinks" TEXT,
    "metaDescription" TEXT,
    "secondaryKeywords" TEXT,
    "seoTitle" TEXT,
    "socialCaption" TEXT,
    "socialHashtags" TEXT,
    "sources" TEXT,
    "tags" TEXT,

    CONSTRAINT "Article_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArticleComment" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "status" "ArticleCommentStatus" NOT NULL DEFAULT 'PENDING',
    "moderatedAt" TIMESTAMPTZ(6),
    "moderatedById" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArticleComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArticleLike" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArticleLike_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArticleView" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "visitorKey" TEXT NOT NULL,
    "viewedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ArticleView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BonusSetting" (
    "id" TEXT NOT NULL,
    "settings" JSONB NOT NULL,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BonusSetting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" BIGSERIAL NOT NULL,
    "Name" TEXT,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Commission" (
    "id" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Commission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentFilterWord" (
    "id" TEXT NOT NULL,
    "word" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentFilterWord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ebook" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "price" INTEGER NOT NULL DEFAULT 0,
    "discountPrice" INTEGER,
    "category" "EbookCategory" NOT NULL,
    "pdfUrl" TEXT NOT NULL,
    "coverUrl" TEXT NOT NULL,
    "isFree" BOOLEAN NOT NULL DEFAULT false,
    "views" INTEGER NOT NULL DEFAULT 0,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "categoryId" TEXT,
    "htmlUrl" TEXT,
    "showViews" BOOLEAN NOT NULL DEFAULT true,
    "showSales" BOOLEAN NOT NULL DEFAULT true,
    "showRating" BOOLEAN NOT NULL DEFAULT true,
    "showTestimonials" BOOLEAN NOT NULL DEFAULT true,
    "reviewsEnabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Ebook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EbookAnalyticsEvent" (
    "id" TEXT NOT NULL,
    "ebookId" TEXT NOT NULL,
    "eventType" "EbookAnalyticsEventType" NOT NULL,
    "visitorKey" TEXT NOT NULL,
    "orderId" TEXT,
    "source" TEXT,
    "medium" TEXT,
    "campaign" TEXT,
    "term" TEXT,
    "content" TEXT,
    "referrer" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EbookAnalyticsEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EbookCategoryItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EbookCategoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EbookReadingProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ebookId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL DEFAULT 'PDF',
    "pageNumber" INTEGER NOT NULL DEFAULT 1,
    "scrollPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lastReadAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "EbookReadingProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EbookReview" (
    "id" TEXT NOT NULL,
    "ebookId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "status" "EbookReviewStatus" NOT NULL DEFAULT 'PENDING',
    "moderatedAt" TIMESTAMPTZ(6),
    "moderatedById" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EbookReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EbookView" (
    "id" TEXT NOT NULL,
    "ebookId" TEXT NOT NULL,
    "visitorKey" TEXT NOT NULL,
    "viewedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EbookView_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForumPost" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ForumContentStatus" NOT NULL DEFAULT 'APPROVED',
    "moderatedAt" TIMESTAMPTZ(6),
    "moderatedById" TEXT,
    "parentId" TEXT,

    CONSTRAINT "ForumPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForumThread" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "lastActivityAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "ForumContentStatus" NOT NULL DEFAULT 'APPROVED',
    "moderatedAt" TIMESTAMPTZ(6),
    "moderatedById" TEXT,

    CONSTRAINT "ForumThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyOperatingExpense" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "notes" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "MonthlyOperatingExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "News" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "category" "NewsCategory" NOT NULL,
    "imageUrl" TEXT,
    "imageAlt" TEXT,
    "status" "NewsStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "News_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OAuthAccount" (
    "id" TEXT NOT NULL,
    "provider" "OAuthProvider" NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OAuthAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "totalAmount" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING_QRIS',
    "qrisImageUrl" TEXT,
    "proofImageUrl" TEXT,
    "verifiedByAdminId" TEXT,
    "verifiedAt" TIMESTAMPTZ(6),
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "agentCommissionAmount" INTEGER NOT NULL DEFAULT 0,
    "agentCommissionBaseAmount" INTEGER,
    "agentCommissionRate" INTEGER,
    "baseAmount" INTEGER,
    "referralCommissionBaseAmount" INTEGER,
    "voucherAgentId" TEXT,
    "voucherCode" TEXT,
    "voucherDiscountAmount" INTEGER NOT NULL DEFAULT 0,
    "voucherId" TEXT,
    "policySystem" TEXT,
    "policyVersion" INTEGER,
    "policySnapshot" JSONB,
    "commissionAudit" JSONB,
    "bonusSettingsSnapshot" JSONB,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "ebookId" TEXT NOT NULL,
    "price" INTEGER NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PasswordResetToken" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMPTZ(6) NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PasswordResetToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingEmailVerification" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "referralCode" TEXT,
    "otpHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "resendCount" INTEGER NOT NULL DEFAULT 0,
    "lastSentAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "PendingEmailVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PendingOAuthVerification" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "provider" "OAuthProvider" NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "referralCode" TEXT,
    "otpHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ(6) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "resendCount" INTEGER NOT NULL DEFAULT 0,
    "lastSentAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "PendingOAuthVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedEbook" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ebookId" TEXT NOT NULL,
    "savedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedEbook_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "memberStatus" "MemberStatus" NOT NULL DEFAULT 'FREE',
    "agentLevel" "AgentLevel" NOT NULL DEFAULT 'FREE',
    "contractEnd" TIMESTAMPTZ(6),
    "referralCode" TEXT NOT NULL,
    "referredById" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "phone" TEXT,
    "address" TEXT,
    "bankName" TEXT,
    "bankAccountNumber" TEXT,
    "bankAccountName" TEXT,
    "emailVerifiedAt" TIMESTAMPTZ(6),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Withdrawal" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "bankName" TEXT NOT NULL,
    "bankAccountNumber" TEXT NOT NULL,
    "bankAccountName" TEXT NOT NULL,
    "notes" TEXT,
    "processedBy" TEXT,
    "processedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMPTZ(6),
    "approvedBy" TEXT,
    "paidAt" TIMESTAMPTZ(6),
    "paidBy" TEXT,
    "rejectedAt" TIMESTAMPTZ(6),
    "rejectedBy" TEXT,
    "transferFee" INTEGER NOT NULL DEFAULT 0,
    "netAmount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Withdrawal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "YearlyRoyaltyDistribution" (
    "id" TEXT NOT NULL,
    "poolId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "shares" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "YearlyRoyaltyDistribution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "YearlyRoyaltyPool" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "totalNetProfit" INTEGER NOT NULL,
    "totalShares" INTEGER NOT NULL DEFAULT 0,
    "valuePerShare" INTEGER NOT NULL DEFAULT 0,
    "distributedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "auditSnapshot" JSONB,
    "determinationAt" TIMESTAMPTZ(6),
    "finalizedBy" TEXT,

    CONSTRAINT "YearlyRoyaltyPool_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AffiliatePolicyAudit_createdAt_idx" ON "AffiliatePolicyAudit"("createdAt");

-- CreateIndex
CREATE INDEX "AffiliatePolicyAudit_policyVersion_idx" ON "AffiliatePolicyAudit"("policyVersion");

-- CreateIndex
CREATE UNIQUE INDEX "AgentContract_paymentOrderId_key" ON "AgentContract"("paymentOrderId");

-- CreateIndex
CREATE INDEX "AgentContract_userId_status_endAt_idx" ON "AgentContract"("userId", "status", "endAt");

-- CreateIndex
CREATE UNIQUE INDEX "AgentQuotaLedger_orderId_key" ON "AgentQuotaLedger"("orderId");

-- CreateIndex
CREATE INDEX "AgentQuotaLedger_agentId_createdAt_idx" ON "AgentQuotaLedger"("agentId", "createdAt");

-- CreateIndex
CREATE INDEX "AgentQuotaLedger_contractId_createdAt_idx" ON "AgentQuotaLedger"("contractId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AgentQuotaReservation_orderId_key" ON "AgentQuotaReservation"("orderId");

-- CreateIndex
CREATE INDEX "AgentQuotaReservation_agentId_status_idx" ON "AgentQuotaReservation"("agentId", "status");

-- CreateIndex
CREATE INDEX "AgentQuotaReservation_contractId_status_idx" ON "AgentQuotaReservation"("contractId", "status");

-- CreateIndex
CREATE INDEX "AgentQuotaReservation_voucherId_status_idx" ON "AgentQuotaReservation"("voucherId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "AgentVoucher_code_key" ON "AgentVoucher"("code");

-- CreateIndex
CREATE INDEX "AgentVoucher_agentId_isActive_idx" ON "AgentVoucher"("agentId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "AgentVoucherUsage_orderId_key" ON "AgentVoucherUsage"("orderId");

-- CreateIndex
CREATE INDEX "AgentVoucherUsage_agentId_createdAt_idx" ON "AgentVoucherUsage"("agentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Article_slug_key" ON "Article"("slug");

-- CreateIndex
CREATE INDEX "ArticleComment_articleId_status_createdAt_idx" ON "ArticleComment"("articleId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ArticleComment_userId_createdAt_idx" ON "ArticleComment"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ArticleLike_articleId_idx" ON "ArticleLike"("articleId");

-- CreateIndex
CREATE UNIQUE INDEX "ArticleLike_articleId_userId_key" ON "ArticleLike"("articleId", "userId");

-- CreateIndex
CREATE INDEX "ArticleView_articleId_viewedAt_idx" ON "ArticleView"("articleId", "viewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ArticleView_articleId_visitorKey_key" ON "ArticleView"("articleId", "visitorKey");

-- CreateIndex
CREATE UNIQUE INDEX "Commission_orderId_agentId_type_key" ON "Commission"("orderId", "agentId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "ContentFilterWord_word_key" ON "ContentFilterWord"("word");

-- CreateIndex
CREATE INDEX "ContentFilterWord_category_isActive_idx" ON "ContentFilterWord"("category", "isActive");

-- CreateIndex
CREATE INDEX "ContentFilterWord_isActive_idx" ON "ContentFilterWord"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Ebook_slug_key" ON "Ebook"("slug");

-- CreateIndex
CREATE INDEX "EbookAnalyticsEvent_ebookId_eventType_createdAt_idx" ON "EbookAnalyticsEvent"("ebookId", "eventType", "createdAt");

-- CreateIndex
CREATE INDEX "EbookAnalyticsEvent_orderId_idx" ON "EbookAnalyticsEvent"("orderId");

-- CreateIndex
CREATE INDEX "EbookAnalyticsEvent_source_medium_campaign_createdAt_idx" ON "EbookAnalyticsEvent"("source", "medium", "campaign", "createdAt");

-- CreateIndex
CREATE INDEX "EbookAnalyticsEvent_visitorKey_createdAt_idx" ON "EbookAnalyticsEvent"("visitorKey", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EbookCategoryItem_name_key" ON "EbookCategoryItem"("name");

-- CreateIndex
CREATE UNIQUE INDEX "EbookCategoryItem_slug_key" ON "EbookCategoryItem"("slug");

-- CreateIndex
CREATE INDEX "EbookReadingProgress_userId_lastReadAt_idx" ON "EbookReadingProgress"("userId", "lastReadAt");

-- CreateIndex
CREATE UNIQUE INDEX "EbookReadingProgress_userId_ebookId_key" ON "EbookReadingProgress"("userId", "ebookId");

-- CreateIndex
CREATE INDEX "EbookReview_ebookId_status_createdAt_idx" ON "EbookReview"("ebookId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "EbookReview_userId_createdAt_idx" ON "EbookReview"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "EbookReview_ebookId_userId_key" ON "EbookReview"("ebookId", "userId");

-- CreateIndex
CREATE INDEX "EbookView_ebookId_viewedAt_idx" ON "EbookView"("ebookId", "viewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "EbookView_ebookId_visitorKey_key" ON "EbookView"("ebookId", "visitorKey");

-- CreateIndex
CREATE INDEX "ForumPost_parentId_status_createdAt_idx" ON "ForumPost"("parentId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ForumPost_threadId_status_createdAt_idx" ON "ForumPost"("threadId", "status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ForumThread_slug_key" ON "ForumThread"("slug");

-- CreateIndex
CREATE INDEX "ForumThread_status_lastActivityAt_idx" ON "ForumThread"("status", "lastActivityAt");

-- CreateIndex
CREATE INDEX "MonthlyOperatingExpense_createdAt_idx" ON "MonthlyOperatingExpense"("createdAt");

-- CreateIndex
CREATE INDEX "MonthlyOperatingExpense_year_month_idx" ON "MonthlyOperatingExpense"("year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "News_slug_key" ON "News"("slug");

-- CreateIndex
CREATE INDEX "News_category_status_idx" ON "News"("category", "status");

-- CreateIndex
CREATE INDEX "News_status_publishedAt_idx" ON "News"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "OAuthAccount_userId_idx" ON "OAuthAccount"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "OAuthAccount_provider_providerAccountId_key" ON "OAuthAccount"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "PasswordResetToken_token_key" ON "PasswordResetToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "PendingEmailVerification_email_key" ON "PendingEmailVerification"("email");

-- CreateIndex
CREATE INDEX "PendingEmailVerification_expiresAt_idx" ON "PendingEmailVerification"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PendingOAuthVerification_email_key" ON "PendingOAuthVerification"("email");

-- CreateIndex
CREATE INDEX "PendingOAuthVerification_expiresAt_idx" ON "PendingOAuthVerification"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PendingOAuthVerification_provider_providerAccountId_key" ON "PendingOAuthVerification"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedEbook_userId_ebookId_unique" ON "SavedEbook"("userId", "ebookId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_referralCode_key" ON "User"("referralCode");

-- CreateIndex
CREATE INDEX "Withdrawal_status_createdAt_idx" ON "Withdrawal"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Withdrawal_userId_status_idx" ON "Withdrawal"("userId", "status");

-- CreateIndex
CREATE INDEX "YearlyRoyaltyDistribution_agentId_createdAt_idx" ON "YearlyRoyaltyDistribution"("agentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "YearlyRoyaltyDistribution_poolId_agentId_key" ON "YearlyRoyaltyDistribution"("poolId", "agentId");

-- CreateIndex
CREATE UNIQUE INDEX "YearlyRoyaltyPool_year_key" ON "YearlyRoyaltyPool"("year");

-- AddForeignKey
ALTER TABLE "AgentContract" ADD CONSTRAINT "AgentContract_paymentOrderId_fkey" FOREIGN KEY ("paymentOrderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentContract" ADD CONSTRAINT "AgentContract_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentQuotaLedger" ADD CONSTRAINT "AgentQuotaLedger_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentQuotaLedger" ADD CONSTRAINT "AgentQuotaLedger_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "AgentContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentQuotaLedger" ADD CONSTRAINT "AgentQuotaLedger_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentQuotaReservation" ADD CONSTRAINT "AgentQuotaReservation_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentQuotaReservation" ADD CONSTRAINT "AgentQuotaReservation_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "AgentContract"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentQuotaReservation" ADD CONSTRAINT "AgentQuotaReservation_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentQuotaReservation" ADD CONSTRAINT "AgentQuotaReservation_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "AgentVoucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentVoucher" ADD CONSTRAINT "AgentVoucher_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentVoucherUsage" ADD CONSTRAINT "AgentVoucherUsage_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentVoucherUsage" ADD CONSTRAINT "AgentVoucherUsage_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentVoucherUsage" ADD CONSTRAINT "AgentVoucherUsage_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "AgentVoucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleComment" ADD CONSTRAINT "ArticleComment_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleComment" ADD CONSTRAINT "ArticleComment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleLike" ADD CONSTRAINT "ArticleLike_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleLike" ADD CONSTRAINT "ArticleLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ArticleView" ADD CONSTRAINT "ArticleView_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Commission" ADD CONSTRAINT "Commission_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Commission" ADD CONSTRAINT "Commission_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ebook" ADD CONSTRAINT "Ebook_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "EbookCategoryItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EbookAnalyticsEvent" ADD CONSTRAINT "EbookAnalyticsEvent_ebookId_fkey" FOREIGN KEY ("ebookId") REFERENCES "Ebook"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "EbookAnalyticsEvent" ADD CONSTRAINT "EbookAnalyticsEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "EbookReadingProgress" ADD CONSTRAINT "EbookReadingProgress_ebookId_fkey" FOREIGN KEY ("ebookId") REFERENCES "Ebook"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EbookReadingProgress" ADD CONSTRAINT "EbookReadingProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EbookReview" ADD CONSTRAINT "EbookReview_ebookId_fkey" FOREIGN KEY ("ebookId") REFERENCES "Ebook"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "EbookReview" ADD CONSTRAINT "EbookReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "EbookView" ADD CONSTRAINT "EbookView_ebookId_fkey" FOREIGN KEY ("ebookId") REFERENCES "Ebook"("id") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "ForumPost" ADD CONSTRAINT "ForumPost_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ForumPost" ADD CONSTRAINT "ForumPost_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "ForumThread"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ForumThread" ADD CONSTRAINT "ForumThread_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OAuthAccount" ADD CONSTRAINT "OAuthAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_voucherAgentId_fkey" FOREIGN KEY ("voucherAgentId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "AgentVoucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_ebookId_fkey" FOREIGN KEY ("ebookId") REFERENCES "Ebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PasswordResetToken" ADD CONSTRAINT "PasswordResetToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedEbook" ADD CONSTRAINT "SavedEbook_ebookId_fkey" FOREIGN KEY ("ebookId") REFERENCES "Ebook"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedEbook" ADD CONSTRAINT "SavedEbook_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Withdrawal" ADD CONSTRAINT "Withdrawal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YearlyRoyaltyDistribution" ADD CONSTRAINT "YearlyRoyaltyDistribution_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "YearlyRoyaltyDistribution" ADD CONSTRAINT "YearlyRoyaltyDistribution_poolId_fkey" FOREIGN KEY ("poolId") REFERENCES "YearlyRoyaltyPool"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

