import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import type { InvitationView } from "@requirements/contracts";
import { command, prepare, type Fixture } from "./fixtures/workbench";
import { checkedPage } from "./fixtures/page-checks";
import { login } from "./login-helper";

const captures =
  process.env.ACTA_DIRECTION_C_EVIDENCE_DIR ?? "test-results/design-evidence";
let fixture: Fixture;
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180000);
  fixture = await prepare(browser, 501, "Servicios de ejemplo");
});
test.beforeEach(async ({ page }) => {
  await login(page, "analyst");
});

function ids(start: number, end: number) {
  return fixture.questions.slice(start, end).map((q) => q.id);
}
async function invite(
  page: Page,
  n: number,
  label: string,
  expiresAt?: string,
) {
  return command<{ invitation: InvitationView; url: string }>(
    page,
    `/projects/${fixture.project.id}/invitations`,
    {
      requestId: randomUUID(),
      label,
      identity: { name: "Persona de prueba" },
      questionIds: ids(0, n),
      areaId: fixture.area.id,
      expiresAt,
    },
  );
}
async function change(
  page: Page,
  row: InvitationView,
  addQuestionIds: string[],
  removeQuestionIds: string[],
) {
  const path = `/projects/${fixture.project.id}/invitations/${row.id}/questions`;
  const body = {
    expectedVersion: row.lockVersion,
    addQuestionIds,
    removeQuestionIds,
  };
  const { previewHash } = await command<{ previewHash: string }>(
    page,
    path + "/preview",
    body,
  );
  await command(page, path + "/confirm", {
    ...body,
    previewHash,
    requestId: randomUUID(),
  });
}
async function open(page: Page, label: string) {
  await page.goto(`/projects/${fixture.project.id}/invitations`);
  const card = page
    .getByRole("listitem")
    .filter({ has: page.getByText(label, { exact: true }) });
  const trigger = card.getByRole("button", { name: "Administrar preguntas" });
  await trigger.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Administrar preguntas" });
  await expect(
    dialog.getByRole("heading", { name: /Elegir preguntas/ }),
  ).toBeFocused();
  await expect(dialog.getByRole("searchbox")).toBeVisible();
  const preview = dialog.getByRole("button", { name: "Vista previa" });
  const confirm = dialog.getByRole("button", { name: "Confirmar cambios" });
  return { dialog, card, trigger, preview, confirm };
}

test("el mismo enlace pasa de 30 a 60, conserva un envío y permite retirar y reactivar", async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);
  const label = "Entrega de materiales";
  const link = await invite(page, 30, label);
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await guest.goto(link.url);
  await guest
    .getByRole("button", { name: "Responder", exact: true })
    .first()
    .click();
  await guest
    .getByLabel("Tu respuesta", { exact: true })
    .fill("Un ejemplo de entrega");
  await guest
    .getByRole("button", { name: "Guardar borrador", exact: true })
    .click();
  await expect(guest.getByRole("status")).toContainText("Borrador guardado");
  await guest
    .getByRole("button", { name: "Enviar respuesta", exact: true })
    .click();
  await guest
    .getByRole("button", { name: "Confirmar envío", exact: true })
    .click();
  await expect(
    guest.getByRole("region", { name: "Respuesta enviada" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  const { dialog, trigger, preview, confirm, card } = await open(page, label);
  await dialog.getByRole("button", { name: "Cancelar" }).press("Enter");
  await expect(trigger).toBeFocused();
  await trigger.press("Enter");
  const search = dialog.getByRole("searchbox");
  const current = dialog.getByRole("group", {
    name: "Preguntas actuales",
    exact: true,
  });
  await expect(
    dialog.getByText(/Lugares para preguntas nuevas: 470/),
  ).toBeVisible();
  await checkedPage(page, captures, "alcance", 1440);
  const fresh = dialog.getByRole("group", {
    name: "Preguntas nuevas",
    exact: true,
  });
  for (let n = 0; n < 30; n++) {
    if (n === 25)
      await fresh
        .getByRole("button", { name: /Página siguiente/ })
        .press("Enter");
    await fresh
      .getByRole("checkbox")
      .nth(n % 25)
      .press("Space");
  }
  await preview.press("Enter");
  await expect(
    dialog.getByRole("heading", { name: /Vista previa/ }),
  ).toBeFocused();
  await expect(dialog.getByText("Agregadas (30)")).toBeVisible();
  await expect(
    dialog.getByText(/Antes, 30 preguntas. Después, 60/),
  ).toBeVisible();
  await confirm.press("Enter");
  await expect(trigger).toBeFocused();
  await expect(card.getByText(/1 de 60 preguntas con envío/)).toBeVisible();
  await guest.goto("about:blank");
  await guest.goto(link.url);
  await expect(guest.getByRole("status")).toHaveText(
    "1 de 60 preguntas con respuesta enviada",
  );
  await expect(
    guest.getByRole("button", { name: "Responder", exact: true }),
  ).toHaveCount(59);
  for (const q of fixture.questions.slice(30, 60))
    await expect(
      guest
        .getByRole("listitem")
        .filter({ has: guest.getByText(q.title, { exact: true }) })
        .getByRole("button", { name: "Responder", exact: true }),
    ).toBeVisible();
  await guest.getByRole("button", { name: "Consultar respuesta" }).click();
  await expect(
    guest.getByText("Un ejemplo de entrega", { exact: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await trigger.press("Enter");
  await search.fill("NEXT-WB-00");
  await current.getByRole("checkbox").uncheck();
  await preview.press("Enter");
  await expect(dialog.getByText("Retiradas (1)")).toBeVisible();
  await expect(dialog.getByText(/Tiene una respuesta enviada/)).toBeVisible();
  await checkedPage(page, captures, "retiro", 390);
  await confirm.press("Enter");
  await expect(card.getByText(/0 de 59/)).toBeVisible();
  await trigger.click();
  await dialog
    .getByRole("group", { name: "Historial", exact: true })
    .getByRole("checkbox")
    .check();
  await preview.click();
  await expect(dialog.getByText("Reactivadas (1)")).toBeVisible();
  await confirm.click();
  await expect(card.getByText(/1 de 60/)).toBeVisible();
  await guest.close();
});

test("499 a 500 y 400 activas con 100 retiradas dejan reactivar, sin admitir nuevas", async ({
  page,
}) => {
  test.setTimeout(90000);
  const label = "Consulta de horarios";
  const { invitation } = await invite(page, 499, label);
  const { dialog, trigger, preview, confirm, card } = await open(page, label);
  const newGroup = dialog.getByRole("group", {
    name: "Preguntas nuevas",
    exact: true,
  });
  await expect(
    dialog.getByText(/Lugares para preguntas nuevas: 1 de/),
  ).toBeVisible();
  await newGroup.getByRole("checkbox").first().check();
  await expect(newGroup.getByRole("checkbox").last()).toBeDisabled();
  await preview.click();
  await confirm.click();
  await expect(card.getByText("500 incluidas")).toBeVisible();
  await change(
    page,
    { ...invitation, lockVersion: invitation.lockVersion + 1 },
    [],
    ids(0, 100),
  );
  await page.reload();
  await expect(card.getByText("400 incluidas")).toBeVisible();
  await trigger.click();
  await expect(
    dialog.getByText(/Lugares para preguntas nuevas: 0 de/),
  ).toBeVisible();
  await expect(newGroup.getByRole("checkbox")).toBeDisabled();
  await dialog
    .getByRole("group", { name: "Historial", exact: true })
    .getByRole("checkbox")
    .first()
    .check();
  await preview.click();
  await confirm.click();
  await expect(card.getByText("401 incluidas")).toBeVisible();
});

test("una vista previa obsoleta conserva la selección al revisar sin deshacer cambios ajenos", async ({
  page,
}) => {
  const label = "Revisión compartida";
  const { invitation } = await invite(page, 2, label);
  const { dialog, preview, confirm, card } = await open(page, label);
  const current = dialog.getByRole("group", {
    name: "Preguntas actuales",
    exact: true,
  });
  await current.getByRole("checkbox").first().uncheck();
  await preview.click();
  await expect(confirm).toBeVisible();
  await change(page, invitation, ids(3, 4), []);
  await confirm.click();
  await dialog.getByRole("button", { name: "Recargar y revisar" }).click();
  await expect(current.getByRole("checkbox")).toHaveCount(3);
  await expect(current.getByRole("checkbox").first()).not.toBeChecked();
  await preview.click();
  await expect(
    dialog.getByText(/Antes, 3 preguntas. Después, 2/),
  ).toBeVisible();
  await confirm.click();
  await expect(card.getByText("2 incluidas")).toBeVisible();
});

test("sin preguntas no hay porcentaje y modificar un enlace vencido no lo renueva", async ({
  page,
  browser,
}) => {
  const label = "Sin asignaciones";
  const { url } = await invite(page, 1, label);
  const { dialog, preview, confirm, card } = await open(page, label);
  await dialog
    .getByRole("group", { name: "Preguntas actuales", exact: true })
    .getByRole("checkbox")
    .uncheck();
  await preview.click();
  await confirm.click();
  await expect(card.getByText("0 incluidas")).toBeVisible();
  const guest = await browser.newPage();
  await guest.goto(url);
  await expect(
    guest.getByRole("heading", {
      name: "Por ahora no tienes preguntas asignadas",
    }),
  ).toBeVisible();
  await expect(guest.locator("main")).not.toContainText("%");
  await guest.close();
  const expired = await invite(
    page,
    1,
    "Enlace vencido",
    new Date(Date.now() + 5000).toISOString(),
  );
  const revoked = await invite(page, 1, "Enlace revocado");
  const path = `/projects/${fixture.project.id}/invitations`;
  await command(page, path + "/" + revoked.invitation.id + "/revoke", {
    expectedVersion: 0,
  });
  await expect
    .poll(
      async () =>
        (await command<{ items: InvitationView[] }>(page, path)).items.find(
          (r) => r.id === expired.invitation.id,
        )?.status,
      { timeout: 15000 },
    )
    .toBe("EXPIRED");
  const expiredCard = await open(page, "Enlace vencido");
  await expect(dialog.getByText(/renuévalo por separado/)).toBeVisible();
  await dialog
    .getByRole("group", { name: "Preguntas actuales", exact: true })
    .getByRole("checkbox")
    .uncheck();
  await preview.click();
  await confirm.click();
  await expect(expiredCard.card.getByText("0 incluidas")).toBeVisible();
  await expect(expiredCard.card.getByText("Expirado").first()).toBeVisible();
  const revokedCard = page
    .getByRole("listitem")
    .filter({ has: page.getByText("Enlace revocado", { exact: true }) });
  await expect(revokedCard.getByText("Revocado").first()).toBeVisible();
  await expect(
    revokedCard.getByRole("button", { name: "Administrar preguntas" }),
  ).toHaveCount(0);
});
