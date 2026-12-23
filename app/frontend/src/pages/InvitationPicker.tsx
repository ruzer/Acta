import { useState, type Dispatch, type SetStateAction } from "react";
import type { QuestionView } from "@requirements/contracts";
import { Button, Checkbox, type Unavailable } from "../ui";

function normalized(value: string) {
  return value
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

export function matchingQuestions(questions: QuestionView[], search: string) {
  const query = normalized(search.trim());
  return questions.filter((q) =>
    normalized(`${q.externalId} ${q.title} ${q.question}`).includes(query),
  );
}

export function InvitationPicker({
  label,
  questions,
  selection,
  setSelection,
  blocked,
  busy = false,
}: {
  label: string;
  questions: QuestionView[];
  selection: Set<string>;
  setSelection: Dispatch<SetStateAction<Set<string>>>;
  blocked?: (q: QuestionView) => Unavailable | false;
  busy?: boolean;
}) {
  const [page, setPage] = useState(1);
  const pages = Math.ceil(questions.length / 25);
  const current = Math.min(page, pages);
  return (
    <div role="group" aria-label={label}>
      <div className="next-invitation-question-picker">
        {questions.slice((current - 1) * 25, current * 25).map((q) => (
          <Checkbox
            key={q.id}
            label={`${q.externalId} · ${q.question}`}
            checked={selection.has(q.id)}
            unavailable={blocked?.(q)}
            disabled={busy}
            aria-busy={busy}
            onChange={(e) => {
              const checked = e.target.checked;
              setSelection((previous) => {
                const next = new Set(previous);
                if (checked) next.add(q.id);
                else next.delete(q.id);
                return next;
              });
            }}
          />
        ))}
        {!questions.length && <p>No hay preguntas para este filtro.</p>}
      </div>
      {pages > 1 && (
        <div className="actions">
          <Button
            tone="secondary"
            aria-label={`Página anterior de ${label}`}
            unavailable={
              current === 1 && { reason: "Estás en la primera página." }
            }
            onClick={() => setPage(current - 1)}
          >
            Anterior
          </Button>
          <span role="status">
            Página {current} de {pages}
          </span>
          <Button
            tone="secondary"
            aria-label={`Página siguiente de ${label}`}
            unavailable={
              current === pages && { reason: "Estás en la última página." }
            }
            onClick={() => setPage(current + 1)}
          >
            Siguiente
          </Button>
        </div>
      )}
    </div>
  );
}
