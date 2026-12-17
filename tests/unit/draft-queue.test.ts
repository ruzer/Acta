import { expect, it } from "vitest";
import { DraftQueue } from "../../app/backend/src/responses/draft-queue";

it("espera fuera de la transacción, en orden y solo en el proyecto ocupado", async () => {
  const queue = new DraftQueue();
  const started: string[] = [];
  let release!: () => void;
  const blocker = new Promise<void>((resolve) => {
    release = resolve;
  });
  const first = queue.run("A", async () => {
    started.push("primero");
    await blocker;
    return 1;
  });
  const others = [2, 3].map((n) =>
    queue.run("A", async () => {
      started.push(String(n));
      return n;
    }),
  );
  await queue.run("B", async () => {
    started.push("otro proyecto");
  });
  expect(started).toEqual(["primero", "otro proyecto"]);
  release();
  await expect(Promise.all([first, ...others])).resolves.toEqual([1, 2, 3]);
  expect(started).toEqual(["primero", "otro proyecto", "2", "3"]);
});

it("un fallo solo afecta a su solicitante y deja pasar el siguiente borrador", async () => {
  const queue = new DraftQueue();
  const error = new Error("No se pudo guardar");
  const failed = queue.run("A", async () => {
    throw error;
  });
  const next = queue.run("A", async () => "guardado");
  await expect(failed).rejects.toBe(error);
  await expect(next).resolves.toBe("guardado");
});
