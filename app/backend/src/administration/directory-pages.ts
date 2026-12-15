import { createHash } from "node:crypto";
import { BadRequestException } from "@nestjs/common";
import type { Prisma, User } from "@prisma/client";
import {
  memberView,
  usersPageView,
  membersPageView,
  type membersPageQuery,
} from "@requirements/contracts";
import { z } from "zod";
import { publicUser } from "../auth/auth.service.js";
import { serialize, type Tx } from "../common/http.js";

type Query = z.infer<typeof membersPageQuery>;
type Member = Prisma.ProjectMemberGetPayload<{
  include: { user: true; area: true };
}>;

export function toMemberView(m: Member) {
  return serialize(memberView, {
    id: m.id,
    userId: m.userId,
    displayName: m.user.displayName,
    username: m.user.username,
    role: m.role,
    areaId: m.areaId,
    areaName: m.area?.name ?? null,
    active: m.active,
  });
}

function accounts(actor: User, q?: string): Prisma.UserWhereInput {
  // Prisma usa ILIKE en PostgreSQL. La búsqueda es literal, incluidos % y _.
  const match = {
    contains: q?.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive" as const,
  };
  return {
    organizationId: actor.organizationId,
    invitationOnly: false,
    ...(q && { OR: [{ displayName: match }, { username: match }] }),
  };
}

function pagination(actor: User, query: Query, projectId?: string) {
  const { cursor, limit, q, userId } = query;
  // La huella detecta cambios de consulta. Los permisos y filtros se aplican
  // de nuevo, incluso al comprobar la fila que marca el comienzo de página.
  function encode(id: string) {
    const scope = JSON.stringify([
      projectId ? "members" : "users",
      actor.id,
      actor.organizationId,
      projectId,
      q,
      userId,
      limit,
      id,
    ]);
    return Buffer.from(
      id + "." + createHash("sha256").update(scope).digest("base64url"),
    ).toString("base64url");
  }
  const invalid = new BadRequestException(
    "La página ya no es válida. Vuelve a buscar.",
  );
  const id =
    cursor && Buffer.from(cursor, "base64url").toString().split(".")[0];
  if (
    cursor &&
    (!id || !z.uuid().safeParse(id).success || encode(id) !== cursor)
  )
    throw invalid;
  return {
    id,
    invalid,
    window: { take: limit + 1, ...(id && { cursor: { id }, skip: 1 }) },
    page<T extends { id: string }, V>(
      rows: T[],
      total: number,
      view: (row: T) => V,
    ) {
      const hasMore = rows.length > limit;
      return {
        items: rows.slice(0, limit).map(view),
        total,
        hasMore,
        nextCursor: hasMore ? encode(rows[limit - 1]!.id) : null,
      };
    },
  };
}

export async function readUsersPage(tx: Tx, actor: User, query: Query) {
  const where = accounts(actor, query.q);
  const p = pagination(actor, query);
  if (p.id && !(await tx.user.count({ where: { ...where, id: p.id } })))
    throw p.invalid;
  const total = await tx.user.count({ where });
  const rows = await tx.user.findMany({
    where,
    orderBy: [{ displayName: "asc" }, { id: "asc" }],
    ...p.window,
  });
  return serialize(usersPageView, p.page(rows, total, publicUser));
}

export async function readMembersPage(
  tx: Tx,
  actor: User,
  projectId: string,
  query: Query,
) {
  const where = {
    projectId,
    user: accounts(actor, query.q),
    ...(query.userId && { userId: query.userId }),
  };
  const p = pagination(actor, query, projectId);
  if (
    p.id &&
    !(await tx.projectMember.count({ where: { ...where, id: p.id } }))
  )
    throw p.invalid;
  const total = await tx.projectMember.count({ where });
  const rows = await tx.projectMember.findMany({
    where,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    include: { user: true, area: true },
    ...p.window,
  });
  return serialize(membersPageView, p.page(rows, total, toMemberView));
}
