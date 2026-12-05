import assert from "node:assert/strict";
import { PROJECT_MODULES } from "../src/modules/registry.ts";

const ids = new Set();

for (const module of PROJECT_MODULES) {
  assert.ok(module.id.trim(), "Every module must have an id");
  assert.ok(!ids.has(module.id), `Duplicate module id: ${module.id}`);
  ids.add(module.id);
  assert.ok(module.modularizationProgress >= 0 && module.modularizationProgress <= 100,
    `Invalid progress for module: ${module.id}`);
  assert.ok(Array.isArray(module.entryPoints), `Missing entryPoints: ${module.id}`);
  assert.ok(Array.isArray(module.apiRoutes), `Missing apiRoutes: ${module.id}`);
  assert.ok(Array.isArray(module.dependencies), `Missing dependencies: ${module.id}`);
  assert.ok(Array.isArray(module.tests), `Missing tests: ${module.id}`);

  const testIds = new Set();
  for (const test of module.tests) {
    assert.ok(!testIds.has(test.id), `Duplicate test id in ${module.id}: ${test.id}`);
    testIds.add(test.id);
    assert.ok(["unit", "integration", "security", "regression", "manual"].includes(test.kind),
      `Invalid test kind in ${module.id}: ${test.id}`);
    assert.ok(["not-run", "passed", "failed"].includes(test.status),
      `Invalid test status in ${module.id}: ${test.id}`);
  }
}

for (const module of PROJECT_MODULES) {
  for (const dependency of module.dependencies) {
    assert.ok(ids.has(dependency),
      `Unknown dependency "${dependency}" referenced by module "${module.id}"`);
  }
}

const byId = new Map(PROJECT_MODULES.map((module) => [module.id, module]));
const visiting = new Set();
const visited = new Set();

function visit(id, chain = []) {
  if (visiting.has(id)) {
    throw new Error(`Circular module dependency: ${[...chain, id].join(" -> ")}`);
  }
  if (visited.has(id)) return;

  visiting.add(id);
  const module = byId.get(id);
  for (const dependency of module.dependencies) {
    visit(dependency, [...chain, id]);
  }
  visiting.delete(id);
  visited.add(id);
}

for (const module of PROJECT_MODULES) visit(module.id);

console.log(
  `Module registry valid: ${PROJECT_MODULES.length} modules, ${PROJECT_MODULES.reduce((sum, module) => sum + module.tests.length, 0)} test cases, no unknown dependencies or cycles.`
);
