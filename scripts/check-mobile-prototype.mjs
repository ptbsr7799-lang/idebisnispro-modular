import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const root = process.cwd();
const required = [
  "public/mobile-demo/index.html",
  "public/mobile-demo/assets/mobile.css",
  "public/mobile-demo/assets/app.js",
  "public/mobile-demo/README.md",
];
for (const file of required) {
  if (!existsSync(resolve(root, file))) throw new Error("Missing prototype file: " + file);
}
const html = readFileSync(resolve(root, required[0]), "utf8");
const css = readFileSync(resolve(root, required[1]), "utf8");
const js = readFileSync(resolve(root, required[2]), "utf8");
for (const route of ["home", "ebook", "artikel", "berita", "forum", "ai", "member", "login"]) {
  if (!html.includes('data-go="' + route + '"') && !js.includes('base==="' + route + '"')) {
    throw new Error("Missing required route: " + route);
  }
}
for (const marker of ["app-header", "bottom-nav", "nav-track", "app-content"]) {
  if (!html.includes(marker)) throw new Error("Missing app shell element: " + marker);
}
for (const marker of [".app-header", ".bottom-nav", ".nav-track", ".app-content", "@media"]) {
  if (!css.includes(marker)) throw new Error("Missing mobile style: " + marker);
}
for (const marker of ["Perpustakaan", "Transaksi", "Saldo & Royalti", "Referral", "Creator Studio", "Tool Bisnis", "Profil Saya", "Pusat Bantuan", "topic-form", "reply-form", "creator-form", "escapeHTML"]) {
  if (!js.includes(marker)) throw new Error("Missing member menu: " + marker);
}
const syntax = spawnSync(process.execPath, ["--check", resolve(root, required[2])], { encoding: "utf8" });
if (syntax.status !== 0) throw new Error(syntax.stderr || syntax.stdout || "JavaScript syntax check failed");
if (/fetch\s*\(|supabase|localStorage|sessionStorage|api\//i.test(js)) {
  throw new Error("Prototype must not connect to APIs, Supabase, or persistent auth storage");
}
console.log("Mobile UI prototype checks passed: standalone files, app shell, routes, member menu, demo forms, no backend dependency, and JavaScript syntax.");
