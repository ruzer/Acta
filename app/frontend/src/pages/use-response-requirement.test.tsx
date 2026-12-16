import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ResponseContextView } from "@requirements/contracts";
import { ApiFailure } from "../api";
import { useResponseRequirement } from "./use-response-requirement";

afterEach(cleanup);

function context(required: boolean) {
  return { requirement: { required } } as ResponseContextView;
}

it("una lectura lenta del guardado no reemplaza la regla obtenida al rechazar el envío", async () => {
  let finish!: (value: ResponseContextView) => void;
  const slow = new Promise<ResponseContextView>((resolve) => {
    finish = resolve;
  });
  const read = vi
    .fn()
    .mockReturnValueOnce(slow)
    .mockResolvedValueOnce(context(true));
  const { result } = renderHook(() => useResponseRequirement(read, false));
  expect(result.current.hint).toContain("opcional para ti");
  let first!: Promise<void>;
  act(() => {
    first = result.current.refresh();
  });
  expect(result.current.hint).toContain("Consultando");
  const failure = new ApiFailure(422, "Completa la respuesta.", {
    answer: "Falta una fila.",
  });
  act(() => {
    expect(() => result.current.onSubmitError(failure)).toThrow(failure);
  });
  await waitFor(() => expect(result.current.hint).toContain("Debes responder"));
  await act(async () => {
    finish(context(false));
    await first;
  });
  expect(result.current.hint).toContain("Debes responder");
  expect(read).toHaveBeenCalledTimes(2);
});

it("si falla la lectura no supone una obligación y permite recuperar la indicación", async () => {
  const read = vi
    .fn()
    .mockRejectedValueOnce(new Error("Sin conexión"))
    .mockResolvedValueOnce(context(false));
  const { result } = renderHook(() => useResponseRequirement(read, true));
  await act(() => result.current.refresh());
  expect(result.current.hint).toContain("No se pudo comprobar");
  const conflict = new ApiFailure(409, "El borrador cambió.");
  expect(() => result.current.onSubmitError(conflict)).toThrow(conflict);
  expect(read).toHaveBeenCalledTimes(1);
  await act(() => result.current.refresh());
  expect(result.current.hint).toContain("opcional para ti");
});
