import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { login } from "./login-helper";
import { command } from "./fixtures/workbench";
import { draftProject } from "./fixtures/constant-use";
import { checkedPage } from "./fixtures/page-checks";

const evidence =
  process.env.ACTA_DIRECTION_C_EVIDENCE_DIR ?? "test-results/design-evidence";

test("Administración sin pertenecer al proyecto conserva el nombre al recargar y solo consulta el equipo", async ({
  page,
  browser,
}) => {
  await login(page, "admin");
  const suffix = randomUUID().slice(0, 8);
  const project = await command<{ id: string; name: string }>(
    page,
    "/projects",
    { name: "Aurora " + suffix, externalId: "A-" + suffix, description: "" },
  );
  const username = "gestion-" + suffix;
  await command(page, "/users", {
    username,
    displayName: "Administración de prueba",
    temporaryPassword: process.env.DEMO_PASSWORD!,
    isOrganizationAdmin: true,
  });
  const context = await browser.newContext();
  try {
    const actor = await context.newPage();
    await login(actor, username, { temporary: true });
    const requests: string[] = [];
    actor.on("request", (r) => {
      const pathname = new URL(r.url()).pathname;
      if (pathname.startsWith(`/api/v1/projects/${project.id}/`))
        requests.push(pathname);
    });
    await actor.goto("/admin");
    await actor.getByRole("button", { name: "Proyectos", exact: true }).click();
    await actor
      .getByRole("link", { name: "Equipo y accesos de " + project.name })
      .click();
    const title = actor.getByRole("heading", {
      name: "Equipo y accesos · " + project.name,
      level: 1,
    });
    await expect(title).toBeVisible();
    await expect(
      actor.getByRole("link", { name: "← Administración" }),
    ).toBeVisible();
    await actor.reload();
    await expect(title).toBeFocused();
    await expect(
      actor.getByRole("table", { name: "Acceso al proyecto" }),
    ).toBeVisible();
    await expect(
      actor.getByRole("heading", { name: "Invitaciones por enlace" }),
    ).toHaveCount(0);
    await expect(
      actor.getByRole("link", { name: "Gestionar invitaciones" }),
    ).toHaveCount(0);
    await actor.setViewportSize({ width: 390, height: 844 });
    await checkedPage(actor, evidence, "team-admin", 390);
    expect([...new Set(requests)]).toEqual([
      `/api/v1/projects/${project.id}/members/page`,
    ]);
    await actor.getByRole("link", { name: "Crear cuenta" }).click();
    await expect(
      actor.getByRole("dialog", { name: "Crear usuario" }),
    ).toBeVisible();
    await actor.route(
      "**/api/v1/administration/projects",
      (route) => route.abort(),
      { times: 1 },
    );
    await actor.goto(`/projects/${project.id}/members`);
    await expect(actor.getByRole("alert")).toBeVisible();
    await expect(title).toHaveCount(0);
    const retry = actor.getByRole("button", { name: "Reintentar" });
    await expect(retry).toBeVisible();
    await retry.click();
    await expect(title).toBeVisible();
  } finally {
    await context.close();
  }
});

test("El rol de proyecto determina los apartados y evita lecturas sin permiso", async ({
  page,
  browser,
}) => {
  await login(page, "admin");
  const { project } = await draftProject(page);
  for (const role of ["analyst", "viewer", "stakeholder"]) {
    const context = await browser.newContext();
    try {
      const actor = await context.newPage();
      await login(actor, role);
      const requests: string[] = [];
      actor.on("request", (r) => {
        const pathname = new URL(r.url()).pathname;
        if (
          /\/(members\/page|member-candidates|administration\/projects|users\/page|invitations|areas)$/.test(
            pathname,
          )
        )
          requests.push(pathname);
      });
      await actor.goto(`/projects/${project.id}/members`);
      await expect(
        actor.getByRole("heading", {
          name: "Equipo y accesos · " + project.name,
        }),
      ).toBeVisible();
      await expect(
        actor.getByRole("heading", { name: "Equipo con cuenta" }),
      ).toHaveCount(0);
      await expect(
        actor.getByRole("link", { name: "Crear cuenta" }),
      ).toHaveCount(0);
      const link = actor.getByRole("link", { name: "Gestionar invitaciones" });
      if (role === "analyst")
        await expect(link).toHaveAttribute(
          "href",
          `/projects/${project.id}/invitations`,
        );
      else await expect(link).toHaveCount(0);
      expect(requests).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test("El acceso con asignaciones activas se conserva y un proyecto archivado solo permite consultar", async ({
  page,
}) => {
  await login(page, "admin");
  const { project } = await draftProject(page);
  const path = `/projects/${project.id}/members`;
  await page.goto(path);
  await expect(
    page.getByRole("link", { name: "Gestionar invitaciones" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /Editar acceso de .*stakeholder/ })
    .click();
  const role = page.getByLabel("Rol", { exact: true });
  await expect(role).toHaveValue("STAKEHOLDER");
  await role.selectOption("VIEWER");
  await page
    .getByRole("button", { name: "Guardar acceso al proyecto" })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Retira primero las asignaciones activas",
  );
  await expect(role).toHaveValue("VIEWER");
  // La API de pruebas no tiene una operación para archivar. La protección
  // del servidor se comprueba en project-visibility.test.mjs con PostgreSQL.
  await page.route("**/api/v1/projects", async (route) => {
    const response = await route.fetch();
    const projects = await response.json();
    await route.fulfill({
      response,
      json: projects.map((row: typeof project) =>
        row.id === project.id ? { ...row, lifecycle: "ARCHIVED" } : row,
      ),
    });
  });
  await page.reload();
  await expect(page.getByText(/El proyecto está archivado/)).toBeVisible();
  await expect(page.getByRole("table")).toContainText("stakeholder");
  await expect(
    page.getByRole("button", { name: /Editar acceso|Guardar acceso/ }),
  ).toHaveCount(0);
});

test("La búsqueda respeta la espera del servidor y ofrece recuperar la sesión", async ({
  page,
}) => {
  await login(page, "admin");
  const { project } = await draftProject(page);
  await page.goto(`/projects/${project.id}/members`);
  const search = page.getByRole("searchbox", {
    name: "Buscar por nombre o usuario",
    exact: true,
  });
  await search.fill("an");
  await search.press("Enter");
  await expect(search).toHaveAttribute("aria-invalid", "true");
  await search.fill("ana");
  let calls = 0;
  await page.route("**/member-candidates**", (route) => {
    calls++;
    return route.fulfill({
      status: calls === 1 ? 429 : 401,
      headers: { "Retry-After": "2" },
      json: { code: "ERROR", message: "Prueba", requestId: randomUUID() },
    });
  });
  await search.press("Enter");
  const retry = page.getByRole("button", { name: "Reintentar" });
  await expect(retry).toHaveAttribute("aria-disabled", "true");
  await search.press("Enter");
  await expect(retry).toBeEnabled();
  expect(calls).toBe(1);
  await retry.click();
  await expect(
    page.getByRole("dialog", { name: "Recuperar sesión" }),
  ).toBeVisible();
});
