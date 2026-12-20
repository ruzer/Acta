import { z } from "zod";

const id = z.uuid().toLowerCase();
const version = z.int().min(0).max(2147483647);
const count = z.int().min(0).max(500);
const hash = z.string().regex(/^[0-9a-f]{64}$/);
const ids = z.array(id).max(500).transform(values => values.sort());
export const params = z.strictObject({ projectId: id, id });
export const query = z.strictObject({});
const delta = z.strictObject({
  expectedVersion: version,
  addQuestionIds: ids,
  removeQuestionIds: ids,
});
function validDelta(d: z.output<typeof delta>) {
  const all = [...d.addQuestionIds, ...d.removeQuestionIds];
  return all.length > 0 && all.length <= 500 && new Set(all).size === all.length;
}
const reason = "Elige de 1 a 500 preguntas distintas sin repetirlas entre listas.";
export const preview = delta.refine(validDelta, reason);
export const confirm = delta.extend({
  requestId: id,
  previewHash: hash,
}).refine(validDelta, reason);

const item = z.strictObject({
  questionId: id,
  required: z.boolean(),
  hasDraft: z.boolean(),
  hasSubmission: z.boolean(),
});
const rows = z.array(item).max(500);
const counts = z.strictObject({
  activeBefore: count,
  activeAfter: count,
  historicalAfter: count,
});
export const previewResult = z.strictObject({
  invitationId: id,
  expectedVersion: version,
  previewHash: hash,
  added: rows,
  reactivated: rows,
  removed: rows,
  unchanged: rows,
  counts,
});
export const confirmResult = z.strictObject({
  invitationId: id,
  requestId: id,
  lockVersion: version,
  counts,
});
