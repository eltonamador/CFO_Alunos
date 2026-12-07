import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
mkdirSync("public/schedule-readers", { recursive: true });
// Compartilha os rótulos e filtros com a agenda offline, sem duplicar regras.
writeFileSync(
  "public/schedule-readers/qts-display.mjs",
  ts.transpileModule(readFileSync("src/modules/qts/domain/qtsDisplay.ts", "utf8"), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
  }).outputText,
);
copyFileSync(
  join(dirname(require.resolve("pdfjs-dist/package.json")), "build/pdf.worker.min.mjs"),
  "public/schedule-readers/pdf.worker.min.mjs",
);
copyFileSync(
  join(dirname(require.resolve("tesseract.js/package.json")), "dist/worker.min.js"),
  "public/schedule-readers/ocr.worker.min.js",
);
