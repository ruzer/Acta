import { useState } from "react";
import type { MemberView, QuestionView } from "@requirements/contracts";
import { api } from "../../api";
import { Checkbox, Select } from "../../ui";
import { ActionForm } from "../Administration";
import { EditorParticipants } from "./EditorMembers";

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
  const assigned = new Set(
    question.assignments.filter((a) => a.active).map((a) => a.projectMemberId),
  );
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
            onChange={(e) =>
              setSelected(options.find((m) => m.id === e.target.value))
            }
          >
            <option value="">Selecciona un participante</option>
            {options.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName} · {m.areaName}
                {assigned.has(m.id) ? " (asignado)" : ""}
              </option>
            ))}
          </Select>
          {searchable && selected && (
            <p role="status" className="hint">
              {selected.displayName} · {selected.username}
              {selected.areaName && ` · ${selected.areaName}`}
              {assigned.has(selected.id) && " (asignado)"}
            </p>
          )}
          <Checkbox label="Asignación activa" name="active" defaultChecked />
          <Checkbox
            label="Participación requerida"
            name="required"
            defaultChecked
          />
        </ActionForm>
      )}
    </EditorParticipants>
  );
}
