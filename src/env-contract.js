import { readFile, readdir } from "node:fs/promises";
import { extname, resolve } from "node:path";

const SOURCE_EXTENSIONS = new Set([".cjs", ".js", ".jsx", ".mjs", ".ts", ".tsx"]);
const SKIPPED_DIRECTORIES = new Set([".git", "coverage", "dist", "node_modules"]);
const ENV_NAME = /^[A-Z_][A-Z0-9_]*$/;

export function parseExample(contents) {
  const names = new Set();

  for (const rawLine of contents.split(/\r?\n/u)) {
    const line = rawLine.trim().replace(/^export\s+/u, "");
    if (!line || line.startsWith("#")) continue;

    const match = line.match(/^([A-Z_][A-Z0-9_]*)\s*=/u);
    if (match) names.add(match[1]);
  }

  return names;
}

export function findEnvironmentUsage(contents) {
  const names = new Set();
  const patterns = [
    /\bprocess\.env\.([A-Z_][A-Z0-9_]*)\b/gu,
    /\bimport\.meta\.env\.([A-Z_][A-Z0-9_]*)\b/gu,
    /\bprocess\.env\[["']([A-Z_][A-Z0-9_]*)["']\]/gu,
    /\bimport\.meta\.env\[["']([A-Z_][A-Z0-9_]*)["']\]/gu,
  ];

  for (const pattern of patterns) {
    for (const match of contents.matchAll(pattern)) names.add(match[1]);
  }

  return names;
}

async function collectSourceFiles(entry, files) {
  const absolute = resolve(entry);
  const items = await readdir(absolute, { withFileTypes: true });

  for (const item of items) {
    const path = resolve(absolute, item.name);
    if (item.isDirectory()) {
      if (!SKIPPED_DIRECTORIES.has(item.name)) await collectSourceFiles(path, files);
    } else if (item.isFile() && SOURCE_EXTENSIONS.has(extname(item.name))) {
      files.push(path);
    }
  }
}

export async function inspectContract({ examplePath, sourcePaths, ignored = [], ignoredPrefixes = [] }) {
  const documented = parseExample(await readFile(resolve(examplePath), "utf8"));
  const used = new Set();
  const files = [];

  for (const sourcePath of sourcePaths) await collectSourceFiles(sourcePath, files);
  for (const file of files) {
    const names = findEnvironmentUsage(await readFile(file, "utf8"));
    for (const name of names) used.add(name);
  }

  for (const name of ignored) {
    if (!ENV_NAME.test(name)) throw new Error(`Invalid environment variable name: ${name}`);
    documented.delete(name);
    used.delete(name);
  }

  for (const prefix of ignoredPrefixes) {
    if (!ENV_NAME.test(prefix)) throw new Error(`Invalid environment variable prefix: ${prefix}`);
    for (const name of documented) {
      if (name.startsWith(prefix)) documented.delete(name);
    }
    for (const name of used) {
      if (name.startsWith(prefix)) used.delete(name);
    }
  }

  return {
    missing: [...used].filter((name) => !documented.has(name)).sort(),
    unused: [...documented].filter((name) => !used.has(name)).sort(),
    documented: [...documented].sort(),
    used: [...used].sort(),
    filesScanned: files.length,
  };
}
