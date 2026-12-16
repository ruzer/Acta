import { useRef, useState } from "react";
import { Alert, Button, Input } from "../ui";
import type { DirectoryState } from "./use-directory";

export function DirectoryControls({
  state,
  label,
}: {
  state: DirectoryState;
  label: string;
}) {
  const [term, setTerm] = useState(state.q);
  const status = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { q, shown, total, more, error, fetching } = state;
  const visible = q || total > 500 || more;
  if (!visible && !error) return null;
  async function next() {
    const hasMore = await state.next();
    if (
      !hasMore &&
      (document.activeElement === button.current ||
        document.activeElement === document.body)
    )
      status.current?.focus();
  }
  return (
    <section aria-label={label}>
      {visible && (
        <>
          <form
            role="search"
            aria-label={label}
            onSubmit={(event) => {
              event.preventDefault();
              if (term.trim() === q) state.refresh();
              else state.search(term.trim());
            }}
          >
            <Input
              label={label}
              type="search"
              value={term}
              maxLength={200}
              onChange={(e) => setTerm(e.target.value)}
            />
            <div className="actions">
              <Button type="submit">Buscar</Button>
              {q && (
                <Button
                  tone="secondary"
                  onClick={() => {
                    setTerm("");
                    state.search("");
                  }}
                >
                  Quitar búsqueda
                </Button>
              )}
            </div>
            <p role="status" ref={status} tabIndex={-1}>
              {fetching
                ? "Cargando…"
                : error
                  ? ""
                  : total === 0
                    ? "No encontramos coincidencias."
                    : `Mostrando ${shown} de ${total}`}
            </p>
          </form>
          {more && (
            <Button
              ref={button}
              tone="secondary"
              onClick={() => void next()}
              unavailable={fetching && { reason: "Cargando…" }}
            >
              Ver más
            </Button>
          )}
        </>
      )}
      {error && (
        <Alert error>
          {error.message}{" "}
          <Button
            tone="secondary"
            onClick={() => {
              status.current?.focus();
              state.retry();
            }}
          >
            Reintentar
          </Button>
        </Alert>
      )}
    </section>
  );
}
