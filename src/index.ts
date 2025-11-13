#!/usr/bin/env node
import { runCodemod } from "./runner";
import * as path from "path";
// Use require style to avoid type friction if yargs types aren't present
// eslint-disable-next-line @typescript-eslint/no-var-requires
const yargs = require("yargs/yargs");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { hideBin } = require("yargs/helpers");

const argv = yargs(hideBin(process.argv))
  .usage("Usage: $0 <targetPath> [options]")
  .positional("targetPath", {
    describe: "Target path (file or directory) to run the codemod",
    type: "string",
    default: "src",
  })
  .option("mapping", {
    type: "string",
    describe: "Path to mapping.json",
  })
  .option("dry-run", {
    type: "boolean",
    default: false,
    describe: "Run without writing changes",
  })
  .option("print", {
    type: "boolean",
    default: false,
    describe: "Print transformed files to stdout",
  })
  .option("extensions", {
    type: "string",
    default: "js,jsx,ts,tsx",
    describe: "File extensions to process",
  })
  .option("parser", {
    type: "string",
    default: "tsx",
    choices: ["tsx", "ts", "babel", "babylon"],
    describe: "Parser to use",
  })
  .option("ignore-pattern", {
    type: "array",
    default: ["**/node_modules/**", "**/dist/**"],
    describe: "Glob patterns to ignore",
  })
  .option("verbose", {
    type: "number",
    default: 1,
    describe: "Verbose level (0-2)",
  })
  .help()
  .alias("h", "help")
  .strict(false).argv;

const targetPath = (argv._[0] as string) || "src";
const mappingFile = (argv.mapping as string | undefined) || undefined;

runCodemod(path.resolve(process.cwd(), targetPath), mappingFile, {
  dry: !!argv["dry-run"],
  print: !!argv.print,
  extensions: argv.extensions as string,
  parser: argv.parser as string,
  ignorePattern: (argv["ignore-pattern"] as string[]) || [],
  verbose: (argv.verbose as number) ?? 1,
}).catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
