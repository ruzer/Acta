import {
  useId,
  useImperativeHandle,
  type Ref,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { MemberCandidateSearch } from "./MemberCandidateSearch";
import {
  type MemberCandidate,
  roles,
  roleLabels,
  type MemberView,
} from "@requirements/contracts";
import { otherAdministrator } from "./use-directory";
import { api } from "../api";
import { sessionPresentationUserId } from "../session-presentation";
import { Alert, Button, Checkbox, Dialog, Select } from "../ui";

type Role = MemberView["role"];
type Access = {
  userId: string;
  role: Role;
  areaId: string | null;
  active: boolean;
};
type Selection = Omit<Access, "role"> & { role: Role | "" };
type Account = {
  username?: string;
  id: string;
  displayName: string;
  active: boolean;
};
type Area = { id: string; name: string; active: boolean };
type Confirmation = { access: Access; summary: string; reasons: string[] };
const empty: Selection = { userId: "", role: "", areaId: null, active: true };

export function MemberAccessForm({
  editRef,
  projectId,
  members,
  users,
  areas,
  onDone,
  complete = true,
  showUsernames = false,
  searchAccounts = false,
}: {
  editRef?: Ref<(member: MemberView) => void>;
  projectId: string;
  members: MemberView[];
  users?: Account[];
  complete?: boolean;
  showUsernames?: boolean;
  searchAccounts?: boolean;
  areas: Area[];
  onDone: (updated: MemberView) => void;
}) {
  const [candidate, setCandidate] = useState<MemberCandidate>();
  const [selection, setSelection] = useState<Selection>(empty);
  const [savedMembers, setSavedMembers] = useState<
    Record<
      string,
      {
        value: MemberView;
        previousMembers: MemberView[];
      }
    >
  >({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [saving, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [retryId, setRetryId] = useState("");
  const [selectedMember, setSelectedMember] = useState<MemberView>();
  const busy = saving || checking;
  const busyRef = useRef(false);
  const userField = useRef<HTMLSelectElement>(null);
  const focusFrom = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (checking || !focusFrom.current) return;
    // El selector ya está habilitado. Respeta el foco si se movió durante la consulta.
    if (document.activeElement === focusFrom.current)
      userField.current?.focus();
    focusFrom.current = null;
  }, [checking, selection]);
  const saveButton = useRef<HTMLButtonElement>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const summaryId = useId();
  // A successful command returns the new member before the directory refetch.
  function currentMember(userId: string) {
    const saved = savedMembers[userId];
    return saved?.previousMembers === members
      ? saved.value
      : members.find((m) => m.userId === userId);
  }
  const member = candidate
    ? selectedMember
    : (currentMember(selection.userId) ?? selectedMember);
  const areaName = (id: string | null) =>
    id
      ? areas.find((a) => a.id === id)?.name ||
        (member?.areaId === id ? member.areaName : null) ||
        "Área no disponible"
      : "Sin área";
  const changes = member
    ? [
        member.role !== selection.role &&
          `Rol: ${roleLabels[member.role]} → ${selection.role ? roleLabels[selection.role] : "Sin seleccionar"}`,
        member.areaId !== selection.areaId &&
          `Área: ${areaName(member.areaId)} → ${areaName(selection.areaId)}`,
        member.active !== selection.active &&
          `Estado: ${member.active ? "Activo" : "Inactivo"} → ${selection.active ? "Activo" : "Inactivo"}`,
      ].filter(Boolean)
    : [];
  const unchanged = !!member && changes.length === 0;
  const summary = !selection.userId
    ? "Selecciona una cuenta."
    : member
      ? changes.join(" · ") || "Sin cambios"
      : selection.role
        ? `Se agregará con rol ${roleLabels[selection.role]} en el área ${areaName(selection.areaId)}.`
        : "Selecciona un rol para agregar esta cuenta.";
  const accounts =
    users?.filter((u) => u.active) ||
    members.map((m) => ({
      id: m.userId,
      displayName: m.displayName,
      username: m.username,
      active: true,
    }));
  // El filtro de la tabla puede ocultar la fila que se está editando.
  const selectedAccount =
    candidate ??
    (selectedMember && {
      id: selectedMember.userId,
      username: selectedMember.username,
      displayName: selectedMember.displayName,
    });
  if (
    searchAccounts &&
    selectedAccount &&
    !accounts.some((u) => u.id === selectedAccount.id)
  )
    accounts.push({ ...selectedAccount, active: true });
  const memberIds = new Set(members.map((m) => m.userId));
  const shownAreas = areas.filter((a) => a.active || a.id === member?.areaId);

  async function choose(userId: string, person?: MemberCandidate) {
    if (busyRef.current) return;
    const trigger = document.activeElement;
    setCandidate(person);
    setRetryId("");
    let current = currentMember(userId);
    if (userId && (person || (!current && !complete))) {
      busyRef.current = true;
      setChecking(true);
      setSelection(empty);
      setSelectedMember(undefined);
      setSuccess(false);
      setError("");
      try {
        const page = await api("membersPage", { projectId }, { userId });
        current = page.items[0];
        if (!current && person?.alreadyMember)
          throw new Error("El acceso cambió. Vuelve a buscar la cuenta.");
      } catch (e) {
        setError((e as Error).message);
        setRetryId(userId);
        return;
      } finally {
        busyRef.current = false;
        setChecking(false);
      }
    }
    setSelectedMember(current);
    if (person) focusFrom.current = trigger;
    setSelection(
      current
        ? {
            userId,
            role: current.role,
            areaId: current.areaId,
            active: current.active,
          }
        : { ...empty, userId },
    );
    setErrors({});
    setError("");
    setSuccess(false);
  }
  useImperativeHandle(editRef, () => (row) => {
    void choose(row.userId, {
      id: row.userId,
      displayName: row.displayName,
      username: row.username,
      alreadyMember: true,
    });
  });
  function update<K extends keyof Selection>(key: K, value: Selection[K]) {
    setSelection((old) => ({ ...old, [key]: value }));
    setErrors((old) => ({ ...old, [key]: "" }));
    setError("");
    setSuccess(false);
  }
  async function save(access: Access) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    setSuccess(false);
    try {
      const updated = await api("setMember", { projectId }, access);
      setSelectedMember(updated);
      setSavedMembers((old) => ({
        ...old,
        [updated.userId]: { value: updated, previousMembers: members },
      }));
      setSuccess(true);
      setConfirmation(null);
      onDone(updated);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || unchanged) return;
    const nextErrors: Record<string, string> = {};
    if (!selection.userId) nextErrors.userId = "Selecciona una cuenta.";
    if (!selection.role) nextErrors.role = "Selecciona un rol.";
    if (
      selection.active &&
      selection.role === "STAKEHOLDER" &&
      !selection.areaId
    )
      nextErrors.areaId = "Selecciona un área para el participante.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      (
        event.currentTarget.elements.namedItem(
          Object.keys(nextErrors)[0]!,
        ) as HTMLElement | null
      )?.focus();
      return;
    }
    const access = selection as Access;
    const reasons: string[] = [];
    if (access.role === "ADMIN" && member?.role !== "ADMIN")
      reasons.push("Esta persona tendrá Administración en el proyecto.");
    if (member?.areaId && !access.areaId)
      reasons.push("Esta persona quedará sin área en el proyecto.");
    if (member?.active && !access.active)
      reasons.push("Esta persona dejará de tener acceso al proyecto.");
    // Presentation only: the existing session already knows the account.
    // The backend remains the authority for every permission and command.
    if (
      member?.userId === sessionPresentationUserId() &&
      member?.role === "ADMIN" &&
      member.active &&
      (access.role !== "ADMIN" || !access.active)
    ) {
      reasons.push("Estás quitando tu propio acceso de administración");
      let another = members.some(
        (m) => m.userId !== member.userId && m.active && m.role === "ADMIN",
      );
      if (!complete) {
        busyRef.current = true;
        setChecking(true);
        setError("");
        try {
          another = await otherAdministrator(projectId, member.userId);
        } catch (e) {
          setError((e as Error).message);
          return;
        } finally {
          busyRef.current = false;
          setChecking(false);
        }
      }
      if (!another)
        reasons.push(
          "Eres la única administración activa de este proyecto; después solo la administración de la institución podrá devolverla",
        );
    }
    if (reasons.length) {
      saveButton.current?.focus();
      setConfirmation({ access, summary, reasons });
    } else void save(access);
  }
  const closeConfirmation = () => {
    if (!busyRef.current) {
      setConfirmation(null);
      setError("");
    }
  };
  return (
    <>
      {searchAccounts && (
        <MemberCandidateSearch
          key={sessionPresentationUserId()}
          projectId={projectId}
          busy={busy}
          selectedId={member?.userId}
          onChoose={(person) => void choose(person.id, person)}
        />
      )}
      {searchAccounts && <h3>Acceso al proyecto</h3>}
      <form onSubmit={submit} noValidate>
        {candidate && member && (
          <p role="status">
            {member.active ? "Ya tiene acceso" : "Acceso desactivado"}
          </p>
        )}
        <Select
          ref={userField}
          label="Usuario"
          name="userId"
          required
          value={selection.userId}
          error={errors.userId}
          disabled={busy}
          aria-busy={busy}
          onChange={(e) =>
            choose(
              e.target.value,
              candidate?.id === e.target.value ? candidate : undefined,
            )
          }
        >
          <option value="">Selecciona una cuenta</option>
          {accounts.map((u) => (
            <option key={u.id} value={u.id}>
              {u.displayName}
              {(showUsernames || candidate?.id === u.id) && u.username
                ? " · " + u.username
                : ""}
              {users && (memberIds.has(u.id) || selectedMember?.userId === u.id)
                ? " · ya está en el proyecto"
                : ""}
            </option>
          ))}
        </Select>
        <div className="grid2">
          <Select
            label="Rol"
            name="role"
            required
            value={selection.role}
            error={errors.role}
            disabled={busy}
            aria-busy={busy}
            onChange={(e) =>
              update("role", e.target.value as Selection["role"])
            }
          >
            <option value="">Selecciona un rol</option>
            {roles.map((role) => (
              <option key={role} value={role}>
                {roleLabels[role]}
              </option>
            ))}
          </Select>
          <Select
            label="Área"
            name="areaId"
            hint="Obligatoria para participantes activos."
            value={selection.areaId || ""}
            error={errors.areaId}
            disabled={busy}
            aria-busy={busy}
            onChange={(e) => update("areaId", e.target.value || null)}
          >
            <option value="">Sin área</option>
            {shownAreas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </Select>
        </div>
        <Checkbox
          label="Acceso al proyecto activo"
          name="active"
          checked={selection.active}
          disabled={busy}
          aria-busy={busy}
          onChange={(e) => update("active", e.target.checked)}
        />
        <p id={summaryId} aria-live="polite" aria-atomic="true">
          {checking ? "Comprobando acceso…" : summary}
        </p>
        {error && !confirmation && (
          <Alert error>
            {error}{" "}
            {retryId && (
              <Button
                tone="secondary"
                onClick={() => void choose(retryId, candidate)}
              >
                Reintentar
              </Button>
            )}
          </Alert>
        )}
        {success && <Alert>Operación guardada.</Alert>}
        {/* Keep the opener focusable so Dialog can return focus even after saving. */}
        <Button
          ref={saveButton}
          type="submit"
          aria-busy={busy}
          unavailable={
            (busy || unchanged) && {
              reason: checking
                ? "Comprobando acceso…"
                : busy
                  ? "Guardando…"
                  : summary,
              describedBy: busy ? `${summaryId}-save-label` : summaryId,
            }
          }
          aria-describedby={summaryId}
        >
          <span id={`${summaryId}-save-label`}>
            {checking
              ? "Comprobando acceso…"
              : busy
                ? "Guardando…"
                : "Guardar acceso al proyecto"}
          </span>
        </Button>
      </form>
      {confirmation && (
        <Dialog title="Confirmar cambio de acceso" onClose={closeConfirmation}>
          <p>
            {
              accounts.find((u) => u.id === confirmation.access.userId)
                ?.displayName
            }
          </p>
          <p>{confirmation.summary}</p>
          {confirmation.reasons.map((reason) => (
            <p key={reason}>{reason}</p>
          ))}
          {error && <Alert error>{error}</Alert>}
          <Button
            tone="secondary"
            data-autofocus
            disabled={busy}
            aria-busy={busy}
            onClick={closeConfirmation}
          >
            Cancelar
          </Button>
          <Button
            aria-busy={busy}
            unavailable={
              busy && {
                reason: "Guardando…",
                describedBy: `${summaryId}-confirm-label`,
              }
            }
            onClick={() => void save(confirmation.access)}
          >
            <span id={`${summaryId}-confirm-label`}>
              {busy ? "Guardando…" : "Confirmar cambio de acceso"}
            </span>
          </Button>
        </Dialog>
      )}
    </>
  );
}
