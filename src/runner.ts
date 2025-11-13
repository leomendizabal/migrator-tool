import { run as jscodeshiftRun } from "jscodeshift/src/Runner";
import * as path from "path";
import * as fs from "fs";

type RunOptions = {
  dry?: boolean;
  print?: boolean;
  extensions?: string;
  parser?: string;
  ignorePattern?: string[];
  verbose?: number;
};

export async function runCodemod(
  targetPath: string,
  mappingFile?: string,
  cliOptions: RunOptions = {}
) {
  const transformPath = path.resolve(__dirname, "./transforms/migrate.js");
  // Default to the package's own mapping.json at repo root if not provided
  // __dirname points to dist/ at runtime, so go up one to reach repo root.
  const defaultMappingInPackage = path.resolve(__dirname, "../mapping.json");
  const mappingPath = mappingFile || defaultMappingInPackage;

  if (!fs.existsSync(mappingPath)) {
    throw new Error(`Mapping file not found: ${mappingPath}`);
  }

  console.log(`🚀 DS migrator running on ${targetPath}`);
  console.log(`📖 Using mapping file: ${mappingPath}`);

  const {
    dry = false,
    print = false,
    extensions = "js,jsx,ts,tsx",
    parser = "tsx",
    ignorePattern = ["**/node_modules/**", "**/dist/**"],
    verbose = 1,
  } = cliOptions;

  await jscodeshiftRun(transformPath, [targetPath], {
    verbose,
    extensions,
    parser,
    babel: true,
    ignorePattern,
    runInBand: true,
    dry,
    print,
    // Pass the mapping file as a CLI-style option to the codemod
    // It will be available in api.options
    mapping: mappingPath,
  });

  console.log("✅ Migration finished.");
}
