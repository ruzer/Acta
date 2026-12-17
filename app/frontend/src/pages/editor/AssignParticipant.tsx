import { useId, useState } from "react";
import type { MemberView, QuestionView } from "@requirements/contracts";
import { api } from "../../api";
import { Checkbox, Select } from "../../ui";
import { ActionForm } from "../Administration";
import { EditorParticipants } from "./EditorMembers";

function requirementLabel(required: boolean) {
  return required ? "obligatoria" : "opcional";
}

export function AssignParticipant({
  projectId,
  question,
  members,
  onDone,
}: {
  projectId: string;
  question: QuestionView;
  members: MemberView[];
  onDone: () => void;
}) {
  const [selected, setSelected] = useState<MemberView>();
  const [active, setActive] = useState(true);
  const [override, setOverride] = useState<boolean>();
  const previewId = useId();
  const assignments = new Map(
    question.assignments.map((a) => [a.projectMemberId, a]),
  );
  const previous = selected && assignments.get(selected.id);
  const required = override ?? previous?.required ?? question.required;
  const preview: string[] = [];
  if (
    previous?.required !== question.required ||
    required !== question.required
  )
    preview.push(
      `Valor inicial de la pregunta: ${requirementLabel(question.required)}.`,
    );
  if (selected) {
    if (previous) {
      const label = previous.active
        ? "Asignación actual"
        : "Asignación anterior";
      preview.push(`${label}: ${requirementLabel(previous.required)}.`);
      if (!previous.active && active) preview.push("Se reactivará.");
    }
    if (!active) preview.push("La asignación quedará inactiva.");
    if (required !== (previous?.required ?? question.required))
      preview.push(
        `${active ? "Para esta persona será" : "Si se activa será"} ${requirementLabel(required)}.`,
      );
    if (required !== question.required)
      preview.push("Difiere del valor inicial.");
    if (
      previous &&
      (previous.required !== required || previous.active !== active)
    )
      preview.push(
        "Este cambio puede afectar los pendientes y las decisiones vigentes.",
      );
  }
  return (
    <EditorParticipants members={members} selected={selected ? [selected] : []}>
      {(options, searchable) => (
        <ActionForm
          label="Guardar asignación"
          onDone={onDone}
          onSubmit={(d) =>
            api(
              "assign",
              { projectId, id: question.id },
              {
                projectMemberId: d.projectMemberId,
                required: d.required === "on",
                active: d.active === "on",
                expectedVersion: question.lockVersion,
              },
            )
          }
        >
          <Select
            label="Participante"
            name="projectMemberId"
            required
            value={selected?.id ?? ""}
            onChange={(e) => {
              setSelected(options.find((m) => m.id === e.target.value));
              setActive(true);
              setOverride(undefined);
            }}
          >
            <option value="">Selecciona un participante</option>
            {options.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName} · {m.areaName}
                {assignments.get(m.id)?.active ? " (asignado)" : ""}
              </option>
            ))}
          </Select>
          {searchable && selected && (
            <p role="status" className="hint">
              {selected.displayName} · {selected.username}
              {selected.areaName && ` · ${selected.areaName}`}
              {previous?.active && " (asignado)"}
            </p>
          )}
          <Checkbox
            label="Asignación activa"
            name="active"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          <Checkbox
            label="Participación requerida"
            name="required"
            aria-describedby={previewId}
            checked={required}
            onChange={(e) => setOverride(e.target.checked)}
          />
          <p id={previewId} className="hint" role="status">
            {preview.join(" ")}
          </p>
        </ActionForm>
      )}
    </EditorParticipants>
  );
}
