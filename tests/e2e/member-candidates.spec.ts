import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import type { MemberView, ProjectView } from "@requirements/contracts";
import { command } from "./fixtures/workbench";
import { checkedPage } from "./fixtures/page-checks";
import { login } from "./login-helper";

const evidence =
  process.env.ACTA_DIRECTION_C_EVIDENCE_DIR ?? "test-results/design-evidence";
type Account = { id: string; username: string; displayName: string };

async function setup(page: Page, existing: boolean) {
  await login(page, "admin");
  const id = randomUUID().slice(0, 8);
  const project = await command<ProjectView>(page, "/projects", {
    externalId: "PRUEBA-" + id,
    name: "Accesos de prueba",
    description: "",
  });
  const area = await command<{ id: string }>(page, "/areas", {
    code: "Z-" + id,
    name: "Área ficticia",
  });
  const create = (name: string) =>
    command<Account>(page, "/users", {
      username: name + "-" + id,
      displayName: name + " de prueba",
      temporaryPassword: process.env.DEMO_PASSWORD!,
      isOrganizationAdmin: false,
    });
  const manager = await create("ana");
  const target = await create("daniel");
  const path = "/projects/" + project.id + "/members";
  await command(page, path, {
    userId: manager.id,
    role: "ADMIN",
    areaId: null,
    active: true,
  });
  if (existing)
    await command(page, path, {
      userId: target.id,
      role: "ANALYST",
      areaId: area.id,
      active: false,
    });
  const browser = page.context().browser()!;
  const context = await browser.newContext();
  const actor = await context.newPage();
  await login(actor, manager.username, { temporary: true });
  // Solo se simula el tamaño de la lista visible. La búsqueda, consulta por
  // userId, escritura y comprobación posterior llegan al servidor de prueba.
  const rows = Array.from({ length: 500 }, (_, index) => ({
    id: randomUUID(),
    userId: randomUUID(),
    username: "persona" + index,
    displayName: "Persona " + index,
    role: "VIEWER",
    areaId: null,
    areaName: null,
    active: true,
  }));
  let lookups = 0;
  let writes = 0;
  actor.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith(path)) writes++;
  });
  await actor.route("**" + path + "/page**", async (route) => {
    const url = new URL(route.request().url());
    if (url.searchParams.has("userId")) {
      expect(url.searchParams.get("userId")).toBe(target.id);
      lookups++;
      return route.continue();
    }
    if (url.searchParams.has("q")) return route.continue();
    const more = existing || writes > 0;
    await route.fulfill({
      json: {
        items: rows,
        total: more ? 501 : 500,
        hasMore: more,
        nextCursor: more ? "pagina-dos" : null,
      },
    });
  });
  await actor.goto(path);
  const search = actor.getByRole("searchbox", {
    name: "Buscar por nombre o usuario",
    exact: true,
  });
  await search.fill(target.username.toUpperCase());
  await actor.getByLabel("Usuario exacto").check();
  await search.press("Enter");
  const pick = actor.getByRole("button", { name: new RegExp(target.username) });
  await expect(pick).toBeVisible();
  await pick.focus();
  await actor.keyboard.press("Enter");
  await expect(actor.getByLabel("Usuario", { exact: true })).toHaveValue(
    target.id,
  );
  await expect(actor.getByLabel("Usuario", { exact: true })).toBeFocused();
  expect(lookups).toBe(1);
  return { actor, area, path, target, writes: () => writes };
}

test("Candidatos: precarga el acceso inactivo fuera de los primeros 500 sin reactivarlo", async ({
  page,
}) => {
  const { actor, area, writes } = await setup(page, true);
  try {
    await expect(
      actor.getByText("Acceso desactivado", { exact: true }),
    ).toBeVisible();
    await expect(actor.getByLabel("Rol", { exact: true })).toHaveValue(
      "ANALYST",
    );
    await expect(actor.getByLabel("Área", { exact: true })).toHaveValue(
      area.id,
    );
    await expect(
      actor.getByLabel("Acceso al proyecto activo"),
    ).not.toBeChecked();
    await expect(
      actor.getByRole("button", { name: "Guardar acceso al proyecto" }),
    ).toHaveAttribute("aria-disabled", "true");
    expect(writes()).toBe(0);
    for (const [width, height] of [
      [1440, 900],
      [390, 844],
    ] as const) {
      await actor.setViewportSize({ width, height });
      await checkedPage(actor, evidence, "member-candidates", width);
    }
  } finally {
    await actor.context().close();
  }
});
test("Candidatos: alta 501 con respuesta completa, sin duplicar, y edición del acceso", async ({
  page,
}) => {
  const { actor, target, path, writes } = await setup(page, false);
  try {
    const role = actor.getByLabel("Rol", { exact: true });
    await expect(role).toHaveValue("");
    const save = actor.getByRole("button", {
      name: "Guardar acceso al proyecto",
    });
    for (const next of ["VIEWER", "ANALYST"]) {
      await role.selectOption(next);
      const saved = actor.waitForResponse(
        (r) => r.url().endsWith(path) && r.request().method() === "POST",
      );
      await save.click();
      const response = await saved;
      await expect(save).toBeFocused();
      expect(response.status()).toBe(201);
      const member: MemberView = await response.json();
      expect(member).toEqual({
        id: expect.any(String),
        userId: target.id,
        username: target.username,
        displayName: target.displayName,
        role: next,
        areaName: null,
        areaId: null,
        active: true,
      });
      await expect(
        actor.getByText("Operación guardada.", { exact: true }),
      ).toBeVisible();
      await expect(
        actor.getByText("Ya tiene acceso", { exact: true }),
      ).toBeVisible();
      await expect(role).toHaveValue(next);
      const actual = await command<{ items: MemberView[]; total: number }>(
        page,
        path + "/page?userId=" + target.id,
      );
      expect(actual.total).toBe(1);
      expect(actual.items).toEqual([member]);
      if (next === "VIEWER") {
        const filter = actor.getByRole("searchbox", {
          name: "Buscar miembros por nombre o usuario",
        });
        await filter.fill(target.username);
        await filter.press("Enter");
        await expect(
          actor
            .getByRole("table")
            .getByText(target.displayName, { exact: true }),
        ).toHaveCount(1);
        const edit = actor.getByRole("button", { name: /Editar acceso de/ });
        await edit.focus();
        await edit.press("Enter");
        await expect(
          actor.getByLabel("Usuario", { exact: true }),
        ).toBeFocused();
        await expect(role).toHaveValue("VIEWER");
      }
    }
    expect(writes()).toBe(2);
    const search = actor.getByRole("searchbox", {
      name: "Buscar por nombre o usuario",
      exact: true,
    });
    const status = actor.getByRole("status", { name: "Resultados de cuentas" });
    await search.fill("ausente-" + randomUUID().slice(0, 8));
    await search.press("Enter");
    await expect(status).toContainText("No encontramos cuentas");
    for (const [code, text] of [
      [404, "No se encontró el proyecto"],
      [403, "No tienes permiso"],
      [429, "Espera un minuto"],
      [500, "No se pudo cargar"],
    ] as const) {
      await actor.route(
        "**/member-candidates**",
        (route) =>
          route.fulfill({
            status: code,
            json: { code: "ERROR", message: "Prueba", requestId: randomUUID() },
          }),
        { times: 1 },
      );
      await search.press("Enter");
      await expect(status).toContainText(text);
    }
    await actor.getByRole("button", { name: "Reintentar" }).click();
    await expect(status).toContainText("No encontramos cuentas");
  } finally {
    await actor.context().close();
  }
});
