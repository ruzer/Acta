import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import type { MemberView } from "@requirements/contracts";
import { api } from "../../api";
import { Alert, Button } from "../../ui";
import { DirectoryControls } from "../DirectoryControls";
import { useDirectory } from "../use-directory";

type PickerProps = {
  members: MemberView[];
  selected?: MemberView[];
  showEmpty?: boolean;
  children: (options: MemberView[], searchable: boolean) => ReactNode;
};

function participant(m: MemberView) {
  return m.active && m.role === "STAKEHOLDER";
}

export function EditorParticipants({ members, ...props }: PickerProps) {
  // Por debajo del tope sabemos que el cuestionario ya trae la lista completa.
  if (members.length < 500) {
    const options = members.filter(participant);
    return (
      <>
        {props.children(options, false)}
        {props.showEmpty && !options.length && (
          <p>No hay participantes activos disponibles en este proyecto.</p>
        )}
      </>
    );
  }
  return <PagedParticipants {...props} />;
}

function PagedParticipants({
  selected = [],
  showEmpty,
  children,
}: Omit<PickerProps, "members">) {
  const { projectId = "" } = useParams();
  const page = useDirectory(["questionnaire-members", projectId], (query) =>
    api("questionnaireMembersPage", { projectId }, query),
  );
  const options = page.data.filter(participant);
  const visible = new Set(page.data.map((m) => m.id));
  const retained = selected.filter((m) => !visible.has(m.id));
  return (
    <>
      <DirectoryControls
        label="Buscar miembros por nombre o usuario"
        state={page.controls}
      />
      {page.isPending && !page.controls.q && (
        <p role="status">Cargando miembros…</p>
      )}
      {page.searchable && (
        <p className="hint">
          El total incluye a todos los miembros que coinciden. Solo puedes
          elegir participantes activos.
        </p>
      )}
      {page.searchable && retained.length > 0 && (
        <p className="hint">
          Conservamos tu selección aunque esté fuera de estos resultados.
        </p>
      )}
      {page.available &&
        page.controls.total > 0 &&
        !options.length &&
        !page.complete && (
          <p role="status">
            No hay participantes activos entre estos resultados.{" "}
            {page.controls.more
              ? "Pulsa Ver más o busca a otra persona."
              : "Prueba otra búsqueda."}
          </p>
        )}
      {showEmpty && page.complete && !options.length && (
        <p>No hay participantes activos disponibles en este proyecto.</p>
      )}
      {children([...options, ...retained], page.searchable)}
    </>
  );
}

export function AssignedNames({
  members,
  ids,
}: {
  members: MemberView[];
  ids: string[];
}) {
  if (!ids.length) return <>Sin participantes asignados</>;
  const names = new Map(members.map((m) => [m.id, m.displayName]));
  if (members.length >= 500 && ids.some((id) => !names.has(id)))
    return <PagedNames ids={ids} />;
  return (
    <>
      {ids
        .map((id) => names.get(id) ?? "Participante no disponible")
        .join(", ")}
    </>
  );
}

function PagedNames({ ids }: { ids: string[] }) {
  const { projectId = "" } = useParams();
  // Las asignaciones traen projectMemberId, no userId. Una lectura por página,
  // compartida entre preguntas, evita una consulta por cada asignación.
  const names = useQuery({
    queryKey: ["questionnaire-assigned-names", projectId],
    retry: false,
    queryFn: async () => {
      const result = new Map<string, string>();
      let cursor: string | undefined;
      let total: number;
      do {
        const page = await api(
          "questionnaireMembersPage",
          { projectId },
          { cursor },
        );
        total = page.total;
        for (const m of page.items) result.set(m.id, m.displayName);
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      if (result.size !== total)
        throw new Error("La lista de miembros cambió.");
      return result;
    },
  });
  if (names.isPending) return <span role="status">Cargando nombres…</span>;
  if (names.error)
    return (
      <Alert error>
        No se pudieron cargar los nombres.{" "}
        <Button tone="secondary" onClick={() => void names.refetch()}>
          Reintentar
        </Button>
      </Alert>
    );
  return (
    <>
      {ids
        .map((id) => names.data.get(id) ?? "Participante no disponible")
        .join(", ")}
    </>
  );
}
