import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  invitationCreateInput,
  questionnaireView,
} from "@requirements/contracts";
import fixture from "../../../../tests/fixtures/analyst-visual.json";
import * as apiModule from "../api";
import { CreateInvitation, Invitations } from "./Invitations";
const questionnaire = questionnaireView.parse(fixture.questionnaire);
const policy = {
  allowNonNominal: false,
  expectedVersion: 0,
  identityRequirement: "NONE",
  defaultDays: 7,
  maxDays: 30,
};
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    },
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function mount({
  selectable = false,
  questions = questionnaire.questions,
  nonNominal = false,
} = {}) {
  const request = vi
    .spyOn(apiModule, "api")
    .mockImplementation(
      async (key) =>
        (key === "invitationPolicy"
          ? { ...policy, allowNonNominal: nonNominal }
          : { url: "https://example.test/invited" }) as never,
    );
  const close = vi.fn();
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <CreateInvitation
        projectId={fixture.projectId}
        questions={questions}
        areas={questionnaire.areas}
        selectable={selectable}
        onClose={close}
      />
    </QueryClientProvider>,
  );
  return { request, user: userEvent.setup(), close };
}
async function recipient(user: ReturnType<typeof userEvent.setup>) {
  await user.type(
    await screen.findByLabelText("Referencia de la invitación"),
    "Consulta ficticia",
  );
  await user.type(
    screen.getByLabelText("Nombre de la persona"),
    "Persona de ejemplo",
  );
  // The area is required and lives with the recipient, in view of the first step.
  await user.selectOptions(
    screen.getByLabelText("Área de la aportación"),
    questionnaire.areas[0]!.id,
  );
  await user.click(screen.getByRole("button", { name: "Continuar" }));
}
async function toSummary(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
}
it("el área de la aportación se pide en el primer paso, bloquea el avance si falta y no reaparece entre las preguntas", async () => {
  const { user } = mount();
  expect(await screen.findByLabelText("Área de la aportación")).toBeRequired();
  await user.type(
    screen.getByLabelText("Referencia de la invitación"),
    "Consulta ficticia",
  );
  await user.type(
    screen.getByLabelText("Nombre de la persona"),
    "Persona de ejemplo",
  );
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(
    screen.queryByRole("heading", { name: "Preguntas" }),
  ).not.toBeInTheDocument();
  await user.selectOptions(
    screen.getByLabelText("Área de la aportación"),
    questionnaire.areas[0]!.id,
  );
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(screen.getByRole("heading", { name: "Preguntas" })).toHaveFocus();
  expect(
    screen.queryByLabelText("Área de la aportación"),
  ).not.toBeInTheDocument();
});
it("crea solo después de revisar el resumen, con el mismo contrato y alcance contextual", async () => {
  const { request, user } = mount();
  await recipient(user);
  expect(screen.getByRole("heading", { name: "Preguntas" })).toHaveFocus();
  await toSummary(user);
  expect(screen.getByRole("heading", { name: "Resumen" })).toHaveFocus();
  expect(screen.getByText("4 preguntas publicadas")).toBeVisible();
  expect(screen.getByText("7 días desde crear el enlace")).toBeVisible();
  expect(
    request.mock.calls.filter((c) => c[0] === "createInvitation"),
  ).toHaveLength(0);
  await user.click(
    screen.getByRole("button", { name: "Crear enlace privado" }),
  );
  await screen.findByRole("dialog", { name: "Enlace privado de respuesta" });
  const calls = request.mock.calls.filter((c) => c[0] === "createInvitation");
  expect(calls).toHaveLength(1);
  expect(invitationCreateInput.parse(calls[0]![2])).toMatchObject({
    questionIds: questionnaire.questions.map((q) => q.id),
    identity: { name: "Persona de ejemplo" },
    areaId: questionnaire.areas[0]!.id,
    nonNominal: false,
    allowEvidence: false,
  });
  expect(calls[0]![2]).not.toHaveProperty("expiresAt");
});
it("volver conserva destinatario, alcance y campos de vigencia sin crear", async () => {
  const { user, request } = mount();
  await recipient(user);
  await toSummary(user);
  await user.click(screen.getByRole("button", { name: "Atrás" }));
  await user.click(
    screen.getByLabelText("Permitir adjuntar y descargar evidencia propia"),
  );
  await user.click(screen.getByRole("button", { name: "Atrás" }));
  await user.click(screen.getByRole("button", { name: "Atrás" }));
  expect(screen.getByLabelText("Nombre de la persona")).toHaveValue(
    "Persona de ejemplo",
  );
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  expect(
    screen.getByLabelText("Permitir adjuntar y descargar evidencia propia"),
  ).toBeChecked();
  expect(
    request.mock.calls.filter((c) => c[0] === "createInvitation"),
  ).toHaveLength(0);
});
it("desde el gestor filtra solo publicadas y comunica las seleccionadas fuera del filtro", async () => {
  const { user, request } = mount({
    selectable: true,
    questions: questionnaire.questions.map((q, i) => ({
      ...q,
      publication: i === 3 ? "DRAFT" : "PUBLISHED",
    })),
  });
  await recipient(user);
  expect(
    screen
      .getByRole("group", { name: "Preguntas disponibles" })
      .querySelectorAll("input"),
  ).toHaveLength(3);
  await user.type(screen.getByRole("searchbox"), "VIS-0");
  await user.click(
    screen.getByRole("button", { name: "Seleccionar 1 resultado" }),
  );
  await user.clear(screen.getByRole("searchbox"));
  await user.type(screen.getByRole("searchbox"), "VIS-1");
  expect(screen.getByText(/1 seleccionadas fuera del filtro/)).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Seleccionar 1 resultado" }),
  );
  await toSummary(user);
  expect(screen.getByText("2 preguntas publicadas")).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Crear enlace privado" }),
  );
  await waitFor(() =>
    expect(
      request.mock.calls.filter((c) => c[0] === "createInvitation"),
    ).toHaveLength(1),
  );
  expect(
    request.mock.calls.find((c) => c[0] === "createInvitation")![2],
  ).toMatchObject({
    questionIds: questionnaire.questions.slice(0, 2).map((q) => q.id),
  });
});
it("una condición no agrega silenciosamente la principal ni permite avanzar sin ella", async () => {
  const dependent = {
    ...questionnaire.questions[1]!,
    condition: {
      parentQuestionId: questionnaire.questions[0]!.id,
      operator: "EQUALS" as const,
      value: true,
    },
  };
  const { user, request } = mount({ questions: [dependent] });
  await recipient(user);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Faltan preguntas de las que depende una condición",
  );
  expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  const next = screen.getByRole("button", { name: "Continuar" });
  await user.click(next);
  next.focus();
  await user.keyboard("{Enter} ");
  expect(screen.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  expect(
    request.mock.calls.filter((c) => c[0] === "createInvitation"),
  ).toHaveLength(0);
});
it("los borradores seleccionados no se publican ni permiten crear una invitación", async () => {
  const { user, request } = mount({
    questions: [{ ...questionnaire.questions[0]!, publication: "DRAFT" }],
  });
  await recipient(user);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Esta acción no publica borradores",
  );
  expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  const next = screen.getByRole("button", { name: "Continuar" });
  await user.click(next);
  next.focus();
  await user.keyboard("{Enter} ");
  expect(screen.getByRole("heading", { name: "Preguntas" })).toBeVisible();
  expect(
    request.mock.calls.filter((c) => c[0] !== "invitationPolicy"),
  ).toHaveLength(0);
});
it("no nominal respeta la política y envía identidad vacía aunque hubiera datos previos", async () => {
  const { user, request } = mount({ nonNominal: true });
  await user.type(
    await screen.findByLabelText("Referencia de la invitación"),
    "Consulta sin nombre",
  );
  await user.type(
    screen.getByLabelText("Nombre de la persona"),
    "Nombre ficticio descartado",
  );
  await user.click(
    screen.getByLabelText("Invitación no nominal (sin datos personales)"),
  );
  expect(
    screen.queryByLabelText("Nombre de la persona"),
  ).not.toBeInTheDocument();
  await user.selectOptions(
    screen.getByLabelText("Área de la aportación"),
    questionnaire.areas[0]!.id,
  );
  await user.click(screen.getByRole("button", { name: "Continuar" }));
  await toSummary(user);
  await user.click(
    screen.getByRole("button", { name: "Crear enlace privado" }),
  );
  await waitFor(() =>
    expect(
      request.mock.calls.filter((c) => c[0] === "createInvitation"),
    ).toHaveLength(1),
  );
  expect(
    request.mock.calls.find((c) => c[0] === "createInvitation")![2],
  ).toMatchObject({ identity: {}, nonNominal: true });
});
it("el rechazo del backend mantiene el resumen y enfoca el error sin anunciar éxito", async () => {
  const { user, request } = mount();
  await recipient(user);
  await toSummary(user);
  request.mockImplementation(async (key) => {
    if (key === "createInvitation")
      throw new apiModule.ApiFailure(
        409,
        "Cambió una pregunta. Revisa el alcance.",
      );
    return policy as never;
  });
  await user.click(
    screen.getByRole("button", { name: "Crear enlace privado" }),
  );
  const error = await screen.findByRole("alert");
  expect(error).toHaveTextContent("Cambió una pregunta");
  await waitFor(() => expect(error.parentElement).toHaveFocus());
  expect(screen.getByRole("heading", { name: "Resumen" })).toBeVisible();
  expect(
    within(screen.getByRole("dialog")).queryByLabelText("Enlace privado"),
  ).not.toBeInTheDocument();
});

function mountList(
  search = "",
  role = "ANALYST",
  identityRequirement = "NONE",
  items: unknown[] = [],
) {
  vi.spyOn(apiModule, "api").mockImplementation((async (key: string) =>
    key === "invitations"
      ? { items, page: 1, total: items.length }
      : key === "projects"
        ? [
            {
              id: fixture.projectId,
              externalId: "EXP-001",
              name: "Proyecto",
              description: "",
              lifecycle: "ACTIVE",
              role,
              lockVersion: 1,
              questionCount: 0,
            },
          ]
        : key === "questionnaire"
          ? questionnaire
          : { ...policy, identityRequirement }) as never);
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter
        initialEntries={[`/projects/${fixture.projectId}/invitations${search}`]}
      >
        <Routes>
          <Route
            path="/projects/:projectId/invitations"
            element={<Invitations />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
it("sin invitaciones dice que aún no hay ninguna y para qué sirven, no que falten en «esta página»", async () => {
  mountList();
  expect(
    await screen.findByText(
      "Todavía no hay invitaciones. Crea una para que una persona externa responda sin cuenta.",
    ),
  ).toBeVisible();
  expect(screen.queryByText(/en esta página/)).not.toBeInTheDocument();
});
it("el filtro de vencimiento sin resultados dice que ninguna vence pronto", async () => {
  mountList("?expiresWithin=7");
  expect(
    await screen.findByText("Ninguna invitación vence en los próximos 7 días."),
  ).toBeVisible();
});

it.each([
  ["NONE", "no pide datos personales obligatorios"],
  ["NAME", "pide el nombre de la persona"],
  ["EMAIL", "pide el correo de la persona"],
  ["BOTH", "pide el nombre y el correo de la persona"],
])(
  "los ajustes de %s quedan después de la lista y explican qué datos se piden",
  async (identity, text) => {
    mountList("", "ADMIN", identity);
    const empty = await screen.findByText(/Todavía no hay invitaciones/);
    const toggle = screen.getByText("Ajustes de invitaciones");
    expect(toggle.closest("details")).not.toHaveAttribute("open");
    expect(
      empty.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Crear invitación" }),
    ).toBeVisible();
    await userEvent.click(toggle);
    expect(
      screen.getByText(`Para crear una invitación, esta instalación ${text}.`),
    ).toBeVisible();
  },
);

const existing = {
  id: crypto.randomUUID(),
  label: "Consulta de prueba",
  identity: { name: "Persona de ejemplo" },
  questionIds: [questionnaire.questions[0]!.id],
  status: "PENDING",
  total: 1,
  submitted: 0,
  expiresAt: new Date(Date.now() + 86400000).toISOString(),
  lockVersion: 0,
};
it.each([
  ["ADMIN", false, false],
  ["ADMIN", true, true],
  ["ANALYST", true, true],
  ["VIEWER", true, false],
  ["STAKEHOLDER", true, false],
] as const)(
  "gestión limitada al servidor compatible y al rol %s (historial %s)",
  async (role, history, enabled) => {
    mountList("", role, "NONE", [
      history ? { ...existing, retiredQuestionIds: [] } : existing,
    ]);
    await screen.findByText(existing.label);
    const button = screen.queryByRole("button", {
      name: "Administrar preguntas",
    });
    expect(Boolean(button)).toBe(enabled);
  },
);
it("al reintentar tras perder la respuesta se confirma el mismo cambio con el mismo identificador", async () => {
  const user = userEvent.setup();
  mountList("", "ANALYST", "NONE", [{ ...existing, retiredQuestionIds: [] }]);
  const open = await screen.findByRole("button", {
    name: "Administrar preguntas",
  });
  const request = vi.mocked(apiModule.api);
  const original = request.getMockImplementation()!;
  const counts = { activeBefore: 1, activeAfter: 0, historicalAfter: 1 };
  const attempts: unknown[] = [];
  request.mockImplementation((async (key, params, input) => {
    if (key === "previewInvitationQuestions")
      return {
        counts,
        previewHash: "a".repeat(64),
        added: [],
        reactivated: [],
        unchanged: [],
        removed: [
          {
            questionId: existing.questionIds[0],
            hasDraft: true,
            hasSubmission: true,
          },
        ],
      };
    if (key === "confirmInvitationQuestions") {
      attempts.push(input);
      if (attempts.length === 1) throw new Error("Se perdió la conexión");
      return { counts };
    }
    return original(key, params, input);
  }) as typeof apiModule.api);
  await user.click(open);
  const group = await screen.findByRole("group", {
    name: "Preguntas actuales",
  });
  await user.click(within(group).getByRole("checkbox"));
  await user.click(screen.getByRole("button", { name: "Vista previa" }));
  const confirm = await screen.findByRole("button", {
    name: "Confirmar cambios",
  });
  expect(screen.getByText(/Tiene un borrador/)).toBeVisible();
  expect(screen.getByText(/Tiene una respuesta enviada/)).toBeVisible();
  await user.click(confirm);
  await screen.findByText("Se perdió la conexión");
  await user.click(confirm);
  await screen.findByText(/Preguntas actualizadas/);
  expect(attempts).toHaveLength(2);
  expect(attempts[0]).toMatchObject({ requestId: expect.any(String) });
  expect(attempts[1]).toEqual(attempts[0]);
});
