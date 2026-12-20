import { incrementBucket } from "../common/rate-bucket.js";
import { resolveAppearance } from "../settings/appearance.js";
import {
  ConflictException,
  Injectable,
  HttpException,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { z } from "zod";
import {
  areaInput,
  areaUpdateInput,
  organizationProjectSummary,
  organizationProjectView,
  areaView,
  createUserInput,
  memberInput,
  memberCandidatesQuery,
  membersPageQuery,
  usersPageQuery,
  organizationView,
  projectInput,
  responseDeadlineInput,
  responseDeadlineView,
  endOfResponseDay,
  projectView,
} from "@requirements/contracts";
import { Prisma, User } from "@prisma/client";
import { Database } from "../database/database.module.js";
import {
  CommandContext,
  DuplicateCreationException,
  audit,
  serialize,
  Tx,
} from "../common/http.js";
import { hash, hashPassword, publicUser } from "../auth/auth.service.js";
import { AccessService } from "./access.service.js";
import { assignableArea } from "./area-rules.js";
import { ResponsesService } from "../responses/responses.service.js";
import {
  readCandidates,
  readUsersPage,
  readMembersPage,
  toMemberView,
} from "./directory-pages.js";
function creationError(error: unknown, message: string): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  )
    throw new DuplicateCreationException(message);
  throw error;
}
@Injectable()
export class AdministrationService {
  constructor(
    private readonly db: Database,
    private readonly access: AccessService,
    private readonly responses: ResponsesService,
  ) {}
  async organization(actor: User) {
    const x = await this.db.organization.findUniqueOrThrow({
      where: { id: actor.organizationId },
    });
    return serialize(organizationView, {
      id: x.id,
      code: x.code,
      name: x.name,
    });
  }
  async users(actor: User) {
    await this.access.organizationAdmin(this.db, actor);
    return (
      await this.db.user.findMany({
        where: { organizationId: actor.organizationId, invitationOnly: false },
        orderBy: { displayName: "asc" },
        take: 500,
      })
    ).map(publicUser);
  }
  async createUser(req: CommandContext, d: z.infer<typeof createUserInput>) {
    const passwordHash = await hashPassword(d.temporaryPassword);
    return this.db.$transaction(async (tx) => {
      await this.access.organizationAdmin(tx, req.actor);
      const u = await tx.user
        .create({
          data: {
            organizationId: req.actor.organizationId,
            username: d.username.toLowerCase(),
            displayName: d.displayName,
            passwordHash,
            mustChangePassword: true,
            isOrganizationAdmin: d.isOrganizationAdmin,
          },
        })
        .catch((error: unknown) =>
          creationError(
            error,
            "Ya existe un usuario con ese nombre de usuario. Elige otro.",
          ),
        );
      await audit(
        tx,
        req.actor,
        "USER_CREATED",
        "User",
        u.id,
        null,
        null,
        publicUser(u),
        req.requestId,
      );
      return publicUser(u);
    });
  }
  async setActive(req: CommandContext, id: string, active: boolean) {
    return this.db.$transaction(async (tx) => {
      await this.access.organizationAdmin(tx, req.actor);
      if (id === req.actor.id && !active)
        throw new ConflictException("No puedes desactivar tu propia cuenta.");
      const u = await tx.user.findFirst({
        where: {
          id,
          organizationId: req.actor.organizationId,
          invitationOnly: false,
        },
      });
      if (!u) throw new NotFoundException("No se encontró el usuario.");
      const affected = await tx.projectMember.findMany({
        where: { userId: id },
        select: { projectId: true },
        orderBy: { projectId: "asc" },
      });
      for (const item of affected)
        await tx.$queryRaw`SELECT id FROM "Project" WHERE id=${item.projectId}::uuid FOR UPDATE`;
      const next = await tx.user.update({ where: { id }, data: { active } });
      if (!active)
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      await audit(
        tx,
        req.actor,
        "USER_ACTIVE_CHANGED",
        "User",
        id,
        null,
        { active: u.active },
        { active: next.active },
        req.requestId,
      );
      for (const item of affected)
        await this.responses.recompute(tx, req.actor, item.projectId);
      return { ok: true };
    });
  }
  async resetPassword(req: CommandContext, id: string, password: string) {
    const passwordHash = await hashPassword(password);
    return this.db.$transaction(async (tx) => {
      await this.access.organizationAdmin(tx, req.actor);
      const u = await tx.user.findFirst({
        where: {
          id,
          organizationId: req.actor.organizationId,
          invitationOnly: false,
        },
      });
      if (!u) throw new NotFoundException("No se encontró el usuario.");
      await tx.user.update({
        where: { id },
        data: { passwordHash, mustChangePassword: true },
      });
      await tx.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await audit(
        tx,
        req.actor,
        "TEMPORARY_PASSWORD_SET",
        "User",
        id,
        null,
        null,
        { mustChangePassword: true },
        req.requestId,
      );
      return { ok: true };
    });
  }
  async areas(actor: User) {
    return (
      await this.db.area.findMany({
        where: { organizationId: actor.organizationId },
        orderBy: { name: "asc" },
        take: 500,
      })
    ).map((x) =>
      serialize(areaView, {
        id: x.id,
        code: x.code,
        name: x.name,
        active: x.active,
      }),
    );
  }
  async updateArea(
    req: CommandContext,
    id: string,
    d: z.infer<typeof areaUpdateInput>,
  ) {
    return this.db.$transaction(async (tx) => {
      await this.access.organizationAdmin(tx, req.actor);
      // One writer at a time per area: concurrent edits apply in order and each is audited.
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Area" WHERE id=${id}::uuid AND "organizationId"=${req.actor.organizationId}::uuid FOR UPDATE`;
      if (!rows.length) throw new NotFoundException("No se encontró el área.");
      const old = await tx.area.findUniqueOrThrow({ where: { id } });
      const data = {
        ...(d.name !== undefined && d.name !== old.name
          ? { name: d.name }
          : {}),
        ...(d.active !== undefined && d.active !== old.active
          ? { active: d.active }
          : {}),
      };
      // Nothing to change: no write and no audit noise.
      const x = Object.keys(data).length
        ? await tx.area.update({ where: { id }, data })
        : old;
      const v = serialize(areaView, {
        id: x.id,
        code: x.code,
        name: x.name,
        active: x.active,
      });
      if (x !== old)
        await audit(
          tx,
          req.actor,
          "AREA_UPDATED",
          "Area",
          id,
          null,
          { name: old.name, active: old.active },
          { name: x.name, active: x.active },
          req.requestId,
        );
      return v;
    });
  }
  async createArea(req: CommandContext, d: z.infer<typeof areaInput>) {
    return this.db.$transaction(async (tx) => {
      await this.access.organizationAdmin(tx, req.actor);
      const x = await tx.area
        .create({
          data: { organizationId: req.actor.organizationId, ...d },
        })
        .catch((error: unknown) =>
          creationError(
            error,
            "Ya existe un área con ese código. Usa otro código o revisa el área existente.",
          ),
        );
      const v = serialize(areaView, {
        id: x.id,
        code: x.code,
        name: x.name,
        active: x.active,
      });
      await audit(
        tx,
        req.actor,
        "AREA_CREATED",
        "Area",
        x.id,
        null,
        null,
        v,
        req.requestId,
      );
      return v;
    });
  }
  async projects(actor: User) {
    const ms = await this.db.projectMember.findMany({
      where: {
        userId: actor.id,
        active: true,
        project: { organizationId: actor.organizationId },
      },
      include: { project: true },
    });
    const counts = await this.db.question.groupBy({
      by: ["projectId"],
      where: {
        projectId: { in: ms.map((m) => m.projectId) },
        publication: "PUBLISHED",
        OR: [
          {
            project: {
              ProjectMember_project: {
                some: {
                  userId: actor.id,
                  active: true,
                  role: { in: ["ADMIN", "ANALYST", "VIEWER"] },
                },
              },
            },
          },
          {
            QuestionAssignment_question: {
              some: {
                active: true,
                member: { userId: actor.id, active: true },
              },
            },
          },
        ],
      },
      _count: true,
    });
    return ms.map((m) =>
      serialize(projectView, {
        id: m.project.id,
        externalId: m.project.externalId,
        name: m.project.name,
        description: m.project.description,
        lifecycle: m.project.lifecycle,
        role: m.role,
        lockVersion: m.project.lockVersion,
        questionCount:
          counts.find((c) => c.projectId === m.projectId)?._count || 0,
      }),
    );
  }
  /**
   * Every project of the organization, for the administration that must find them. It shows where
   * a project is and who runs it, and nothing of its content: answers, evidence and decisions
   * still need an active membership, so listing a project grants no access to it.
   */
  async organizationProjects(actor: User) {
    await this.access.organizationAdmin(this.db, actor);
    const rows = await this.db.project.findMany({
      where: { organizationId: actor.organizationId },
      orderBy: [{ lifecycle: "asc" }, { name: "asc" }],
      take: 500,
      select: {
        id: true,
        externalId: true,
        name: true,
        description: true,
        lifecycle: true,
        ProjectMember_project: {
          where: {
            active: true,
            user: { active: true, invitationOnly: false },
          },
          select: {
            userId: true,
            role: true,
            user: { select: { displayName: true } },
          },
        },
      },
    });
    return rows.map((p) => {
      const admins = p.ProjectMember_project.filter((m) => m.role === "ADMIN")
        .map((m) => m.user.displayName)
        .sort((a, b) => a.localeCompare(b, "es"));
      return serialize(organizationProjectView, {
        id: p.id,
        externalId: p.externalId,
        name: p.name,
        description: p.description,
        lifecycle: p.lifecycle,
        myRole:
          p.ProjectMember_project.find((m) => m.userId === actor.id)?.role ??
          null,
        admins: admins.slice(0, 5),
        adminCount: admins.length,
        memberCount: p.ProjectMember_project.length,
      });
    });
  }
  async organizationProject(actor: User, projectId: string) {
    await this.access.organizationAdmin(this.db, actor);
    const project = await this.db.project.findFirst({
      where: { id: projectId, organizationId: actor.organizationId },
      select: { id: true, name: true, lifecycle: true },
    });
    if (!project) throw new NotFoundException("No se encontró el proyecto.");
    return serialize(organizationProjectSummary, project);
  }
  async createProject(req: CommandContext, d: z.infer<typeof projectInput>) {
    return this.db.$transaction(async (tx) => {
      await this.access.organizationAdmin(tx, req.actor);
      const { responseDueDate, ...fields } = d;
      const p = await tx.project
        .create({
          data: {
            organizationId: req.actor.organizationId,
            ...fields,
            responseDueAt: responseDueDate
              ? endOfResponseDay(
                  responseDueDate,
                  resolveAppearance(
                    await tx.organizationSettings.findUnique({
                      where: { organizationId: req.actor.organizationId },
                    }),
                  ).timezone.value,
                )
              : null,
          },
        })
        .catch((error: unknown) =>
          creationError(
            error,
            "Ya existe un proyecto con ese identificador externo. Usa otro identificador.",
          ),
        );
      await tx.projectMember.create({
        data: { projectId: p.id, userId: req.actor.id, role: "ADMIN" },
      });
      await audit(
        tx,
        req.actor,
        "PROJECT_CREATED",
        "Project",
        p.id,
        p.id,
        null,
        d,
        req.requestId,
      );
      return serialize(projectView, {
        id: p.id,
        ...fields,
        lifecycle: p.lifecycle,
        role: "ADMIN",
        lockVersion: p.lockVersion,
        questionCount: 0,
      });
    });
  }
  async responseDeadline(actor: User, projectId: string) {
    return this.db.$transaction(async (tx) => {
      let project;
      if (actor.isOrganizationAdmin) {
        await this.access.organizationAdmin(tx, actor);
        project = await tx.project.findFirst({
          where: { id: projectId, organizationId: actor.organizationId },
        });
        if (!project)
          throw new NotFoundException("No se encontró el proyecto.");
      } else ({ project } = await this.access.project(tx, actor, projectId));
      return serialize(responseDeadlineView, {
        responseDueAt: project.responseDueAt?.toISOString() ?? null,
        lockVersion: project.lockVersion,
      });
    });
  }
  async setResponseDeadline(
    req: CommandContext,
    projectId: string,
    d: z.infer<typeof responseDeadlineInput>,
  ) {
    return this.db.$transaction(async (tx) => {
      await this.access.organizationAdmin(tx, req.actor);
      const rows = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM "Project" WHERE id=${projectId}::uuid AND "organizationId"=${req.actor.organizationId}::uuid FOR UPDATE`;
      if (!rows.length)
        throw new NotFoundException("No se encontró el proyecto.");
      const old = await tx.project.findUniqueOrThrow({
        where: { id: projectId },
      });
      if (old.lifecycle !== "ACTIVE")
        throw new ConflictException("El proyecto está archivado.");
      if (old.lockVersion !== d.expectedVersion)
        throw new ConflictException(
          "El proyecto cambió. Recarga la información antes de guardar.",
        );
      const responseDueAt = d.responseDueDate
        ? endOfResponseDay(
            d.responseDueDate,
            resolveAppearance(
              await tx.organizationSettings.findUnique({
                where: { organizationId: req.actor.organizationId },
              }),
            ).timezone.value,
          )
        : null;
      if ((old.responseDueAt?.toISOString() ?? null) === responseDueAt)
        return serialize(responseDeadlineView, {
          responseDueAt,
          lockVersion: old.lockVersion,
        });
      const updated = await tx.project.update({
        where: { id: projectId },
        data: { responseDueAt, lockVersion: { increment: 1 } },
      });
      await audit(
        tx,
        req.actor,
        "PROJECT_DEADLINE_CHANGED",
        "Project",
        projectId,
        projectId,
        { responseDueAt: old.responseDueAt?.toISOString() ?? null },
        { responseDueAt },
        req.requestId,
      );
      return serialize(responseDeadlineView, {
        responseDueAt,
        lockVersion: updated.lockVersion,
      });
    });
  }
  async members(actor: User, projectId: string) {
    await this.access.membershipAdmin(this.db, actor, projectId);
    return this.memberList(this.db, projectId);
  }
  async memberList(tx: Tx, projectId: string) {
    const rows = await tx.projectMember.findMany({
      where: { projectId, user: { invitationOnly: false } },
      include: { user: true, area: true },
      orderBy: { createdAt: "asc" },
      take: 500,
    });
    return rows.map(toMemberView);
  }
  async usersPage(actor: User, query: z.infer<typeof usersPageQuery>) {
    return this.db.$transaction(
      async (tx) => {
        await this.access.organizationAdmin(tx, actor);
        return readUsersPage(tx, actor, query);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
  async memberCandidates(
    actor: User,
    projectId: string,
    query: z.infer<typeof memberCandidatesQuery>,
    retryAfter: (seconds: number) => void,
  ) {
    await this.access.membershipAdmin(this.db, actor, projectId);
    const minute = Math.floor(Date.now() / 60000);
    const expiresAt = new Date((minute + 1) * 60000);
    const key = hash(
      `member-directory:v1:${actor.organizationId}:${actor.id}:${minute}`,
    );
    // La cuota se confirma incluso cuando la consulta excede el límite.
    const count = await incrementBucket(this.db, key, expiresAt);
    if (count > 60) {
      if (count === 61)
        Logger.warn("MEMBER_DIRECTORY_RATE_LIMITED", "Administration");
      retryAfter(
        Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000)),
      );
      throw new HttpException(
        "Has realizado muchas búsquedas. Espera un minuto y vuelve a intentar.",
        429,
      );
    }
    return this.db.$transaction(
      async (tx) => {
        await this.access.membershipAdmin(tx, actor, projectId);
        return readCandidates(tx, actor, projectId, query);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
  async membersPage(
    actor: User,
    projectId: string,
    query: z.infer<typeof membersPageQuery>,
  ) {
    return this.db.$transaction(
      async (tx) => {
        await this.access.membershipAdmin(tx, actor, projectId);
        return readMembersPage(tx, actor, projectId, query);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
  async setMember(
    req: CommandContext,
    projectId: string,
    d: z.infer<typeof memberInput>,
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Project" WHERE id=${projectId}::uuid AND "organizationId"=${req.actor.organizationId}::uuid FOR UPDATE`;
      const p = await this.access.membershipAdmin(tx, req.actor, projectId);
      if (p.lifecycle !== "ACTIVE")
        throw new ConflictException("El proyecto está archivado.");
      const u = await tx.user.findFirst({
        where: {
          id: d.userId,
          invitationOnly: false,
          organizationId: req.actor.organizationId,
          ...(d.active ? { active: true } : {}),
        },
      });
      if (!u)
        throw new NotFoundException(
          "No se encontró un usuario activo de esta institución.",
        );
      const old = await tx.projectMember.findUnique({
        where: { projectId_userId: { projectId, userId: d.userId } },
      });
      if (d.areaId)
        await assignableArea(
          tx,
          req.actor.organizationId,
          d.areaId,
          old?.areaId,
          "areaId",
        );
      if (
        old &&
        (!d.active || d.role !== "STAKEHOLDER") &&
        (await tx.questionAssignment.count({
          where: { projectMemberId: old.id, active: true },
        }))
      )
        throw new ConflictException(
          "Retira primero las asignaciones activas de este participante.",
        );
      const member = await tx.projectMember.upsert({
        where: { projectId_userId: { projectId, userId: d.userId } },
        create: { projectId, ...d },
        update: d,
        include: { user: true, area: true },
      });
      await audit(
        tx,
        req.actor,
        "PROJECT_MEMBER_CHANGED",
        "ProjectMember",
        member.id,
        projectId,
        old ? { role: old.role, active: old.active, areaId: old.areaId } : null,
        d,
        req.requestId,
      );
      await this.responses.recompute(tx, req.actor, projectId);
      return toMemberView(member);
    });
  }
}
