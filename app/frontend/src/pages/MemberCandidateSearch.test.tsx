import { afterEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { MemberCandidateSearch } from "./MemberCandidateSearch";
import * as transport from "../api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const person = {
  id: "a",
  username: "ana",
  displayName: "Ana",
  alreadyMember: false,
};
const page = { items: [person], hasMore: false, nextCursor: null };
function setup() {
  const api = vi.spyOn(transport, "api");
  const user = userEvent.setup();
  const choose = vi.fn();
  render(
    <MemberCandidateSearch projectId="uno" busy={false} onChoose={choose} />,
  );
  const input = screen.getByRole("searchbox");
  return { api, user, input, choose };
}
it("busca solo al enviarlo, valida el modo exacto y no muestra una respuesta anterior", async () => {
  const { api, user, input } = setup();
  let finish!: (data: typeof page) => void;
  const delayed = new Promise<typeof page>((resolve) => {
    finish = resolve;
  });
  api
    .mockReturnValueOnce(delayed)
    .mockResolvedValueOnce({ ...page, items: [] });
  await user.type(input, "an{Enter}");
  expect(input).toHaveAttribute("aria-invalid", "true");
  await user.type(input, "a");
  expect(api).not.toHaveBeenCalled();
  await user.keyboard("{Enter}");
  expect(
    screen.getByRole("status", { name: "Resultados de cuentas" }),
  ).toHaveTextContent("Buscando cuentas");
  await user.clear(input);
  await user.type(input, "nombre completo");
  await user.click(screen.getByLabelText("Usuario exacto"));
  await user.click(screen.getByText("Buscar"));
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(api).toHaveBeenCalledTimes(1);
  await user.clear(input);
  await user.type(input, "otro{Enter}");
  expect(api).toHaveBeenLastCalledWith(
    "memberCandidates",
    { projectId: "uno" },
    expect.objectContaining({ q: "otro", match: "username-exact" }),
  );
  await act(async () => {
    finish(page);
    await delayed;
  });
  expect(
    screen.getByRole("status", { name: "Resultados de cuentas" }),
  ).toHaveTextContent("No encontramos cuentas");
  expect(screen.queryByText(/Elegir Ana/)).toBeNull();
});

it("conserva el foco, descarta duplicados entre páginas y permite elegir con teclado", async () => {
  const { api, user, input, choose } = setup();
  api
    .mockResolvedValueOnce({ ...page, hasMore: true, nextCursor: "dos" })
    .mockResolvedValueOnce({
      ...page,
      items: [
        person,
        { ...person, id: "b", username: "ana2", alreadyMember: true },
      ],
    });
  await user.type(input, "ana{Enter}");
  expect(
    screen.getByRole("status", { name: "Resultados de cuentas" }),
  ).toHaveTextContent("Hay más resultados");
  const more = screen.getByText("Ver más");
  more.focus();
  await user.keyboard("{Enter}");
  expect(
    screen.getByRole("status", { name: "Resultados de cuentas" }),
  ).toHaveFocus();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(screen.getByText("Ya está en el proyecto")).toBeVisible();
  await user.tab();
  await user.keyboard("{Enter}");
  expect(choose).toHaveBeenCalledWith(person);
});
it.each([
  [403, "No tienes permiso"],
  [404, "No se encontró el proyecto"],
  [429, "Espera un minuto"],
  [0, "No se pudo cargar"],
  [500, "No se pudo cargar"],
] as const)(
  "distingue el error %i de una búsqueda vacía",
  async (code, text) => {
    const { api, user, input } = setup();
    api
      .mockRejectedValueOnce(new transport.ApiFailure(code, "error"))
      .mockResolvedValueOnce(page);
    await user.type(input, "ana{Enter}");
    expect(
      screen.getByRole("status", { name: "Resultados de cuentas" }),
    ).toHaveTextContent(text);
    if (code === 403 || code === 404)
      expect(screen.queryByText("Reintentar")).toBeNull();
    else {
      await user.click(screen.getByText("Reintentar"));
      expect(screen.getByText(/Elegir Ana/)).toBeVisible();
    }
  },
);
