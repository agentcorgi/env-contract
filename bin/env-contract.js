#!/usr/bin/env node

import { inspectContract } from "../src/env-contract.js";

function usage() {
  return `Usage: env-contract [options] [source directories]

Options:
  -e, --example <path>  Environment template (default: .env.example)
  -i, --ignore <name>   Ignore a variable; may be repeated
      --ignore-prefix <prefix>
                        Ignore variables starting with a prefix; may be repeated
      --allow-unused    Do not fail for documented variables unused in source
      --json            Print machine-readable output
  -h, --help            Show this help`;
}

function parseArguments(argv) {
  const options = {
    examplePath: ".env.example",
    sourcePaths: [],
    ignored: [],
    ignoredPrefixes: [],
    allowUnused: false,
    json: false,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "-h" || argument === "--help") return { help: true };
    if (argument === "--allow-unused") options.allowUnused = true;
    else if (argument === "--json") options.json = true;
    else if (argument === "-e" || argument === "--example") {
      options.examplePath = argv[++index];
      if (!options.examplePath) throw new Error(`${argument} requires a path`);
    } else if (argument === "-i" || argument === "--ignore") {
      const name = argv[++index];
      if (!name) throw new Error(`${argument} requires a variable name`);
      options.ignored.push(name);
    } else if (argument === "--ignore-prefix") {
      const prefix = argv[++index];
      if (!prefix) throw new Error(`${argument} requires a variable prefix`);
      options.ignoredPrefixes.push(prefix);
    } else if (argument.startsWith("-")) {
      throw new Error(`Unknown option: ${argument}`);
    } else {
      options.sourcePaths.push(argument);
    }
  }

  if (options.sourcePaths.length === 0) options.sourcePaths.push("src");
  return options;
}

function printHuman(result, allowUnused) {
  console.log(`Scanned ${result.filesScanned} source file${result.filesScanned === 1 ? "" : "s"}.`);

  if (result.missing.length > 0) {
    console.log("\nMissing from .env.example:");
    for (const name of result.missing) console.log(`  - ${name}`);
  }

  if (!allowUnused && result.unused.length > 0) {
    console.log("\nDocumented but unused:");
    for (const name of result.unused) console.log(`  - ${name}`);
  }

  if (result.missing.length === 0 && (allowUnused || result.unused.length === 0)) {
    console.log("Environment contract is in sync.");
  }
}

try {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    console.log(usage());
    process.exit(0);
  }

  const result = await inspectContract(options);
  if (options.json) console.log(JSON.stringify(result, null, 2));
  else printHuman(result, options.allowUnused);

  if (result.missing.length > 0 || (!options.allowUnused && result.unused.length > 0)) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error(`env-contract: ${error.message}`);
  process.exitCode = 2;
}
