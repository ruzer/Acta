import { useEffect, useId, useRef, useState } from "react";
import {
  memberCandidatesQuery,
  type MemberCandidate,
} from "@requirements/contracts";
import { api, ApiFailure } from "../api";
import { Button, Checkbox, Input } from "../ui";

function message(status: number) {
  switch (status) {
    case 400:
      return "La búsqueda ya no es válida. Revisa el texto y vuelve a buscar.";
    case 401:
      return "Tu sesión terminó. Inicia sesión nuevamente.";
    case 403:
      return "No tienes permiso para incorporar personas a este proyecto.";
    case 404:
      return "No se encontró el proyecto o no tienes acceso.";
    case 429:
      return "Has realizado muchas búsquedas. Espera un minuto y vuelve a intentar.";
    default:
      return "No se pudo cargar la lista. Intenta de nuevo.";
  }
}

export function MemberCandidateSearch({
  projectId,
  onChoose,
  busy,
  selectedId,
}: {
  projectId: string;
  onChoose: (person: MemberCandidate) => void;
  busy: boolean;
  selectedId?: string;
}) {
  // La lista solo vive en esta pantalla. Cada cambio descarta también las respuestas en vuelo.
  const busyId = useId();
  const sequence = useRef(0);
  const [term, setTerm] = useState("");
  const [exact, setExact] = useState(false);
  const [items, setItems] = useState<MemberCandidate[]>([]);
  const [cursor, setCursor] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [invalid, setInvalid] = useState("");
  const [failure, setFailure] = useState<number>();
  const [pause, setPause] = useState(0);
  useEffect(() => {
    if (!pause) return;
    const timer = window.setTimeout(() => setPause(0), pause * 1000);
    return () => window.clearTimeout(timer);
  }, [pause]);
  const statusId = useId();
  const waiting = pause > 0 && { reason: message(429), describedBy: statusId };
  const status = useRef<HTMLParagraphElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  function reset() {
    sequence.current++;
    setItems([]);
    setCursor(undefined);
    if (!pause) setFailure(undefined);
    setInvalid("");
    setLoading(false);
    setSearched(false);
  }

  async function search(next?: string) {
    if (loading || pause) return;
    if (!next) reset();
    const parsed = memberCandidatesQuery.safeParse({
      q: term,
      match: exact ? "username-exact" : "text",
      cursor: next,
    });
    if (!parsed.success) {
      setInvalid(
        term.trim().length < 3
          ? "Escribe al menos 3 caracteres."
          : exact
            ? "Usa de 3 a 64 letras, números, puntos, guiones o guiones bajos."
            : "Revisa el texto de la búsqueda.",
      );
      return;
    }
    const request = ++sequence.current;
    setLoading(true);
    setFailure(undefined);
    try {
      const page = await api("memberCandidates", { projectId }, parsed.data);
      if (request !== sequence.current) return;
      setItems((old) =>
        Array.from(
          new Map(
            [...(next ? old : []), ...page.items].map((person) => [
              person.id,
              person,
            ]),
          ).values(),
        ),
      );
      setCursor(page.nextCursor ?? undefined);
      setSearched(true);
      if (next && !page.hasMore && document.activeElement === more.current)
        status.current?.focus();
    } catch (e) {
      if (request !== sequence.current) return;
      const code = e instanceof ApiFailure ? e.status : 0;
      if (
        code === 429 &&
        e instanceof ApiFailure &&
        e.retryAfter &&
        e.retryAfter > 0
      )
        setPause(e.retryAfter);
      if (code >= 400 && code < 500 && code !== 429) reset();
      if (code === 400) setInvalid(message(code));
      else setFailure(code);
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }
  const label = "Buscar por nombre o usuario";
  return (
    <section aria-label="Incorporar una cuenta existente">
      <form
        role="search"
        aria-label={label}
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <Input
          type="search"
          label={label}
          hint="Escribe al menos 3 caracteres"
          value={term}
          maxLength={200}
          error={invalid}
          onChange={(e) => {
            reset();
            setTerm(e.target.value);
          }}
        />
        <Checkbox
          label="Usuario exacto"
          checked={exact}
          onChange={(e) => {
            reset();
            setExact(e.target.checked);
          }}
        />
        <div className="actions">
          <Button type="submit" unavailable={waiting}>
            Buscar
          </Button>
          {term && (
            <Button
              tone="secondary"
              onClick={() => {
                reset();
                setTerm("");
                setExact(false);
              }}
            >
              Quitar búsqueda
            </Button>
          )}
        </div>
      </form>
      <p
        id={statusId}
        ref={status}
        tabIndex={-1}
        role="status"
        aria-label="Resultados de cuentas"
        aria-live="polite"
        aria-atomic="true"
      >
        {loading
          ? "Buscando cuentas…"
          : failure !== undefined
            ? message(failure)
            : searched
              ? items.length === 0
                ? "No encontramos cuentas con esa búsqueda. Revisa el nombre o el usuario."
                : "Cuentas encontradas: " +
                  items.length +
                  (cursor
                    ? ". Hay más resultados. Afina la búsqueda o carga más."
                    : "")
              : null}
      </p>
      {failure !== undefined &&
        (!failure || failure >= 500 || failure === 429) && (
          <Button
            tone="secondary"
            unavailable={waiting}
            onClick={() => void search(cursor)}
          >
            Reintentar
          </Button>
        )}
      {busy && <p id={busyId}>Espera a que termine la operación.</p>}
      {items.length > 0 && (
        <ul>
          {items.map((person) => (
            <li key={person.id}>
              <p className="actions">
                <Button
                  tone="secondary"
                  unavailable={
                    busy && {
                      reason: "Espera a que termine la operación.",
                      describedBy: busyId,
                    }
                  }
                  onClick={() => onChoose(person)}
                >
                  Elegir {person.displayName} · {person.username}
                </Button>{" "}
                {(person.alreadyMember || person.id === selectedId) && (
                  <span>Ya está en el proyecto</span>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      {cursor && (
        <Button
          aria-busy={loading}
          unavailable={waiting}
          ref={more}
          tone="secondary"
          onClick={() => void search(cursor)}
        >
          Ver más
        </Button>
      )}
    </section>
  );
}
