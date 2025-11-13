import { run as jscodeshiftRun } from "jscodeshift/src/Runner";
import * as path from "path";
import * as fs from "fs";

export async function runCodemod(targetPath: string, mappingFile?: string) {
  const transformPath = path.resolve(__dirname, "./transforms/migrate.js");
  const mappingPath = mappingFile
    ? path.resolve(process.cwd(), mappingFile)
    : path.resolve(__dirname, "../mapping.json");

  if (!fs.existsSync(mappingPath)) {
    throw new Error(`Mapping file not found: ${mappingPath}`);
  }

  console.log(`🚀 DS migrator running on ${targetPath}`);
  console.log(`📖 Using ${mappingFile ? 'custom' : 'default'} mapping file: ${mappingPath}`);

  const options = {
    transform: transformPath,
    paths: [targetPath],
    verbose: 1,
    extensions: "js,jsx,ts,tsx",
    parser: "tsx",
    // Pass custom config to the transform via jscodeshift's "options"
    // (these will be available as `api.options` inside migrate.js)
    // This way your codemod can `require(mappingFile)` dynamically
    babel: true,
    ignorePattern: ["**/node_modules/**", "**/dist/**"],
    runInBand: true,
  };

  await jscodeshiftRun(transformPath, [targetPath], {
    ...options,
    // Pass the mapping file as a CLI-style option to the codemod
    // It will be available in api.options
    mapping: mappingPath,
  });

  console.log("✅ Migration finished.");
}
