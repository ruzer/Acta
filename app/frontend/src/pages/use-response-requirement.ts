import { useRef, useState } from "react";
import type { ResponseContextView } from "@requirements/contracts";
import { ApiFailure } from "../api";

type Requirement = boolean | "loading" | "unknown";

function hint(required: Requirement) {
  switch (required) {
    case "loading":
      return "Consultando si debes responder…";
    case "unknown":
      return "No se pudo comprobar si debes responder. Se verificará al enviar.";
    case true:
      return "Debes responder esta pregunta. Puedes guardar un borrador incompleto.";
    case false:
      return "Esta pregunta es opcional para ti. Si la envías sin respuesta, explica el motivo en el comentario.";
  }
}

export function useResponseRequirement(
  read: () => Promise<ResponseContextView>,
  initial: Requirement = "loading",
) {
  const [required, setRequired] = useState(initial);
  const latest = useRef(0);

  // Una lectura tardía nunca debe reemplazar una edición ni otra lectura más reciente.
  async function refresh() {
    const sequence = ++latest.current;
    setRequired("loading");
    let next: Requirement;
    try {
      next = (await read()).requirement.required;
    } catch {
      // La escritura ya terminó. Un fallo de lectura no debe provocar otro envío.
      next = "unknown";
    }
    if (sequence === latest.current) setRequired(next);
  }

  function onSubmitError(error: unknown): never {
    if (
      error instanceof ApiFailure &&
      error.status === 422 &&
      error.fields.answer
    )
      void refresh();
    throw error;
  }

  return { hint: hint(required), setRequired, refresh, onSubmitError };
}
