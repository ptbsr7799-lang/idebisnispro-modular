import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const kebabPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function createModuleScaffold({ rootDir = process.cwd(), id, name, area, description, withClient = true }) {
  if (!id || !kebabPattern.test(id)) throw new Error("ID modul harus menggunakan kebab-case huruf kecil.");
  if (!name?.trim() || !area?.trim() || !description?.trim()) {
    throw new Error("Nama, area, dan deskripsi modul wajib diisi.");
  }

  const registryPath = path.join(rootDir, "src/modules/registry.ts");
  if (existsSync(registryPath) && readFileSync(registryPath, "utf8").includes(`id: "${id}"`)) {
    throw new Error(`ID modul sudah terdaftar: ${id}`);
  }

  const moduleRoot = path.join(rootDir, "src/modules", id);
  if (existsSync(moduleRoot)) throw new Error(`Folder modul sudah ada: ${moduleRoot}`);

  const files = [
    [path.join(moduleRoot, "README.md"), `# ${name}

- **ID:** ${id}
- **Area:** ${area}
- **Status awal:** ` + "`planned`" + `

## Tanggung jawab

${description}

## Batas modul

- Catat halaman, endpoint API, service, dan event yang dimiliki modul ini.
- Nyatakan dependensi ke modul lain secara eksplisit di ` + "`src/modules/registry.ts`" + `.
- Jangan mengakses tabel milik modul lain tanpa kontrak dan dependensi yang tercatat.
- Jangan menandai modul dapat dinonaktifkan sebelum pengujian wajib lulus dan data terisolasi.

## Checklist integrasi

1. Daftarkan modul di ` + "`PROJECT_MODULES`" + `.
2. Daftarkan seluruh route API dan halaman yang dimiliki.
3. Petakan pemilik serta konsumen setiap model database.
4. Tambahkan test unit, integrasi, keamanan, dan regresi yang relevan.
5. Pastikan middleware dan menu frontend mengikuti status runtime.
6. Jalankan ` + "`npm run modules:check`" + ` dan seluruh CI.
`],
    [path.join(moduleRoot, "server", "index.ts"), "export {};\n"],
  ];

  if (withClient) {
    const clientName = id.split("-").map((part, index) => index ? part[0].toUpperCase() + part.slice(1) : part).join("");
    files.push(
      [path.join(moduleRoot, "client", "index.ts"), "export {};\n"],
      [path.join(rootDir, "public/js/modules", `${id}.js`),
        `(function (window) {\n  "use strict";\n  window.IdeBisnisProModules = window.IdeBisnisProModules || {};\n  window.IdeBisnisProModules.${clientName} = function () { return {}; };\n})(window);\n`]
    );
  }

  const collisions = files.filter(([filePath]) => existsSync(filePath)).map(([filePath]) => path.relative(rootDir, filePath));
  if (collisions.length) throw new Error("Scaffold akan menimpa file yang sudah ada: " + collisions.join(", "));

  for (const [filePath, content] of files) {
    mkdirSync(path.dirname(filePath), { recursive: true });
    writeFileSync(filePath, content, "utf8");
  }

  return files.map(([filePath]) => path.relative(rootDir, filePath).replaceAll(path.sep, "/"));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const [id, name, area, description, ...flags] = process.argv.slice(2);
  try {
    const files = createModuleScaffold({ id, name, area, description, withClient: !flags.includes("--server-only") });
    process.stdout.write("Scaffold modul berhasil dibuat:\n" + files.map((file) => " - " + file).join("\n") +
      "\n\nLangkah berikutnya: daftarkan metadata, dependensi, route, kepemilikan data, dan pengujian di src/modules/registry.ts.\n");
  } catch (error) {
    process.stderr.write((error instanceof Error ? error.message : String(error)) + "\n");
    process.exitCode = 1;
  }
}
