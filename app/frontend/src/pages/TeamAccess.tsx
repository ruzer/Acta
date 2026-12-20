import { useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router-dom";
import { roleLabels, type MemberView } from "@requirements/contracts";
import { api } from "../api";
import { sessionPresentationUserId } from "../session-presentation";
import { Alert, Button, DataTable, ErrorState, LoadingState } from "../ui";
import { Avatar, PageHeader, StatusChip } from "../ui/semantic";
import { DirectoryControls } from "./DirectoryControls";
import { MemberAccessForm } from "./MemberAccessForm";
import { useMemberships } from "./use-directory";

export function TeamAccess({
  organizationAdmin,
}: {
  organizationAdmin: boolean;
}) {
  const { projectId = "" } = useParams();
  const fromAdmin = useLocation().state?.from === "administration";
  // La sesión ya carga los proyectos propios, también al abrir un enlace directo.
  const mine = useQuery({
    queryKey: ["projects"],
    queryFn: () => api("projects"),
    refetchOnMount: false,
    retryOnMount: false,
  });
  const own = mine.data?.find((p) => p.id === projectId);
  const needsDirectory = organizationAdmin && mine.isSuccess && !own;
  const directory = useQuery({
    queryKey: ["organization-projects"],
    queryFn: () => api("organizationProjects"),
    enabled: needsDirectory,
    retry: false,
  });
  const institutional = needsDirectory
    ? directory.data?.find((p) => p.id === projectId)
    : undefined;
  const needsName = needsDirectory && directory.isSuccess && !institutional;
  const summary = useQuery({
    queryKey: ["organization-project", projectId],
    queryFn: () => api("organizationProject", { projectId }),
    enabled: needsName,
    retry: false,
  });
  const source = needsName ? summary : needsDirectory ? directory : mine;
  if (source.isPending) return <LoadingState />;
  const project =
    own ?? institutional ?? (needsName ? summary.data : undefined);
  if (source.error || !project)
    return (
      <Alert error>
        <p>
          {(!needsName && source.error?.message) ||
            "No se encontró el proyecto o no tienes acceso."}
        </p>
        <Button tone="secondary" onClick={() => void source.refetch()}>
          Reintentar
        </Button>
      </Alert>
    );
  const role = own?.role ?? institutional?.myRole;
  const team = organizationAdmin || role === "ADMIN";
  const invitations = role === "ADMIN" || role === "ANALYST";
  return (
    <>
      {organizationAdmin && (fromAdmin || !invitations) ? (
        <Link to="/admin" state={{ tab: "projects" }} className="back">
          ← Administración
        </Link>
      ) : invitations ? (
        <Link to={`/projects/${projectId}/editor`} className="back">
          ← Cuestionario
        </Link>
      ) : (
        <Link to="/" className="back">
          ← Mis proyectos
        </Link>
      )}
      <PageHeader title={`Equipo y accesos · ${project.name}`} />
      {invitations && (
        <section className="panel" aria-labelledby="link-heading">
          <h2 id="link-heading">Invitaciones por enlace</h2>
          <p>
            Acceso por enlace a preguntas concretas, sin cuenta ordinaria ni
            contraseña.
          </p>
          <Link to={`/projects/${projectId}/invitations`}>
            Gestionar invitaciones
          </Link>
        </section>
      )}
      {team && (
        <AccountTeam
          key={projectId}
          projectId={projectId}
          organizationAdmin={organizationAdmin}
          archived={project.lifecycle !== "ACTIVE"}
        />
      )}
      {!team && !invitations && (
        <Alert error>
          No tienes permiso para gestionar los accesos de este proyecto.
        </Alert>
      )}
    </>
  );
}

function AccountTeam({
  projectId,
  organizationAdmin,
  archived,
}: {
  projectId: string;
  organizationAdmin: boolean;
  archived: boolean;
}) {
  const qc = useQueryClient();
  const members = useMemberships(projectId);
  const areas = useQuery({
    queryKey: ["areas"],
    queryFn: () => api("areas"),
    enabled: !archived,
  });
  function refresh(updated: MemberView) {
    if (
      !organizationAdmin &&
      updated.userId === sessionPresentationUserId() &&
      (!updated.active || updated.role !== "ADMIN")
    ) {
      // Al perder el permiso, refrescar solo los proyectos propios. La vista
      // anterior aún está montada y no debe volver a solicitar el equipo.
      void qc.invalidateQueries({ refetchType: "none" });
      void qc.refetchQueries({ queryKey: ["projects"], exact: true });
      return;
    }
    void qc.invalidateQueries();
  }
  const editable = !archived && areas.isSuccess;
  const edit = useRef<((person: MemberView) => void) | null>(null);
  return (
    <section aria-labelledby="account-heading">
      <h2 id="account-heading">Equipo con cuenta</h2>
      <p>
        El acceso permite entrar al proyecto. Para responder, también se
        necesitan preguntas asignadas y publicadas. El área no asigna personas
        automáticamente.
      </p>
      {archived && (
        <Alert>
          El proyecto está archivado. Puedes consultar el equipo, pero no
          cambiar sus accesos.
        </Alert>
      )}
      {!archived && (
        <p>
          {organizationAdmin ? (
            <>
              ¿La persona aún no tiene cuenta?{" "}
              <Link to="/admin" state={{ createAccount: true }}>
                Crear cuenta
              </Link>
            </>
          ) : (
            "Para crear una cuenta nueva, solicita apoyo a la administración de la institución."
          )}
        </p>
      )}
      {!archived && (
        <section className="panel" aria-labelledby="add-person">
          <h3 id="add-person">Agregar persona existente</h3>
          <p>
            Usa la misma cuenta en varios proyectos. El rol y el área que elijas
            solo se aplican a este proyecto.
          </p>
          {areas.isPending ? (
            <LoadingState />
          ) : areas.error ? (
            <ErrorState
              error={areas.error}
              retry={() => void areas.refetch()}
            />
          ) : (
            <MemberAccessForm
              editRef={edit}
              projectId={projectId}
              members={members.data}
              areas={areas.data}
              searchAccounts
              complete={members.complete}
              showUsernames
              onDone={refresh}
            />
          )}
        </section>
      )}
      <DirectoryControls
        label="Buscar miembros por nombre o usuario"
        state={members.controls}
      />
      {members.isPending && <LoadingState />}
      {members.available && (
        <DataTable
          caption="Acceso al proyecto"
          columns={[
            { label: "Miembro", bare: true },
            { label: "Rol" },
            { label: "Área" },
            { label: "Estado" },
            ...(editable ? [{ label: "Acciones" }] : []),
          ]}
          rows={members.data.map((m) => ({
            key: m.id,
            cells: [
              <div className="ac-person" key="p">
                <Avatar name={m.displayName} />
                <div>
                  <strong>{m.displayName}</strong>
                  <small>{m.username}</small>
                </div>
              </div>,
              roleLabels[m.role],
              m.areaName || "Sin área",
              <StatusChip
                key="s"
                tone={m.active ? "success" : "neutral"}
                icon={m.active ? "check" : "info"}
              >
                {m.active ? "Activo" : "Inactivo"}
              </StatusChip>,
              ...(editable
                ? [
                    <Button
                      key="edit"
                      tone="tertiary"
                      aria-label={`Editar acceso de ${m.displayName} · ${m.username}`}
                      onClick={() => edit.current?.(m)}
                    >
                      Editar acceso
                    </Button>,
                  ]
                : []),
            ],
          }))}
        />
      )}
    </section>
  );
}
