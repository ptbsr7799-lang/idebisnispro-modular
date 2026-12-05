import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync, mkdtempSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { runInNewContext } from "node:vm";
import { fileURLToPath } from "node:url";
import { PROJECT_MODULES, calculateProjectCompletion, getModuleRegistrySummary } from "../src/modules/registry.ts";
import { evaluateModuleDisableEligibility, getTransitiveModuleDependencies } from "../src/modules/core-platform/server/runtime-policy.ts";
import { DATABASE_MODEL_OWNERSHIP } from "../src/modules/database/model-ownership.ts";
import { evaluateModuleRemovalEligibility } from "../src/modules/core-platform/server/removal-policy.ts";
import { createModuleScaffold } from "./create-module.mjs";
import { findDisabledModule, getGuardedModulesForRequest, matchesModuleRoute } from "../src/modules/core-platform/server/route-policy.ts";
import { generateProviderJson, AIProviderError } from "../src/modules/ai-provider/server/client.ts";
import { decryptProviderApiKey, encryptProviderApiKey, maskApiKey } from "../src/modules/ai-provider/server/credentials.ts";
import { hashPassword, verifyPassword, createSessionToken, verifySessionToken } from "../src/modules/authentication/server/auth.ts";
import { DEFAULT_BONUS_SETTINGS, normalizeBonusSettings, validateBonusSettings } from "../src/modules/referral-policy/server/bonus-settings-policy.ts";

const databasePrismaSource = readFileSync(new URL("../src/modules/database/server/prisma.ts", import.meta.url), "utf8");
const databaseStorageSource = readFileSync(new URL("../src/modules/database/server/supabase-admin.ts", import.meta.url), "utf8");
assert.ok(databasePrismaSource.startsWith('import "server-only";'),
  "Prisma client must be restricted to server execution");
assert.ok(databaseStorageSource.startsWith('import "server-only";'),
  "Supabase service-role client must be restricted to server execution");
assert.ok(databaseStorageSource.includes("SUPABASE_SERVICE_ROLE_KEY") &&
  !databaseStorageSource.includes("NEXT_PUBLIC_"),
  "Supabase service-role credentials must remain server-only");
const ownedDatabaseModels = new Set();
const databaseRegisteredModuleIds = new Set(PROJECT_MODULES.map((projectModule) => projectModule.id));
for (const model of DATABASE_MODEL_OWNERSHIP) {
  assert.ok(!ownedDatabaseModels.has(model.model), `Duplicate database model ownership: ${model.model}`);
  ownedDatabaseModels.add(model.model);
  assert.ok(databaseRegisteredModuleIds.has(model.owner), `Database model has unknown owner: ${model.model}`);
  assert.ok(model.consumers.every((consumer) => databaseRegisteredModuleIds.has(consumer) && consumer !== model.owner),
    `Database model has an invalid consumer mapping: ${model.model}`);
}

assert.equal(validateBonusSettings(DEFAULT_BONUS_SETTINGS), true,
  "Referral Policy must accept its complete default bonus settings");
const invalidBonusSettings = JSON.parse(JSON.stringify(DEFAULT_BONUS_SETTINGS));
invalidBonusSettings.retail.freeRate = 101;
assert.equal(validateBonusSettings(invalidBonusSettings), false,
  "Referral Policy must reject bonus percentages outside the allowed range");

const normalizedLegacyBonusSettings = normalizeBonusSettings({
  activeReferralMode: "LEVEL_4",
  retail: { activeCategoryRates: { LEVEL_4_IPO: 19 } },
});
assert.equal(normalizedLegacyBonusSettings.activeReferralMode, "LEVEL_4",
  "Referral Policy must preserve the configured legacy referral mode");
assert.equal(normalizedLegacyBonusSettings.retail.activeCategoryRates.LEVEL_4_CORPORATE, 19,
  "Referral Policy must migrate the legacy corporate category key");
assert.equal(validateBonusSettings(normalizedLegacyBonusSettings), true,
  "Referral Policy must produce a valid complete settings object from legacy persisted values");

const previousAuthSecret = process.env.AUTH_SECRET;
process.env.AUTH_SECRET = "module-test-secret-that-is-not-used-in-production-123456";
try {
  const passwordHash = await hashPassword("module-test-password");
  assert.equal(await verifyPassword("module-test-password", passwordHash), true,
    "Authentication must verify a valid password hash");
  assert.equal(await verifyPassword("wrong-module-test-password", passwordHash), false,
    "Authentication must reject an incorrect password");
  const sessionToken = createSessionToken("module-test-user");
  assert.deepEqual(verifySessionToken(sessionToken), { userId: "module-test-user" },
    "Authentication must verify a correctly signed session token");
  const [sessionPayload, sessionSignature] = sessionToken.split(".");
  const tamperedSignature = (sessionSignature[0] === "A" ? "B" : "A") + sessionSignature.slice(1);
  assert.equal(verifySessionToken(`${sessionPayload}.${tamperedSignature}`), null,
    "Authentication must reject a tampered session signature");
} finally {
  if (previousAuthSecret === undefined) delete process.env.AUTH_SECRET;
  else process.env.AUTH_SECRET = previousAuthSecret;
}

const fullyTestedModule = {
  lifecycle: "modularized",
  modularizationProgress: 100,
  tests: [{ required: true, status: "passed" }],
};
const completeProjectResult = calculateProjectCompletion([fullyTestedModule], []);
assert.equal(completeProjectResult.implementationComplete, true);
assert.equal(completeProjectResult.modularizationProgress, 100);
assert.equal(
  calculateProjectCompletion([{ ...fullyTestedModule, tests: [{ required: true, status: "not-run" }] }], []).modularizationProgress,
  99,
  "The project must not report 100 percent while required tests remain incomplete"
);
assert.equal(
  calculateProjectCompletion([fullyTestedModule], [{ level: "high", status: "open" }]).modularizationProgress,
  99,
  "An open high-risk item must prevent a 100 percent completion score"
);
assert.equal(
  calculateProjectCompletion([{ ...fullyTestedModule, lifecycle: "legacy-integrated" }], []).modularizationProgress,
  99,
  "Legacy-integrated modules must prevent a 100 percent completion score"
);
assert.equal(getModuleRegistrySummary().implementationComplete, false,
  "The current project must remain incomplete until every module, required test, and high risk is closed");
assert.ok(getModuleRegistrySummary().modularizationProgress < 100);
const paymentsModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "payments");
assert.ok(paymentsModule, "Payments module must exist in the registry");
assert.equal(paymentsModule.tests.find((test) => test.id === "payments-1")?.status, "passed");
assert.ok(paymentsModule.tests.filter((test) => ["payments-2", "payments-3", "payments-4"].includes(test.id))
  .every((test) => test.status === "not-run"),
  "Live payment integration, webhook security, and transaction regression must remain pending until verified");


const removalCliSyntax = spawnSync(process.execPath, [
  "--check",
  fileURLToPath(new URL("../scripts/check-module-removal.mjs", import.meta.url)),
], { encoding: "utf8" });
assert.equal(removalCliSyntax.status, 0, removalCliSyntax.stderr || "Module removal CLI syntax check failed");

const scaffoldRoot = mkdtempSync(join(tmpdir(), "idebisnispro-module-scaffold-"));
try {
  const generatedFiles = createModuleScaffold({
    rootDir: scaffoldRoot,
    id: "sample-feature",
    name: "Sample Feature",
    area: "Testing",
    description: "Module scaffold automated test",
  });
  assert.equal(generatedFiles.length, 4);
  assert.ok(existsSync(join(scaffoldRoot, "src/modules/sample-feature/server/index.ts")));
  assert.ok(existsSync(join(scaffoldRoot, "src/modules/sample-feature/client/index.ts")));
  assert.ok(existsSync(join(scaffoldRoot, "public/js/modules/sample-feature.js")));
  assert.throws(() => createModuleScaffold({
    rootDir: scaffoldRoot, id: "sample-feature", name: "Duplicate", area: "Testing", description: "duplicate",
  }), /Folder modul sudah ada/);
  assert.throws(() => createModuleScaffold({
    rootDir: scaffoldRoot, id: "Bad_ID", name: "Invalid", area: "Testing", description: "invalid",
  }), /kebab-case/);
} finally {
  rmSync(scaffoldRoot, { recursive: true, force: true });
}

const removableModule = {
  id: "removable-feature",
  lifecycle: "modularized",
  dependencies: [],
  tests: [{ required: true, status: "passed" }],
};
const isolatedOwnership = [{ model: "RemovableFeatureData", owner: "removable-feature", status: "isolated", consumers: [] }];
const disabledFeatureState = new Map([["removable-feature", false]]);
assert.equal(
  evaluateModuleRemovalEligibility("removable-feature", [removableModule], isolatedOwnership, disabledFeatureState).canRemove,
  true,
  "A disabled, tested, isolated module with no active dependents can pass the removal gate"
);
const activeDependent = { id: "active-dependent", lifecycle: "modularized", dependencies: ["removable-feature"], tests: [] };
const blockedRemoval = evaluateModuleRemovalEligibility(
  "removable-feature", [removableModule, activeDependent], isolatedOwnership,
  new Map([["removable-feature", false], ["active-dependent", true]])
);
assert.equal(blockedRemoval.canRemove, false);
assert.match(blockedRemoval.blockers.join(" "), /bergantung/);
assert.equal(
  evaluateModuleRemovalEligibility("removable-feature", [removableModule], isolatedOwnership,
    new Map([["removable-feature", true]])).canRemove,
  false,
  "A module must be disabled before it can be removed"
);
assert.equal(
  evaluateModuleRemovalEligibility("removable-feature", [removableModule],
    [{ model: "SharedData", owner: "removable-feature", status: "shared-legacy", consumers: ["other"] }],
    disabledFeatureState).canRemove,
  false,
  "Shared database models must block code removal"
);

const removalIntermediateDependent = {
  id: "disabled-intermediate",
  lifecycle: "modularized",
  dependencies: ["removable-feature"],
  tests: [],
};
const removalTransitiveActiveDependent = {
  id: "active-transitive-dependent",
  lifecycle: "modularized",
  dependencies: ["disabled-intermediate"],
  tests: [],
};
const transitiveRemoval = evaluateModuleRemovalEligibility(
  "removable-feature",
  [removableModule, removalIntermediateDependent, removalTransitiveActiveDependent],
  isolatedOwnership,
  new Map([
    ["removable-feature", false],
    ["disabled-intermediate", false],
    ["active-transitive-dependent", true],
  ])
);
assert.equal(transitiveRemoval.canRemove, false,
  "A transitive active dependent must block removal even if an intermediate module is disabled");
assert.match(transitiveRemoval.blockers.join(" "), /active-transitive-dependent/);

const activeConsumerRemoval = evaluateModuleRemovalEligibility(
  "removable-feature",
  [removableModule],
  [{ model: "InconsistentIsolatedData", owner: "removable-feature", status: "isolated", consumers: ["active-consumer"] }],
  new Map([["removable-feature", false], ["active-consumer", true]])
);
assert.equal(activeConsumerRemoval.canRemove, false,
  "An active declared model consumer must block removal even if ownership metadata says isolated");


const previousEncryptionKey = process.env.AI_CREDENTIALS_ENCRYPTION_KEY;
process.env.AI_CREDENTIALS_ENCRYPTION_KEY = "a".repeat(64);
const encryptedProviderKey = encryptProviderApiKey("provider-secret-test-key");
assert.notEqual(encryptedProviderKey, "provider-secret-test-key");
assert.ok(!encryptedProviderKey.includes("provider-secret-test-key"));
assert.equal(decryptProviderApiKey(encryptedProviderKey), "provider-secret-test-key",
  "AI provider credentials must round-trip through authenticated encryption");
process.env.AI_CREDENTIALS_ENCRYPTION_KEY = "b".repeat(64);
assert.throws(() => decryptProviderApiKey(encryptedProviderKey),
  "AI provider credentials must reject tampered or incorrectly keyed ciphertext");
assert.equal(maskApiKey("sk-test-123456"), "sk-t••••••••3456",
  "AI provider API keys must be masked before display");
if (previousEncryptionKey === undefined) delete process.env.AI_CREDENTIALS_ENCRYPTION_KEY;
else process.env.AI_CREDENTIALS_ENCRYPTION_KEY = previousEncryptionKey;

const originalFetch = globalThis.fetch;
try {
  let capturedRequest;
  globalThis.fetch = async (url, init) => {
    capturedRequest = { url: String(url), headers: init?.headers, body: JSON.parse(String(init?.body || "{}")) };
    return new Response(JSON.stringify({
      choices: [{ message: { content: '{"connection":"ok"}' }, finish_reason: "stop" }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const providerResult = await generateProviderJson({
    id: "ci-provider", name: "CI Provider", provider: "OPENAI_COMPATIBLE",
    baseUrl: "https://provider.example.test/v1", model: "ci-model", apiKey: "ci-only-key",
  }, "Return JSON");
  assert.deepEqual(providerResult, { connection: "ok" });
  assert.equal(capturedRequest.url, "https://provider.example.test/v1/chat/completions");
  assert.equal(capturedRequest.headers.Authorization, "Bearer ci-only-key");

  const requestBodies = [];
  globalThis.fetch = async (_url, init) => {
    requestBodies.push(JSON.parse(String(init?.body || "{}")));
    if (requestBodies.length === 1) {
      return new Response("response_format is not supported", { status: 400 });
    }
    return new Response(JSON.stringify({
      choices: [{ message: { content: '{"retry":"ok"}' }, finish_reason: "stop" }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  const retryResult = await generateProviderJson({
    id: "ci-provider", name: "CI Provider", provider: "OPENAI_COMPATIBLE",
    baseUrl: "https://provider.example.test/v1", model: "ci-model", apiKey: "ci-only-key",
  }, "Return JSON");
  assert.deepEqual(retryResult, { retry: "ok" });
  assert.ok(Object.hasOwn(requestBodies[0], "response_format"));
  assert.ok(!Object.hasOwn(requestBodies[1], "response_format"),
    "OpenAI-compatible provider must retry without unsupported JSON mode");

  globalThis.fetch = async () => new Response("quota exceeded", {
    status: 429, headers: { "Retry-After": "30" },
  });
  await assert.rejects(
    generateProviderJson({
      id: "ci-provider", name: "CI Provider", provider: "OPENAI",
      baseUrl: "https://api.example.test/v1", model: "ci-model", apiKey: "ci-only-key",
    }, "Return JSON"),
    (error) => error instanceof AIProviderError && error.status === 429 && error.retryAfterMs === 30000
  );

  globalThis.fetch = async () => { throw new Error("network timeout"); };
  await assert.rejects(
    generateProviderJson({
      id: "ci-provider", name: "CI Provider", provider: "OPENAI",
      baseUrl: "https://api.example.test/v1", model: "ci-model", apiKey: "ci-only-key",
    }, "Return JSON"),
    (error) => error instanceof AIProviderError && error.status === 503
  );
} finally {
  globalThis.fetch = originalFetch;
}

const routeTestModules = [
  { id: "news-publishing", lifecycle: "modularized", apiRoutes: ["/api/news/*", "/api/news"], pageRoutes: ["/berita", "/berita/*"] },
  { id: "content-publishing", lifecycle: "modularized", apiRoutes: ["/api/articles/*"], pageRoutes: ["/artikel", "/artikel/*"] },
  { id: "legacy-feature", lifecycle: "legacy-integrated", apiRoutes: ["/api/legacy/*"], pageRoutes: ["/legacy"] },
];
const routeViewMap = { berita: "news-publishing", artikel: "content-publishing", legacy: "legacy-feature" };
assert.equal(matchesModuleRoute("/api/news", "/api/news/*"), true,
  "Wildcard route patterns must match their collection root");
assert.equal(matchesModuleRoute("/api/news/slug", "/api/news/*"), true,
  "Wildcard route patterns must match nested resource paths");
assert.equal(matchesModuleRoute("/api/newsletter", "/api/news/*"), false,
  "Wildcard route patterns must not match sibling prefixes");
assert.equal(matchesModuleRoute("/api/news", "/api/news"), true,
  "Exact route patterns must match only the exact path");
assert.equal(matchesModuleRoute("/api/news/slug", "/api/news"), false,
  "Exact route patterns must not match nested paths");
assert.deepEqual(
  getGuardedModulesForRequest("/api/news/slug", "", true, routeTestModules, routeViewMap).map((item) => item.id),
  ["news-publishing"],
  "API route resolution must return its modularized owner"
);
assert.deepEqual(
  getGuardedModulesForRequest("/template.html", "berita", false, routeTestModules, routeViewMap).map((item) => item.id),
  ["news-publishing"],
  "Template view resolution must return its modularized owner"
);
assert.deepEqual(
  getGuardedModulesForRequest("/template.html", "legacy", false, routeTestModules, routeViewMap),
  [],
  "Legacy modules must not be switched by the runtime guard before migration"
);
const disabledNews = findDisabledModule(
  routeTestModules.slice(0, 2),
  [{ id: "content-publishing", enabled: false }]
);
assert.equal(disabledNews?.id, "content-publishing",
  "The runtime must detect a disabled module even when several modules are guarded together");
assert.equal(
  findDisabledModule(routeTestModules.slice(0, 2), [{ id: "news-publishing", enabled: true }]),
  undefined,
  "Enabled modules must not be blocked by the runtime guard"
);

for (const projectModule of PROJECT_MODULES) {
  assert.ok(existsSync(new URL(`../src/modules/${projectModule.id}/`, import.meta.url)),
    `Every registered module must have a stable module directory: ${projectModule.id}`);
}
const ids = new Set();

for (const featureModule of PROJECT_MODULES) {
  assert.ok(featureModule.id.trim(), "Every module must have an id");
  assert.ok(!ids.has(featureModule.id), `Duplicate module id: ${featureModule.id}`);
  ids.add(featureModule.id);
  assert.ok(featureModule.modularizationProgress >= 0 && featureModule.modularizationProgress <= 100,
    `Invalid progress for module: ${featureModule.id}`);
  assert.ok(Array.isArray(featureModule.entryPoints), `Missing entryPoints: ${featureModule.id}`);
  assert.ok(Array.isArray(featureModule.apiRoutes), `Missing apiRoutes: ${featureModule.id}`);
  assert.ok(Array.isArray(featureModule.dependencies), `Missing dependencies: ${featureModule.id}`);
  assert.ok(Array.isArray(featureModule.tests), `Missing tests: ${featureModule.id}`);
  if (featureModule.lifecycle === "modularized") {
    assert.equal(featureModule.modularizationProgress, 100,
      `A modularized module must have 100% progress: ${featureModule.id}`);
    if ((featureModule.pageRoutes ?? []).length > 0) {
      assert.equal(featureModule.uiGuarded, true,
        `A modularized module with page routes must have a verified UI guard: ${featureModule.id}`);
    }
    if (featureModule.apiRoutes.length > 0) {
      assert.equal(featureModule.apiGuarded, true,
        `A modularized module with API routes must have a verified API/server guard: ${featureModule.id}`);
    }
    assert.equal(featureModule.dataOwned, true,
      `A modularized module must have isolated data ownership: ${featureModule.id}`);
    assert.ok(featureModule.tests.every((test) => !test.required || test.status === "passed"),
      `A modularized module must pass every required test: ${featureModule.id}`);
  }
  if (featureModule.modularizationProgress === 100) {
    assert.equal(featureModule.lifecycle, "modularized",
      `100% progress is reserved for fully verified modules: ${featureModule.id}`);
  }
  for (const entryPoint of featureModule.entryPoints) {
    const entryPath = fileURLToPath(new URL(`../${entryPoint}`, import.meta.url));
    assert.ok(existsSync(entryPath), `Missing module entry point: ${featureModule.id} -> ${entryPoint}`);
  }

  const testIds = new Set();
  for (const test of featureModule.tests) {
    assert.ok(!testIds.has(test.id), `Duplicate test id in ${featureModule.id}: ${test.id}`);
    testIds.add(test.id);
    assert.ok(["unit", "integration", "security", "regression", "manual"].includes(test.kind),
      `Invalid test kind in ${featureModule.id}: ${test.id}`);
    assert.ok(["not-run", "passed", "failed"].includes(test.status),
      `Invalid test status in ${featureModule.id}: ${test.id}`);
  }
}

for (const featureModule of PROJECT_MODULES) {
  for (const dependency of featureModule.dependencies) {
    assert.ok(ids.has(dependency),
      `Unknown dependency "${dependency}" referenced by module "${featureModule.id}"`);
  }
}

const corePlatformModule = PROJECT_MODULES.find((featureModule) => featureModule.id === "core-platform");
const databaseModule = PROJECT_MODULES.find((featureModule) => featureModule.id === "database");
assert.ok(corePlatformModule?.dependencies.includes("database"),
  "Core Platform must consume the database infrastructure module");
assert.deepEqual(databaseModule?.dependencies, [],
  "Database must remain a foundational module without a dependency on Core Platform");
assert.ok(readFileSync(new URL("../src/modules/core-platform/server/runtime.ts", import.meta.url), "utf8")
  .includes('@/modules/database/server/prisma'),
  "Core Platform runtime must import Prisma through the Database module boundary");

const byId = new Map(PROJECT_MODULES.map((featureModule) => [featureModule.id, featureModule]));
const visiting = new Set();
const visited = new Set();

function visit(id, chain = []) {
  if (visiting.has(id)) {
    throw new Error(`Circular module dependency: ${[...chain, id].join(" -> ")}`);
  }
  if (visited.has(id)) return;

  visiting.add(id);
  const currentModule = byId.get(id);
  assert.ok(currentModule, `Unknown module in dependency traversal: ${id}`);
  for (const dependency of currentModule.dependencies) {
    visit(dependency, [...chain, id]);
  }
  visiting.delete(id);
  visited.add(id);
}

for (const featureModule of PROJECT_MODULES) visit(featureModule.id);

function evaluatePolicy(projectModule, allModules, enabledById) {
  return evaluateModuleDisableEligibility(
    projectModule,
    allModules,
    enabledById,
    DATABASE_MODEL_OWNERSHIP
  );
}

const eligibleModule = {
  id: "policy-candidate",
  name: "Policy Candidate",
  lifecycle: "modularized",
  uiGuarded: true,
  apiGuarded: true,
  dataOwned: true,
  dependencies: [],
  tests: [{ id: "required", required: true, status: "passed" }],
};
const eligibleResult = evaluatePolicy(
  eligibleModule,
  [eligibleModule],
  new Map([["policy-candidate", true]])
);
assert.equal(eligibleResult.canDisable, true, "A fully verified isolated module can be disabled");

const dependencyCore = {
  ...eligibleModule,
  id: "policy-core",
  name: "Policy Core",
  dependencies: [],
};
const dependencyMiddle = {
  ...eligibleModule,
  id: "policy-middle",
  name: "Policy Middle",
  dependencies: ["policy-core"],
};
const dependencyLeaf = {
  ...eligibleModule,
  id: "policy-leaf",
  name: "Policy Leaf",
  dependencies: ["policy-middle"],
};
assert.deepEqual(
  getTransitiveModuleDependencies(dependencyLeaf, [dependencyCore, dependencyMiddle, dependencyLeaf]),
  ["policy-middle", "policy-core"],
  "Module activation must inspect every transitive dependency"
);

const protectedCoreResult = evaluatePolicy(
  { ...eligibleModule, disablePolicy: "never" },
  [eligibleModule],
  new Map([["policy-candidate", true]])
);
assert.equal(protectedCoreResult.canDisable, false,
  "Core infrastructure must remain non-disableable even when all other checks pass");
assert.match(protectedCoreResult.lockReason || "", /infrastruktur inti/i);
for (const coreModuleId of ["core-platform", "authentication", "database", "admin-console"]) {
  const coreModule = PROJECT_MODULES.find((item) => item.id === coreModuleId);
  assert.equal(coreModule?.disablePolicy, "never",
    `Critical infrastructure module must be protected from disable: ${coreModuleId}`);
}

const legacyResult = evaluatePolicy(
  { ...eligibleModule, lifecycle: "legacy-integrated" },
  [eligibleModule],
  new Map([["policy-candidate", true]])
);
assert.equal(legacyResult.canDisable, false, "Legacy modules must remain locked");

const sharedDataResult = evaluatePolicy(
  { ...eligibleModule, dataOwned: false },
  [eligibleModule],
  new Map([["policy-candidate", true]])
);
assert.equal(sharedDataResult.canDisable, false, "Shared data must prevent module disable");

const mappedLegacyDataResult = evaluatePolicy(
  { ...eligibleModule, id: "ebook" },
  [{ ...eligibleModule, id: "ebook" }],
  new Map([["ebook", true]])
);
assert.equal(mappedLegacyDataResult.canDisable, false,
  "Database models still marked legacy must prevent module disable even if a flag is set");

const lingeringConsumerResult = evaluateModuleDisableEligibility(
  { ...eligibleModule, id: "policy-data-owner" },
  [{ ...eligibleModule, id: "policy-data-owner" }],
  new Map([["policy-data-owner", true]]),
  [{ model: "OwnedRecord", owner: "policy-data-owner", consumers: ["payments"], status: "isolated" }]
);
assert.equal(lingeringConsumerResult.canDisable, false,
  "A model with remaining cross-module consumers must block module disable even when marked isolated");

const pendingTestResult = evaluatePolicy(
  { ...eligibleModule, tests: [{ id: "required", required: true, status: "not-run" }] },
  [eligibleModule],
  new Map([["policy-candidate", true]])
);
assert.equal(pendingTestResult.canDisable, false, "Unverified required tests must prevent module disable");

const dependentModule = {
  ...eligibleModule,
  id: "policy-dependent",
  name: "Policy Dependent",
  dependencies: ["policy-candidate"],
};
const activeDependentResult = evaluatePolicy(
  eligibleModule,
  [eligibleModule, dependentModule],
  new Map([["policy-candidate", true], ["policy-dependent", true]])
);
assert.equal(activeDependentResult.canDisable, false, "Active dependents must prevent module disable");

const intermediateDependent = {
  ...eligibleModule,
  id: "policy-intermediate",
  name: "Policy Intermediate",
  dependencies: ["policy-candidate"],
};
const transitiveDependent = {
  ...eligibleModule,
  id: "policy-transitive-dependent",
  name: "Policy Transitive Dependent",
  dependencies: ["policy-intermediate"],
};
const transitiveDependentResult = evaluatePolicy(
  eligibleModule,
  [eligibleModule, intermediateDependent, transitiveDependent],
  new Map([
    ["policy-candidate", true],
    ["policy-intermediate", true],
    ["policy-transitive-dependent", true],
  ])
);
assert.equal(transitiveDependentResult.canDisable, false,
  "Transitive active dependents must also prevent module disable");
assert.deepEqual(transitiveDependentResult.activeDependents.sort(),
  ["Policy Intermediate", "Policy Transitive Dependent"].sort());

const inactiveDependentResult = evaluatePolicy(
  eligibleModule,
  [eligibleModule, dependentModule],
  new Map([["policy-candidate", true], ["policy-dependent", false]])
);
assert.equal(inactiveDependentResult.canDisable, true, "Inactive dependents must not block module disable");

function collectRouteFiles(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = join(directory, entry);
    return statSync(fullPath).isDirectory()
      ? collectRouteFiles(fullPath)
      : entry === "route.ts" ? [fullPath] : [];
  });
}
const apiRoot = fileURLToPath(new URL("../src/app/api", import.meta.url));
const apiRouteFiles = collectRouteFiles(apiRoot);
const registeredApiPatterns = PROJECT_MODULES.flatMap((projectModule) =>
  (projectModule.apiRoutes ?? []).map((pattern) => ({ pattern, moduleId: projectModule.id }))
);
const apiPatternOwners = new Map();
for (const item of registeredApiPatterns) {
  assert.ok(!apiPatternOwners.has(item.pattern),
    `API route pattern is assigned to multiple modules: ${item.pattern}`);
  apiPatternOwners.set(item.pattern, item.moduleId);
}
for (let leftIndex = 0; leftIndex < registeredApiPatterns.length; leftIndex += 1) {
  for (let rightIndex = leftIndex + 1; rightIndex < registeredApiPatterns.length; rightIndex += 1) {
    const left = registeredApiPatterns[leftIndex];
    const right = registeredApiPatterns[rightIndex];
    const leftPrefix = left.pattern.endsWith("/*") ? left.pattern.slice(0, -1) : null;
    const rightPrefix = right.pattern.endsWith("/*") ? right.pattern.slice(0, -1) : null;
    const overlaps =
      (leftPrefix && right.pattern.startsWith(leftPrefix)) ||
      (rightPrefix && left.pattern.startsWith(rightPrefix));
    if (overlaps && left.moduleId !== right.moduleId) {
      assert.fail(`Overlapping API patterns have different owners: ${left.pattern} (${left.moduleId}) and ${right.pattern} (${right.moduleId})`);
    }
  }
}
for (const filePath of apiRouteFiles) {
  const relativePath = relative(apiRoot, filePath).replaceAll("\\", "/").replaceAll("/route.ts", "");
  const routePath = `/api/${relativePath}`;
  const matchingOwners = registeredApiPatterns.filter(({ pattern }) =>
    pattern.endsWith("/*")
      ? routePath.startsWith(pattern.slice(0, -1))
      : routePath === pattern
  );
  assert.equal(matchingOwners.length, 1,
    `API route must have exactly one module owner (found ${matchingOwners.length}): ${routePath}`);
}

function collectPageFiles(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = join(directory, entry);
    return statSync(fullPath).isDirectory()
      ? collectPageFiles(fullPath)
      : entry === "page.tsx" ? [fullPath] : [];
  });
}
const appRoot = fileURLToPath(new URL("../src/app", import.meta.url));
const appPageFiles = collectPageFiles(appRoot);
const appRepositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const intentionallyUnownedPages = new Set(["src/app/module-unavailable/page.tsx"]);
for (const filePath of appPageFiles) {
  const relativePath = relative(appRepositoryRoot, filePath).replaceAll("\\", "/");
  if (intentionallyUnownedPages.has(relativePath)) continue;
  const routePath = relativePath
    .replace(/^src\/app/, "")
    .replace(/\/page\.tsx$/, "")
    .replace(/\[([^\]]+)\]/g, ":$1") || "/";
  const owners = PROJECT_MODULES.filter((projectModule) =>
    (projectModule.pageRoutes ?? []).some((pattern) => matchesModuleRoute(routePath, pattern))
  );
  assert.equal(owners.length, 1,
    `App Router page must have exactly one module owner: ${relativePath} (${routePath})`);
}

function collectTypeScriptFiles(directory) {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = join(directory, entry);
    return statSync(fullPath).isDirectory()
      ? collectTypeScriptFiles(fullPath)
      : /\.tsx?$/.test(entry) ? [fullPath] : [];
  });
}
const modulesRoot = fileURLToPath(new URL("../src/modules", import.meta.url));
const moduleServerFiles = collectTypeScriptFiles(modulesRoot).filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").includes("/server/")
);
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("authentication/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Authentication module must use module-owned service imports, not legacy compatibility wrappers: ${relative(modulesRoot, filePath)}`);
}
const paymentModuleServerFiles = moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("payments/server/")
);
for (const filePath of paymentModuleServerFiles) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Payments module must use module-owned imports, not legacy compatibility wrappers: ${relative(modulesRoot, filePath)}`);
}
assert.ok(paymentModuleServerFiles.some((filePath) =>
  readFileSync(filePath, "utf8").includes('@/modules/referral-policy/server/bonus-settings')
), "Payments must consume the BonusSetting service through the Agent & Referral owner module");
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("ai-ide-generator/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `AI Ide Generator must import owned database, authentication, provider, and worker services through module boundaries: ${relative(modulesRoot, filePath)}`);
}
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("business-tools/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Business Tools must import database, authentication, AI Provider, and analysis services through module boundaries: ${relative(modulesRoot, filePath)}`);
}
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("member-library/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Member Library must import database, member access, and storage services through module boundaries: ${relative(modulesRoot, filePath)}`);
}
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("ebook/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Ebook must import database, authentication, and storage services through module boundaries: ${relative(modulesRoot, filePath)}`);
}
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("agent-referral/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Agent & Referral must import database, authentication, and owned policy services through module boundaries: ${relative(modulesRoot, filePath)}`);
}
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("member-dashboard/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Member Dashboard must import database and authentication services through module boundaries: ${relative(modulesRoot, filePath)}`);
}
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("admin-console/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Admin Console must import database and authentication services through module boundaries: ${relative(modulesRoot, filePath)}`);
}
for (const filePath of moduleServerFiles.filter((filePath) =>
  relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith("financial-reporting/server/")
)) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Financial Reporting must import database and authentication services through module boundaries: ${relative(modulesRoot, filePath)}`);
}
for (const moduleId of ["ai-provider", "content-publishing", "news-publishing"]) {
  for (const filePath of moduleServerFiles.filter((filePath) =>
    relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith(`${moduleId}/server/`)
  )) {
    const source = readFileSync(filePath, "utf8");
    assert.ok(!source.includes('from "@/lib/'),
      `Fully modularized module must not depend on legacy compatibility wrappers: ${relative(modulesRoot, filePath)}`);
  }
}
for (const moduleId of ["community-forum", "customer-support", "marketing-kit"]) {
  for (const filePath of moduleServerFiles.filter((filePath) =>
    relative(modulesRoot, filePath).replaceAll("\\", "/").startsWith(`${moduleId}/server/`)
  )) {
    const source = readFileSync(filePath, "utf8");
    assert.ok(!source.includes('from "@/lib/'),
      `Completed module must use module-owned infrastructure and dependency imports: ${relative(modulesRoot, filePath)}`);
  }
}
const bonusSettingOwnership = DATABASE_MODEL_OWNERSHIP.find((item) => item.model === "BonusSetting");
assert.equal(bonusSettingOwnership?.owner, "referral-policy");
assert.ok(["agent-referral", "member-dashboard", "payments"].every((consumer) => bonusSettingOwnership?.consumers.includes(consumer)),
  "All active bonus policy consumers must be recorded so the owner module cannot be disabled while they still use it");
assert.ok(["agent-referral", "payments", "member-dashboard"].every((id) =>
  PROJECT_MODULES.find((projectModule) => projectModule.id === id)?.dependencies.includes("referral-policy")
), "Every bonus policy consumer must depend on the shared Referral Policy module");

for (const filePath of moduleServerFiles) {
  const source = readFileSync(filePath, "utf8");
  assert.ok(!source.includes('from "@/lib/'),
    `Module-owned server code must not import legacy compatibility wrappers: ${relative(modulesRoot, filePath)}`);
}
const modelOwnershipIssues = [];
for (const filePath of moduleServerFiles) {
  const relativePath = relative(modulesRoot, filePath).replaceAll("\\", "/");
  const moduleId = relativePath.split("/")[0];
  const source = readFileSync(filePath, "utf8");
  const modelAccesses = new Set(
    [...source.matchAll(/\b(?:prisma|tx|transaction)\.([a-z][A-Za-z0-9]*)\./g)]
      .map((match) => match[1][0].toUpperCase() + match[1].slice(1))
  );
  for (const modelName of modelAccesses) {
    const ownership = DATABASE_MODEL_OWNERSHIP.find((item) => item.model === modelName);
    if (!ownership) {
      modelOwnershipIssues.push({ model: modelName, module: moduleId, issue: "missing-owner-map" });
    } else if (ownership.owner !== moduleId && !ownership.consumers.includes(moduleId)) {
      modelOwnershipIssues.push({ model: modelName, module: moduleId, owner: ownership.owner, issue: "missing-consumer" });
    }
  }
}
assert.deepEqual(modelOwnershipIssues, [],
  `Cross-module Prisma accesses must be declared in model ownership: ${JSON.stringify(modelOwnershipIssues)}`);

const middlewareSource = readFileSync(new URL("../src/middleware.ts", import.meta.url), "utf8");
assert.ok(middlewareSource.includes('matcher: ['));
assert.ok(middlewareSource.includes('"/api/:path*"'));
assert.ok(middlewareSource.includes("SUPABASE_SERVICE_ROLE_KEY"));
assert.ok(middlewareSource.includes('code: "MODULE_GUARD_UNAVAILABLE"'),
  "A modularized route must fail closed when guard credentials are missing");
assert.ok(middlewareSource.includes('code: "MODULE_SETTINGS_NOT_READY"'),
  "A modularized route must fail closed when module settings are unavailable");
assert.ok(middlewareSource.includes("const guardedModules ="));
assert.ok(middlewareSource.includes('new URL("/module-unavailable", request.url)'));
assert.ok(!middlewareSource.includes('new URL("/", request.url)'),
  "Unavailable guarded pages must not redirect back into the guarded home route");
assert.ok(existsSync(new URL("../src/app/module-unavailable/page.tsx", import.meta.url)),
  "A non-guarded fallback page must exist for disabled or unverifiable modules");
const middlewareMatcherSource = middlewareSource.slice(middlewareSource.indexOf("export const config"));
assert.ok(!middlewareMatcherSource.includes('"/module-unavailable"'),
  "The fallback page itself must stay outside the module guard matcher");
assert.ok(middlewareSource.includes("getGuardedModulesForRequest"));
assert.ok(middlewareSource.includes("findDisabledModule"));
assert.ok(middlewareSource.includes('endpoint.searchParams.set("select", "id,enabled")'));
assert.ok(middlewareSource.includes('endpoint.searchParams.set("enabled", "eq.false")'));
assert.ok(!middlewareSource.includes('endpoint.searchParams.set("select", "enabled")'),
  "The server guard must select module IDs when checking disabled settings");
assert.ok(middlewareSource.includes('id", `in.('),
  "Every matching shell and feature module must be checked together");
for (const projectModule of PROJECT_MODULES) {
  if (projectModule.apiRoutes.length > 0) {
    assert.equal(projectModule.apiGuarded, true,
      `API route ownership is not marked guarded: ${projectModule.id}`);
  }
  for (const pattern of projectModule.pageRoutes ?? []) {
    const matcher = pattern.endsWith("/*")
      ? pattern.slice(0, -1) + ":path*"
      : pattern;
    assert.ok(middlewareSource.includes(`"${matcher}"`),
      `Page route is missing from middleware matcher: ${projectModule.id} ${pattern}`);
  }
}
const templateViewIds = [
  "public-site", "member-dashboard", "member-library", "ebook", "content-publishing",
  "news-publishing", "community-forum", "agent-referral", "marketing-kit",
  "business-tools", "ai-ide-generator",
];
for (const moduleId of templateViewIds) {
  assert.ok(middlewareSource.includes(`"${moduleId}"`),
    `Template view module is missing from middleware mapping: ${moduleId}`);
}
const templateSource = readFileSync(new URL("../public/template.html", import.meta.url), "utf8");
assert.ok(templateSource.indexOf("/js/module-runtime.js") < templateSource.indexOf("/js/app.js"),
  "Module runtime must load before the main app shell");
const runtimeSource = readFileSync(new URL("../public/js/module-runtime.js", import.meta.url), "utf8");
for (const moduleId of templateViewIds) {
  assert.ok(runtimeSource.includes(`"${moduleId}"`),
    `Frontend runtime is missing module mapping: ${moduleId}`);
}
const runtimeWindow = {};
runInNewContext(runtimeSource, {
  window: runtimeWindow,
  fetch: async () => ({
    ok: true,
    json: async () => ({ success: true, enabledModuleIds: ["ebook", "member-dashboard"] }),
  }),
  console: { warn() {} },
});
await runtimeWindow.IdeBisnisProModuleRuntime.load();
assert.equal(runtimeWindow.IdeBisnisProModuleRuntime.isEnabled("ebook"), true,
  "Enabled module must remain available in the frontend runtime");
assert.equal(runtimeWindow.IdeBisnisProModuleRuntime.isEnabled("community-forum"), false,
  "Disabled module must be hidden by the frontend runtime");
assert.equal(runtimeWindow.IdeBisnisProModuleRuntime.isEnabled("unknown-feature"), false,
  "Unknown module identifiers must fail closed");
assert.equal(runtimeWindow.IdeBisnisProModuleRuntime.isEnabled(""), false,
  "Empty module identifiers must fail closed");
assert.equal(runtimeWindow.IdeBisnisProModuleRuntime.viewModules.dashboard, "member-dashboard",
  "Dashboard view must map to its owning module");

const offlineRuntimeWindow = {};
runInNewContext(runtimeSource, {
  window: offlineRuntimeWindow,
  fetch: async () => { throw new Error("simulated network failure"); },
  console: { warn() {} },
});
await offlineRuntimeWindow.IdeBisnisProModuleRuntime.load();
assert.equal(offlineRuntimeWindow.IdeBisnisProModuleRuntime.isEnabled("public-site"), true,
  "The public shell must remain available when module status cannot be loaded");
assert.equal(offlineRuntimeWindow.IdeBisnisProModuleRuntime.isEnabled("admin-console"), true,
  "The protected Admin shell must remain available for recovery");
assert.equal(offlineRuntimeWindow.IdeBisnisProModuleRuntime.isEnabled("business-tools"), false,
  "Feature modules must be hidden when runtime status cannot be verified");
assert.equal(offlineRuntimeWindow.IdeBisnisProModuleRuntime.isEnabled("member-dashboard"), false,
  "The member dashboard must not bypass module status checks during a public manifest outage");
assert.equal(offlineRuntimeWindow.IdeBisnisProModuleRuntime.isEnabled("ai-ide-generator"), false,
  "AI modules must fail closed when runtime status cannot be verified");

const projectAdminPage = readFileSync(new URL("../src/app/admin/struktur-proyek/page.tsx", import.meta.url), "utf8");
assert.ok(projectAdminPage.includes("summary.implementationComplete"));
assert.ok(projectAdminPage.includes("summary.requiredTestsPassed"));
assert.ok(projectAdminPage.includes("risiko tinggi ditutup"));
assert.ok(!projectAdminPage.includes("belum ada modul yang disahkan modular sepenuhnya"),
  "The project dashboard must not display stale migration status");

const migrationSource = readFileSync(new URL("../prisma/migrations/20261205120000_project_module_settings/migration.sql", import.meta.url), "utf8");
assert.ok(migrationSource.includes('CREATE TABLE IF NOT EXISTS "ProjectModuleSetting"'));
assert.ok(migrationSource.includes('ALTER TABLE "ProjectModuleSetting" ENABLE ROW LEVEL SECURITY'));
const moduleSettingsRlsMigration = readFileSync(new URL("../prisma/migrations/20261205130000_enable_project_module_settings_rls/migration.sql", import.meta.url), "utf8");
assert.ok(moduleSettingsRlsMigration.includes('ALTER TABLE "ProjectModuleSetting" ENABLE ROW LEVEL SECURITY'),
  "Project module settings must not be exposed through Supabase REST without an explicit policy");
assert.ok(readFileSync(new URL("../src/modules/admin-console/server/routes/project-modules.ts", import.meta.url), "utf8").includes("setProjectModuleEnabled"));
assert.ok(readFileSync(new URL("../src/app/api/admin/project-modules/route.ts", import.meta.url), "utf8").includes("@/modules/admin-console/server/routes/project-modules"));
assert.ok(readFileSync(new URL("../src/modules/core-platform/server/routes/public-project-modules.ts", import.meta.url), "utf8").includes("enabledModuleIds"));
assert.ok(readFileSync(new URL("../src/app/api/public/project-modules/route.ts", import.meta.url), "utf8").includes("@/modules/core-platform/server/routes/public-project-modules"));
assert.ok(readFileSync(new URL("../src/modules/core-platform/server/runtime-policy.ts", import.meta.url), "utf8").includes("dataOwned === true"));
assert.ok(readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8").includes("model ProjectModuleSetting"));
const schemaSource = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
const ownershipSource = readFileSync(new URL("../src/modules/database/model-ownership.ts", import.meta.url), "utf8");
const schemaModels = [...schemaSource.matchAll(/^model\s+(\w+)\s*\{/gm)].map((match) => match[1]).sort();
const ownershipModels = [...ownershipSource.matchAll(/model: "([^"]+)"/g)].map((match) => match[1]).sort();
assert.deepEqual(ownershipModels, schemaModels, "Every Prisma model must have exactly one logical module owner");
const registeredModuleIds = new Set(PROJECT_MODULES.map((projectModule) => projectModule.id));
for (const owner of ownershipSource.matchAll(/owner: "([^"]+)"/g)) {
  assert.ok(registeredModuleIds.has(owner[1]), `Unknown database model owner: ${owner[1]}`);
}
for (const consumer of ownershipSource.matchAll(/consumers: \[([^\]]*)\]/g)) {
  for (const item of consumer[1].matchAll(/"([^"]+)"/g)) {
    assert.ok(registeredModuleIds.has(item[1]), `Unknown database model consumer: ${item[1]}`);
  }
}
for (const ownership of DATABASE_MODEL_OWNERSHIP) {
  if (ownership.status === "isolated") {
    assert.equal(ownership.consumers.length, 0,
      `An isolated model cannot have cross-module consumers: ${ownership.model}`);
  }
  if (ownership.status === "shared-legacy") {
    assert.ok(ownership.consumers.length > 0,
      `A shared-legacy model must list every known consumer: ${ownership.model}`);
  }
}
for (const projectModule of PROJECT_MODULES) {
  if (projectModule.dataOwned === true) {
    const ownedModels = DATABASE_MODEL_OWNERSHIP.filter((ownership) => ownership.owner === projectModule.id);
    assert.ok(ownedModels.every((ownership) => {
      if (ownership.status === "isolated") return ownership.consumers.length === 0;
      if (ownership.status === "shared-legacy") {
        return ownership.consumers.every((consumerId) =>
          PROJECT_MODULES.find((consumerModule) => consumerModule.id === consumerId)
            ?.dependencies.includes(projectModule.id)
        );
      }
      return false;
    }), `Module claims data ownership without isolated models or declared inactive-capable consumers: ${projectModule.id}`);
  }
}
const adminConsoleRouteMappings = [
  { route: "admin/project-modules", module: "project-modules" },
  { route: "admin/positions", module: "positions" },
  { route: "admin/database/tables", module: "database/tables" },
  { route: "admin/database/[tableName]", module: "database/[tableName]" },
  { route: "admin/content-filter-words", module: "content-filter-words" },
  { route: "admin/content-filter-words/[id]", module: "content-filter-words/[id]" },
];
const financialReportingPageAdapterPath = new URL("../src/app/admin/financial-reports/page.tsx", import.meta.url);
const financialReportingPageAdapter = readFileSync(financialReportingPageAdapterPath, "utf8").trim();
assert.equal(financialReportingPageAdapter,
  'export { default } from "@/modules/financial-reporting/client/admin-page";',
  "Financial Reporting App Router page must be a thin module adapter");
const financialReportingAdapterPath = new URL("../src/app/api/admin/financial-reports/route.ts", import.meta.url);
const financialReportingModulePath = new URL("../src/modules/financial-reporting/server/routes/financial-reports.ts", import.meta.url);
assert.ok(existsSync(financialReportingModulePath), "Financial Reporting route implementation must be module-owned");
const financialReportingAdapterSource = readFileSync(financialReportingAdapterPath, "utf8");
assert.ok(financialReportingAdapterSource.includes("@/modules/financial-reporting/server/routes/financial-reports") &&
  financialReportingAdapterSource.split("\n").filter((line) => line.trim()).length <= 4,
  "Financial Reporting App Router API file must be a thin module adapter");

for (const item of adminConsoleRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/admin-console/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Admin Console route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/admin-console/server/routes/${item.module}`),
    `Admin Console App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Admin Console App Router adapter contains business logic: ${item.route}`);
  const moduleSource = readFileSync(modulePath, "utf8");
  assert.ok(!moduleSource.includes("@/app/api/"),
    `Admin Console module implementation must not import App Router adapters: ${item.module}`);
}
const adminConsoleRouteIndex = readFileSync(new URL("../src/modules/admin-console/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(adminConsoleRouteMappings.every((item) => adminConsoleRouteIndex.includes(`from "./${item.module}"`)),
  "Admin Console module route index must expose every owned route");

const adminProjectModulesAdapter = readFileSync(new URL("../src/app/api/admin/project-modules/route.ts", import.meta.url), "utf8");
assert.ok(adminProjectModulesAdapter.includes("@/modules/admin-console/server/routes/project-modules") &&
  adminProjectModulesAdapter.includes('export const runtime = "nodejs"'),
  "Admin project-module settings endpoint must be a thin Admin Console adapter");
const publicProjectModulesAdapter = readFileSync(new URL("../src/app/api/public/project-modules/route.ts", import.meta.url), "utf8");
assert.ok(publicProjectModulesAdapter.includes("@/modules/core-platform/server/routes/public-project-modules"),
  "Public module manifest endpoint must be a thin Core Platform adapter");
const projectModuleAdminHandler = readFileSync(new URL("../src/modules/admin-console/server/routes/project-modules.ts", import.meta.url), "utf8");
assert.ok(projectModuleAdminHandler.includes('user?.role !== "ADMIN"') &&
  projectModuleAdminHandler.includes("export async function GET") &&
  projectModuleAdminHandler.includes("export async function PATCH"),
  "Project module settings must enforce Admin role for both read and update operations");
const publicProjectModuleHandler = readFileSync(new URL("../src/modules/core-platform/server/routes/public-project-modules.ts", import.meta.url), "utf8");
assert.ok(publicProjectModuleHandler.includes('"Cache-Control": "no-store, max-age=0"') &&
  publicProjectModuleHandler.includes("status: 503"),
  "Public module manifest must avoid stale caching and report unavailable settings explicitly");
const coreRouteIndex = readFileSync(new URL("../src/modules/core-platform/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(coreRouteIndex.includes('from "./public-project-modules"'),
  "Core Platform route index must expose the public module manifest handler");

const aiIdeRouteMappings = [
  { route: "public/ai-ide-generator", module: "public/generator" },
  { route: "admin/ai-ide-generator", module: "admin/generator" },
  { route: "member/points", module: "member/points" },
  { route: "member/points/[purchaseId]/payment", module: "member/points/[purchaseId]/payment" },
  { route: "member/points/[purchaseId]/manual-payment", module: "member/points/[purchaseId]/manual-payment" },
  { route: "admin/points", module: "admin/points" },
  { route: "internal/ai-analysis/worker", module: "internal/ai-analysis/worker" },
];
for (const item of aiIdeRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/ai-ide-generator/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `AI Ide Generator route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/ai-ide-generator/server/routes/${item.module}`),
    `AI Ide Generator App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 5,
    `AI Ide Generator App Router adapter contains business logic: ${item.route}`);
  const moduleSource = readFileSync(modulePath, "utf8");
  assert.ok(!moduleSource.includes("@/app/api/"),
    `AI Ide Generator module implementation must not import App Router adapters: ${item.module}`);
}
const aiIdeRouteIndex = readFileSync(new URL("../src/modules/ai-ide-generator/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(aiIdeRouteMappings.every((item) => aiIdeRouteIndex.includes(`from "./${item.module}"`)),
  "AI Ide Generator module route index must expose every owned route");

const agentReferralRouteMappings = [
  { route: "agent/orders", module: "agent/orders" },
  { route: "agent/packages", module: "agent/packages" },
  { route: "agent/status", module: "agent/status" },
  { route: "referrals", module: "referrals" },
  { route: "member/commission", module: "member/commission" },
  { route: "member/commission/history", module: "member/commission/history" },
  { route: "member/bonus-vouchers", module: "member/bonus-vouchers" },
  { route: "admin/bonus-settings", module: "admin/bonus-settings" },
  { route: "admin/yearly-royalty", module: "admin/yearly-royalty" },
];
for (const item of agentReferralRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/agent-referral/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Agent Referral route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/agent-referral/server/routes/${item.module}`),
    `Agent Referral App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Agent Referral App Router adapter contains business logic: ${item.route}`);
  const moduleSource = readFileSync(modulePath, "utf8");
  assert.ok(!moduleSource.includes("@/app/api/"),
    `Agent Referral module implementation must not import App Router adapters: ${item.module}`);
}
const agentReferralRouteIndex = readFileSync(new URL("../src/modules/agent-referral/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(agentReferralRouteMappings.every((item) => agentReferralRouteIndex.includes(`from "./${item.module}"`)),
  "Agent Referral module route index must expose every owned route");

const businessToolAdminRouteMappings = [
  { route: "admin/tools-business", module: "admin/catalog" },
  { route: "admin/tools-business/lokasi-bisnis", module: "admin/lokasi-bisnis" },
  { route: "admin/autopilot/overview", module: "admin/autopilot-overview" },
];
for (const item of businessToolAdminRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/business-tools/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Business Tools admin route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/business-tools/server/routes/${item.module}`),
    `Business Tools admin App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Business Tools admin App Router adapter contains business logic: ${item.route}`);
}
const businessToolAdminRouteIndex = readFileSync(new URL("../src/modules/business-tools/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(businessToolAdminRouteMappings.every((item) => businessToolAdminRouteIndex.includes(`from "./${item.module}"`)),
  "Business Tools module route index must expose every owned admin route");

const businessToolRouteMappings = [
  { route: "member/tools-bisnis", module: "member/catalog" },
  { route: "member/tools-bisnis/arus-kas", module: "member/arus-kas" },
  { route: "member/tools-bisnis/bmc-validasi", module: "member/bmc-validasi" },
  { route: "member/tools-bisnis/bmc-validasi/jobs", module: "member/bmc-validasi/jobs" },
  { route: "member/tools-bisnis/dashboard-kpi", module: "member/dashboard-kpi" },
  { route: "member/tools-bisnis/enterprise/[tool]", module: "member/enterprise/[tool]" },
  { route: "member/tools-bisnis/gcg", module: "member/gcg" },
  { route: "member/tools-bisnis/hpp-bep", module: "member/hpp-bep" },
  { route: "member/tools-bisnis/ipo-readiness", module: "member/ipo-readiness" },
  { route: "member/tools-bisnis/kontrak-nda", module: "member/kontrak-nda" },
  { route: "member/tools-bisnis/lokasi-bisnis", module: "member/lokasi-bisnis" },
  { route: "member/tools-bisnis/mou-franchise", module: "member/mou-franchise" },
  { route: "member/tools-bisnis/pitch-deck", module: "member/pitch-deck" },
  { route: "member/tools-bisnis/proyeksi-keuangan", module: "member/proyeksi-keuangan" },
  { route: "member/tools-bisnis/template-sop", module: "member/template-sop" },
  { route: "member/tools-bisnis/valuasi-dcf", module: "member/valuasi-dcf" },
];
for (const item of businessToolRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/business-tools/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Business Tools route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/business-tools/server/routes/${item.module}`),
    `Business Tools App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 5,
    `Business Tools App Router adapter contains business logic: ${item.route}`);
  const moduleSource = readFileSync(modulePath, "utf8");
  assert.ok(!moduleSource.includes("@/app/api/"),
    `Business Tools module implementation must not import App Router adapters: ${item.module}`);
}
const businessToolRouteIndex = readFileSync(new URL("../src/modules/business-tools/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(businessToolRouteMappings.every((item) => businessToolRouteIndex.includes(`from "./${item.module}"`)),
  "Business Tools module route index must expose every owned member route");

const paymentRouteMappings = [
  { route: "orders", module: "orders" },
  { route: "orders/[orderId]/payment", module: "orders/[orderId]/payment" },
  { route: "orders/[orderId]/manual-payment", module: "orders/[orderId]/manual-payment" },
  { route: "webhooks/midtrans", module: "webhooks/midtrans" },
  { route: "cron/expire-orders", module: "cron/expire-orders" },
  { route: "admin/orders", module: "admin/orders" },
  { route: "admin/orders/verify", module: "admin/orders/verify" },
  { route: "admin/orders/reject", module: "admin/orders/reject" },
  { route: "member/transactions", module: "member/transactions" },
];
for (const item of paymentRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/payments/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Payment route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/payments/server/routes/${item.module}`),
    `Payment App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Payment App Router adapter contains business logic: ${item.route}`);
  const moduleSource = readFileSync(modulePath, "utf8");
  assert.ok(!moduleSource.includes("@/app/api/"),
    `Payment module implementation must not import App Router adapters: ${item.module}`);
}
const paymentRouteIndex = readFileSync(new URL("../src/modules/payments/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(paymentRouteMappings.every((item) => paymentRouteIndex.includes(`from "./${item.module}"`)),
  "Payments module route index must expose every owned route");

const ebookAdminRouteMappings = [
  { route: "admin/ebook-analytics", module: "admin/analytics" },
  { route: "admin/ebook-categories", module: "admin/categories" },
  { route: "admin/ebook-reviews", module: "admin/reviews" },
  { route: "admin/ebooks", module: "admin/ebooks" },
  { route: "admin/ebooks/upload-cover", module: "admin/upload-cover" },
  { route: "admin/ebooks/upload-html", module: "admin/upload-html" },
];
for (const item of ebookAdminRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/ebook/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Ebook admin route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/ebook/server/routes/${item.module}`),
    `Ebook admin App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Ebook admin App Router adapter contains business logic: ${item.route}`);
}
const ebookAdminRouteIndex = readFileSync(new URL("../src/modules/ebook/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(ebookAdminRouteMappings.every((item) => {
  return ebookAdminRouteIndex.includes(`from "./${item.module}"`);
}), "Ebook module route index must expose every owned admin route");

const ebookRouteMappings = [
  { route: "ebooks", module: "catalog", handlers: ["GET"] },
  { route: "ebooks/[slug]/events", module: "[slug]/events", handlers: ["POST"] },
  { route: "ebooks/[slug]/reviews", module: "[slug]/reviews", handlers: ["GET", "POST"] },
  { route: "ebooks/[slug]/view", module: "[slug]/view", handlers: ["POST"] },
];
for (const item of ebookRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/ebook/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Ebook route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/ebook/server/routes/${item.module}`),
    `Ebook App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Ebook App Router adapter contains business logic: ${item.route}`);
}
const ebookRouteIndex = readFileSync(new URL("../src/modules/ebook/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(ebookRouteMappings.every((item) => {
  const importPath = item.module === "catalog" ? "./catalog" : "./" + item.module;
  return ebookRouteIndex.includes(`from "${importPath}"`);
}), "Ebook module route index must expose every owned public route");

const memberDashboardRouteMappings = [
  { route: "member/settings", module: "settings", handlers: ["GET", "PUT"] },
  { route: "member/stats", module: "stats", handlers: ["GET"] },
  { route: "member/withdrawals", module: "withdrawals", handlers: ["GET", "POST"] },
  { route: "admin/withdrawals", module: "admin-withdrawals", handlers: ["GET", "PATCH"] },
];
for (const item of memberDashboardRouteMappings) {
  const adapterPath = new URL(`../src/app/api/${item.route}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/member-dashboard/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Member dashboard route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/member-dashboard/server/routes/${item.module}`),
    `Member dashboard App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Member dashboard App Router adapter contains business logic: ${item.route}`);
}
const memberDashboardRouteIndex = readFileSync(new URL("../src/modules/member-dashboard/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(memberDashboardRouteMappings.every((item) =>
  memberDashboardRouteIndex.includes(`from "./${item.module}"`)
), "Member Dashboard module route index must expose every owned route");

const memberLibraryRouteMappings = [
  { route: "library", module: "library", handlers: ["GET", "POST"] },
  { route: "[ebookId]/html", module: "[ebookId]/html", handlers: ["GET"] },
  { route: "[ebookId]/pdf", module: "[ebookId]/pdf", handlers: ["GET"] },
  { route: "[ebookId]/progress", module: "[ebookId]/progress", handlers: ["GET", "POST"] },
];
for (const item of memberLibraryRouteMappings) {
  const adapterRelative = item.route === "library" ? "member/library" : "member/library/" + item.route;
  const adapterPath = new URL(`../src/app/api/${adapterRelative}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/member-library/server/routes/${item.module}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Member library route implementation is not module-owned: ${item.route}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/member-library/server/routes/${item.module}`),
    `Member library App Router file must be a thin module adapter: ${item.route}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Member library App Router adapter contains business logic: ${item.route}`);
}
const memberLibraryRouteIndex = readFileSync(new URL("../src/modules/member-library/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(memberLibraryRouteMappings.every((item) => {
  const importPath = item.module === "library" ? "./library" : "./" + item.module;
  return memberLibraryRouteIndex.includes(`from "${importPath}"`);
}), "Member Library module route index must expose every owned route");
const dashboardTemplate = readFileSync(new URL("../public/pages/dashboard.html", import.meta.url), "utf8");
const dashboardApp = readFileSync(new URL("../public/js/app.js", import.meta.url), "utf8");
assert.ok(dashboardTemplate.includes('x-for="menu in dashMenus"'));
assert.ok(dashboardApp.includes('library: "member-library"'),
  "The member library dashboard view must be mapped to its owning module");
assert.ok(dashboardApp.includes("runtime.isEnabled(moduleId)"),
  "Dashboard submenus must be filtered by module runtime state");

const authenticationRoutePaths = [
  "facebook/callback", "facebook", "forgot-password", "google/callback", "google",
  "login", "logout", "me", "register", "resend-verification", "reset-password", "verify-email",
];
for (const routePath of authenticationRoutePaths) {
  const adapterPath = new URL(`../src/app/api/auth/${routePath}/route.ts`, import.meta.url);
  const modulePath = new URL(`../src/modules/authentication/server/routes/${routePath}.ts`, import.meta.url);
  assert.ok(existsSync(modulePath), `Authentication route implementation is not module-owned: ${routePath}`);
  const adapterSource = readFileSync(adapterPath, "utf8");
  assert.ok(adapterSource.includes(`@/modules/authentication/server/routes/${routePath}`),
    `Authentication App Router file must be a thin module adapter: ${routePath}`);
  assert.ok(adapterSource.split("\n").filter((line) => line.trim()).length <= 4,
    `Authentication App Router adapter contains business logic: ${routePath}`);
}
const authRouteIndex = readFileSync(new URL("../src/modules/authentication/server/routes/index.ts", import.meta.url), "utf8");
assert.ok(authenticationRoutePaths.every((routePath) => authRouteIndex.includes(`from "./${routePath}"`)),
  "Authentication module route index must expose every owned route");

const authenticationModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "authentication");
assert.ok(authenticationModule, "Authentication module must exist in the registry");
assert.equal(authenticationModule.tests.find((test) => test.id === "auth-1")?.status, "passed");
assert.equal(authenticationModule.tests.find((test) => test.id === "auth-2")?.status, "passed");
assert.ok(authenticationModule.tests.filter((test) => ["auth-3", "auth-4", "auth-5"].includes(test.id))
  .every((test) => test.status === "not-run"),
  "Authentication integration, authorization, and regression tests must remain pending until explicitly verified");

const aiProviderModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "ai-provider");
assert.ok(aiProviderModule, "AI Provider module must exist in the registry");
assert.equal(aiProviderModule.lifecycle, "modularized");
assert.equal(aiProviderModule.modularizationProgress, 100);
assert.equal(aiProviderModule.uiGuarded, true);
assert.equal(aiProviderModule.apiGuarded, true);
assert.equal(aiProviderModule.dataOwned, true);
assert.ok(aiProviderModule.dependencies.includes("authentication"));
assert.ok(aiProviderModule.pageRoutes?.includes("/admin/ai-providers"));
assert.ok(aiProviderModule.tests.filter((test) => test.required).every((test) => test.status === "passed"));
const providerDataOwner = DATABASE_MODEL_OWNERSHIP.find((ownership) => ownership.model === "AIProviderConfig");
assert.equal(providerDataOwner?.owner, "ai-provider");
assert.deepEqual(providerDataOwner?.consumers, ["ai-ide-generator", "customer-support", "business-tools"]);
assert.ok(providerDataOwner?.consumers.every((consumerId) =>
  PROJECT_MODULES.find((consumerModule) => consumerModule.id === consumerId)?.dependencies.includes("ai-provider")
));
const providerAdminSource = readFileSync(new URL("../src/modules/ai-provider/server/admin-api.ts", import.meta.url), "utf8");
const providerTestSource = readFileSync(new URL("../src/modules/ai-provider/server/test-api.ts", import.meta.url), "utf8");
assert.ok(providerAdminSource.includes('user?.role === "ADMIN"'));
assert.ok(providerTestSource.includes('user?.role === "ADMIN"'));
assert.ok(providerAdminSource.includes("encryptProviderApiKey"));
assert.ok(providerTestSource.includes("decryptProviderApiKey"));

const newsModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "news-publishing");
assert.ok(newsModule, "News module must exist in the registry");
assert.equal(newsModule.lifecycle, "modularized");
assert.equal(newsModule.modularizationProgress, 100);
assert.equal(newsModule.uiGuarded, true);
assert.equal(newsModule.apiGuarded, true);
assert.equal(newsModule.dataOwned, true);
assert.ok(newsModule.dependencies.includes("content-publishing"));
assert.ok(newsModule.tests.filter((test) => test.required).every((test) => test.status === "passed"));
const newsDataOwner = DATABASE_MODEL_OWNERSHIP.find((ownership) => ownership.model === "News");
assert.equal(newsDataOwner?.owner, "news-publishing");
assert.equal(newsDataOwner?.status, "isolated");
assert.deepEqual(newsDataOwner?.consumers, []);
const newsDisablePolicy = evaluatePolicy(
  newsModule,
  PROJECT_MODULES,
  new Map(PROJECT_MODULES.map((projectModule) => [projectModule.id, true]))
);
assert.equal(newsDisablePolicy.canDisable, true, "News must be independently disableable after all gates pass");

const newsPublicServer = readFileSync(new URL("../src/modules/news-publishing/server/news-api.ts", import.meta.url), "utf8");
const newsDetailServer = readFileSync(new URL("../src/modules/news-publishing/server/news-detail-api.ts", import.meta.url), "utf8");
const newsAdminServer = readFileSync(new URL("../src/modules/news-publishing/server/admin-news-api.ts", import.meta.url), "utf8");
const newsPublicAdapter = readFileSync(new URL("../src/app/api/news/route.ts", import.meta.url), "utf8");
const newsDetailAdapter = readFileSync(new URL("../src/app/api/news/[slug]/route.ts", import.meta.url), "utf8");
const newsAdminAdapter = readFileSync(new URL("../src/app/api/admin/news/route.ts", import.meta.url), "utf8");
assert.ok(newsPublicServer.includes("export async function GET"));
assert.ok(newsDetailServer.includes("export async function GET"));
assert.ok(newsDetailAdapter.includes("@/modules/news-publishing/server/news-detail-api"));
for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
  assert.ok(newsAdminServer.includes(`export async function ${method}`), `News admin server missing ${method}`);
  assert.ok(newsAdminAdapter.includes(method), `News admin route adapter missing ${method}`);
}
assert.ok(newsPublicAdapter.includes("@/modules/news-publishing/server/news-api"));
assert.ok(newsDetailAdapter.includes("@/modules/news-publishing/server/news-detail-api"));
assert.ok(newsAdminAdapter.includes("@/modules/news-publishing/server/admin-news-api"));
assert.ok(middlewareSource.includes('"/admin/news"'));

const contentModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "content-publishing");
assert.ok(contentModule, "Content Publishing module must exist in the registry");
assert.equal(contentModule.lifecycle, "modularized");
assert.equal(contentModule.modularizationProgress, 100);
assert.equal(contentModule.uiGuarded, true);
assert.equal(contentModule.apiGuarded, true);
assert.equal(contentModule.dataOwned, true);
assert.ok(contentModule.dependencies.includes("admin-console"));
assert.ok(newsModule.dependencies.includes("content-publishing"));
assert.ok(contentModule.tests.filter((test) => test.required).every((test) => test.status === "passed"));

const articleOwnership = DATABASE_MODEL_OWNERSHIP.find((ownership) => ownership.model === "Article");
assert.equal(articleOwnership?.owner, "content-publishing");
assert.equal(articleOwnership?.status, "shared-legacy");
assert.deepEqual(articleOwnership?.consumers, ["news-publishing"]);
for (const modelName of ["ArticleComment", "ArticleLike", "ArticleView"]) {
  const ownership = DATABASE_MODEL_OWNERSHIP.find((item) => item.model === modelName);
  assert.equal(ownership?.owner, "content-publishing");
  assert.equal(ownership?.status, "isolated");
  assert.deepEqual(ownership?.consumers, []);
}

const allModulesEnabled = new Map(PROJECT_MODULES.map((projectModule) => [projectModule.id, true]));
const contentPolicyWithNewsActive = evaluatePolicy(contentModule, PROJECT_MODULES, allModulesEnabled);
assert.equal(contentPolicyWithNewsActive.canDisable, false,
  "Content Publishing cannot be disabled while News is an active dependent");
const newsDisabledStates = new Map(allModulesEnabled);
newsDisabledStates.set("news-publishing", false);
const contentPolicyAfterNewsDisabled = evaluatePolicy(contentModule, PROJECT_MODULES, newsDisabledStates);
assert.equal(contentPolicyAfterNewsDisabled.canDisable, true,
  "Content Publishing can be disabled after its only shared-data consumer is inactive");

const contentApiAdapters = [
  ["src/app/api/articles/route.ts", "src/modules/content-publishing/server/articles-api.ts", ["GET", "POST", "PATCH", "DELETE"]],
  ["src/app/api/articles/[slug]/route.ts", "src/modules/content-publishing/server/article-detail-api.ts", ["GET"]],
  ["src/app/api/articles/[slug]/comments/route.ts", "src/modules/content-publishing/server/article-comments-api.ts", ["POST"]],
  ["src/app/api/articles/[slug]/like/route.ts", "src/modules/content-publishing/server/article-like-api.ts", ["POST"]],
  ["src/app/api/admin/articles/route.ts", "src/modules/content-publishing/server/admin-articles-api.ts", ["GET", "POST", "PATCH", "DELETE"]],
  ["src/app/api/admin/article-comments/route.ts", "src/modules/content-publishing/server/admin-article-comments-api.ts", ["GET", "PATCH"]],
  ["src/app/api/admin/published-filtered-comments/route.ts", "src/modules/content-publishing/server/admin-published-filtered-comments-api.ts", ["GET", "DELETE"]],
];
for (const [adapterPath, serverPath, methods] of contentApiAdapters) {
  const adapter = readFileSync(new URL(`../${adapterPath}`, import.meta.url), "utf8");
  const server = readFileSync(new URL(`../${serverPath}`, import.meta.url), "utf8");
  assert.ok(adapter.includes("@/modules/content-publishing/server/"),
    `Article API route is not a thin module adapter: ${adapterPath}`);
  for (const method of methods) {
    assert.ok(server.includes(`export async function ${method}`),
      `Article server module is missing ${method}: ${serverPath}`);
    assert.ok(adapter.includes(method), `Article route adapter is missing ${method}: ${adapterPath}`);
  }
}
assert.ok(middlewareSource.includes('"/admin/articles"'));

const forumModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "community-forum");
assert.ok(forumModule, "Community Forum module must exist in the registry");
assert.equal(forumModule.lifecycle, "modularized");
assert.equal(forumModule.modularizationProgress, 100);
assert.equal(forumModule.uiGuarded, true);
assert.equal(forumModule.apiGuarded, true);
assert.equal(forumModule.dataOwned, true);
assert.ok(forumModule.tests.filter((test) => test.required).every((test) => test.status === "passed"));
assert.ok(forumModule.dependencies.includes("admin-console"));
const forumDisablePolicy = evaluatePolicy(
  forumModule,
  PROJECT_MODULES,
  new Map(PROJECT_MODULES.map((projectModule) => [projectModule.id, true]))
);
assert.equal(forumDisablePolicy.canDisable, true,
  "Community Forum must be independently disableable after all gates pass");
for (const [model, owner] of [["ForumThread", "community-forum"], ["ForumPost", "community-forum"]]) {
  const record = DATABASE_MODEL_OWNERSHIP.find((item) => item.model === model);
  assert.equal(record?.owner, owner);
  assert.equal(record?.status, "isolated");
  assert.deepEqual(record?.consumers, []);
}
const forumServerContracts = [
  ["src/modules/community-forum/server/forum-api.ts", ["GET", "POST"]],
  ["src/modules/community-forum/server/forum-thread-api.ts", ["GET"]],
  ["src/modules/community-forum/server/forum-posts-api.ts", ["POST"]],
  ["src/modules/community-forum/server/admin-forum-api.ts", ["GET", "PATCH"]],
];
const forumServerSources = new Map();
for (const [path, methods] of forumServerContracts) {
  const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  forumServerSources.set(path, source);
  for (const method of methods) {
    assert.ok(source.includes(`export async function ${method}`), `Forum server contract missing ${method}: ${path}`);
  }
}
assert.ok(forumServerSources.get("src/modules/community-forum/server/forum-api.ts")?.includes("verifySessionToken"),
  "Creating a forum thread must verify a member session");
assert.ok(forumServerSources.get("src/modules/community-forum/server/forum-posts-api.ts")?.includes("verifySessionToken"),
  "Creating a forum post must verify a member session");
assert.ok(forumServerSources.get("src/modules/community-forum/server/forum-api.ts")?.includes("contentNeedsReview"),
  "Forum threads must pass the shared content moderation filter");
assert.ok(forumServerSources.get("src/modules/community-forum/server/forum-posts-api.ts")?.includes("contentNeedsReview"),
  "Forum posts must pass the shared content moderation filter");
assert.ok(forumServerSources.get("src/modules/community-forum/server/admin-forum-api.ts")?.includes('role !== "ADMIN"'),
  "Forum moderation must require an administrator role");
const forumAdapters = [
  ["src/app/api/forum/route.ts", "@/modules/community-forum/server/forum-api"],
  ["src/app/api/forum/[slug]/route.ts", "@/modules/community-forum/server/forum-thread-api"],
  ["src/app/api/forum/[slug]/posts/route.ts", "@/modules/community-forum/server/forum-posts-api"],
  ["src/app/api/admin/forum-moderation/route.ts", "@/modules/community-forum/server/admin-forum-api"],
];
for (const [path, moduleImport] of forumAdapters) {
  assert.ok(readFileSync(new URL(`../${path}`, import.meta.url), "utf8").includes(moduleImport),
    `Forum API route must delegate to its module: ${path}`);
}
assert.ok(middlewareSource.includes('"/admin/forum-moderation"'),
  "Admin forum moderation page must be covered by the module guard");

const marketingModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "marketing-kit");
assert.ok(marketingModule, "Marketing Kit module must exist in the registry");
assert.equal(marketingModule.lifecycle, "modularized");
assert.equal(marketingModule.modularizationProgress, 100);
assert.equal(marketingModule.uiGuarded, true);
assert.equal(marketingModule.apiGuarded, true);
assert.equal(marketingModule.dataOwned, true);
assert.ok(marketingModule.tests.filter((test) => test.required).every((test) => test.status === "passed"));
assert.ok(marketingModule.dependencies.includes("ebook"));
const marketingDisablePolicy = evaluatePolicy(
  marketingModule,
  PROJECT_MODULES,
  new Map(PROJECT_MODULES.map((projectModule) => [projectModule.id, true]))
);
assert.equal(marketingDisablePolicy.canDisable, true,
  "Marketing Kit must be independently disableable after all gates pass");
const marketingDataOwner = DATABASE_MODEL_OWNERSHIP.find((ownership) => ownership.model === "MarketingAsset");
assert.equal(marketingDataOwner?.owner, "marketing-kit");
assert.equal(marketingDataOwner?.status, "isolated");
assert.deepEqual(marketingDataOwner?.consumers, []);
const marketingAdminServer = readFileSync(new URL("../src/modules/marketing-kit/server/admin-marketing-api.ts", import.meta.url), "utf8");
const marketingMemberServer = readFileSync(new URL("../src/modules/marketing-kit/server/member-marketing-api.ts", import.meta.url), "utf8");
const marketingAdminAdapter = readFileSync(new URL("../src/app/api/admin/marketing-kit/route.ts", import.meta.url), "utf8");
const marketingMemberAdapter = readFileSync(new URL("../src/app/api/member/marketing-kit/route.ts", import.meta.url), "utf8");
for (const method of ["GET", "POST", "PATCH", "DELETE"]) {
  assert.ok(marketingAdminServer.includes(`export async function ${method}`),
    `Marketing Kit admin server missing ${method}`);
  assert.ok(marketingAdminAdapter.includes(method),
    `Marketing Kit admin route adapter missing ${method}`);
}
assert.ok(marketingAdminServer.includes('user?.role === "ADMIN"'),
  "Marketing Kit management must require administrator role");
assert.ok(marketingMemberServer.includes("verifySessionToken"),
  "Marketing Kit member assets must require an authenticated session");
assert.ok(marketingAdminAdapter.includes("@/modules/marketing-kit/server/admin-marketing-api"));
assert.ok(marketingMemberAdapter.includes("@/modules/marketing-kit/server/member-marketing-api"));
assert.ok(middlewareSource.includes('"/admin/marketing-kit"'),
  "Marketing Kit admin page must be covered by the module guard");

const supportModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "customer-support");
assert.ok(supportModule, "Customer Support module must exist in the registry");
assert.equal(supportModule.lifecycle, "modularized");
assert.equal(supportModule.modularizationProgress, 100);
assert.equal(supportModule.uiGuarded, true);
assert.equal(supportModule.apiGuarded, true);
assert.equal(supportModule.dataOwned, true);
assert.ok(supportModule.tests.filter((test) => test.required).every((test) => test.status === "passed"));
assert.ok(supportModule.dependencies.includes("ai-provider"));
const supportDisablePolicy = evaluatePolicy(
  supportModule,
  PROJECT_MODULES,
  new Map(PROJECT_MODULES.map((projectModule) => [projectModule.id, true]))
);
assert.equal(supportDisablePolicy.canDisable, true,
  "Customer Support must be independently disableable after all gates pass");
assert.ok(supportModule.dependencies.includes("admin-console"));
for (const model of ["SupportKnowledgeArticle", "SupportConversation", "SupportConversationMessage"]) {
  const ownership = DATABASE_MODEL_OWNERSHIP.find((item) => item.model === model);
  assert.equal(ownership?.owner, "customer-support");
  assert.equal(ownership?.status, "isolated");
  assert.deepEqual(ownership?.consumers, []);
}
const supportServerContracts = [
  ["src/modules/customer-support/server/support-chat-api.ts", ["GET", "DELETE", "POST"]],
  ["src/modules/customer-support/server/admin-conversations-api.ts", ["GET", "PATCH"]],
  ["src/modules/customer-support/server/admin-knowledge-api.ts", ["GET", "POST", "PUT", "DELETE"]],
];
for (const [path, methods] of supportServerContracts) {
  const source = readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  for (const method of methods) {
    assert.ok(source.includes(`export async function ${method}`),
      `Customer Support server contract missing ${method}: ${path}`);
  }
}
const supportChatServer = readFileSync(new URL("../src/modules/customer-support/server/support-chat-api.ts", import.meta.url), "utf8");
const supportConversationsServer = readFileSync(new URL("../src/modules/customer-support/server/admin-conversations-api.ts", import.meta.url), "utf8");
const supportKnowledgeServer = readFileSync(new URL("../src/modules/customer-support/server/admin-knowledge-api.ts", import.meta.url), "utf8");
assert.ok(supportChatServer.includes("verifySessionToken"));
assert.ok(supportChatServer.includes("answerFromKnowledge"));
assert.ok(supportConversationsServer.includes("CUSTOMER_SERVICE"));
assert.ok(supportKnowledgeServer.includes("SUPER_ADMIN"));
for (const [path, moduleImport] of [
  ["src/app/api/support/chat/route.ts", "@/modules/customer-support/server/support-chat-api"],
  ["src/app/api/admin/support/conversations/route.ts", "@/modules/customer-support/server/admin-conversations-api"],
  ["src/app/api/admin/support/knowledge/route.ts", "@/modules/customer-support/server/admin-knowledge-api"],
]) {
  assert.ok(readFileSync(new URL(`../${path}`, import.meta.url), "utf8").includes(moduleImport),
    `Customer Support route must delegate to its module: ${path}`);
}
const supportWidgetSource = readFileSync(new URL("../public/js/modules/customer-support.js", import.meta.url), "utf8");
assert.ok(supportWidgetSource.includes('/api/public/project-modules'));
assert.ok(supportWidgetSource.includes('"customer-support"'),
  "Floating support widget must obey the module enablement manifest");
assert.ok(middlewareSource.includes('"/admin/customer-support"'));
assert.ok(middlewareSource.includes('"/admin/help-center"'));

const publicSiteModule = PROJECT_MODULES.find((projectModule) => projectModule.id === "public-site");
assert.ok(publicSiteModule, "Public Site module must exist in the registry");
assert.equal(publicSiteModule.lifecycle, "modularized");
assert.equal(publicSiteModule.modularizationProgress, 100);
assert.equal(publicSiteModule.uiGuarded, true);
assert.equal(publicSiteModule.apiGuarded, true);
assert.equal(publicSiteModule.dataOwned, true);
assert.ok(publicSiteModule.tests.filter((test) => test.required).every((test) => test.status === "passed"));
assert.ok(publicSiteModule.pageRoutes.includes("/"));
assert.ok(publicSiteModule.pageRoutes.includes("/template.html"));
assert.ok(publicSiteModule.pageRoutes.includes("/pages/*"));
assert.ok(middlewareSource.includes('request.nextUrl.searchParams.get("view") ?? "home"'));
assert.ok(middlewareSource.includes('home: "public-site"'));
assert.ok(middlewareSource.includes('"/pages/:path*"'));
assert.ok(runtimeSource.includes('home: "public-site"'));
assert.ok(readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8").includes("/template.html"));
const publicCategoryOwnership = DATABASE_MODEL_OWNERSHIP.find((ownership) => ownership.model === "Category");
assert.equal(publicCategoryOwnership?.owner, "public-site");
assert.equal(publicCategoryOwnership?.status, "shared-legacy");
assert.deepEqual(publicCategoryOwnership?.consumers, ["content-publishing", "news-publishing"]);
assert.ok(supportWidgetSource.includes('/api/public/project-modules'));
const publicSiteDisabledStates = new Map(PROJECT_MODULES.map((projectModule) => [projectModule.id, false]));
publicSiteDisabledStates.set("public-site", true);
publicSiteDisabledStates.set("core-platform", true);
const publicSiteDisablePolicy = evaluatePolicy(publicSiteModule, PROJECT_MODULES, publicSiteDisabledStates);
assert.equal(publicSiteDisablePolicy.canDisable, true,
  "Public Site can be disabled only after all dependent modules and shared-data consumers are inactive");

const compatibilityWrappers = [
  ["src/lib/auth.ts", "@/modules/authentication/server/auth"],
  ["src/lib/member-access.ts", "@/modules/authentication/server/member-access"],
  ["src/lib/oauth.ts", "@/modules/authentication/server/oauth"],
  ["src/lib/otp.ts", "@/modules/authentication/server/otp"],
  ["src/lib/mail.ts", "@/modules/authentication/server/mail"],
  ["src/lib/ai-provider-client.ts", "@/modules/ai-provider/server/client"],
  ["src/lib/ai-provider-credentials.ts", "@/modules/ai-provider/server/credentials"],
  ["src/lib/business-tool-analysis-jobs.ts", "@/modules/ai-ide-generator/server/analysis-jobs"],
  ["src/lib/bonus-settings.ts", "@/modules/referral-policy/server/bonus-settings"],
  ["src/lib/retail-referral-entitlement.ts", "@/modules/agent-referral/server/retail-referral-entitlement"],
  ["src/lib/ebook-storage-cleanup.ts", "@/modules/ebook/server/storage-cleanup"],
  ["src/lib/support-chat-ai.ts", "@/modules/customer-support/server/chat-ai"],
  ["src/lib/content-filter.ts", "@/modules/admin-console/server/content-filter"],
  ["src/lib/prisma.ts", "@/modules/database/server/prisma"],
  ["src/lib/supabase-admin.ts", "@/modules/database/server/supabase-admin"],
];
for (const [wrapperPath, target] of compatibilityWrappers) {
  const wrapper = readFileSync(new URL(`../${wrapperPath}`, import.meta.url), "utf8");
  assert.ok(wrapper.includes(target), `Compatibility wrapper does not point to module service: ${wrapperPath}`);
}

const browserModuleSpecs = [
  {
    path: "ebook-reader.js",
    factory: "ebookReader",
    methods: ["openPdfViewer", "loadPdfDocument", "renderPdfPage", "previousPdfPage", "nextPdfPage", "zoomInPdf", "zoomOutPdf", "saveReadingProgress", "queueReadingProgressSave", "onHtmlViewerLoad", "startTextToAudio", "highlightAudioChunk", "highlightPdfText", "speakAudioChunk", "stopTextAudio", "closePdfViewer"],
    state: ["currentPdfTitle", "currentPdfUrl", "isHtmlEbook", "pdfLoading", "pdfError", "pdfPageNumber", "pdfTotalPages", "pdfScale", "pdfRendering", "currentEbookId", "readingProgress", "audioChunks", "audioPlaying", "audioPaused", "audioSpeed"],
  },
  {
    path: "community-forum.js",
    factory: "forum",
    methods: ["loadForum", "searchForum", "sortForum", "openForumThread", "startForumThread", "submitForumThread", "submitForumComment", "startForumReply", "cancelForumReply", "getForumReplies", "submitForumReply", "formatForumDate", "backToForumList"],
    state: ["forumThreads", "forumLoading", "forumError", "forumSearch", "forumSort", "forumPage", "forumSelectedThread", "forumReplyText"],
  },
  {
    path: "news.js",
    factory: "news",
    methods: ["loadNews", "getNewsShareUrl", "copyNewsLink", "shareNews", "newsReadingMinutes", "loadNewsRelatedArticles", "newsLatestList", "newsCategoryLabel", "formatNewsDate", "openNews", "backToNews"],
    state: ["newsList", "featuredNews", "newsLoading", "newsError", "newsDetail", "newsDetailSlug", "newsRelatedArticles"],
  },
  {
    path: "content-publishing.js",
    factory: "contentPublishing",
    methods: ["openArticle", "articleCategoryLabel", "formatArticleDate", "articleReadingMinutes", "articleExcerpt", "loadArticleRelated", "buildArticleToc", "jumpToArticleHeading", "getArticleShareUrl", "copyTextToClipboard", "copyArticleLink", "shareArticle", "toggleArticleLike", "submitArticleComment", "backToArticles", "loadArticles", "searchArticles", "filterArticles", "changeArticlePage"],
    state: ["articleDetail", "articleDetailLoading", "articleDetailSlug", "articles", "articlesLoading", "articleSearchQuery", "articleSelectedCategory", "articlePagination", "articleCategories"],
  },
  {
    path: "payments.js",
    factory: "payments",
    methods: ["loadOrders", "refreshPaymentStatus", "formatCountdown", "orderStatusLabel", "orderStatusClass", "formatRupiah", "openQris", "processPayment", "submitManualProof", "openCheckout"],
    state: ["showCheckoutModal", "showAlreadyOwnedModal", "checkoutItem", "qrisImageUrl", "paymentStatus", "currentOrder", "orderLoading", "orderError", "paymentStep", "manualProofFile", "orders", "ordersLoading", "ordersError", "paymentNow", "ordersPage"],
  },
  {
    path: "marketing-kit.js",
    factory: "marketingKit",
    methods: ["loadMarketingAssets", "selectMarketingProduct", "getMarketingMaterial", "copyMarketingGeneratedMaterial", "shareMarketingGeneratedMaterial", "copyMarketingContent", "shareMarketingAsset", "shareMarketingAssetTo"],
    state: ["marketingAssets", "marketingAssetsLoading", "marketingAssetsLoaded", "marketingAssetsError", "marketingShareAssetId", "marketingProducts", "marketingSelectedProductId", "marketingGeneratedMaterials", "marketingSelectedMaterialId", "marketingProductSearch", "marketingProduct"],
  },
  {
    path: "authentication.js",
    factory: "authentication",
    methods: ["login", "requestPasswordReset", "captureReferralCode", "getReferralLink", "copyReferralLink", "register", "verifyRegistrationOtp", "resendRegistrationOtp", "finishVerifiedRegistration", "logout"],
    state: ["loginEmail", "loginPassword", "registrationOtpRequired", "registrationOtp", "registrationPendingEmail", "showForgotPasswordForm", "forgotPasswordEmail", "currentUser", "referralLinkCopied", "showRegisterForm", "registerName", "registerEmail", "registerPassword", "referralCodeInput"],
  },
  {
    path: "ebook-catalog.js",
    factory: "ebookCatalog",
    methods: ["trackEbookEvent", "openEbookDetail", "shareEbookDetail", "closeEbookDetail", "loadEbookReviews", "submitEbookReview", "buyEbookFromDetail", "openHomeEbookShelf", "homeShelfBooks", "closeHomeEbookShelf", "openHomeShelfDetail", "openHomeShelfCheckout", "storefrontSubcategories", "storefrontEbooks", "businessEbooks", "generalEbooks", "loadEbooks"],
    state: ["ebooks", "ebooksLoading", "ebooksError", "ebooksLoaded", "ebookCategories", "selectedEbookCategory", "storefrontCategories", "storefrontFilters", "storefrontPages", "showHomeEbookShelf", "homeShelfMode", "homeShelfTitle", "homeShelfCategoryId", "showEbookDetailModal", "ebookDetailItem", "ebookReviews", "ebookReviewRating"],
  },
  {
    path: "member-library.js",
    factory: "memberLibrary",
    methods: ["claimFreeEbook", "visibleMyBooks", "updateLibraryBook", "toggleEbookFavorite", "hideLibraryEbook", "restoreLibraryEbook", "loadMyBooks"],
    state: ["myBooks", "myBooksLoading", "myBooksError", "myBooksFilter", "libraryActionLoadingId"],
  },
  {
    path: "agent-referral.js",
    factory: "agentReferral",
    methods: ["loadReferralLevels", "loadBonusVouchers", "createBonusVoucher", "deactivateBonusVoucher", "copyBonusVoucher", "loadBusinessMode", "loadAgentStatus", "loadMemberCommission", "loadCommissionHistory"],
    state: ["agentStatus", "agentStatusLoading", "agentProgramEnabled", "businessMode", "agentStatusError", "retailReferralBonus", "agentReferralBonus", "totalBonus", "totalKomisi", "totalMonthlyPersonalBonus", "commissionLoading", "commissionError", "saldoAkhir", "totalCashOut", "commissionHistory", "historyLoading", "historyError", "referralLevels", "referralMembers", "referralPosition", "referralLoading", "referralError", "totalReferralMembers", "activeReferralMembers", "bonusVoucherWallet", "bonusVouchers", "bonusVoucherLoading", "bonusVoucherSubmitting", "bonusVoucherError", "bonusVoucherMessage", "bonusVoucherForm"],
  },
  {
    path: "member-dashboard.js",
    factory: "memberDashboard",
    methods: ["loadSettings", "saveSettings", "loadMemberStats", "openTransactionHistory", "closeTransactionHistory", "loadTransactionHistory", "previousTransactionPage", "nextTransactionPage", "openWithdrawalModal", "closeWithdrawalModal", "loadWithdrawalData", "submitWithdrawal", "formatWithdrawalCurrency"],
    state: ["settingsLoading", "settingsSaving", "settingsMessage", "settingsMessageType", "profileForm", "totalDownline", "statsLoading", "statsError", "transactionHistory", "transactionHistoryPage", "withdrawalModalOpen", "withdrawalBalance", "withdrawalHistory"],
  },
  {
    path: "business-tools.js",
    factory: "businessTools",
    methods: ["loadAiIdeGeneratorStatus", "loadBusinessTools", "hasBusinessToolAccess", "openBusinessTool"],
    state: ["businessToolsLoading", "businessToolsLoaded", "businessToolsError", "businessToolEntitlements", "aiIdeGeneratorEnabled", "businessToolStages"],
  },
];
const browserWindow = {};
const browserStateOwners = new Map();
for (const spec of browserModuleSpecs) {
  const source = readFileSync(new URL(`../public/js/modules/${spec.path}`, import.meta.url), "utf8");
  assert.ok(!source.includes("...window.IdeBisnisProModules."),
    `Feature module must not compose another feature module: ${spec.path}`);
  runInNewContext(source, { window: browserWindow });
  const factory = browserWindow.IdeBisnisProModules?.[spec.factory];
  assert.equal(typeof factory, "function", `Module factory is missing: ${spec.factory}`);
  const instance = factory();
  for (const key of Object.keys(instance)) {
    const previousOwner = browserStateOwners.get(key);
    assert.ok(!previousOwner,
      `Alpine module export collision: "${key}" is exported by both ${previousOwner} and ${spec.factory}`);
    browserStateOwners.set(key, spec.factory);
  }
  for (const method of spec.methods) {
    assert.equal(typeof instance[method], "function", `${spec.factory} method is missing: ${method}`);
  }
  for (const stateKey of spec.state) {
    assert.ok(Object.hasOwn(instance, stateKey), `${spec.factory} state is missing: ${stateKey}`);
  }
}
const readerModule = browserWindow.IdeBisnisProModules.ebookReader();
browserWindow.IdeBisnisProModuleRuntime = { isEnabled: (moduleId) => moduleId !== "ebook-reader" };
const blockedReaderContext = { pdfError: "" };
await readerModule.openPdfViewer.call(blockedReaderContext, { id: "disabled-reader-test" });
assert.equal(
  blockedReaderContext.pdfError,
  "Modul pembaca ebook sedang dinonaktifkan.",
  "Ebook Reader must stop before opening a document when its module is disabled"
);
browserWindow.IdeBisnisProModuleRuntime = { isEnabled: () => true };
const readerMarkup = readFileSync(new URL("../public/pages/pdfviewer.html", import.meta.url), "utf8");
for (const control of ["closePdfViewer()", "startTextToAudio()", "toggleTextAudio()", "stopTextAudio()", "previousPdfPage()", "nextPdfPage()"]) {
  assert.ok(readerMarkup.includes(control), `Ebook Reader markup is missing its owned control: ${control}`);
}

const projectStructurePage = readFileSync(new URL("../src/app/admin/struktur-proyek/page.tsx", import.meta.url), "utf8");
assert.ok(projectStructurePage.includes('test.status === "passed"') &&
  projectStructurePage.includes('test.status === "failed"'),
  "Project structure page must render each registered test's actual status");
assert.ok(projectStructurePage.includes("DATABASE_MODEL_OWNERSHIP.filter") &&
  projectStructurePage.includes("dataStatusLabels[item.status]") &&
  !projectStructurePage.includes("</span>\\n"),
  "Project structure page must show per-module data ownership without escaped newline artifacts");

const adminShell = readFileSync(new URL("../src/app/admin/admin-shell.tsx", import.meta.url), "utf8");
assert.ok(adminShell.includes('fetch("/api/public/project-modules"'),
  "Admin navigation must read the central enabled-module manifest");
assert.ok(adminShell.includes("visibleMenuGroups"),
  "Admin navigation must filter feature links by module status");
assert.ok(adminShell.includes("item.core === true"),
  "Admin navigation must retain recovery-critical core links when the manifest is unavailable");
assert.ok(adminShell.includes("enabledModuleIds.includes(item.moduleId!)"),
  "Admin feature links must only appear when their owning module is enabled");
const adminMenuModuleIds = [...adminShell.matchAll(/moduleId: "([^"]+)"/g)].map((match) => match[1]);
const adminMenuRoutes = [...adminShell.matchAll(/href: "(\/admin[^"]*)", icon: "[^"]+", moduleId: "([^"]+)"/g)]
  .map((match) => ({ href: match[1], moduleId: match[2] }));
for (const item of adminMenuRoutes) {
  const owner = PROJECT_MODULES.find((projectModule) => projectModule.id === item.moduleId);
  assert.ok(owner, `Admin route has unknown module owner: ${item.moduleId}`);
  assert.ok((owner.pageRoutes ?? []).some((route) => matchesModuleRoute(item.href, route)),
    `Admin route ${item.href} is missing from the page-route registry for ${item.moduleId}`);
}
for (const moduleId of new Set(adminMenuModuleIds)) {
  assert.ok(PROJECT_MODULES.some((projectModule) => projectModule.id === moduleId),
    `Admin navigation references an unknown module: ${moduleId}`);
}


const gitignore = readFileSync(new URL("../.gitignore", import.meta.url), "utf8");
const trackedFilesResult = spawnSync("git", ["ls-files"], { encoding: "utf8" });
assert.equal(trackedFilesResult.status, 0, "Git tracked-file inventory must be available for secret hygiene checks");
const trackedEnvFiles = trackedFilesResult.stdout.split(/\r?\n/).filter((file) =>
  file === ".env" || (file.startsWith(".env.") && file !== ".env.example")
);
assert.deepEqual(trackedEnvFiles, [], "Real environment files must never be committed");
assert.ok(gitignore.includes(".env") && gitignore.includes(".env.*") && gitignore.includes("!.env.example"),
  ".gitignore must protect local environment files while allowing the placeholder template");
const envExample = readFileSync(new URL("../.env.example", import.meta.url), "utf8");
assert.ok(envExample.includes("GANTI_DENGAN") && envExample.includes("ISI_"),
  ".env.example must contain placeholders, not live credentials");

const moduleRuntimeSource = readFileSync(new URL("../public/js/module-runtime.js", import.meta.url), "utf8");
const articleModuleSource = readFileSync(new URL("../public/js/modules/content-publishing.js", import.meta.url), "utf8");
const newsModuleSource = readFileSync(new URL("../public/js/modules/news.js", import.meta.url), "utf8");
const readerModuleSource = readFileSync(new URL("../public/js/modules/ebook-reader.js", import.meta.url), "utf8");
const authenticationModuleSource = readFileSync(new URL("../public/js/modules/authentication.js", import.meta.url), "utf8");
assert.ok(authenticationModuleSource.includes('isProjectModuleEnabled("member-library")') &&
  authenticationModuleSource.includes('isProjectModuleEnabled("member-dashboard")') &&
  authenticationModuleSource.includes('isProjectModuleEnabled("agent-referral")') &&
  authenticationModuleSource.includes('isProjectModuleEnabled("payments")') &&
  authenticationModuleSource.includes('if (this.checkoutItem && !isProjectModuleEnabled("payments"))'),
  "Login, registration, and checkout continuation must respect feature module status");

const fallbackModuleIds = moduleRuntimeSource.match(/SAFE_FALLBACK_MODULE_IDS = \[([^\]]*)\]/)?.[1] ?? "";
assert.ok(fallbackModuleIds.includes('"public-site"') &&
  !fallbackModuleIds.includes('"member-dashboard"') &&
  !fallbackModuleIds.includes('"content-publishing"') &&
  !fallbackModuleIds.includes('"news-publishing"') &&
  !fallbackModuleIds.includes('"ebook-reader"'),
  "Only the public entry point and infrastructure modules may remain available when the public module manifest is unavailable");
assert.ok(moduleRuntimeSource.includes('"artikel-detail": "content-publishing"') &&
  moduleRuntimeSource.includes('"berita-detail": "news-publishing"') &&
  moduleRuntimeSource.includes('pdfviewer: "ebook-reader"'),
  "Internal article, news, and PDF reader views must map to their owning modules");
assert.ok(articleModuleSource.includes('runtime.isEnabled("content-publishing")') &&
  newsModuleSource.includes('runtime.isEnabled("news-publishing")') &&
  readerModuleSource.includes('runtime.isEnabled("ebook-reader")'),
  "Direct detail/reader methods must enforce module runtime status");
assert.ok(middlewareSource.includes('"artikel-detail": "content-publishing"') &&
  middlewareSource.includes('"berita-detail": "news-publishing"') &&
  middlewareSource.includes('pdfviewer: "ebook-reader"'),
  "Direct template views must be mapped to module ownership in middleware");

const appShell = readFileSync(new URL("../public/js/app.js", import.meta.url), "utf8");
const template = readFileSync(new URL("../public/template.html", import.meta.url), "utf8");
const mainMenuBlock = appShell.match(/menuItems:\s*\[([\s\S]*?)\],\s*\/\/dash menu/)?.[1] ?? "";
const mainMenuIds = [...mainMenuBlock.matchAll(/id:\s*'([^']+)'/g)].map((match) => match[1]);
const runtimeViewBlock = runtimeSource.match(/viewModules:\s*\{([\s\S]*?)\n        \},/)?.[1] ?? "";
const runtimeViewIds = [...runtimeViewBlock.matchAll(/([a-zA-Z0-9_-]+):\s*"/g)].map((match) => match[1]);
assert.ok(mainMenuIds.length > 0 && mainMenuIds.every((id) => runtimeViewIds.includes(id)),
  "Every public navigation item must resolve to an explicitly registered module");
const middlewareViewBlock = middlewareSource.match(/const templateViewModules[^=]*=\s*\{([\s\S]*?)\n\};/)?.[1] ?? "";
const parseViewMap = (block) => new Map(
  [...block.matchAll(/(?:"([^"]+)"|([a-zA-Z0-9_-]+)):\s*"([^"]+)"/g)]
    .map((match) => [match[1] ?? match[2], match[3]])
);
const middlewareViewMap = parseViewMap(middlewareViewBlock);
const runtimeViewMap = parseViewMap(runtimeViewBlock);
assert.ok(middlewareViewMap.size > 0 &&
  [...middlewareViewMap].every(([view, moduleId]) => runtimeViewMap.get(view) === moduleId),
  "Server middleware and browser runtime must agree on every template view owner");
assert.ok(appShell.indexOf("const moduleIsEnabled =") < appShell.indexOf("if (moduleIsEnabled('agent-referral'))"),
  "Module runtime helper must be initialized before module-gated startup calls");
assert.ok(appShell.includes("currentView: new URLSearchParams(window.location.search).get('view') === 'ebook' ? 'ebook' : 'home'"),
  "Unverified query parameters must not initialize the member dashboard");
assert.ok(appShell.includes('if (!moduleIsEnabled("news-publishing"))') &&
  appShell.includes('if (!moduleIsEnabled("content-publishing"))') &&
  appShell.includes('!moduleIsEnabled("ebook") || !moduleIsEnabled("payments")'),
  "Direct news, article, and checkout deep links must respect module status");
assert.ok(appShell.includes("view === 'dashboard' && !this.isLoggedIn"),
  "Direct dashboard navigation must require a verified member session");
assert.ok(appShell.includes('if (!moduleId || !runtime.isEnabled(moduleId)) return;'),
  "Unknown or disabled views must not bypass the module runtime guard");
assert.ok(appShell.includes('overview: "member-dashboard"') &&
  appShell.includes('return Boolean(moduleId && runtime.isEnabled(moduleId));'),
  "Every dashboard menu entry must have an explicit owning module and fail closed when unmapped");
const dashboardMenuBlock = appShell.match(/dashMenus:\s*\[([\s\S]*?)\],\s*\/\/levels/)?.[1] ?? "";
const dashboardMenuIds = [...dashboardMenuBlock.matchAll(/id:\s*'([^']+)'/g)].map((match) => match[1]).sort();
const dashboardModuleBlock = appShell.match(/const dashboardModules = \{([\s\S]*?)\n        \};/)?.[1] ?? "";
const dashboardModuleIds = [...dashboardModuleBlock.matchAll(/([a-zA-Z0-9_-]+):\s*"[^"]+"/g)].map((match) => match[1]).sort();
assert.deepEqual(dashboardModuleIds, dashboardMenuIds,
  "Every current dashboard menu item must map to exactly one owning module");
assert.ok(appShell.includes('this.dashMenus = [];') &&
  appShell.includes('this.menuItems = this.menuItems.filter((item) => item.id === "home")'),
  "If the module runtime script is unavailable, only the public home entry point may remain visible");
assert.ok(appShell.includes("urlParams.get('view') === 'dashboard'"),
  "Unauthenticated dashboard deep links must return to the public home view");

for (const spec of browserModuleSpecs) {
  assert.ok(appShell.includes(`...window.IdeBisnisProModules.${spec.factory}()`),
    `Main Alpine app must compose module: ${spec.factory}`);
  assert.ok(template.indexOf(`/js/modules/${spec.path}`) < template.indexOf("/js/app.js"),
    `Module must load before main Alpine app: ${spec.path}`);
}

console.log(
  `Module registry valid: ${PROJECT_MODULES.length} modules, ${PROJECT_MODULES.reduce((sum, featureModule) => sum + featureModule.tests.length, 0)} required test scenarios registered, no unknown dependencies or cycles.`
);
