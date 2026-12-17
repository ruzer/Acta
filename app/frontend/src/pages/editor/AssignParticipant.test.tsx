import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { questionnaireView } from "@requirements/contracts";
import fixture from "../../../../../tests/fixtures/analyst-visual.json";
import { AssignParticipant } from "./AssignParticipant";

const data = questionnaireView.parse(fixture.questionnaire);
const members = data.members.filter(
  (m) => m.active && m.role === "STAKEHOLDER",
);
const first = members[0]!.id,
  second = members[1]!.id;
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function mount(
  required: boolean,
  previous?: { active: boolean; required: boolean },
) {
  const question = {
    ...data.questions[0]!,
    required,
    assignments: previous
      ? [{ ...previous, id: crypto.randomUUID(), projectMemberId: second }]
      : [],
  };
  const fetch = vi.fn(async () => Response.json(question));
  vi.stubGlobal("fetch", fetch);
  render(
    <AssignParticipant
      projectId="demo"
      question={question}
      members={members}
      onDone={vi.fn()}
    />,
  );
  const user = userEvent.setup();
  return {
    user,
    fetch,
    select: screen.getByLabelText("Participante"),
    checkbox: screen.getByLabelText("Participación requerida"),
    save: screen.getByRole("button", { name: "Guardar asignación" }),
  };
}
it.each([true, false])(
  "al asignar por primera vez copia el valor %s y permite una excepción",
  async (required) => {
    const { user, fetch, select, checkbox, save } = mount(required);
    await user.selectOptions(select, first);
    expect(checkbox).toHaveProperty("checked", required);
    await user.click(checkbox);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Difiere del valor inicial",
    );
    await user.click(save);
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/assign$/),
      expect.objectContaining({
        body: expect.stringContaining('"required":' + !required),
      }),
    );
  },
);
it.each([true, false])(
  "conserva el valor anterior al seleccionar una asignación con activa=%s",
  async (active) => {
    const { user, fetch, select, checkbox, save } = mount(true, {
      active,
      required: false,
    });
    await user.selectOptions(select, second);
    expect(checkbox).not.toBeChecked();
    expect(screen.getByLabelText("Asignación activa")).toBeChecked();
    expect(screen.getByRole("status")).toHaveTextContent(
      active ? "Asignación actual" : "Se reactivará",
    );
    await user.click(checkbox);
    expect(screen.getByRole("status")).toHaveTextContent("puede afectar");
    await user.click(screen.getByLabelText("Asignación activa"));
    await user.selectOptions(select, first);
    expect(checkbox).toBeChecked();
    expect(screen.getByLabelText("Asignación activa")).toBeChecked();
    await user.selectOptions(select, second);
    expect(checkbox).not.toBeChecked();
    await user.click(save);
    expect(fetch).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({
        body: expect.stringContaining('"required":false'),
      }),
    );
  },
);
