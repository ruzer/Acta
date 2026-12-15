import { it, expect } from "vitest";
import {
  contracts,
  usersPageQuery,
  membersPageQuery,
  membersPageView,
  usersPageView,
} from "@requirements/contracts";

it("páginas aditivas con filtros acotados y permisos distintos del editor", () => {
  expect(contracts.users.path).toBe("/users");
  expect(contracts.members.path).toBe("/projects/:projectId/members");
  expect(contracts.membersPage.path).toBe("/projects/:projectId/members/page");
  expect(contracts.usersPage.path).toBe("/users/page");
  expect(usersPageQuery.parse({})).toEqual({ limit: 500 });
  expect(membersPageQuery.parse({ limit: "1", q: "  Ana  " })).toEqual({
    limit: 1,
    q: "Ana",
  });
  const userId = "54d8f19a-5727-45d4-b96c-3c76867fa3bf";
  expect(usersPageQuery.safeParse({ userId }).success).toBe(false);
  expect(membersPageQuery.parse({ userId })).toEqual({ userId, limit: 500 });
  expect(membersPageQuery.safeParse({ userId, q: "A" }).success).toBe(false);
  for (const schema of [membersPageQuery, usersPageQuery]) {
    for (const invalid of [
      { limit: true },
      { limit: "1.1" },
      { limit: "501" },
      { q: " " },
      { q: "a".repeat(201) },
      { cursor: "" },
      { cursor: "x".repeat(1025) },
      { other: "x" },
    ]) {
      expect(schema.safeParse(invalid).success).toBe(false);
    }
  }
});
it("las respuestas de página son estrictas y no se confunden con arreglos antiguos", () => {
  const empty = { items: [], total: 0, hasMore: false, nextCursor: null };
  for (const schema of [membersPageView, usersPageView]) {
    expect(schema.parse(empty)).toEqual(empty);
    for (const invalid of [
      [],
      { ...empty, extra: true },
      { ...empty, total: -1 },
      { ...empty, hasMore: true },
      { ...empty, nextCursor: "x" },
    ])
      expect(schema.safeParse(invalid).success).toBe(false);
  }
  for (const route of [contracts.users, contracts.members]) {
    expect(route.output.parse([])).toEqual([]);
    expect(route.output.safeParse(empty).success).toBe(false);
  }
});
