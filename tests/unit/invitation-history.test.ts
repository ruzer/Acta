import { expect, it } from "vitest";
import { invitationView } from "@requirements/contracts";

it("acepta fichas anteriores y limita el historial a 500 preguntas identificadas", () => {
  const id = crypto.randomUUID();
  const row = {
    id,
    label: "Consulta",
    identity: {},
    nonNominal: true,
    questionIds: [],
    areaId: id,
    allowEvidence: false,
    createdAt: new Date().toISOString(),
    expiresAt: new Date().toISOString(),
    revokedAt: null,
    firstOpenedAt: null,
    lockVersion: 0,
    submitted: 0,
    total: 0,
    status: "PENDING",
  };
  const parse = (retiredQuestionIds?: unknown) =>
    invitationView.safeParse(
      retiredQuestionIds === undefined ? row : { ...row, retiredQuestionIds },
    ).success;
  expect(parse()).toBe(true);
  expect(parse([])).toBe(true);
  expect(parse(Array.from({ length: 500 }, () => crypto.randomUUID()))).toBe(
    true,
  );
  expect(parse(["sin identificador"])).toBe(false);
  expect(parse(Array(501).fill(id))).toBe(false);
});
