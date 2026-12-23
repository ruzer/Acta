import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { expect, it } from "vitest";
import { auditActions } from "../../app/frontend/src/pages/audit-labels";

it("cada acción escrita en bitácora tiene un nombre legible", () => {
  const actions = new Set<string>();
  const root = "app/backend/src";
  for (const file of readdirSync(root, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".ts")) continue;
    const source = readFileSync(join(root, file), "utf8");
    if (!/audit\(|auditEvent\.create\(/.test(source)) continue;
    const tree = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
    );
    function collect(expr: ts.Node) {
      if (ts.isConditionalExpression(expr)) {
        collect(expr.whenTrue);
        collect(expr.whenFalse);
        return;
      }
      if (ts.isStringLiteral(expr)) {
        actions.add(expr.text);
        return;
      }
      throw new Error(
        `Revisar acción de bitácora en ${file}: ${expr.getText()}`,
      );
    }
    function visit(node: ts.Node) {
      if (ts.isCallExpression(node)) {
        const name = node.expression.getText();
        if (name === "audit") collect(node.arguments[2]);
        // Estas dos clases escriben el quinto argumento de execute como action.
        if (
          name === "this.execute" &&
          /(review|responses)\.service\.ts$/.test(file)
        )
          collect(node.arguments[4]);
        if (name.endsWith(".auditEvent.create") && !file.endsWith("http.ts")) {
          const action = node.arguments[0]
            .getText()
            .match(/\baction(?:\s*:\s*("[A-Z_]+"|operation))?\s*,/);
          if (!action) throw new Error(`Revisar escritura directa en ${file}`);
          if (action[1] === "operation")
            expect(file).toMatch(/(review|responses)\.service\.ts$/);
          else if (action[1]) actions.add(JSON.parse(action[1]));
          else {
            const constant = source.match(/const action = "([A-Z_]+)"/);
            if (!constant) throw new Error(`Revisar acción en ${file}`);
            actions.add(constant[1]);
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(tree);
  }
  expect(actions).toContain("INVITATION_QUESTIONS_CHANGED");
  expect(
    [...actions].filter((action) => !auditActions[action]?.trim()),
  ).toEqual([]);
});
