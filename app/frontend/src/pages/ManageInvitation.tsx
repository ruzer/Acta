import { useEffect, useId, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { InvitationView, QuestionView } from "@requirements/contracts";
import { api, ApiFailure } from "../api";
import { Alert, Button, Dialog, ErrorState, Input, LoadingState } from "../ui";
import { invitationQueryOptions } from "./invitation-data";
import { InvitationPicker, matchingQuestions } from "./InvitationPicker";

type Preview = Awaited<ReturnType<typeof api<"previewInvitationQuestions">>>;
const groups = [
  ["added", "Agregadas"],
  ["reactivated", "Reactivadas"],
  ["removed", "Retiradas"],
  ["unchanged", "Sin cambios"],
] as const;
const capacity = (row: InvitationView) =>
  500 - row.questionIds.length - (row.retiredQuestionIds?.length ?? 0);

function Summary({
  plan,
  questions,
}: {
  plan: Preview;
  questions: QuestionView[];
}) {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const order = (id: string) => byId.get(id)?.order ?? 0;
  return (
    <>
      <p role="status">
        Antes, {plan.counts.activeBefore} preguntas. Después,{" "}
        {plan.counts.activeAfter}. Quedarán {500 - plan.counts.historicalAfter}{" "}
        lugares para preguntas nuevas.
      </p>
      {groups.map(([key, label]) => (
        <section key={key}>
          <h4>
            {label} ({plan[key].length})
          </h4>
          {plan[key].length > 0 && (
            <ul
              tabIndex={0}
              aria-label={label}
              className="next-invitation-question-picker"
            >
              {plan[key]
                .slice()
                .sort((a, b) => order(a.questionId) - order(b.questionId))
                .map((item) => {
                  const q = byId.get(item.questionId);
                  return (
                    <li key={item.questionId}>
                      {q
                        ? `${q.externalId} · ${q.question}`
                        : "Pregunta fuera del listado"}
                      {item.hasDraft && <strong> · Tiene un borrador</strong>}
                      {item.hasSubmission && (
                        <strong> · Tiene una respuesta enviada</strong>
                      )}
                    </li>
                  );
                })}
            </ul>
          )}
        </section>
      ))}
      <p>
        Al retirar una pregunta se pierde el acceso por enlace a esa pregunta.
        Se conservan las respuestas y el historial.
      </p>
    </>
  );
}

export function ManageInvitation({
  projectId,
  initial,
  onClose,
  onSaved,
}: {
  projectId: string;
  initial: InvitationView;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const client = useQueryClient();
  const [row, setRow] = useState(initial);
  const [search, setSearch] = useState("");
  const [selection, setSelection] = useState(new Set(initial.questionIds));
  const [review, setReview] = useState<{ plan: Preview; requestId: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [notice, setNotice] = useState("");
  const pending = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const capacityId = useId();
  const questionnaire = useQuery({
    queryKey: ["questionnaire", projectId],
    queryFn: () => api("questionnaire", { projectId }),
    staleTime: 0,
  });
  const questions = questionnaire.data?.questions ?? [];
  const active = new Set(row.questionIds),
    retired = new Set(row.retiredQuestionIds);
  const available = capacity(row);
  const addQuestionIds = [...selection].filter((id) => !active.has(id));
  const removeQuestionIds = row.questionIds.filter((id) => !selection.has(id));
  const changed = addQuestionIds.length + removeQuestionIds.length;
  const free =
    available - addQuestionIds.filter((id) => !retired.has(id)).length;
  const params = { projectId, id: row.id };
  const delta = {
    expectedVersion: row.lockVersion,
    addQuestionIds,
    removeQuestionIds,
  };
  const results = matchingQuestions(questions, search);
  const published = results.filter((q) => q.publication === "PUBLISHED");
  const history = results.filter((q) => retired.has(q.id));
  const fresh = published.filter(
    (q) => !active.has(q.id) && !retired.has(q.id),
  );
  const extra = fresh.filter((q) => !selection.has(q.id));
  const missing = questions.find(
    (q) =>
      selection.has(q.id) &&
      q.condition &&
      !selection.has(q.condition.parentQuestionId),
  );
  const parent = questions.find(
    (q) => q.id === missing?.condition?.parentQuestionId,
  );
  const exhausted =
    "Se alcanzó el límite de 500 preguntas distintas. Retirar no libera lugares. Puedes reactivar preguntas del historial.";
  const picker = { selection, setSelection, busy };
  useEffect(() => {
    heading.current?.focus();
  }, [review, notice]);
  const problem = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) problem.current?.focus();
  }, [error]);
  async function run(action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "No se pudo completar el cambio.",
      );
      if (e instanceof ApiFailure && e.status === 409) setConflict(true);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function refresh() {
    const [rows, graph] = await Promise.all([
      client.fetchQuery(invitationQueryOptions(projectId)),
      questionnaire.refetch({ throwOnError: true }),
    ]);
    const latest = rows.find((r) => r.id === row.id);
    if (
      !latest ||
      latest.revokedAt ||
      !latest.retiredQuestionIds ||
      !graph.data
    )
      throw new Error(
        "La invitación ya no se puede modificar. Cierra esta ventana.",
      );
    // Reaplicar únicamente los cambios elegidos, nunca deshacer los de otra persona.
    const next = new Set(latest.questionIds);
    for (const id of removeQuestionIds) next.delete(id);
    const allowed = new Set(
      graph.data.questions
        .filter((q) => q.publication === "PUBLISHED")
        .map((q) => q.id),
    );
    let room = capacity(latest);
    let skipped = 0;
    for (const id of addQuestionIds) {
      if (next.has(id)) continue;
      if (
        !allowed.has(id) ||
        (!latest.retiredQuestionIds.includes(id) && room === 0)
      ) {
        skipped++;
        continue;
      }
      if (!latest.retiredQuestionIds.includes(id)) room--;
      next.add(id);
    }
    setSelection(next);
    setRow(latest);
    setReview(undefined);
    setConflict(false);
    setSearch("");
    setNotice(
      `Revisa la selección actualizada. Se conservaron los cambios posibles. Cambios que no se pudieron mantener: ${skipped}.`,
    );
  }
  return (
    <Dialog
      title="Administrar preguntas"
      onClose={() => {
        if (!pending.current) onClose();
      }}
    >
      <div className="invitation-scope">
        <h3 ref={heading} data-autofocus tabIndex={-1}>
          {review ? "Vista previa" : "Elegir preguntas"} · {row.label}
        </h3>
        {Date.parse(row.expiresAt) <= Date.now() && (
          <Alert>
            El enlace venció. Para volver a usarlo, renuévalo por separado.
          </Alert>
        )}
        {questionnaire.isPending ? (
          <LoadingState />
        ) : questionnaire.error ? (
          <ErrorState
            error={questionnaire.error}
            retry={() => void questionnaire.refetch()}
          />
        ) : review ? (
          <Summary plan={review.plan} questions={questions} />
        ) : (
          <>
            {notice && <Alert>{notice}</Alert>}
            <p id={capacityId} role="status" aria-atomic="true">
              Lugares para preguntas nuevas: {free} de 500.{" "}
              {free === 0
                ? exhausted
                : "Retirar una pregunta no libera su lugar."}{" "}
              Seleccionadas: {selection.size}. Cambios: {changed}.
            </p>
            <p>
              Desmarca para retirar. Marca para agregar o recuperar una
              pregunta. El enlace y las respuestas se conservan.
            </p>
            <Input
              type="search"
              label="Buscar preguntas"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <h4>Preguntas actuales ({active.size})</h4>
            <InvitationPicker
              key={`active-${search}`}
              {...picker}
              label="Preguntas actuales"
              questions={results.filter((q) => active.has(q.id))}
            />
            <h4>Historial ({retired.size})</h4>
            <p>Reactivar una pregunta no ocupa otro lugar.</p>
            <InvitationPicker
              key={`history-${search}`}
              {...picker}
              label="Historial"
              questions={history}
              blocked={(q) =>
                q.publication !== "PUBLISHED" && {
                  reason: "La pregunta ya no está publicada.",
                }
              }
            />
            <h4>Preguntas nuevas ({fresh.length})</h4>
            {extra.length > 1 &&
              extra.length <= free &&
              extra.length + changed <= 500 && (
                <Button
                  tone="secondary"
                  disabled={busy}
                  aria-busy={busy}
                  onClick={() =>
                    setSelection(
                      new Set([...selection, ...extra.map((q) => q.id)]),
                    )
                  }
                >
                  Agregar {extra.length} preguntas nuevas del filtro
                </Button>
              )}
            <InvitationPicker
              key={`new-${search}`}
              {...picker}
              label="Preguntas nuevas"
              questions={fresh}
              blocked={(q) =>
                !selection.has(q.id) &&
                free === 0 && { reason: exhausted, describedBy: capacityId }
              }
            />
          </>
        )}
        {error && (
          <div ref={problem} tabIndex={-1}>
            <Alert error>{error}</Alert>
          </div>
        )}
        <div className="actions">
          {conflict ? (
            <Button
              disabled={busy}
              aria-busy={busy}
              onClick={() => void run(refresh)}
            >
              Recargar y revisar
            </Button>
          ) : review ? (
            <>
              <Button
                disabled={busy}
                aria-busy={busy}
                onClick={() =>
                  void run(async () => {
                    const result = await api(
                      "confirmInvitationQuestions",
                      params,
                      {
                        ...delta,
                        requestId: review.requestId,
                        previewHash: review.plan.previewHash,
                      },
                    );
                    onSaved(
                      `Preguntas actualizadas. Antes: ${result.counts.activeBefore}. Ahora: ${result.counts.activeAfter}. Se conserva el avance. El porcentaje se calcula con el nuevo total.`,
                    );
                  })
                }
              >
                Confirmar cambios
              </Button>
              <Button
                tone="secondary"
                disabled={busy}
                aria-busy={busy}
                onClick={() => {
                  setReview(undefined);
                  setError("");
                }}
              >
                Volver a elegir
              </Button>
            </>
          ) : (
            questionnaire.isSuccess && (
              <Button
                disabled={busy}
                aria-busy={busy}
                unavailable={
                  !changed
                    ? { reason: "Selecciona al menos un cambio." }
                    : changed > 500
                      ? { reason: "Haz hasta 500 cambios a la vez." }
                      : missing && parent
                        ? {
                            reason: `Para incluir ${missing.externalId}, incluye también ${parent.externalId}.`,
                          }
                        : false
                }
                onClick={() =>
                  void run(async () => {
                    const plan = await api(
                      "previewInvitationQuestions",
                      params,
                      delta,
                    );
                    setReview({ plan, requestId: crypto.randomUUID() });
                  })
                }
              >
                Vista previa
              </Button>
            )
          )}
          <Button
            tone="secondary"
            disabled={busy}
            aria-busy={busy}
            onClick={onClose}
          >
            Cancelar
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
