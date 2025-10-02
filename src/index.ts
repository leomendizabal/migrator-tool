#!/usr/bin/env node
import { runCodemod } from "./runner";
import * as path from "path";

const args = process.argv.slice(2);

const targetPath = args[0] || "src";
const mappingArg = args.find((arg) => arg.startsWith("--mapping="));
const mappingFile = mappingArg ? mappingArg.split("=")[1] : undefined;

runCodemod(path.resolve(process.cwd(), targetPath), mappingFile).catch(
  (err) => {
    console.error("❌ Migration failed:", err);
    process.exit(1);
  }
);
