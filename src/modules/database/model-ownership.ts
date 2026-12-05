export type DatabaseOwnershipStatus = "mapped-legacy" | "shared-legacy" | "isolated";

export interface DatabaseModelOwnership {
  model: string;
  owner: string;
  consumers: readonly string[];
  status: DatabaseOwnershipStatus;
}

/**
 * Logical ownership map for the current shared Prisma schema.
 * "mapped-legacy" means an owner is assigned, but cross-module usage has not
 * been verified enough for safe module disable/removal.
 * "shared-legacy" means all cross-module consumers are explicitly listed. Runtime
 * disable is allowed only after every listed consumer is disabled.
 * "isolated" may be used only after the model has no cross-module consumers and
 * its access boundary is verified. A module's dataOwned flag confirms complete
 * ownership mapping; it does not bypass these per-model runtime checks.
 */
export const DATABASE_MODEL_OWNERSHIP: readonly DatabaseModelOwnership[] = [
  { model: "User", owner: "authentication", consumers: ["member-dashboard", "agent-referral", "payments", "ebook", "member-library", "business-tools", "community-forum", "content-publishing", "news-publishing", "marketing-kit", "admin-console", "customer-support", "ai-provider", "ai-ide-generator", "financial-reporting"], status: "shared-legacy" },
  { model: "Category", owner: "public-site", consumers: ["content-publishing", "news-publishing"], status: "shared-legacy" },
  { model: "EbookCategoryItem", owner: "ebook", consumers: [], status: "mapped-legacy" },
  { model: "Ebook", owner: "ebook", consumers: ["payments", "member-library", "ebook-reader", "agent-referral", "marketing-kit"], status: "shared-legacy" },
  { model: "EbookReview", owner: "ebook", consumers: [], status: "mapped-legacy" },
  { model: "EbookView", owner: "ebook", consumers: ["public-site"], status: "shared-legacy" },
  { model: "EbookAnalyticsEvent", owner: "ebook", consumers: ["payments"], status: "shared-legacy" },
  { model: "Article", owner: "content-publishing", consumers: ["news-publishing"], status: "shared-legacy" },
  { model: "News", owner: "news-publishing", consumers: [], status: "isolated" },
  { model: "ArticleComment", owner: "content-publishing", consumers: [], status: "isolated" },
  { model: "ArticleLike", owner: "content-publishing", consumers: [], status: "isolated" },
  { model: "ArticleView", owner: "content-publishing", consumers: [], status: "isolated" },
  { model: "Commission", owner: "agent-referral", consumers: ["payments", "admin-console", "member-dashboard", "financial-reporting"], status: "shared-legacy" },
  { model: "Withdrawal", owner: "member-dashboard", consumers: ["admin-console", "payments", "agent-referral", "business-tools", "financial-reporting"], status: "shared-legacy" },
  { model: "AgentVoucher", owner: "agent-referral", consumers: ["payments"], status: "shared-legacy" },
  { model: "AgentVoucherUsage", owner: "agent-referral", consumers: ["payments"], status: "shared-legacy" },
  { model: "AgentQuotaLedger", owner: "agent-referral", consumers: ["payments"], status: "shared-legacy" },
  { model: "YearlyRoyaltyDistribution", owner: "agent-referral", consumers: ["member-dashboard", "payments"], status: "shared-legacy" },
  { model: "AgentContract", owner: "agent-referral", consumers: ["payments"], status: "shared-legacy" },
  { model: "Order", owner: "payments", consumers: ["ebook", "agent-referral", "member-dashboard", "admin-console", "business-tools", "financial-reporting"], status: "shared-legacy" },
  { model: "OrderItem", owner: "payments", consumers: ["ebook", "member-library"], status: "shared-legacy" },
  { model: "PendingEmailVerification", owner: "authentication", consumers: [], status: "mapped-legacy" },
  { model: "PasswordResetToken", owner: "authentication", consumers: [], status: "mapped-legacy" },
  { model: "SavedEbook", owner: "member-library", consumers: ["ebook"], status: "shared-legacy" },
  { model: "ForumThread", owner: "community-forum", consumers: [], status: "isolated" },
  { model: "ForumPost", owner: "community-forum", consumers: [], status: "isolated" },
  { model: "YearlyRoyaltyPool", owner: "agent-referral", consumers: [], status: "mapped-legacy" },
  { model: "ContentFilterWord", owner: "admin-console", consumers: ["content-publishing", "community-forum"], status: "shared-legacy" },
  { model: "AgentQuotaReservation", owner: "agent-referral", consumers: ["payments"], status: "shared-legacy" },
  { model: "AgentPackage", owner: "agent-referral", consumers: ["payments"], status: "shared-legacy" },
  { model: "MonthlyPersonalBonus", owner: "agent-referral", consumers: ["member-dashboard", "payments"], status: "shared-legacy" },
  { model: "PersonalBonusVoucher", owner: "agent-referral", consumers: ["payments", "member-dashboard"], status: "shared-legacy" },
  { model: "PersonalBonusVoucherUsage", owner: "agent-referral", consumers: ["payments", "member-dashboard"], status: "shared-legacy" },
  { model: "BonusSetting", owner: "referral-policy", consumers: ["agent-referral", "member-dashboard", "payments"], status: "shared-legacy" },
  { model: "MonthlyOperatingExpense", owner: "financial-reporting", consumers: [], status: "isolated" },
  { model: "EbookReadingProgress", owner: "member-library", consumers: ["ebook-reader"], status: "shared-legacy" },
  { model: "OAuthAccount", owner: "authentication", consumers: [], status: "mapped-legacy" },
  { model: "PendingOAuthVerification", owner: "authentication", consumers: [], status: "mapped-legacy" },
  { model: "UserFeatureEntitlement", owner: "member-dashboard", consumers: ["business-tools", "payments"], status: "shared-legacy" },
  { model: "BusinessToolWorkspace", owner: "business-tools", consumers: ["ai-ide-generator"], status: "shared-legacy" },
  { model: "BusinessToolAnalysisJob", owner: "business-tools", consumers: ["ai-ide-generator"], status: "shared-legacy" },
  { model: "AffiliatePolicyAudit", owner: "agent-referral", consumers: [], status: "mapped-legacy" },
  { model: "AffiliatePolicySetting", owner: "agent-referral", consumers: [], status: "mapped-legacy" },
  { model: "PointWallet", owner: "ai-ide-generator", consumers: ["payments", "business-tools"], status: "shared-legacy" },
  { model: "PointTransaction", owner: "ai-ide-generator", consumers: ["payments", "business-tools"], status: "shared-legacy" },
  { model: "PointPackage", owner: "ai-ide-generator", consumers: ["payments"], status: "shared-legacy" },
  { model: "PointPurchase", owner: "ai-ide-generator", consumers: ["payments", "business-tools"], status: "shared-legacy" },
  { model: "AISettings", owner: "ai-ide-generator", consumers: ["business-tools", "customer-support"], status: "shared-legacy" },
  { model: "AIProviderConfig", owner: "ai-provider", consumers: ["ai-ide-generator", "customer-support", "business-tools"], status: "shared-legacy" },
  { model: "BusinessLocationToolSettings", owner: "business-tools", consumers: [], status: "mapped-legacy" },
  { model: "BusinessLocationToolUsage", owner: "business-tools", consumers: [], status: "mapped-legacy" },
  { model: "MarketingAsset", owner: "marketing-kit", consumers: [], status: "isolated" },
  { model: "SupportKnowledgeArticle", owner: "customer-support", consumers: [], status: "isolated" },
  { model: "SupportConversation", owner: "customer-support", consumers: [], status: "isolated" },
  { model: "SupportConversationMessage", owner: "customer-support", consumers: [], status: "isolated" },
  { model: "ProjectModuleSetting", owner: "core-platform", consumers: [], status: "isolated" },
] as const;

export function getDatabaseModelOwnership(modelName: string) {
  return DATABASE_MODEL_OWNERSHIP.find((item) => item.model === modelName) ?? null;
}
