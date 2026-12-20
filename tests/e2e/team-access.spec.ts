import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { login } from "./login-helper";
import { command } from "./fixtures/workbench";
import { draftProject } from "./fixtures/constant-use";
import { checkedPage } from "./fixtures/page-checks";

const evidence =
  process.env.ACTA_DIRECTION_C_EVIDENCE_DIR ?? "test-results/design-evidence";

async function projectAndAdministrator(page: Page) {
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
  return { project, username };
}

test("Administración sin pertenecer al proyecto conserva el nombre al recargar y solo consulta el equipo", async ({
  page,
  browser,
}) => {
  const { project, username } = await projectAndAdministrator(page);
  const context = await browser.newContext();
  try {
    const actor = await context.newPage();
    await login(actor, username, { temporary: true });
    const requests: string[] = [];
    actor.on("request", (r) => {
      const pathname = new URL(r.url()).pathname;
      if (
        pathname.startsWith(`/api/v1/projects/${project.id}/`) ||
        pathname.startsWith("/api/v1/administration/projects/")
      )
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
    expect(
      requests.filter((p) => p.includes("/administration/projects/")),
    ).toHaveLength(0);
    await retry.click();
    await expect(title).toBeVisible();
  } finally {
    await context.close();
  }
});

test("Proyecto 501 por enlace y recarga, sin acceso a contenido, incluso con servidor anterior", async ({
  page,
  browser,
}) => {
  const { project, username } = await projectAndAdministrator(page);
  const context = await browser.newContext();
  try {
    const actor = await context.newPage();
    await login(actor, username, { temporary: true });
    const directory = "/api/v1/administration/projects";
    const summary = directory + "/" + project.id;
    const path = `/projects/${project.id}/members`;
    const members = `/api/v1/projects/${project.id}/members/page?limit=500`;
    const calls: string[] = [];
    actor.on("request", (request) => {
      const url = new URL(request.url());
      if (
        url.pathname.startsWith("/api/v1/projects/") ||
        url.pathname.startsWith(directory)
      )
        calls.push(url.pathname + url.search);
    });
    // Simular únicamente el recorte sin llenar la instalación compartida.
    // La posición 501 real en PostgreSQL se prueba en project-visibility.
    await actor.route("**" + directory, async (route) => {
      const response = await route.fetch();
      const row = (await response.json()).find(
        (p: { id: string }) => p.id === project.id,
      );
      expect(row).toBeDefined();
      await route.fulfill({
        response,
        json: Array.from({ length: 500 }, (_, i) => ({
          ...row,
          id: randomUUID(),
          name: "Anterior " + i,
          externalId: "P-" + i,
        })),
      });
    });
    const title = actor.getByRole("heading", {
      level: 1,
      name: "Equipo y accesos · " + project.name,
    });
    const table = actor.getByRole("table", { name: "Acceso al proyecto" });
    for (const action of ["abrir", "recargar"]) {
      calls.length = 0;
      if (action === "abrir") await actor.goto(path);
      else await actor.reload();
      await expect(title).toBeFocused();
      await expect(table).toBeVisible();
      await expect(
        actor.getByRole("link", { name: "Gestionar invitaciones" }),
      ).toHaveCount(0);
      await expect(
        actor.getByRole("heading", { name: "Agregar persona existente" }),
      ).toBeVisible();
      expect(calls).toEqual([directory, summary, members]);
    }
    calls.length = 0;
    // No existe un comando de archivo en la aplicación de prueba.
    await actor.route(
      "**" + summary,
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          json: { ...(await response.json()), lifecycle: "ARCHIVED" },
        });
      },
      { times: 1 },
    );
    await actor.reload();
    await expect(title).toBeVisible();
    await expect(actor.getByText(/El proyecto está archivado/)).toBeVisible();
    await expect(table).toBeVisible();
    await expect(
      actor.getByRole("button", { name: /Editar acceso|Guardar acceso/ }),
    ).toHaveCount(0);
    await expect(
      actor.getByRole("link", { name: "Gestionar invitaciones" }),
    ).toHaveCount(0);

    expect(calls).toEqual([directory, summary, members]);
    calls.length = 0;
    await actor.route(
      "**" + summary,
      (route) => route.fulfill({ status: 404, body: "Not Found" }),
      { times: 1 },
    );
    await actor.reload();
    await expect(actor.getByRole("alert")).toContainText(
      "No se encontró el proyecto o no tienes acceso.",
    );
    await expect(title).toHaveCount(0);
    await expect(table).toHaveCount(0);
    expect(calls).toEqual([directory, summary]);
    await actor.getByRole("button", { name: "Reintentar" }).click();
    await expect(title).toBeVisible();
    await expect(table).toBeVisible();
    expect(calls).toEqual([directory, summary, summary, members]);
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
          /\/(members\/page|member-candidates|administration\/projects(?:\/[^/]+)?|users\/page|invitations|areas)$/.test(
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
  const institutionalReads: string[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.startsWith("/api/v1/administration/projects"))
      institutionalReads.push(r.method());
  });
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
  expect(institutionalReads).toEqual([]);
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
