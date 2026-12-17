import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import type { MemberView } from "@requirements/contracts";
import { draftProject } from "./fixtures/constant-use";
import { checkedPage } from "./fixtures/page-checks";
import { command } from "./fixtures/workbench";
import { login } from "./login-helper";

const evidence =
  process.env.ACTA_DIRECTION_C_EVIDENCE_DIR ?? "test-results/design-evidence";

// Solo se simulan las lecturas grandes. El proyecto y la asignación son reales.
async function editor(page: Page, total = 501) {
  await login(page, "admin");
  const { project, questions } = await draftProject(page);
  const path = "/projects/" + project.id;
  const last = (await command<MemberView[]>(page, path + "/members")).find(
    (m) => m.role === "STAKEHOLDER",
  )!;
  const members: MemberView[] = Array.from({ length: total - 1 }, (_, i) => ({
    ...last,
    id: randomUUID(),
    userId: randomUUID(),
    username: "persona" + i,
    displayName: "Persona " + i,
    role: i === 0 ? "STAKEHOLDER" : "VIEWER",
  }));
  members.push(last);
  await page.route("**" + path + "/questionnaire", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), members: members.slice(0, 500) },
    });
  });
  await page.route("**" + path + "/questionnaire/members/page**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const q = params.get("q");
    const rows = q ? members.filter((m) => m.username === q) : members;
    const offset = params.has("cursor") ? 500 : 0;
    const hasMore = rows.length > offset + 500;
    return route.fulfill({
      json: {
        items: rows.slice(offset, offset + 500),
        total: rows.length,
        hasMore,
        nextCursor: hasMore ? "segunda" : null,
      },
    });
  });
  return { url: path + "/editor", last, question: questions[0]! };
}

test("Detalle y asignación conservan el nombre y permiten elegir al miembro 501", async ({
  page,
}) => {
  const { url, last, question } = await editor(page);
  await page.goto(url + "?mode=write&question=" + question.id);
  const facts = page.getByRole("region", { name: "Datos de la pregunta" });
  await expect(facts).toContainText(last.displayName);
  await page
    .getByRole("button", { name: "Asignar participantes", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Asignar participante",
    exact: true,
  });
  await expect(dialog.getByText("Mostrando 500 de 501")).toBeVisible();
  const more = dialog.getByRole("button", { name: "Ver más", exact: true });
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("Mostrando 501 de 501")).toBeFocused();
  const select = dialog.getByLabel("Participante", { exact: true });
  await expect(select.locator("option")).toHaveCount(3);
  await select.selectOption(last.id);
  await expect(select.locator("option:checked")).toContainText("(asignado)");
  await expect(
    dialog.getByRole("status").filter({ hasText: last.username }),
  ).toContainText("(asignado)");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await dialog.getByText("Mostrando 501 de 501").click({ trial: true });
    await checkedPage(page, evidence, "editor-members", width);
  }
  await dialog.getByLabel("Participación requerida").uncheck();
  const saved = page.waitForResponse((r) =>
    r.url().endsWith("/questions/" + question.id + "/assign"),
  );
  const refreshed = page.waitForResponse((r) =>
    r.url().endsWith("/questionnaire"),
  );
  await dialog.getByRole("button", { name: "Guardar asignación" }).click();
  await refreshed;
  await expect(
    page.getByText("Asignación guardada.", { exact: true }),
  ).toBeVisible();
  expect((await (await saved).json()).assignments).toContainEqual(
    expect.objectContaining({ projectMemberId: last.id, required: false }),
  );
});

test("Buscar en el lote conserva las selecciones y Vista previa encuentra al miembro 501", async ({
  page,
}) => {
  const { url, last } = await editor(page);
  await page.goto(url + "?mode=organize");
  await page.getByText("Seleccionar preguntas", { exact: true }).click();
  await page
    .getByRole("checkbox", { name: /Seleccionar pregunta:/ })
    .first()
    .check();
  await page
    .getByRole("button", { name: "Agregar participantes", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  const first = dialog.getByRole("checkbox", { name: /Persona 0/ });
  await first.check();
  const search = page.getByRole("searchbox", {
    name: "Buscar miembros por nombre o usuario",
  });
  await search.fill(last.username);
  await search.press("Enter");
  await expect(dialog.getByText("Mostrando 1 de 1")).toBeVisible();
  await dialog
    .getByRole("checkbox", { name: new RegExp(last.displayName) })
    .check();
  await dialog.getByRole("button", { name: "Quitar búsqueda" }).click();
  await expect(first).toBeChecked();
  await expect(
    dialog.getByRole("checkbox", { name: new RegExp(last.displayName) }),
  ).toBeChecked();
  await page.keyboard.press("Escape");
  await page.goto(url);
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await search.fill(last.username);
  await search.press("Enter");
  const simulation = page.getByLabel("Simular asignaciones de");
  await simulation.selectOption(last.id);
  await page.getByRole("button", { name: "Quitar búsqueda" }).click();
  await expect(simulation).toHaveValue(last.id);
});

test("Con 500 miembros no hay controles adicionales", async ({ page }) => {
  const { url, last } = await editor(page, 500);
  await page.goto(url);
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await page.getByLabel("Simular asignaciones de").selectOption(last.id);
  await expect(
    page.getByRole("searchbox", {
      name: "Buscar miembros por nombre o usuario",
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Ver más", exact: true }),
  ).toHaveCount(0);
});

test("Un error al buscar nombres permite reintentar sin dar por perdida la asignación", async ({
  page,
}) => {
  const { url, last, question } = await editor(page);
  await page.route(
    "**/questionnaire/members/page**",
    (route) => route.abort(),
    { times: 1 },
  );
  await page.goto(url + "?mode=write&question=" + question.id);
  const facts = page.getByRole("region", { name: "Datos de la pregunta" });
  await expect(
    facts.getByText("No se pudieron cargar los nombres.", { exact: false }),
  ).toBeVisible();
  await expect(facts).not.toContainText("Participante no disponible");
  await facts.getByRole("button", { name: "Reintentar" }).click();
  await expect(facts).toContainText(last.displayName);
});

test("Organizar: la excepción individual se refleja al responder y en Participación", async ({
  page,
  browser,
}) => {
  await login(page, "admin");
  await page.setViewportSize({ width: 1440, height: 900 });
  const { project, questions } = await draftProject(page);
  const q = questions[0]!;
  const base = "/projects/" + project.id;
  await page.goto(base + "/editor?mode=organize");
  const opener = page.getByRole("button", { name: q.question, exact: true });
  await opener.focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("button", { name: "Asignar participantes", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Asignar participante",
    exact: true,
  });
  await dialog
    .getByLabel("Participante", { exact: true })
    .selectOption(q.assignments[0]!.projectMemberId);
  const required = dialog.getByLabel("Participación requerida");
  await expect(required).toBeChecked();
  await required.focus();
  await page.keyboard.press("Space");
  await expect(required).toBeFocused();
  await expect(dialog.getByRole("status")).toContainText(
    "Difiere del valor inicial",
  );
  await checkedPage(page, evidence, "assignment-exception", 1440);
  await page.keyboard.press("Tab");
  await expect(
    dialog.getByRole("button", { name: "Guardar asignación" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(opener).toBeFocused();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  try {
    const person = await context.newPage();
    await login(person, "stakeholder");
    await person.goto(base + "/respond/" + q.id);
    await expect(
      person.getByText(/Esta pregunta es opcional para ti/),
    ).toBeVisible();
    await checkedPage(person, evidence, "personal-optional", 390);
    await person
      .getByLabel("Comentario adicional (opcional)")
      .fill("No se cuenta con esa información.");
    const sent = person.waitForResponse((r) =>
      r.url().endsWith("/questions/" + q.id + "/response/submit"),
    );
    await person
      .getByRole("button", { name: "Enviar respuesta", exact: true })
      .click();
    expect((await sent).ok()).toBe(true);
  } finally {
    await context.close();
  }
  await page.goto(base + "/participation");
  const table = page.getByRole("table", { name: "Participación por persona" });
  await expect(table).toContainText("Obligatorias pendientes: 1");
  await expect(table).toContainText("Enviadas 1 de 2");
});
