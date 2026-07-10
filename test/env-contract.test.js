import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { findEnvironmentUsage, inspectContract, parseExample } from "../src/env-contract.js";

test("parseExample reads assignments and exported variables", () => {
  const result = parseExample(`
# Service configuration
API_URL=https://example.com
export API_TOKEN=
INVALID-NAME=value
`);

  assert.deepEqual([...result], ["API_URL", "API_TOKEN"]);
});

test("findEnvironmentUsage recognizes Node and Vite-style access", () => {
  const result = findEnvironmentUsage(`
const endpoint = process.env.API_URL;
const enabled = import.meta.env.FEATURE_ENABLED;
const duplicate = process.env.API_URL;
`);

  assert.deepEqual([...result], ["API_URL", "FEATURE_ENABLED"]);
});

test("findEnvironmentUsage recognizes quoted bracket access", () => {
  const result = findEnvironmentUsage(`
const endpoint = process.env["API_URL"];
const token = process.env['API_TOKEN'];
const enabled = import.meta.env["FEATURE_ENABLED"];
`);

  assert.deepEqual([...result], ["API_URL", "API_TOKEN", "FEATURE_ENABLED"]);
});

test("inspectContract reports missing and unused variables", async () => {
  const root = await mkdtemp(join(tmpdir(), "env-contract-"));
  const source = join(root, "src");
  await mkdir(source);
  await writeFile(join(root, ".env.example"), "API_URL=\nOLD_SETTING=\n");
  await writeFile(
    join(source, "config.js"),
    "export const config = { url: process.env.API_URL, token: process.env.API_TOKEN };\n",
  );

  const result = await inspectContract({
    examplePath: join(root, ".env.example"),
    sourcePaths: [source],
  });

  assert.deepEqual(result.missing, ["API_TOKEN"]);
  assert.deepEqual(result.unused, ["OLD_SETTING"]);
  assert.equal(result.filesScanned, 1);
});

test("inspectContract ignores named variables", async () => {
  const root = await mkdtemp(join(tmpdir(), "env-contract-"));
  const source = join(root, "src");
  await mkdir(source);
  await writeFile(join(root, ".env.example"), "API_URL=\nCI=\n");
  await writeFile(join(source, "config.ts"), "export const ci = process.env.CI;\n");

  const result = await inspectContract({
    examplePath: join(root, ".env.example"),
    sourcePaths: [source],
    ignored: ["CI"],
  });

  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.unused, ["API_URL"]);
  assert.deepEqual(result.used, []);
});

test("inspectContract ignores variables with configured prefixes", async () => {
  const root = await mkdtemp(join(tmpdir(), "env-contract-"));
  const source = join(root, "src");
  await mkdir(source);
  await writeFile(join(root, ".env.example"), "API_URL=\nPLATFORM_REGION=\n");
  await writeFile(
    join(source, "config.js"),
    "export const config = { url: process.env.API_URL, id: process.env.PLATFORM_DEPLOYMENT_ID };\n",
  );

  const result = await inspectContract({
    examplePath: join(root, ".env.example"),
    sourcePaths: [source],
    ignoredPrefixes: ["PLATFORM_"],
  });

  assert.deepEqual(result.missing, []);
  assert.deepEqual(result.unused, []);
  assert.deepEqual(result.used, ["API_URL"]);
});

test("inspectContract rejects invalid ignored names", async () => {
  const root = await mkdtemp(join(tmpdir(), "env-contract-"));
  const source = join(root, "src");
  await mkdir(source);
  await writeFile(join(root, ".env.example"), "API_URL=\n");
  await writeFile(join(source, "config.js"), "export const url = process.env.API_URL;\n");

  await assert.rejects(
    inspectContract({
      examplePath: join(root, ".env.example"),
      sourcePaths: [source],
      ignored: ["not-valid"],
    }),
    /Invalid environment variable name/u,
  );
});
