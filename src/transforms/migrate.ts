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
      const known: Record<string, string[]> = {};
      const unknown: string[] = [];

      pathDecl.node.specifiers.forEach((spec: any) => {
        const oldName = spec.imported.name;
        const map = mapping[oldName];

        if (map) {
          spec.imported.name = map.newName || oldName;
          const targetPkg = map.importFrom || "@brick-v2/core";

          if (!known[targetPkg]) known[targetPkg] = [];
          known[targetPkg].push(spec.imported.name);
        } else {
          unknown.push(oldName);
        }
      });

      const parent = pathDecl.parent;
      pathDecl.prune();

      Object.keys(known).forEach((pkg) => {
        const newImport = j.importDeclaration(
          known[pkg].map((name: any) => j.importSpecifier(j.identifier(name))),
          j.literal(pkg)
        );
        parent.value.body.unshift(newImport);
      });

      if (unknown.length > 0) {
        const unknownImport = j.importDeclaration(
          unknown.map((name: any) => j.importSpecifier(j.identifier(name))),
          j.literal(source)
        );
        unknownImport.comments = [
          j.commentLine(
            ` TODO: Review migration for these components: ${unknown.join(
              ", "
            )}`,
            true,
            false
          ),
        ];
        parent.value.body.unshift(unknownImport);
      }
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

            // Replace value if mapping exists
            if (attr.value && attr.value.type === "Literal") {
              const val = attr.value.value;
              if (val in propRule) {
                attr.value.value = propRule[val];
              }
            }
          }
        });
      }
    });
  });

  return root.toSource();
}
