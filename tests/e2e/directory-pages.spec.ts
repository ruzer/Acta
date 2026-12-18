import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { login } from "./login-helper";
import { checkedPage } from "./fixtures/page-checks";
import { command } from "./fixtures/workbench";
const evidence =
  process.env.ACTA_DIRECTION_C_EVIDENCE_DIR ?? "test-results/design-evidence";

// Simular solo las lecturas grandes para no dejar 620 cuentas en la base de otras pruebas.
// La integración con PostgreSQL cubre los mismos límites, permisos, orden y escritura.
function accounts() {
  return Array.from({ length: 620 }, (_, i) => ({
    id: randomUUID(),
    username: "persona" + (i + 1),
    displayName: "Persona " + (i + 1),
    active: true,
    isOrganizationAdmin: false,
    mustChangePassword: false,
  }));
}
test("Usuarios permite reintentar, llegar al final y buscar con teclado", async ({
  page,
}) => {
  await login(page, "admin");
  const rows = accounts();
  let fail = true;
  await page.route("**/api/v1/users/page**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const q = params.get("q");
    const more = params.has("cursor");
    if (more && fail) {
      fail = false;
      return route.abort();
    }
    return route.fulfill({
      json: q
        ? {
            items: rows.filter((r) => r.username === q),
            total: 1,
            hasMore: false,
            nextCursor: null,
          }
        : {
            items: more ? rows.slice(500) : rows.slice(0, 500),
            total: 620,
            hasMore: !more,
            nextCursor: more ? null : "dos",
          },
    });
  });
  await page.goto("/admin");
  await expect(page.getByText("Mostrando 500 de 620")).toBeVisible();
  const next = page.getByRole("button", { name: "Ver más", exact: true });
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Persona 500", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByText("Mostrando 620 de 620")).toBeFocused();
  await expect(page.getByText("Persona 620", { exact: true })).toBeVisible();
  const search = page.getByRole("searchbox", {
    name: "Buscar cuentas por nombre o usuario",
  });
  await search.fill("persona501");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Mostrando 1 de 1")).toBeVisible();
  await expect(page.getByText("Persona 501", { exact: true })).toBeVisible();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await checkedPage(page, evidence, "directory-users", width);
  }
});

test("Miembros confirma la cuenta fuera de página sin confundir un error con un alta", async ({
  page,
}) => {
  await login(page, "admin");
  const project = await command<{ id: string }>(page, "/projects", {
    externalId: "DIR-" + randomUUID().slice(0, 8),
    name: "Directorio ficticio",
    description: "",
  });
  const rows = accounts();
  const members = rows.map((u) => ({
    id: randomUUID(),
    userId: u.id,
    displayName: u.displayName,
    username: u.username,
    role: "ANALYST",
    areaId: null,
    areaName: null,
    active: true,
  }));
  let fail = true;
  const wanted = rows[500]!;
  await page.route("**/member-candidates**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            id: wanted.id,
            username: wanted.username,
            displayName: wanted.displayName,
            alreadyMember: true,
          },
        ],
        hasMore: false,
        nextCursor: null,
      },
    }),
  );
  await page.route("**/members/page**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.has("userId")) {
      expect(params.get("userId")).toBe(wanted.id);
      if (fail) {
        fail = false;
        return route.abort();
      }
    }
    const filtered = params.has("q") || params.has("userId");
    return route.fulfill({
      json: filtered
        ? { items: [members[500]], total: 1, hasMore: false, nextCursor: null }
        : {
            items: members.slice(0, 500),
            total: 620,
            hasMore: true,
            nextCursor: "dos",
          },
    });
  });
  await page.goto("/projects/" + project.id + "/members");
  await expect(page.getByText("Mostrando 500 de 620")).toBeVisible();
  const user = page.getByLabel("Usuario", { exact: true });
  const candidate = page.getByRole("searchbox", {
    name: "Buscar por nombre o usuario",
    exact: true,
  });
  await candidate.fill(wanted.username);
  await candidate.press("Enter");
  await page.getByRole("button", { name: /Elegir Persona 501/ }).click();
  await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible();
  await expect(user).toHaveValue("");
  await expect(page.getByText(/Se agregará con rol/)).toHaveCount(0);
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByLabel("Rol", { exact: true })).toHaveValue("ANALYST");
  await expect(page.getByText("Sin cambios", { exact: true })).toBeVisible();
  const search = page.getByRole("searchbox", {
    name: "Buscar miembros por nombre o usuario",
  });
  await page.getByLabel("Rol", { exact: true }).selectOption("VIEWER");
  await search.fill(wanted.username);
  await search.press("Enter");
  await expect(page.getByText("Mostrando 1 de 1")).toBeVisible();
  await expect(
    page.getByRole("table").getByText(wanted.username),
  ).toBeVisible();
  await expect(user).toHaveValue(wanted.id);
  await expect(page.getByLabel("Rol", { exact: true })).toHaveValue("VIEWER");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await checkedPage(page, evidence, "directory-members", width);
  }
});
