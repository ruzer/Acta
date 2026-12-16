import { useId } from "react";
import { ResponseContent, ResponseQuestionView } from "@requirements/contracts";
import {
  Button,
  Checkbox,
  Input,
  Radio,
  Select,
  Textarea,
  type ControlAvailability,
} from "../ui";
import { requireAvailability, requireReason } from "../ui/control-availability";
type Value = ResponseContent["answer"];
export { answerDisplay as answerText } from "../answer-display";
export function AnswerControl({
  question: q,
  requirementHint,
  value,
  onChange,
  error,
  disabled = false,
  "aria-busy": busy = false,
  unavailable,
  compact = false,
}: {
  question: ResponseQuestionView;
  requirementHint?: string;
  value: Value;
  onChange: (a: Value) => void;
  error?: string;
  compact?: boolean;
} & ControlAvailability) {
  requireAvailability({ disabled, "aria-busy": busy });
  requireReason(unavailable);
  const id = useId(),
    cfg = q.config || {};
  const reasonId = unavailable
    ? unavailable.describedBy || id + "-unavailable"
    : undefined;
  const groupedRestriction = unavailable && {
    ...unavailable,
    describedBy: reasonId,
  };
  const groupReason = unavailable && !unavailable.describedBy && (
    <p id={reasonId} className="hint">
      {unavailable.reason}
    </p>
  );
  const hint =
    requirementHint ??
    (compact && q.required
      ? "Obligatoria para enviar."
      : q.required
        ? "Necesaria para enviar. Puedes guardar un borrador incompleto."
        : "Opcional. Si la envías sin valor, explica el motivo en el comentario.");
  // El error sustituye a la ayuda del campo. Conserva aparte la indicación actual.
  const requirementOnError = error && requirementHint && (
    <p className="hint" aria-live="polite">
      {requirementHint}
    </p>
  );
  if (q.type === "SHORT_TEXT" || q.type === "LONG_TEXT") {
    const text = typeof value === "string" ? value : "";
    const maximum = Number(
      cfg.maxLength ?? (q.type === "SHORT_TEXT" ? 500 : 10000),
    );
    const showCount = q.type === "SHORT_TEXT" || text.length >= maximum * 0.8;
    return (
      <>
        <Textarea
          label="Tu respuesta"
          value={text}
          onChange={(e) => onChange(e.target.value)}
          maxLength={maximum}
          rows={q.type === "SHORT_TEXT" ? (compact ? 2 : 3) : 7}
          error={error}
          hint={hint}
          disabled={disabled}
          aria-busy={busy}
          unavailable={unavailable}
        />
        {requirementOnError}
        {showCount && (
          <p className="hint">
            {text.length}/{maximum} caracteres
          </p>
        )}
        <p
          className={text.length >= maximum ? "hint" : "sr-only"}
          aria-live="polite"
        >
          {text.length >= maximum
            ? `Llegaste al máximo de ${maximum} caracteres.`
            : ""}
        </p>
      </>
    );
  }
  if (q.type === "DATE") {
    const calendar = (date: string) => date.split("-").reverse().join("/");
    const bounds = [
      typeof cfg.min === "string" ? `Desde el ${calendar(cfg.min)}.` : "",
      typeof cfg.max === "string" ? `Hasta el ${calendar(cfg.max)}.` : "",
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <>
        <Input
          label="Tu respuesta: fecha"
          type="date"
          value={typeof value === "string" ? value : ""}
          min={typeof cfg.min === "string" ? cfg.min : undefined}
          max={typeof cfg.max === "string" ? cfg.max : undefined}
          onChange={(e) => onChange(e.target.value || null)}
          error={error}
          hint={[hint, bounds].filter(Boolean).join(" ")}
          disabled={disabled}
          aria-busy={busy}
          unavailable={unavailable}
        />
        {requirementOnError}
        {error && bounds && <p className="hint">{bounds}</p>}
      </>
    );
  }
  if (q.type === "NUMBER") {
    const bounds = [
      typeof cfg.min === "number" ? `Mínimo: ${cfg.min}.` : "",
      typeof cfg.max === "number" ? `Máximo: ${cfg.max}.` : "",
      cfg.integer === true ? "Solo números enteros." : "",
    ]
      .filter(Boolean)
      .join(" ");
    return (
      <>
        <Input
          label="Tu respuesta: número"
          type="text"
          inputMode="decimal"
          value={
            typeof value === "number" || typeof value === "string" ? value : ""
          }
          onChange={(e) => onChange(e.target.value || null)}
          error={error}
          hint={[
            hint,
            bounds,
            cfg.integer === true
              ? ""
              : "Usa punto decimal; hasta seis decimales.",
          ]
            .filter(Boolean)
            .join(" ")}
          disabled={disabled}
          aria-busy={busy}
          unavailable={unavailable}
        />
        {requirementOnError}
        {error && bounds && <p className="hint">{bounds}</p>}
      </>
    );
  }
  if (q.type === "MATRIX") {
    const matrix = cfg as {
      rows: { key: string; label: string }[];
      columns: { key: string; label: string }[];
    };
    const values =
      typeof value === "object" && value !== null && !Array.isArray(value)
        ? value
        : {};
    return (
      <fieldset
        disabled={disabled}
        aria-busy={busy}
        aria-describedby={[id, reasonId].filter(Boolean).join(" ")}
      >
        <legend>Tu respuesta por fila</legend>
        {groupReason}
        <p id={id} className={error ? "field-error" : "hint"}>
          {error || hint}
        </p>
        {requirementOnError}
        <div className="matrix-fields">
          {matrix.rows.map((row) => (
            <Select
              key={row.key}
              label={row.label}
              unavailable={groupedRestriction}
              value={Object.hasOwn(values, row.key) ? values[row.key] : ""}
              onChange={(e) => {
                const next = { ...values };
                if (e.target.value)
                  Object.defineProperty(next, row.key, {
                    value: e.target.value,
                    enumerable: true,
                    configurable: true,
                    writable: true,
                  });
                else delete next[row.key];
                onChange(next);
              }}
            >
              <option value="">Sin selección</option>
              {matrix.columns.map((col) => (
                <option key={col.key} value={col.key}>
                  {col.label}
                </option>
              ))}
            </Select>
          ))}
        </div>
      </fieldset>
    );
  }
  const selected = Array.isArray(value) ? value : [];
  const maximum = Number(cfg.maxSelections ?? q.options.length);
  const minimum = Number(cfg.minSelections ?? 0);
  const atMaximum = q.type === "MULTIPLE_CHOICE" && selected.length >= maximum;
  const selectionRule =
    minimum > 0
      ? `Elige de ${minimum} a ${maximum} opciones.`
      : `Elige hasta ${maximum} ${maximum === 1 ? "opción" : "opciones"}.`;
  return (
    <fieldset
      className={
        compact && q.type === "YES_NO" ? "participant-yesno" : undefined
      }
      disabled={disabled}
      aria-busy={busy}
      aria-describedby={[
        q.type === "MULTIPLE_CHOICE"
          ? `${id} ${id}-rules ${id}-count${atMaximum ? ` ${id}-maximum` : ""}`
          : id,
        reasonId,
      ]
        .filter(Boolean)
        .join(" ")}
      aria-invalid={!!error}
    >
      <legend>Tu respuesta</legend>
      {groupReason}
      <p id={id} className={error ? "field-error" : "hint"}>
        {error || hint}
      </p>
      {requirementOnError}
      {q.type === "MULTIPLE_CHOICE" && (
        <>
          <p id={id + "-rules"} className="hint">
            {selectionRule}
          </p>
          <p id={id + "-count"} className="hint" aria-live="polite">
            Marcadas {selected.length} de {maximum}
          </p>
          {atMaximum && (
            <p id={id + "-maximum"} className="hint">
              Quita una opción para elegir otra.
            </p>
          )}
        </>
      )}
      {q.type === "YES_NO" ? (
        <>
          <Radio
            unavailable={groupedRestriction}
            name={id}
            label="Sí"
            checked={value === true}
            onChange={() => onChange(true)}
          />
          <Radio
            unavailable={groupedRestriction}
            name={id}
            label="No"
            checked={value === false}
            onChange={() => onChange(false)}
          />
          {compact ? (
            value !== null && (
              <Button
                unavailable={groupedRestriction}
                className="participant-text-button participant-clear"
                onClick={() => onChange(null)}
              >
                Quitar selección
              </Button>
            )
          ) : (
            <Radio
              unavailable={groupedRestriction}
              name={id}
              label="Sin selección"
              checked={value === null}
              onChange={() => onChange(null)}
            />
          )}
        </>
      ) : q.type === "SINGLE_CHOICE" ? (
        <>
          {compact ? (
            value !== null && (
              <Button
                unavailable={groupedRestriction}
                className="participant-text-button participant-clear"
                onClick={() => onChange(null)}
              >
                Quitar selección
              </Button>
            )
          ) : (
            <Radio
              unavailable={groupedRestriction}
              name={id}
              label="Sin selección"
              checked={value === null}
              onChange={() => onChange(null)}
            />
          )}
          {q.options.map((o) => (
            <Radio
              unavailable={groupedRestriction}
              key={o.value}
              name={id}
              label={o.label}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
            />
          ))}
        </>
      ) : (
        q.options.map((o) => (
          <Checkbox
            key={o.value}
            label={o.label}
            checked={Array.isArray(value) && value.includes(o.value)}
            unavailable={
              groupedRestriction ||
              (atMaximum &&
                !selected.includes(o.value) && {
                  reason: "Quita una opción para elegir otra.",
                  describedBy: id + "-maximum",
                })
            }
            aria-describedby={atMaximum ? id + "-maximum" : undefined}
            onChange={(e) =>
              onChange(
                e.target.checked
                  ? [...(Array.isArray(value) ? value : []), o.value]
                  : (Array.isArray(value) ? value : []).filter(
                      (v) => v !== o.value,
                    ),
              )
            }
          />
        ))
      )}
    </fieldset>
  );
}
