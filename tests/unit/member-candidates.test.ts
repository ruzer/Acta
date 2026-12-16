import { it, expect } from "vitest";
import {
  contracts,
  memberCandidatesQuery,
  memberCandidatesPage,
} from "@requirements/contracts";
it("candidatos: límites, búsqueda recortada y contrato mínimo estricto", () => {
  expect(contracts.memberCandidates.path).toBe(
    "/projects/:projectId/member-candidates",
  );
  expect(memberCandidatesQuery.parse({ q: "  Ana   " })).toEqual({
    q: "Ana",
    limit: 20,
    match: "text",
  });
  for (const input of [
    { q: "  ab" },
    { q: "ab\tc" },
    { q: " aña", match: "username-exact" },
    { q: "a".repeat(65), match: "username-exact" },
    { q: "ana", limit: 21 },
    { q: "ana", projectId: "otro" },
  ]) {
    expect(memberCandidatesQuery.safeParse(input).success).toBe(false);
  }
  const person = {
    id: "54d8f19a-5727-45d4-b96c-3c76867fa3bf",
    displayName: "Ana",
    username: "ana",
    alreadyMember: true,
  };
  const page = { items: [person], hasMore: false, nextCursor: null };
  expect(memberCandidatesPage.parse(page)).toEqual(page);
  for (const bad of [
    { ...page, total: 1 },
    { ...page, hasMore: true },
    { ...page, nextCursor: "otro" },
    { ...page, items: Array(21).fill(person) },
    ...[
      "isOrganizationAdmin",
      "active",
      "mustChangePassword",
      "email",
      "role",
      "sessions",
    ].map((key) => ({ ...page, items: [{ ...person, [key]: true }] })),
  ]) {
    expect(memberCandidatesPage.safeParse(bad).success).toBe(false);
  }
});
