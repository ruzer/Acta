# Continuidad de participación e invitaciones

Refs #173. **Especificación de la etapa B.** El propietario aprobó las decisiones 1–4 el 18 de diciembre de 2026. La fusión por el propietario del PR de esta etapa constituye la aprobación expresa exclusivamente del SQL y los contratos de este documento. Hasta esa fusión, ambos quedan pendientes de aprobación. Este PR solo contiene documentación. La migración y el código se escribirán en otra entrega.

## Decisiones y límites

1. Conservar el respondiente y la membresía actuales como participación estable; separar conceptualmente participación, cuenta opcional y credencial privada.
2. Agregar una operación específica con vista previa para agregar, retirar y reactivar preguntas, sin usar el lote de cuentas.
3. Conservar el alcance histórico inmutable y el máximo de **500 preguntas distintas acumuladas**, incluidas las retiradas. Retirar no libera cupo. Rechazar el cambio completo si supera el límite.
4. Las asignaciones nuevas toman el valor vigente de la pregunta; las reactivadas conservan su elección anterior. Cualquier sustitución exige elección explícita y vista previa, según #177.
5. **Pendiente.** Vincular una cuenta requeriría una comprobación explícita de identidad y una decisión independiente. No consolidar historiales automáticamente.

**Decisión 5 pendiente de diseño y aprobación propios.** No se vinculan cuentas ni se combinan historiales en esta entrega.

## Base comprobada y contraste de la historia

Base de la especificación y de los ensayos: `6b4d245b327ed86771d2821f718a0647b066f3d4`. La prueba real del segundo comentario de #173 pertenece a v0.12.0 y no se presenta como prueba nueva.

| Punto de la historia y comentarios | Implementación actual | Propuesta |
| --- | --- | --- |
| Identidad y membresía | Crear genera usuario invitationOnly, membresía y asignaciones | Reutilizarlos, sin duplicar respuestas |
| Alcance sellado | invitation_scope_creation_only bloquea insertar después del sellado; invitation_scope_immutable bloquea modificar y borrar | Migración acotada para agregar, sin borrar filas históricas |
| Tope | require_invitation_sealed exige 1–500 filas al confirmar cambios de invitación | Mantener 500 acumuladas y comprobar también toda inserción nueva |
| Acceso | Alcance y asignación activa se comprueban en el grafo; revisión y Participación filtran asignaciones activas | Retirar desactiva la asignación; conservar historial para revisión autorizada |
| Renovar | Rota token, cambia vigencia y revoca sesiones; rechaza invitación revocada | Conservar este comportamiento |
| Obligatoriedad | #212 crea asignaciones con required de la última revisión de cada pregunta | El comentario antiguo sobre false ya no describe main; seguir #177 |
| Lotes | Excluyen invitados deliberadamente | Operación específica, sin alterar el lote |
| Cuenta opcional | No existe vinculación que unifique ambas entradas | Diseñar relación explícita; nunca convertir invitationOnly en cuenta |

Fuentes locales: [servicio de invitaciones](../app/backend/src/invitations/invitations.service.ts), [disparadores](../app/backend/prisma/migrations/202610060001_response_invitations/migration.sql), [acceso por sesión](../app/backend/src/common/invitation-access.ts), [grafo](../app/backend/src/responses/response-graph.ts), [respuestas](../app/backend/src/responses/responses.service.ts), [revisión](../app/backend/src/review/review-state.ts), [Participación](../app/backend/src/visibility/participation.ts).

Las escrituras reutilizan los servicios de respuesta y evidencia. El ensayo cubre las carreras indicadas más abajo. La regresión completa de todas las vías de acceso seguirá siendo obligatoria al implementar.

## Recorrido propuesto y avance de 30 a 60 preguntas

Una persona invitada tiene 30 preguntas, borradores y envíos con evidencia. El equipo publica otras 30; nada se asigna automáticamente. En la futura ficha de la invitación abre «Administrar preguntas», selecciona las nuevas y revisa agregadas, retiradas, reactivadas y sin cambios, con sus valores obligatorios u opcionales. Confirma 30 altas. La misma invitación, respondiente y membresía conservan todo lo anterior; el enlace vigente muestra las 30 nuevas pendientes. No hace falta distribuir otro enlace. El equipo comunica las nuevas tareas por su canal habitual, sin correo automático.

Retirar muestra advertencia si hay borrador o envío y desactiva la asignación, sin eliminar filas de alcance, respuestas, revisiones, evidencia o aclaraciones. Una sesión abierta pierde inmediatamente el permiso en la siguiente petición; una escritura concurrente se serializa con el cambio. Reactivar recupera la misma asignación y contenido, sin sobrescribir respuestas ni elección de obligatoriedad.

El progreso actual cuenta asignaciones activas y preguntas elegibles conforme a publicación, condiciones y reglas actuales de #177. Lo retirado queda como historial, identificado como tal en revisión autorizada. Agregar pendientes puede reducir el porcentaje sin perder respuestas. Mostrar cantidades antes/después y explicar el cambio de denominador; no alterar exportes históricos ni decisiones ya registradas.

Editar preguntas no cambia token, caducidad ni revocación. Puede prepararse el alcance de una invitación vencida, pero para responder hay que renovarla explícitamente. Se rechazan cambios en invitaciones revocadas. Renovar invalida enlace y sesiones anteriores, conserva preguntas y avance, y no deshace revocación.

## Contrato final para revisión

La primera entrega será para invitaciones **sin cuenta**. Las dos operaciones son POST en
`/api/v1/projects/:projectId/invitations/:id/questions`, con los sufijos
`/preview` y `/confirm`. El primer identificador es el proyecto y el segundo la
invitación. Ambas devuelven 200 en caso de éxito y usan los controles de sesión,
origen y CSRF de las operaciones de gestión. Exigen cuenta activa con membresía
activa ADMIN o ANALYST del proyecto. Administrar la institución por sí solo no basta.
La sesión del enlace no puede usarlas. Ninguna devuelve el enlace.

Esquemas para el [paquete compartido](../packages/contracts/src/index.ts).
`params` y `query` son comunes. La vista previa recibe `preview` y devuelve
`previewResult`. La confirmación recibe `confirm` y devuelve `confirmResult`.
Las dos listas son obligatorias, incluso cuando una está vacía.

```ts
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
```

### Qué se compara

- `expectedVersion` es el `lockVersion` de la invitación. La vista previa lee una instantánea consistente, sin escrituras. Clasifica cada alta como nueva o reactivación. Una alta ya activa o una baja que no está activa indica una selección desactualizada. Rechazar el cambio entero.
- `added`, `reactivated`, `removed` y `unchanged` son listas disjuntas ordenadas por UUID. La última solo contiene las activas conservadas. Las retiradas antiguas que siguen inactivas solo cuentan para el cupo. Mostrar el título del cuestionario autorizado y avisar si hay borrador o envío, sin devolver las respuestas. Ambas marcas pueden ser verdaderas.
- `activeBefore` cuenta las activas anteriores. `activeAfter` resta bajas y suma altas y reactivaciones. `historicalAfter` cuenta las filas históricas más las altas nuevas. Ningún total supera 500. Se puede retirar la última activa sin borrar el historial ni revocar el enlace. Mostrar «Por ahora no tienes preguntas asignadas» y ocultar el porcentaje con denominador cero.
- Para cada alta nueva, `required` procede de la última revisión publicada. Para reactivadas, retiradas y conservadas se toma la asignación original. Esta operación no admite sustituciones. Comprobar que las nuevas y reactivadas estén publicadas, disponibles y sin disposición vigente. Validar todas las dependencias y condiciones de la selección activa final. Si una hija necesita a su padre, explicar cuál falta. No agregarlo automáticamente.
- Calcular `previewHash` con SHA-256 en hexadecimal minúsculo sobre UTF-8 de la [representación canónica](../app/backend/src/responses/response-graph.ts) del objeto `{ operation: "invitation-scope-v1", organizationId, actorId, projectId, invitationId, input, state, plan }`. `input` es el cuerpo validado de vista previa, `plan` su respuesta sin la huella. `state` incluye estado del proyecto, vigencia del enlace (fecha de vencimiento y si venció), versión de invitación y, por pregunta histórica o solicitada en orden de UUID, identificador, publicación, versión de pregunta, última revisión, disposición y condición con su padre, asignación (id, activa y obligatoria), versión de respuesta y última revisión enviada. Usar identificadores y versiones, valores nulos cuando falten y fechas UTC ISO. No incluir la hora de consulta, texto de respuestas ni credenciales. El servidor reconstruye el plan completo al confirmar.

### Errores

Se usa `errorView` de Acta, con `code`, `message`, `requestId` de la petición HTTP y `fieldErrors` opcional. No incluir el enlace ni datos de terceras personas.

| HTTP | Cuándo y qué hacer |
| --- | --- |
| 400 | UUID, formato, versión o huella inválidos, parámetros extra, selección vacía, repetida, solapada o de más de 500 cambios. Corregir los campos. |
| 401 | Falta sesión de cuenta, venció o solo existe sesión de invitación. Iniciar sesión con cuenta. |
| 403 | Miembro sin rol de gestión, contraseña temporal pendiente, origen o CSRF inválidos. |
| 404 | Proyecto inexistente, ajeno o sin membresía activa, invitación fuera del proyecto o pregunta ajena o inexistente. Mismo aviso de recurso no disponible. |
| 409 | Proyecto archivado, enlace revocado, versión o huella obsoleta, pregunta no disponible, dependencia incompleta, alta o baja incompatible, cupo acumulado excedido, versión agotada o reutilización distinta del comando. Sin escrituras. Recargar y revisar antes de volver a confirmar. |

### Confirmación atómica e idempotencia

1. Abrir una transacción READ COMMITTED. Bloquear el proyecto con [AccessService.mutate](../app/backend/src/administration/access.service.ts) y comprobar cuenta, rol, pertenencia e institución. Bloquear la invitación del proyecto con FOR UPDATE. Mantener ese orden para altas, retiros, renovación y revocación. Tomar además un bloqueo transaccional por institución, actor y `requestId` como en [altas por lote](../app/backend/src/administration/bulk-users.service.ts), compartido entre proyectos de esta operación.
2. Buscar el índice 0 de [AuditEvent](../app/backend/prisma/schema.prisma) por su clave única `(organizationId, actorId, requestId, eventIndex)`. El UUID de comando procede del cuerpo. Calcular `payloadHash` con SHA-256 de los bytes UTF-8 del objeto canónico `{ action: "INVITATION_QUESTIONS_CHANGED", projectId, invitationId, expectedVersion, addQuestionIds, removeQuestionIds, previewHash }`, con los UUID normalizados y las listas ordenadas. Consultar antes de rechazar una versión antigua. Si coinciden acción, objeto y huella, devolver el mismo `result` validado, sin repetir la operación. Otro uso devuelve 409. Nunca saltar la autorización. Si otra transacción gana la clave única, deshacer, releer con permisos vigentes y aplicar la misma regla.
3. Para un comando nuevo, comprobar sello y ausencia de revocación. Una invitación vencida se puede preparar sin extender su vigencia. Comparar versión y plan recalculado. Si excede 500 distintas, indicar cuántos lugares quedan. Retirar no libera lugares. Si algo cambió desde la vista previa, abortar sin efectos.
4. Insertar una fila de alcance y una asignación por alta. Cambiar solo la vigencia de las asignaciones retiradas o reactivadas y su fecha de actualización. Incrementar una vez la versión de la invitación, sin rotar su credencial. No alterar identidades, sesiones, respuestas, revisiones, evidencias ni aclaraciones.
5. En la misma transacción insertar un único evento con acción `INVITATION_QUESTIONS_CHANGED`, tipo `ResponseInvitation`, identificadores de invitación, actor, proyecto e institución, fecha y datos habituales del actor. En `before` y `after` registrar versiones, totales y cambios por identificador de pregunta, vigencia y obligatoriedad anterior y posterior. Guardar `payloadHash` y el recibo `confirmResult` en `result`. Usar la escritura con recibo de las operaciones idempotentes. La función genérica `audit()` por sí sola no guarda esos dos campos. No hace falta otra tabla. Nada de enlaces, códigos de acceso, nombres de destinatarios, archivos ni textos de respuestas en el evento, en errores o en registros.

### Lo que verá cada persona

En la ficha, separar «Preguntas actuales» e «Historial». Mostrar el estado del enlace y los totales antes y después. Al retirar, indicar «Tiene un borrador» o «Tiene una respuesta enviada» cuando corresponda. Ejemplo de ayuda para la entrega futura: «Si agregas preguntas, la persona conserva su enlace y sus respuestas. Si el enlace venció, renuévalo por separado. Retirar una pregunta conserva su historial y no libera un lugar». En móvil y con teclado, mantener las advertencias junto a la selección, anunciar los totales y devolver el foco al cancelar.

El [resumen actual](../app/backend/src/invitations/invitations.service.ts) usa todas las filas de alcance para `questionIds`, `total` y el estado. Al implementar, calcular esos campos y los envíos sobre las asignaciones activas. Con cero activas, mantener la precedencia de revocada o vencida y, en otro caso, usar OPENED o PENDING según la primera apertura. No mostrar «completada» por 0 de 0. La revisión autorizada deberá distinguir el historial retirado sin reabrirlo al invitado. Antes de cada lectura o escritura del invitado, comprobar vigencia, alcance y asignación activa en servidor, también en descargas y aclaraciones. La siguiente petición debe reflejar el retiro aunque la pestaña estuviera abierta.

## SQL definitivo para revisión

Crear una migración posterior a las 14 existentes **solo tras la fusión por el propietario**. No modificar una migración ya aplicada. El bloque se ensayó fuera del repositorio con el nombre `202612200001_invitation_scope_extension`. Copiar desde BEGIN hasta el salto de línea después de COMMIT, sin las cercas de Markdown, UTF-8 sin BOM y saltos LF. SHA-256 de esos bytes:

`4cab9e82e590da7199896ebad2a5faeafe80e7eb96e3222073a580ff2c43115d`

```sql
BEGIN;
DROP TRIGGER invitation_scope_creation_only ON public."InvitationQuestion";
DROP FUNCTION public.invitation_scope_creation_only();

CREATE FUNCTION public.invitation_scope_extension() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = pg_catalog, public AS $$
DECLARE
  org uuid;
  sealed boolean;
  revoked timestamptz;
BEGIN
  SELECT p."organizationId" INTO org
    FROM public."Project" p
   WHERE p.id = NEW."projectId" AND p.lifecycle = 'ACTIVE'
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Proyecto no disponible' USING ERRCODE = '23514';
  END IF;

  SELECT i."scopeSealed", i."revokedAt" INTO sealed, revoked
    FROM public."ResponseInvitation" i
   WHERE i.id = NEW."invitationId" AND i."projectId" = NEW."projectId"
     AND i."organizationId" = org
   FOR UPDATE;
  IF NOT FOUND OR revoked IS NOT NULL THEN
    RAISE EXCEPTION 'Invitación no disponible' USING ERRCODE = '23514';
  END IF;

  -- Sin sello solo se construye el alcance inicial en la transacción de alta.
  -- Al ampliar, el recuento debe ver lo confirmado mientras se esperaba.
  IF sealed AND current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'La ampliación requiere READ COMMITTED' USING ERRCODE = '25000';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public."Question" q
     WHERE q.id = NEW."questionId" AND q."projectId" = NEW."projectId"
       AND q.publication = 'PUBLISHED'
       AND NOT EXISTS (
         SELECT 1 FROM public."QuestionDisposition" d
          WHERE d."questionId" = q.id AND d."projectId" = q."projectId"
            AND d."revokedAt" IS NULL
       )
  ) THEN
    RAISE EXCEPTION 'Pregunta no disponible' USING ERRCODE = '23514';
  END IF;
  IF (SELECT count(*) FROM public."InvitationQuestion"
       WHERE "invitationId" = NEW."invitationId") >= 500 THEN
    RAISE EXCEPTION 'Máximo de 500 preguntas distintas' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.invitation_scope_extension() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.invitation_scope_extension() TO requirements_app;
CREATE TRIGGER invitation_scope_extension BEFORE INSERT ON public."InvitationQuestion"
FOR EACH ROW EXECUTE FUNCTION public.invitation_scope_extension();
COMMIT;
```

### Por qué conserva los límites

El alta original crea una invitación sin sello, inserta sus preguntas y la sella en una sola transacción. El disparador diferido `invitation_sealed_at_commit` llama a `require_invitation_sealed` y sigue exigiendo sello y de 1 a 500 filas. Una invitación ya confirmada no puede perder el sello por `protect_invitation`. Por eso la rama sin sello solo sirve al alta inicial y toda ampliación posterior parte de una invitación sellada. La revocación impide ambas operaciones.

El proyecto fija la institución y la pregunta se valida contra ese proyecto. Las claves externas compuestas se conservan. El recuento ocurre **en cada fila** después de tomar ambos bloqueos. En READ COMMITTED, la función volátil ve el cambio confirmado durante la espera y las filas anteriores de la misma operación. En una ampliación se rechaza otro aislamiento para no contar con una instantánea antigua. Verificar esa configuración antes del despliegue. La clave primaria de `InvitationQuestion` impide duplicados. El recuento incluye retiradas y la reactivación no inserta.

Se mantienen `invitation_scope_immutable`, `invitation_assignment_scope`, `protect_invitation_principal`, `protect_invitation`, el control de membresía y el de sesiones. La función se ejecuta con permisos del invocador. Se retira la ejecución pública y se concede al rol de la aplicación. Sin ampliar privilegios sobre tablas, `requirements_app` ya tiene SELECT e INSERT en alcance y bitácora, SELECT, INSERT y UPDATE en proyecto, invitación y asignación, y lectura de preguntas y disposiciones. No puede editar ni borrar filas de alcance. El disparador protege los límites de la base incluso en inserción directa. La autorización del actor, las dependencias, la creación coordinada de la asignación y el evento son responsabilidades de la operación del servidor.

**Orden de actualización.** Detener escrituras, respaldar y verificar la base y los archivos. Aplicar la migración, desplegar el servidor que distingue activas de históricas y después la interfaz. Habilitar la edición solo con los tres pasos terminados. Para volver atrás, detener escrituras y restaurar la copia verificada y los archivos correspondientes en destino nuevo con la versión anterior. Validar antes de redirigir el acceso. Si ya hubo actividad, conservar también el estado posterior y acordar cómo conciliarlo antes de volver. No borrar filas de alcance ni ejecutar el servidor antiguo sobre retiradas nuevas.

## Cuenta vinculada opcional (decisión 5 sin aprobar)

La cuenta conserva usuario, contraseña, roles y proyectos propios. La participación conserva el respondiente histórico y su atribución por enlace. Proponer una relación explícita cuenta–participación por proyecto, con unicidad para evitar dos entradas ambiguas. No cambiar claves de autor ni fusionar respuestas.

Vincular requiere sesión de cuenta con autenticación reciente y prueba de posesión de la invitación vigente, además de confirmación de la persona y autorización del gestor del proyecto. Nombre o correo coincidente nunca basta. Para enlace perdido o revocado no habrá vinculación automática: resolver identidad por procedimiento aprobado antes de renovar. Si ya existe participación de cuenta con respuestas, detener la vinculación y requerir un diseño de conflicto, sin mezclar historiales.

Por cuenta, un selector explícito abre esa participación con autorización limitada y auditoría del actor real y del respondiente estable. Por enlace sigue usándose solo la sesión limitada: jamás hereda ADMIN/ANALYST ni otros proyectos. La vinculación no crea membresías privilegiadas ni hace pasar envíos históricos por autenticación personal. Desvincular revoca el acceso delegado por cuenta y conserva historial; no renueva ni revoca implícitamente el enlace. Esta relación y las rutas de entrada necesitan contratos, migración y revisión de autorización propios antes de implementarse.

No cambian el acceso sin contraseña, validación de respuestas, correcciones versionadas, evidencia privada, revisión, atribución histórica, límites de sesión, CSRF ni política de tokens. Compartir un enlace sigue compartiendo una credencial, no probando identidad física. No incluye cambio de persona, nombre, consolidación histórica ni correo automático.

## Alternativas y riesgos

- Crear otra invitación: compatible hoy, pero divide identidad y avance; no satisface 30 → 60.
- Borrar/recrear alcance o subir el tope: pierde trazabilidad o amplía capacidad sin evidencia; descartado en esta propuesta.
- Contar solo activas: permite más de 500 históricas y exige revisar consultas y límites; alternativa descartada.
- Convertir el usuario limitado en cuenta: mezcla credenciales y permisos; preferir relación separada.

Riesgos principales: sesión abierta con permisos obsoletos, carrera entre retiro y envío, duplicación al reintentar, ampliación entre proyectos, dependencia retirada, cambio engañoso de porcentaje y atribución incorrecta al vincular. Bloqueos, revalidación, auditoría y pruebas deben cubrirlos. Al llegar a 500 acumuladas, explicar el límite sin sugerir otra invitación como continuidad equivalente.

## Ensayo del 20 de diciembre de 2026

Base de código [6b4d245](https://github.com/ruzer/Acta/commit/6b4d245b327ed86771d2821f718a0647b066f3d4). PostgreSQL 18.7 local, instalación aislada y datos ficticios. Se ejecutó Prisma con una copia externa de las migraciones. La suma registrada por Prisma en la instalación limpia y en la base restaurada coincidió con la del bloque SQL. El propietario de las bases de ensayo fue `lab_owner`. Las operaciones de la aplicación y las inserciones directas usaron `requirements_app`. Ambos roles dieron `rolsuper = false`. No se instalaron rutas nuevas.

### Instalación, actualización y vuelta atrás

| Comprobación | Resultado observado |
| --- | --- |
| Instalación desde cero | 15 migraciones completadas. Se insertaron datos de ejemplo y la aplicación respondió 200 en salud. |
| Antes del cambio | 14 migraciones. 7 invitaciones selladas, 5 vigentes, 1 vencida y 1 revocada. 1,534 filas de alcance, incluidas una invitación con 500 y dos con 499. Ampliar la de 30 devolvió 23514. |
| Datos a conservar | 2 sesiones de invitación abiertas, 2 respuestas, 1 borrador, 1 revisión enviada, 1 evidencia vinculada a esa revisión, 1 hilo y 1 mensaje de aclaración. 42 eventos de bitácora. |
| Después de aplicar el SQL | 14 → 15 migraciones. De 4,214 a 4,215 filas en 42 tablas. La única diferencia corresponde al registro de migración. Las otras 41 tablas conservan sus 4,200 filas completas. |
| Repetición de Prisma migrate deploy | Sin migraciones pendientes. Las 42 tablas idénticas a las posteriores a la actualización. Prisma no volvió a ejecutar el DDL. |
| Copia posterior y restauración | pg_dump en formato personalizado y pg_restore con parada ante error en una base nueva. Mismas 4,215 filas, huella y disparadores activos, incluida la regla nueva. |
| Reversión ensayada | Restauración en otra base del respaldo previo. Mismas 4,214 filas y regla de creación original. Se recuperó por separado el PDF del archivo tar y coincidió con el registro de evidencia en las tres bases. |

En cada base, una transacción de solo lectura con instantánea repetible y zona UTC convirtió cada fila completa a `to_jsonb(t)::text`, incluido su identificador, autor, contenido y revisión. Se calculó SHA-256 sobre UTF-8 y, para cada tabla, SHA-256 de la concatenación de las huellas hexadecimales ordenadas con sus repeticiones. Se compararon los archivos de líneas `tabla|cantidad|huella` ordenados por tabla, con LF final. No se exceptuó ninguna columna. El archivo de evidencia se comprobó también por sus bytes.

| SHA-256 | Valor |
| --- | --- |
| 41 tablas, excluido solo el registro de migraciones, antes y después | `634088ecf53b33f82c00ab08553d886d52639c7bc9f664a25894b7154269b63b` |
| 42 tablas antes y al revertir | `c9e3692482fc014cf8ef3cec61973186fbbd4812c9c191d8ecee35b31f0a50a5` |
| 42 tablas después, al repetir y al restaurar la copia posterior | `d1f134e24029d908f90526d6f81f67eba5ba8107e9e96c37fedab0ba01566588` |
| PDF de prueba | `8019774756d6cc7c4cb6498150c01dcd75036d3e34de7f3cd33d42a1d9f48b29` |

### Límites y concurrencia

Tras comparar las copias se modificó únicamente la base del ensayo. Se simularon los comandos futuros mediante transacciones externas, con conexiones independientes y espera observada mediante `pg_blocking_pids`. Para enviar y adjuntar se usaron los [servicios actuales](../app/backend/src/responses/responses.service.ts) y sesiones de invitación reales del laboratorio. La retirada se simuló desactivando la asignación bajo los bloqueos de proyecto e invitación y aumentando la versión. Se comprobó el orden de las dos esperas antes de liberar el proyecto.

| Caso | Resultado observado |
| --- | --- |
| Ampliar 30 → 60 | 60 asignaciones activas. Las 30 nuevas no tenían respuesta. Comparación íntegra de las diez tablas de usuarios, miembros, sesiones de invitación, respuestas, borradores, revisiones, evidencia, vínculo de revisión, hilos y mensajes sin diferencias. Retirar y reactivar con envío, con borrador y sin contenido conservó los identificadores de asignación y la obligatoriedad. |
| Dos altas desde 499 con versión 0 | La primera confirmó el alcance 500 y su asignación. La segunda esperó, encontró versión 1 y se deshizo. El 409 corresponde al contrato futuro. |
| Dos INSERT directos desde 499 | La segunda conexión esperó y recibió 23514 al intentar la 501. Quedaron 500. En otra invitación, una sola sentencia con dos altas desde 499 falló entera y quedaron 499. |
| Retirar al llegar a 500 | El intento de agregar otra distinta se rechazó. Reactivar recuperó el mismo identificador y valor obligatorio. Quedaron 500. |
| Aislamiento e invariantes | Rechazados proyecto cruzado, proyecto de otra institución, asignación fuera de alcance, quitar el sello y agregar a revocada. DELETE denegado con 42501. Ampliación en REPEATABLE READ rechazada con 25000. La vencida siguió vencida tras ampliar. |
| Retirar antes de enviar o adjuntar | Ambas escrituras devolvieron 404. Cero revisiones y vínculos nuevos. La sesión abierta perdió lectura y la descarga del adjunto quedó denegada. |
| Enviar o adjuntar antes de retirar | Se conservó exactamente una revisión o un vínculo de borrador, respectivamente. La siguiente lectura del invitado quedó denegada. |
| Retirar durante una carga | 404 al confirmar, sin nueva fila de evidencia. Quedaron 4 archivos y 3 registros, todos con archivo. El objeto sin fila requiere conciliación. |
| Continuidad y renovación | En otra invitación se agregó una segunda pregunta. La sesión abierta accedió y el enlace original siguió funcionando. Al renovar se rechazaron la sesión y el enlace anteriores. El nuevo acceso mantuvo al autor y la pregunta. |
| Recibo en AuditEvent | Transacción de prueba de 4 a 6 preguntas. Misma solicitud con orden invertido devolvió el recibo inicial. Otro contenido fue rechazado. Una fila de evento y 6 preguntas al final. |
| Contratos aislados | Se compiló el bloque TypeScript y se ejercitaron 32 casos de formato, topes y salidas estrictas, además de dos comprobaciones de orden. |

**Hallazgo para la implementación.** La carga guarda los bytes antes de confirmar la operación. Si el retiro gana, el archivo queda fuera del acceso del invitado. La conciliación existente revisa objetos con más de 24 horas. Hay que comprobar su eliminación y que se conserven los vinculados. No se esperaron 24 horas ni se verificó almacenamiento externo.

## Criterios de aceptación y trabajo pendiente

Numeración según la [lista de la historia #173](https://github.com/ruzer/Acta/issues/173). Los resultados anteriores acreditan los ensayos descritos. La función todavía no está disponible en Acta.

| Criterios | Alcance de la primera entrega sin cuenta |
| --- | --- |
| 1, 2 y 13 | Misma participación y atribución. Validar el recorrido completo de 30 a 60 en la interfaz, también con invitaciones anteriores y homónimas. |
| 3 | Solo publicadas disponibles del mismo proyecto e institución. Probar cambios de condiciones, dependencia faltante y disposición entre vista previa y confirmación. |
| 4 y 5 | Retirar y reactivar con advertencias. Probar todos los accesos desde pestañas abiertas, incluidas aclaraciones, descarga, borrador y revisión autorizada del historial. |
| 6 | Mantener vigencia, renovación explícita y revocación. Probar enlaces y sesiones anteriores y nuevas. |
| 7 y 8 | Vista previa, confirmación atómica, reintentos, conflictos entre solicitudes y bitácora sin secretos. Verificar las rutas futuras, incluida la competencia con renovación y revocación. |
| 9 | Probar permisos y aislamiento entre personas, proyectos e instituciones en ambas rutas. Una invitación no puede editar su alcance. |
| 10, parte sin cuenta | Ficha de invitación, preguntas y estado, comparación del avance, vista móvil, teclado y lector de pantalla. La presentación conjunta con una cuenta vinculada se aplaza. |
| 11, 12 y resto del 10 | Fuera de la primera entrega. Vinculación explícita, comprobación de identidad, autoría única por ambas entradas y ausencia de privilegios heredados requieren diseño y aprobación propios. |

En la implementación se actualizarán la [ayuda de invitaciones](EXTERNAL-INVITATIONS.md), la guía de actualización y las pruebas de la [obligatoriedad por asignación](REQUIRED-SEMANTICS-DESIGN.md), informes y exportes. Hoy la ayuda de uso sigue describiendo el comportamiento publicado. La historia queda abierta.
