import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import * as C from "@requirements/contracts";
import { api, exchangeRequest, exchangeFetch, saveDownload } from "../api";
import {
  Alert,
  Button,
  Checkbox,
  ErrorState,
  Input,
  LoadingState,
  Select,
} from "../ui";
import { PageHeader } from "../ui/semantic";
import minimalTemplateUrl from "../../../../examples/questionnaire-template.minimal.json?url";
import fullTemplateUrl from "../../../../examples/questionnaire-template.full.json?url";
import { plural } from "../ui/plural";
import { csvQuestionnaire } from "../questionnaire-csv";
import csvTemplateUrl from "../../../../examples/questionnaire-template.csv?url";

function importIssueContext(path: string): string {
  const parts = path.split("/").slice(1);
  const collections: Record<string, string> = {
    questions: "Pregunta",
    sections: "Tema",
    areas: "Área",
    conditions: "Condición",
    traceabilityReferences: "Referencia",
    options: "Opción",
    references: "Referencia",
    rows: "Fila",
    columns: "Columna",
  };
  const fields: Record<string, string> = {
    externalId: "Identificador externo",
    sectionExternalId: "Tema de destino",
    responsibleAreaCode: "Área responsable",
    type: "Tipo de respuesta",
    required: "Obligatoriedad",
    priority: "Prioridad",
    order: "Orden",
    title: "Título",
    question: "Enunciado",
    helpText: "Ayuda",
    options: "Opciones",
    config: "Configuración de respuesta",
    code: "Código",
    name: "Nombre",
    value: "Valor",
    label: "Texto visible",
    url: "Enlace",
    groupParentExternalId: "Pregunta principal",
    operator: "Condición",
    parentQuestionExternalId: "Pregunta que activa la condición",
    childQuestionExternalId: "Pregunta dependiente",
  };
  const context: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const key = parts[i] ?? "";
    const label = Object.hasOwn(collections, key)
      ? collections[key]
      : undefined;
    const next = parts[i + 1];
    if (label && next && /^\d+$/.test(next)) {
      context.push(`${label} ${Number(next) + 1}`);
      i++;
    } else if (parts[i] === "project") context.push("Proyecto");
  }
  const fieldKey = parts.at(-1) ?? "";
  const field = Object.hasOwn(fields, fieldKey) ? fields[fieldKey] : undefined;
  if (field) context.push(field);
  return context.join(" · ") || "Archivo";
}
const countLabels = {
  projects: "Proyecto",
  sections: "Temas",
  questions: "Preguntas",
  options: "Opciones",
  conditions: "Condiciones",
  references: "Referencias",
  links: "Enlaces",
  areas: "Áreas nuevas",
};
export function ImportStructure() {
  const { projectId = "" } = useParams(),
    client = useQueryClient();
  // The file must repeat this project's identifier exactly; the listing already
  // delivers it, so the page can say it instead of sending people to find it.
  const projects = useQuery({
    queryKey: ["projects"],
    queryFn: () => api("projects"),
  });
  const structure = useQuery({
    queryKey: ["questionnaire", projectId],
    queryFn: () => api("questionnaire", { projectId }),
    staleTime: 0,
  });
  const hasStructure =
    !!structure.data &&
    (structure.data.sections.length > 0 ||
      structure.data.questions.length > 0 ||
      structure.data.references.length > 0);
  const unavailable = !structure.data || !!structure.error || hasStructure;
  const importBlock = !structure.isPending &&
    unavailable && {
      describedBy: "import-unavailable-reason",
      reason: hasStructure
        ? "Este proyecto ya contiene estructura. La importación requiere un proyecto vacío."
        : "No se pudo comprobar si el proyecto está vacío. Vuelve a cargar su información antes de importar.",
    };
  const projectExternalId = projects.data?.find(
    (p) => p.id === projectId,
  )?.externalId;
  const [file, setFile] = useState<File>(),
    [preparedFile, setPreparedFile] = useState<File>(),
    [preview, setPreview] = useState<z.infer<typeof C.importPreviewView>>(),
    [result, setResult] = useState<z.infer<typeof C.importResultView>>(),
    [areas, setAreas] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [sourceProject, setSourceProject] = useState("");
  const requestId = useRef(crypto.randomUUID()),
    heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (preview) heading.current?.focus();
  }, [preview]);
  async function review(selected = file) {
    if (!selected || unavailable) return;
    setBusy(true);
    setError("");
    setPreview(undefined);
    setAreas(false);
    try {
      let payload = selected;
      let location: ((path: string) => string) | undefined;
      if (/\.csv$/i.test(selected.name)) {
        const project = projects.data?.find((p) => p.id === projectId);
        if (!project)
          throw new Error(
            "No se pudo consultar el proyecto. Vuelve a intentarlo.",
          );
        const catalog = await api("areas");
        // El catálogo existente devuelve hasta 500 áreas; no adivinar cuáles faltan.
        if (catalog.length >= 500)
          throw new Error(
            "El catálogo de áreas es demasiado grande para resolver nombres con seguridad. Utiliza la plantilla JSON con los códigos de área.",
          );
        const converted = csvQuestionnaire(
          new Uint8Array(await selected.arrayBuffer()),
          {
            externalId: project.externalId,
            name: project.name,
            description: project.description,
          },
          catalog,
        );
        payload = new File([converted.json], "questionnaire-template.json", {
          type: "application/json",
        });
        location = converted.location;
      }
      setPreparedFile(payload);
      const p = await exchangeRequest(
        projectId,
        "imports/preview",
        C.importPreviewView,
        { file: payload },
      );
      setPreview(
        location
          ? {
              ...p,
              errors: p.errors.map((issue) => ({
                ...issue,
                message: `${location!(issue.path)}: ${issue.message}`,
              })),
              warnings: p.warnings.map((issue) => ({
                ...issue,
                message: `${location!(issue.path)}: ${issue.message}`,
              })),
            }
          : p,
      );
      requestId.current = crypto.randomUUID();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function reuse() {
    if (!sourceProject || unavailable) return;
    setBusy(true);
    setError("");
    setPreview(undefined);
    try {
      const target = projects.data?.find((p) => p.id === projectId);
      if (!target)
        throw new Error(
          "No se pudo consultar el proyecto. Vuelve a intentarlo.",
        );
      const response = await exchangeFetch(
        sourceProject,
        "questionnaire-template",
        { query: { format: "json" } },
      );
      const template = C.templateInput.parse(await response.json());
      template.project = {
        externalId: target.externalId,
        name: target.name,
        description: target.description,
      };
      const selected = new File(
        [JSON.stringify(template)],
        "cuestionario-plantilla.json",
        { type: "application/json" },
      );
      setFile(selected);
      await review(selected);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!file || !preview || unavailable) return;
    setBusy(true);
    setError("");
    try {
      const r = await exchangeRequest(
        projectId,
        "imports/confirm",
        C.importResultView,
        {
          file: preparedFile ?? file,
          command: C.importConfirmInput.parse({
            payloadHash: preview.payloadHash,
            expectedProjectVersion: preview.expectedProjectVersion,
            requestId: requestId.current,
            createMissingAreas: areas,
          }),
        },
      );
      setResult(r);
      void client.invalidateQueries();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeader
        title="Importar cuestionario"
        lead="Carga temas y preguntas en un proyecto vacío. Primero revisas el archivo; al confirmar, las preguntas quedan en borrador."
      />
      {error && <Alert error>{error}</Alert>}
      {result ? (
        <>
          <Alert>
            Importación completada:{" "}
            {plural(result.counts.questions, "pregunta")} y{" "}
            {plural(result.counts.sections, "tema")}.
          </Alert>
          <Link to={`/projects/${projectId}/editor`}>
            Revisar estructura importada
          </Link>
        </>
      ) : (
        <>
          {structure.isPending && <LoadingState />}
          {structure.error && (
            <ErrorState
              error={structure.error}
              retry={() => void structure.refetch()}
            />
          )}
          {importBlock && !hasStructure && (
            <p id="import-unavailable-reason" className="hint">
              {importBlock.reason}
            </p>
          )}
          {hasStructure && (
            <Alert>
              <p id="import-unavailable-reason">
                Este proyecto ya contiene estructura. La importación requiere un
                proyecto vacío.
              </p>
              <Link to={`/projects/${projectId}/editor`}>
                Ir al cuestionario
              </Link>
            </Alert>
          )}
          {hasStructure && <TemplateDownload projectId={projectId} />}
          {!hasStructure && (
            <section aria-labelledby="reuse-questionnaire">
              <h2 id="reuse-questionnaire">
                Usar el cuestionario de otro proyecto
              </h2>
              <p>
                Solo se copiará la estructura. Revisa la vista previa antes de
                confirmar; no se copian personas, respuestas ni archivos.
              </p>
              <Select
                label="Proyecto de origen"
                value={sourceProject}
                disabled={busy || structure.isPending}
                aria-busy={busy || structure.isPending}
                unavailable={importBlock}
                onChange={(e) => {
                  setSourceProject(e.target.value);
                  setPreview(undefined);
                }}
              >
                <option value="">Elige un proyecto</option>
                {projects.data
                  ?.filter(
                    (p) =>
                      p.id !== projectId &&
                      (p.role === "ADMIN" || p.role === "ANALYST") &&
                      p.questionCount > 0,
                  )
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.externalId})
                    </option>
                  ))}
              </Select>
              <Button
                disabled={busy || structure.isPending}
                aria-busy={busy || structure.isPending}
                unavailable={
                  importBlock ||
                  (!sourceProject && {
                    reason:
                      "Elige un proyecto de origen para revisar su cuestionario.",
                  })
                }
                onClick={() => void reuse()}
              >
                Revisar este cuestionario
              </Button>
            </section>
          )}
          <section aria-labelledby="import-csv-guide">
            <h2 id="import-csv-guide">Preparar tu cuestionario</h2>
            <ol>
              <li>
                <a href={csvTemplateUrl} download="questionnaire-template.csv">
                  Descargar plantilla CSV
                </a>{" "}
                y abrirla en tu hoja de cálculo.
              </li>
              <li>
                Completa una fila por pregunta. Conserva los encabezados y usa
                las columnas como se explica abajo.
              </li>
              <li>
                Guarda el archivo como CSV UTF-8. Selecciónalo aquí y pulsa
                Revisar archivo antes de confirmar.
              </li>
            </ol>
            <dl>
              {[
                ["Tema", "Agrupa las preguntas sobre un mismo asunto."],
                [
                  "Código",
                  "Una clave distinta por pregunta, por ejemplo REQ-001. Consérvala como texto.",
                ],
                [
                  "Pregunta",
                  "El enunciado completo que responderá la persona.",
                ],
                [
                  "Texto de ayuda",
                  "Una explicación adicional; puedes dejarla vacía.",
                ],
                ["Tipo", "Sí/No, Texto corto, Texto largo, Fecha o Número."],
                [
                  "Obligatoria",
                  "Sí o No. Es el valor inicial al asignar. Importar no asigna personas.",
                ],
                [
                  "Área responsable",
                  "El nombre del área que revisará la pregunta; no asigna personas.",
                ],
                [
                  "Título",
                  "Un encabezado breve y opcional. Si falta, Acta lo obtiene de la pregunta.",
                ],
              ].map(([name, help]) => (
                <div key={name}>
                  <dt>
                    <strong>{name}</strong>
                  </dt>
                  <dd>{help}</dd>
                </div>
              ))}
            </dl>
            <p>
              Los nombres de temas y áreas no distinguen mayúsculas, acentos ni
              espacios sobrantes. Las filas totalmente vacías se ignoran. Se
              conserva el nombre del proyecto. No se admiten archivos .xlsx.
            </p>
          </section>
          <details>
            <summary>Avanzado: importar con JSON</summary>
            <p>
              Para opciones, matrices, seguimientos o condiciones, utiliza JSON.
              El ejemplo mínimo tiene un tema y dos preguntas; el completo
              muestra los ocho tipos de respuesta.
            </p>
            <ul>
              <li>
                <a
                  href={minimalTemplateUrl}
                  download="questionnaire-template.minimal.json"
                >
                  Descargar ejemplo mínimo
                </a>
              </li>
              <li>
                <a
                  href={fullTemplateUrl}
                  download="questionnaire-template.full.json"
                >
                  Descargar ejemplo completo
                </a>
              </li>
            </ul>
            {projectExternalId && (
              <p>
                El archivo debe llevar <code>project.externalId</code> igual al
                identificador de este proyecto: <code>{projectExternalId}</code>
                .
              </p>
            )}
            <p>
              Copia su identificador externo exactamente en el archivo. Los
              ejemplos usan EXAMPLE-MINIMAL y EXAMPLE-FULL. El nombre y la
              descripción del archivo serán los del proyecto después de
              importar.
            </p>
            <p>
              Los temas están en <code>sections</code> y las preguntas en{" "}
              <code>questions</code>. Conserva los códigos que los relacionan.
              Cada área responsable debe figurar en <code>areas</code>: un
              Administrador puede confirmar su creación; un Analista necesita
              que ya exista con el mismo código y nombre.
            </p>
            <p>
              Guarda el archivo JSON en UTF-8, selecciónalo y pulsa Revisar
              archivo. Si corriges algo, vuelve a seleccionarlo. No se mezclan
              ni reemplazan cuestionarios existentes. El JSON de exportación no
              es una plantilla de importación.
            </p>
          </details>
          <h2>1. Seleccionar archivo</h2>
          <Input
            label="Archivo CSV o JSON"
            type="file"
            accept=".json,.csv,application/json,text/csv"
            disabled={busy || structure.isPending}
            aria-busy={busy || structure.isPending}
            unavailable={importBlock}
            hint="Máximo 5 MiB. No incluye respuestas ni participantes."
            onChange={(e) => {
              const f = e.target.files?.[0];
              setPreview(undefined);
              setPreparedFile(undefined);
              setAreas(false);
              setError("");
              if (f && f.size > 5 * 1024 * 1024) {
                setError("El archivo supera 5 MiB.");
                setFile(undefined);
              } else if (f && !/\.(json|csv)$/i.test(f.name)) {
                setError("Selecciona un archivo CSV UTF-8 o JSON.");
                setFile(undefined);
              } else setFile(f);
            }}
          />
          <Button
            disabled={busy || structure.isPending}
            aria-busy={busy || structure.isPending}
            unavailable={
              importBlock ||
              (!file && {
                reason: "Selecciona un archivo CSV o JSON antes de revisarlo.",
              })
            }
            onClick={() => void review()}
          >
            {busy ? "Procesando…" : "Revisar archivo"}
          </Button>
          {preview && (
            <section aria-label="Vista previa" className="import-preview">
              <h2 ref={heading} tabIndex={-1}>
                2. Revisar importación
              </h2>
              <h3>{preview.projectName}</h3>
              <p>
                {plural(preview.errors.length, "error", "errores")} ·{" "}
                {plural(preview.warnings.length, "advertencia")}
              </p>
              <dl className="import-counts">
                {Object.entries(preview.counts).map(([key, value]) => (
                  <div key={key}>
                    <dt>{countLabels[key as keyof typeof countLabels]}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {[
                ...preview.errors.map((issue) => ({ issue, error: true })),
                ...preview.warnings.map((issue) => ({ issue, error: false })),
              ].map(({ issue, error }, i) => (
                <div className={error ? "alert error" : "alert"} key={i}>
                  <p>
                    <strong>{importIssueContext(issue.path)}</strong>
                  </p>
                  <p>{issue.message}</p>
                  {issue.path === "/project/externalId" &&
                    projectExternalId && (
                      <p>
                        Identificador de este proyecto:{" "}
                        <code>{projectExternalId}</code>.
                      </p>
                    )}
                  <details>
                    <summary>Detalles técnicos</summary>
                    <code>{issue.path || "/"}</code>
                  </details>
                </div>
              ))}
              {!!preview.missingAreas.length && (
                <>
                  <h3>Áreas faltantes</h3>
                  <ul>
                    {preview.missingAreas.map((a) => (
                      <li key={a.code}>
                        {a.name} ({a.code})
                      </li>
                    ))}
                  </ul>
                  {preview.canConfirm && (
                    <Checkbox
                      label="Confirmo crear estas áreas en la institución"
                      checked={areas}
                      disabled={busy}
                      aria-busy={busy}
                      onChange={(e) => setAreas(e.target.checked)}
                    />
                  )}
                </>
              )}
              <details>
                <summary>Identidad del archivo</summary>
                <p className="break-word">SHA-256: {preview.payloadHash}</p>
              </details>
              <h2>3. Confirmar</h2>
              <p>
                Se crearán los elementos mostrados en una sola operación.
                Después podrás asignar participantes y publicar.
              </p>
              <Button
                disabled={busy || structure.isPending}
                aria-busy={busy || structure.isPending}
                unavailable={
                  importBlock ||
                  (!preview.canConfirm
                    ? {
                        reason:
                          "Resuelve los errores indicados en la vista previa y vuelve a revisar el archivo.",
                      }
                    : preview.missingAreas.length > 0 && !areas
                      ? {
                          reason:
                            "Confirma la creación de las áreas faltantes antes de importar.",
                        }
                      : false)
                }
                onClick={() => void confirm()}
              >
                Confirmar importación
              </Button>
            </section>
          )}
        </>
      )}
    </>
  );
}
export function ExportProject() {
  const { projectId = "" } = useParams(),
    [format, setFormat] = useState<"JSON" | "CSV" | "MARKDOWN">("JSON"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const q = useQuery({
    queryKey: ["projects"],
    queryFn: () => api("projects"),
  });
  if (q.isPending) return <LoadingState />;
  if (q.error) return <ErrorState error={q.error} />;
  const project = q.data.find((p) => p.id === projectId),
    viewer = project?.role === "VIEWER";
  if (!project || project.role === "STAKEHOLDER")
    return (
      <ErrorState
        error={new Error("Tu perfil no permite exportar este proyecto.")}
      />
    );
  async function download() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await exchangeFetch(projectId, "exports", {
        input: C.exportInput.parse({
          format: viewer ? "JSON" : format,
          ...(!viewer && format === "CSV" ? { csvHeaders: "es-MX" } : {}),
          scope: viewer ? "validated-decisions" : "full",
          requestId: crypto.randomUUID(),
        }),
      });
      saveDownload(
        await r.blob(),
        `proyecto.${format === "JSON" ? "json" : format === "CSV" ? "csv" : "md"}`,
      );
      setNotice("Archivo generado. Revisa las descargas de tu navegador.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {viewer && (
        <Link className="back" to={`/projects/${projectId}`}>
          ← Volver al proyecto
        </Link>
      )}
      <PageHeader
        title="Exportar proyecto"
        lead={
          viewer
            ? "JSON de decisiones vigentes: incluye únicamente decisiones y fuentes autorizadas. No incluye historial privado."
            : "Descarga el estado funcional de este proyecto."
        }
      />
      {error && <Alert error>{error}</Alert>}
      {notice && <Alert>{notice}</Alert>}
      {viewer ? null : (
        <>
          <Select
            label="Formato de exportación"
            value={format}
            disabled={busy}
            aria-busy={busy}
            onChange={(e) => setFormat(e.target.value as typeof format)}
          >
            <option value="JSON">JSON completo</option>
            <option value="CSV">CSV de estado</option>
            <option value="MARKDOWN">Markdown para revisión</option>
          </Select>
          <p>
            {format === "JSON"
              ? "Historial funcional autorizado, estructura y fuentes. Útil para procesamiento de datos."
              : format === "CSV"
                ? "Una fila por pregunta con estado, validación y referencias. Útil para hojas de cálculo."
                : "Documento legible con respuestas enviadas, decisión vigente y evidencia. Útil para revisión humana."}
          </p>
        </>
      )}
      <p>
        Una exportación funcional no es un backup completo. Los archivos de
        evidencia no se incrustan; sus descargas requieren autorización.
      </p>
      {!viewer && <TemplateDownload projectId={projectId} />}
      <Button disabled={busy} aria-busy={busy} onClick={() => void download()}>
        {busy ? "Generando archivo…" : "Descargar exportación"}
      </Button>
    </>
  );
}

function TemplateDownload({ projectId }: { projectId: string }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function download() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await exchangeFetch(
        projectId,
        "questionnaire-template",
        { query: { format: "csv" } },
      );
      const json = response.headers
        .get("content-type")
        ?.includes("application/json");
      saveDownload(
        await response.blob(),
        `cuestionario-plantilla.${json ? "json" : "csv"}`,
      );
      setNotice(
        json
          ? "Plantilla descargada en JSON para conservar toda la estructura. En el proyecto nuevo puedes usar «Usar el cuestionario de otro proyecto» sin editar archivos."
          : "Plantilla CSV descargada. Puedes importarla en un proyecto vacío.",
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Reutilizar cuestionario">
      <h2>Reutilizar cuestionario</h2>
      <p>
        La plantilla contiene preguntas, temas y sus reglas, sin respuestas ni
        personas. Se elige CSV cuando conserva la estructura; en los demás casos
        se usa JSON.
      </p>
      {error && <Alert error>{error}</Alert>}
      {notice && <p role="status">{notice}</p>}
      <Button disabled={busy} aria-busy={busy} onClick={() => void download()}>
        Descargar este cuestionario como plantilla
      </Button>
    </section>
  );
}
