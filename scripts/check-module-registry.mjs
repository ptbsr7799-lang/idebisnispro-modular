import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { PROJECT_MODULES } from "../src/modules/registry.ts";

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


const browserModulePath = new URL("../public/js/modules/ebook-reader.js", import.meta.url);
const browserModuleSource = readFileSync(browserModulePath, "utf8");
const browserWindow = {};
runInNewContext(browserModuleSource, { window: browserWindow });
assert.equal(typeof browserWindow.IdeBisnisProModules?.ebookReader, "function",
  "Ebook reader module must register its factory");
const ebookReader = browserWindow.IdeBisnisProModules.ebookReader();
for (const method of [
  "openPdfViewer", "loadPdfDocument", "renderPdfPage", "previousPdfPage",
  "nextPdfPage", "zoomInPdf", "zoomOutPdf", "saveReadingProgress",
  "queueReadingProgressSave", "onHtmlViewerLoad", "startTextToAudio",
  "highlightAudioChunk", "highlightPdfText", "speakAudioChunk",
  "stopTextAudio", "closePdfViewer"
]) {
  assert.equal(typeof ebookReader[method], "function",
    `Ebook reader method is missing: ${method}`);
}
for (const stateKey of [
  "currentPdfTitle", "currentPdfUrl", "isHtmlEbook", "pdfLoading",
  "pdfError", "pdfPageNumber", "pdfTotalPages", "pdfScale",
  "pdfRendering", "currentEbookId", "readingProgress", "audioChunks",
  "audioPlaying", "audioPaused", "audioSpeed"
]) {
  assert.ok(Object.hasOwn(ebookReader, stateKey),
    `Ebook reader state is missing: ${stateKey}`);
}
const appShell = readFileSync(new URL("../public/js/app.js", import.meta.url), "utf8");
const template = readFileSync(new URL("../public/template.html", import.meta.url), "utf8");
assert.ok(appShell.includes("...window.IdeBisnisProModules.ebookReader()"),
  "Main Alpine app must compose the ebook reader module");
assert.ok(template.indexOf('/js/modules/ebook-reader.js') < template.indexOf('/js/app.js'),
  "Ebook reader module must load before the main Alpine app");

console.log(
  `Module registry valid: ${PROJECT_MODULES.length} modules, ${PROJECT_MODULES.reduce((sum, featureModule) => sum + featureModule.tests.length, 0)} test cases, no unknown dependencies or cycles.`
);
