/**
 * Brick DS migrator
 * Migrates @brick/* imports to @brick-v2/*
 * Supports component rename, package change, and prop remapping
 */
import fs from "fs";
import path from "path";

export default function transformer(file: any, api: any, options: any) {
  const j = api.jscodeshift;
  const root = j(file.source);

  // --- Load mapping dynamically ---
  const mappingPath = options.mapping
    ? path.resolve(process.cwd(), options.mapping)
    : path.resolve(__dirname, "../../mapping.json");

  if (!fs.existsSync(mappingPath)) {
    throw new Error(`Mapping file not found: ${mappingPath}`);
  }
  const mapping = JSON.parse(fs.readFileSync(mappingPath, "utf-8"));

  // Step 1: Update imports
  root.find(j.ImportDeclaration).forEach((pathDecl: any) => {
    const source = pathDecl.node.source.value as string;

    if (source.startsWith("@brick/")) {
      // If the import contains default or namespace specifiers, keep it as-is with a TODO,
      // since current mapping is only defined for named specifiers.
      const hasNonNamedSpecifier = pathDecl.node.specifiers?.some(
        (s: any) => s.type !== "ImportSpecifier"
      );
      if (hasNonNamedSpecifier) {
        const comments = pathDecl.node.comments || [];
        comments.push(
          j.commentLine(
            " TODO: contains default or namespace imports; manual review required for migration",
            true,
            false
          )
        );
        pathDecl.node.comments = comments;
        return;
      }

      const known: Record<string, Set<string>> = {};
      const unknown: Set<string> = new Set();

      pathDecl.node.specifiers.forEach((spec: any) => {
        if (!spec.imported || !spec.imported.name) return;
        const oldName = spec.imported.name;
        const map = mapping[oldName];

        if (map) {
          const targetPkg = map.importFrom || "@brick-v2/core";
          const newImportedName = map.newName || oldName;

          if (!known[targetPkg]) known[targetPkg] = new Set();
          known[targetPkg].add(newImportedName);
        } else {
          unknown.add(oldName);
        }
      });

      const replacementImports: any[] = [];

      Object.keys(known).forEach((pkg) => {
        const specifiers = Array.from(known[pkg]).map((name) =>
          j.importSpecifier(j.identifier(name as string))
        );
        if (specifiers.length > 0) {
          replacementImports.push(
            j.importDeclaration(specifiers, j.literal(pkg))
          );
        }
      });

      if (unknown.size > 0) {
        const unknownImport = j.importDeclaration(
          Array.from(unknown).map((name) =>
            j.importSpecifier(j.identifier(name as string))
          ),
          j.literal(source)
        );
        unknownImport.comments = [
          j.commentLine(
            ` TODO: Review migration for these components: ${Array.from(unknown).join(", ")}`,
            true,
            false
          ),
        ];
        replacementImports.push(unknownImport);
      }

      // Replace the original import with one or more new imports to keep position/comments
      j(pathDecl).replaceWithMultiple(replacementImports);
    }
  });

  // Step 2: Update JSX elements
  Object.keys(mapping).forEach((oldName: string) => {
    const { newName, props } = mapping[oldName];

    root.findJSXElements(oldName).forEach((el: any) => {
      // Rename component if necessary
      if (newName && newName !== oldName) {
        el.node.openingElement.name.name = newName;
        if (el.node.closingElement) {
          el.node.closingElement.name.name = newName;
        }
      }

      // Remap props if defined
      if (props) {
        el.node.openingElement.attributes.forEach((attr: any) => {
          if (!attr.name) return; // skip spreads {...}
          const propName = attr.name.name;
          const propRule = props[propName];

          if (propRule === null) {
            // Remove prop
            el.node.openingElement.attributes =
              el.node.openingElement.attributes.filter((a: any) => a !== attr);
          } else if (propRule && typeof propRule === "object") {
            // Rename prop if special __rename
            if ("__rename" in propRule) {
              attr.name.name = propRule.__rename;
            }

            // Replace value if mapping exists (Literal)
            if (attr.value && attr.value.type === "Literal") {
              const val = (attr.value as any).value;
              if (val in propRule) {
                (attr.value as any).value = propRule[val];
              }
            }

            // Replace value in JSXExpressionContainer when it holds a literal
            if (attr.value && attr.value.type === "JSXExpressionContainer") {
              const expr = (attr.value as any).expression;
              if (expr && expr.type === "Literal") {
                const val = expr.value;
                if (val in propRule) {
                  (attr.value as any).expression = j.literal(propRule[val]);
                }
              }
            }

            // Special conversions
            if (propRule.__toNumber) {
              // Convert "123" or {"123"} to numeric literal 123
              if (attr.value && attr.value.type === "Literal") {
                const rawVal = (attr.value as any).value;
                if (
                  typeof rawVal === "string" &&
                  rawVal.trim() !== "" &&
                  !isNaN(Number(rawVal))
                ) {
                  (attr.value as any).value = Number(rawVal);
                }
              }
              if (attr.value && attr.value.type === "JSXExpressionContainer") {
                const expr = (attr.value as any).expression;
                if (
                  expr &&
                  expr.type === "Literal" &&
                  typeof expr.value === "string"
                ) {
                  const n = Number(expr.value);
                  if (!isNaN(n)) {
                    (attr.value as any).expression = j.literal(n);
                  }
                }
              }
            }
          }
        });
      }
    });
  });

  return root.toSource();
}
