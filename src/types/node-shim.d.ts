declare module "fs";
declare module "path";
declare var process: any;
declare const __dirname: string;
declare function require(name: string): any;
declare module "jscodeshift/src/Runner" {
  export function run(...args: any[]): any;
}
