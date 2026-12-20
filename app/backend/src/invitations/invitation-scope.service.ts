import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, User } from "@prisma/client";
import { invitationScope as C } from "@requirements/contracts";
import { z } from "zod";
import { AccessService } from "../administration/access.service.js";
import { hash } from "../auth/auth.service.js";
import { serialize, Tx } from "../common/http.js";
import { Database } from "../database/database.module.js";
import { recomputeReview } from "../review/review-state.js";
import { canonical } from "../responses/response-graph.js";

type Delta = z.infer<typeof C.preview>;
type Command = z.infer<typeof C.confirm>;
type Plan = z.infer<typeof C.previewResult>;
const action = "INVITATION_QUESTIONS_CHANGED";
const objectType = "ResponseInvitation";
const unavailable = () =>
  new NotFoundException("No se encontró el proyecto o no tienes acceso.");
const stale = () =>
  new ConflictException(
    "La selección cambió. Recarga la invitación y revisa los cambios.",
  );

async function planChange(
  tx: Tx,
  actor: User,
  projectId: string,
  invitationId: string,
  input: Delta,
) {
  const { organizationId, id: actorId } = actor;
  const link = await tx.responseInvitation.findFirst({
    where: { id: invitationId, organizationId, projectId },
    select: {
      respondentId: true,
      scopeSealed: true,
      revokedAt: true,
      expiresAt: true,
      lockVersion: true,
      questions: { select: { questionId: true } },
    },
  });
  if (!link) throw unavailable();
  if (
    !link.scopeSealed ||
    link.revokedAt ||
    link.lockVersion !== input.expectedVersion ||
    link.lockVersion === 2147483647
  )
    throw stale();
  const member = await tx.projectMember.findFirst({
    where: {
      projectId,
      userId: link.respondentId,
      active: true,
      role: "STAKEHOLDER",
      user: { organizationId, active: true, invitationOnly: true },
    },
    select: { id: true },
  });
  if (!member) throw stale();
  const historical = new Set(link.questions.map((q) => q.questionId));
  const add = new Set(input.addQuestionIds),
    remove = new Set(input.removeQuestionIds);
  const ids = new Set([...historical, ...add, ...remove]);
  const questions = await tx.question.findMany({
    where: { projectId, id: { in: [...ids] } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      externalId: true,
      publication: true,
      lockVersion: true,
      publishedRevisionNumber: true,
      QuestionRevision_questionRecord: {
        take: 1,
        orderBy: { number: "desc" },
        select: { id: true, number: true, required: true },
      },
      QuestionCondition_child: {
        select: {
          id: true,
          parentQuestionId: true,
          operator: true,
          value: true,
        },
      },
      QuestionDisposition_question: {
        where: { revokedAt: null },
        select: { id: true },
      },
      QuestionAssignment_question: {
        where: { projectMemberId: member.id },
        select: { id: true, active: true, required: true },
      },
      Response_question: {
        where: { respondentId: link.respondentId },
        select: {
          lockVersion: true,
          ResponseDraft_response: { select: { id: true } },
          ResponseRevision_response: {
            take: 1,
            orderBy: { number: "desc" },
            select: { id: true, number: true },
          },
        },
      },
    },
  });
  if (questions.length !== ids.size) throw unavailable();
  const added: Plan["added"] = [],
    reactivated: Plan["reactivated"] = [],
    removed: Plan["removed"] = [],
    unchanged: Plan["unchanged"] = [];
  const active = new Set<string>();
  const snapshot = questions.map((q) => {
    const questionId = q.id;
    const assignment = q.QuestionAssignment_question[0] ?? null;
    const revision = q.QuestionRevision_questionRecord[0] ?? null;
    const disposition = q.QuestionDisposition_question[0]?.id ?? null;
    const response = q.Response_question[0];
    const submission = response?.ResponseRevision_response[0] ?? null;
    if (
      historical.has(questionId) !== !!assignment ||
      (remove.has(questionId) && !assignment?.active) ||
      (add.has(questionId) && assignment?.active)
    )
      throw stale();
    const item = {
      questionId,
      required: assignment?.required ?? revision?.required ?? false,
      hasDraft: !!response?.ResponseDraft_response,
      hasSubmission: !!submission,
    };
    if (remove.has(questionId)) removed.push(item);
    else if (add.has(questionId) || assignment?.active) {
      if (
        add.has(questionId) &&
        (q.publication !== "PUBLISHED" ||
          !revision ||
          revision.number !== q.publishedRevisionNumber ||
          disposition)
      )
        throw new ConflictException(
          "Elige preguntas publicadas y disponibles para responder.",
        );
      active.add(questionId);
      if (!assignment) added.push(item);
      else if (!assignment.active) reactivated.push(item);
      else unchanged.push(item);
    }
    return {
      questionId,
      publication: q.publication,
      lockVersion: q.lockVersion,
      publishedRevisionNumber: q.publishedRevisionNumber,
      revision,
      disposition,
      condition: q.QuestionCondition_child,
      assignment,
      responseVersion: response?.lockVersion ?? null,
      submission,
    };
  });
  const historicalAfter = historical.size + added.length;
  if (historicalAfter > 500)
    throw new ConflictException(
      `Quedan ${500 - historical.size} lugares. Retirar preguntas no libera lugares.`,
    );
  for (const q of questions) {
    const parent = q.QuestionCondition_child?.parentQuestionId;
    if (active.has(q.id) && parent && !active.has(parent)) {
      const code = await tx.question.findFirst({
        where: { id: parent, projectId },
        select: { externalId: true },
      });
      if (!code) throw unavailable();
      throw new ConflictException(
        `Incluye la pregunta ${code.externalId} de la que depende ${q.externalId}.`,
      );
    }
  }
  const state = {
    lifecycle: "ACTIVE",
    expiresAt: link.expiresAt.toISOString(),
    expired: link.expiresAt <= new Date(),
    lockVersion: link.lockVersion,
    questions: snapshot,
  };
  const counts = {
    activeBefore: removed.length + unchanged.length,
    activeAfter: active.size,
    historicalAfter,
  };
  const plan = {
    invitationId,
    expectedVersion: input.expectedVersion,
    added,
    reactivated,
    removed,
    unchanged,
    counts,
  };
  const previewHash = hash(
    canonical({
      operation: "invitation-scope-v1",
      organizationId,
      actorId,
      projectId,
      invitationId,
      input,
      state,
      plan,
    }),
  );
  return {
    memberId: member.id,
    preview: serialize(C.previewResult, { ...plan, previewHash }),
  };
}

async function apply(tx: Tx, projectId: string, memberId: string, plan: Plan) {
  const { invitationId, added, removed, reactivated } = plan;
  if (added.length) {
    await tx.invitationQuestion.createMany({
      data: added.map(({ questionId }) => ({
        projectId,
        invitationId,
        questionId,
      })),
    });
    await tx.questionAssignment.createMany({
      data: added.map(({ questionId, required }) => ({
        projectId,
        questionId,
        projectMemberId: memberId,
        required,
      })),
    });
  }
  for (const [items, active] of [
    [removed, false],
    [reactivated, true],
  ] as const) {
    if (!items.length) continue;
    const { count } = await tx.questionAssignment.updateMany({
      where: {
        projectId,
        projectMemberId: memberId,
        questionId: { in: items.map((q) => q.questionId) },
        active: !active,
      },
      data: { active },
    });
    if (count !== items.length) throw stale();
  }
  await tx.responseInvitation.update({
    where: { id: invitationId },
    data: { lockVersion: { increment: 1 } },
  });
}
function auditChanges(plan: Plan, after: boolean) {
  const { counts, added, reactivated, removed } = plan;
  const changes = (items: Plan["added"], active: boolean) =>
    items.map(({ questionId, required }) => ({ questionId, active, required }));
  return {
    lockVersion: plan.expectedVersion + Number(after),
    active: after ? counts.activeAfter : counts.activeBefore,
    historical: counts.historicalAfter - (after ? 0 : added.length),
    questions: [
      ...(after
        ? changes(added, true)
        : added.map(({ questionId }) => ({
            questionId,
            active: null,
            required: null,
          }))),
      ...changes(reactivated, after),
      ...changes(removed, !after),
    ],
  };
}

@Injectable()
export class InvitationScopeService {
  constructor(
    private readonly db: Database,
    private readonly access: AccessService,
  ) {}
  preview(actor: User, projectId: string, id: string, input: Delta) {
    return this.db.$transaction(
      async (tx) => {
        const { project } = await this.access.project(tx, actor, projectId, [
          "ADMIN",
          "ANALYST",
        ]);
        if (project.lifecycle !== "ACTIVE")
          throw new ConflictException("El proyecto está archivado.");
        return (await planChange(tx, actor, projectId, id, input)).preview;
      },
      { isolationLevel: "RepeatableRead" },
    );
  }
  async confirm(
    actor: User,
    projectId: string,
    invitationId: string,
    command: Command,
  ) {
    const { requestId, previewHash, ...input } = command;
    const { organizationId, id: actorId } = actor;
    const payloadHash = hash(
      canonical({ action, projectId, invitationId, ...input, previewHash }),
    );
    const run = (replayOnly: boolean) =>
      this.access.mutate(actor, projectId, ["ADMIN", "ANALYST"], async (tx) => {
        // mutate bloquea el proyecto primero. Incluso una baja sola exige esta garantía.
        const [isolation] = await tx.$queryRaw<
          { level: string }[]
        >`SELECT current_setting('transaction_isolation') AS level`;
        if (isolation?.level !== "read committed")
          throw new ConflictException(
            "No se puede confirmar el cambio en esta transacción.",
          );
        const rows = await tx.$queryRaw<
          { id: string }[]
        >`SELECT id FROM "ResponseInvitation" WHERE id=${invitationId}::uuid AND "organizationId"=${organizationId}::uuid AND "projectId"=${projectId}::uuid FOR UPDATE`;
        if (!rows.length) throw unavailable();
        const key = `invitation-scope:${organizationId}:${actorId}:${requestId}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key},0))`;
        const previous = await tx.auditEvent.findFirst({
          where: { organizationId, actorId, requestId, eventIndex: 0 },
        });
        if (previous) {
          if (
            previous.action !== action ||
            previous.objectType !== objectType ||
            previous.objectId !== invitationId ||
            previous.projectId !== projectId ||
            previous.payloadHash !== payloadHash
          )
            throw new ConflictException(
              "Este identificador ya se usó para otro cambio.",
            );
          return serialize(C.confirmResult, previous.result);
        }
        if (replayOnly) throw stale();
        const { memberId, preview } = await planChange(
          tx,
          actor,
          projectId,
          invitationId,
          input,
        );
        if (previewHash !== preview.previewHash) throw stale();
        await apply(tx, projectId, memberId, preview);
        await recomputeReview(tx, this.access, actor, projectId, [
          ...input.addQuestionIds,
          ...input.removeQuestionIds,
        ]);
        const result = serialize(C.confirmResult, {
          invitationId,
          requestId,
          lockVersion: input.expectedVersion + 1,
          counts: preview.counts,
        });
        await tx.auditEvent.create({
          data: {
            organizationId,
            actorId,
            projectId,
            requestId,
            eventIndex: 0,
            actorSnapshot: {
              username: actor.username,
              displayName: actor.displayName,
              identityKind: "ACCOUNT",
            },
            action,
            objectType,
            objectId: invitationId,
            payloadHash,
            result,
            before: auditChanges(preview, false),
            after: auditChanges(preview, true),
          },
        });
        return result;
      });
    try {
      return await run(false);
    } catch (error) {
      // Una operación distinta puede ganar la clave única de bitácora.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        return run(true);
      throw error;
    }
  }
}
