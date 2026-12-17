# Continuidad de participación e invitaciones

Estado: **Propuesta sin aprobar**. Refs #173. Solo diseño; no autoriza contratos, migraciones ni implementación.

## Decisiones solicitadas

1. Conservar el respondiente y la membresía actuales como participación estable; separar conceptualmente participación, cuenta opcional y credencial privada.
2. Agregar una operación específica con vista previa para agregar, retirar y reactivar preguntas, sin usar el lote de cuentas.
3. Conservar el alcance histórico inmutable y el máximo de **500 preguntas distintas acumuladas**, incluidas las retiradas. Retirar no libera cupo. Rechazar el cambio completo si supera el límite.
4. Las asignaciones nuevas toman el valor vigente de la pregunta; las reactivadas conservan su elección anterior. Cualquier sustitución exige elección explícita y vista previa, según #177.
5. Entregar primero la continuidad sin cuenta; después, mediante aprobación independiente, vinculación explícita con doble comprobación de identidad. No consolidar historiales automáticamente.

Todas estas decisiones están pendientes de aprobación. No dependen de reorganizar Equipo y accesos (#172).

## Base comprobada y contraste de la historia

Lectura de main `82fb2e624e025f51a6a74e156b2855e02a5fc9aa`, sin ensayo de base de datos en esta fase. La prueba real del segundo comentario de #173 pertenece a v0.12.0 y no se presenta como prueba nueva.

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

Las escrituras reutilizan los servicios de respuesta y evidencia. La lectura estática no acredita por sí sola que retirar deniegue todas las variantes de borrador, envío, adjunto, descarga y aclaración bajo concurrencia: esas regresiones son requisito de implementación, no resultados PASS.

## Recorrido y avance: 30 → 60

Una persona invitada tiene 30 preguntas, borradores y envíos con evidencia. El equipo publica otras 30; nada se asigna automáticamente. Desde la lista actual de invitaciones abre «Administrar preguntas», selecciona las nuevas y revisa agregadas, retiradas, reactivadas y sin cambios, con sus valores obligatorios u opcionales. Confirma 30 altas. La misma invitación, respondiente y membresía conservan todo lo anterior; el enlace vigente muestra las 30 nuevas pendientes. No hace falta distribuir otro enlace. El equipo comunica las nuevas tareas por su canal habitual, sin correo automático.

Retirar muestra advertencia si hay borrador o envío y desactiva la asignación, sin eliminar filas de alcance, respuestas, revisiones, evidencia o aclaraciones. Una sesión abierta pierde inmediatamente el permiso en la siguiente petición; una escritura concurrente se serializa con el cambio. Reactivar recupera la misma asignación y contenido, sin sobrescribir respuestas ni elección de obligatoriedad.

El progreso actual cuenta asignaciones activas y preguntas elegibles conforme a publicación, condiciones y reglas actuales de #177. Lo retirado queda como historial, identificado como tal en revisión autorizada. Agregar pendientes puede reducir el porcentaje sin perder respuestas. Mostrar cantidades antes/después y explicar el cambio de denominador; no alterar exportes históricos ni decisiones ya registradas.

Editar preguntas no cambia token, caducidad ni revocación. Puede prepararse el alcance de una invitación vencida, pero para responder hay que renovarla explícitamente. Se propone impedir cambios en invitaciones revocadas; no se reactivan por esta operación. Renovar invalida enlace y sesiones anteriores, conserva preguntas y avance, y no deshace revocación.

## Operación y permisos propuestos

Reutilizar permisos ADMIN/ANALYST de gestión de invitaciones, membresía activa, institución y proyecto comprobados por servidor. El invitado no administra su alcance. Mantener política de identidad y evidencia, validación de preguntas publicadas disponibles del mismo proyecto y dependencias explícitas; rechazar una selección que retire un padre requerido por una hija activa. Nunca añadir dependencias silenciosamente.

Contrato propuesto, aún no aprobado: POST `projects/:projectId/invitations/:id/questions/preview` recibe `expectedVersion`, `addQuestionIds` y `removeQuestionIds` sin duplicados ni intersección. Devuelve versión, huella y listas acotadas de altas, reactivaciones, bajas y sin cambios, valores required efectivos, advertencias y total histórico. Confirmación en la misma familia `/confirm` añade `requestId` y `previewHash`; no acepta un plan calculado por cliente. Una futura sustitución explícita de required necesitará su contrato aprobado antes de implementarse.

El servidor recalcula dentro del bloqueo de proyecto y de invitación, valida versión, huella, dependencias, valores actuales y límite. Si cambió la vista previa devuelve 409 sin escrituras. Una transacción inserta alcance, crea o reactiva asignaciones, desactiva las retiradas, incrementa versión y registra evento. Reintentos idénticos devuelven el resultado guardado; mismo requestId con otro contenido devuelve conflicto. No guardar secretos en resultados ni bitácora. Registrar actor, fecha, invitación, preguntas y elecciones antes/después. Mantener errores de acceso y aislamiento actuales.

La ficha distingue con/sin cuenta, estado del enlace y tareas; paginar las selecciones dentro del límite. Confirmación con foco y resumen legible, advertencias asociadas a controles y funcionamiento a 390 px, teclado y lector de pantalla. No presentar una mejora documental como interfaz disponible.

## Datos, migración y actualización necesarias

No se propone reemplazar UUID ni cambiar autores históricos. Reutilizar ResponseInvitation, User limitado, ProjectMember, InvitationQuestion y QuestionAssignment; añadir persistencia de comandos/eventos si los mecanismos existentes no bastan. La forma definitiva del esquema requiere aprobación.

Agregar exige una migración nueva: no editar migraciones aplicadas ni desactivar protecciones globalmente. Sustituir invitation_scope_creation_only por una regla que permita ampliación controlada de invitación sellada no revocada, mismo proyecto e institución, bajo bloqueo y comprobación de 500 filas acumuladas. Mantener invitation_scope_immutable, invitation_assignment_scope y protección de identidad. Comprobar el límite en inserciones, no depender solo del disparador que observa ResponseInvitation. Revisar privilegios del rol de ejecución y concurrencia con inserciones directas. Desactivar una asignación existente no exige por sí solo migración, como señala el primer comentario.

Antes de aprobar implementación: especificar SQL y contratos definitivos, probar instalación vacía y actualización desde datos poblados, incluyendo invitaciones vencidas/revocadas, 500 filas, evidencia y sesiones. Comparar IDs, contenido, hashes, revisiones y atribución antes/después; probar repetición del despliegue y copia/restauración. Coordinar servidor y migración; no habilitar clientes nuevos contra servidor antiguo. Una reversión no debe borrar alcance agregado: restaurar respaldo o mantener esquema compatible según ensayo aprobado. No conciliar invitaciones históricas por nombre/correo ni modificar valores required anteriores.

## Cuenta vinculada opcional: propuesta posterior

La cuenta conserva usuario, contraseña, roles y proyectos propios. La participación conserva el respondiente histórico y su atribución por enlace. Proponer una relación explícita cuenta–participación por proyecto, con unicidad para evitar dos entradas ambiguas. No cambiar claves de autor ni fusionar respuestas.

Vincular requiere sesión de cuenta con autenticación reciente y prueba de posesión de la invitación vigente, además de confirmación de la persona y autorización del gestor del proyecto. Nombre o correo coincidente nunca basta. Para enlace perdido o revocado no habrá vinculación automática: resolver identidad por procedimiento aprobado antes de renovar. Si ya existe participación de cuenta con respuestas, detener la vinculación y requerir un diseño de conflicto, sin mezclar historiales.

Por cuenta, un selector explícito abre esa participación con autorización limitada y auditoría del actor real y del respondiente estable. Por enlace sigue usándose solo la sesión limitada: jamás hereda ADMIN/ANALYST ni otros proyectos. La vinculación no crea membresías privilegiadas ni hace pasar envíos históricos por autenticación personal. Desvincular revoca el acceso delegado por cuenta y conserva historial; no renueva ni revoca implícitamente el enlace. Esta relación y las rutas de entrada necesitan contratos, migración y revisión de autorización propios antes de implementarse.

No cambian el acceso sin contraseña, validación de respuestas, correcciones versionadas, evidencia privada, revisión, atribución histórica, límites de sesión, CSRF ni política de tokens. Compartir un enlace sigue compartiendo una credencial, no probando identidad física. No incluye cambio de persona, nombre, consolidación histórica ni correo automático.

## Alternativas y riesgos

- Crear otra invitación: compatible hoy, pero divide identidad y avance; no satisface 30 → 60.
- Borrar/recrear alcance o subir el tope: pierde trazabilidad o amplía capacidad sin evidencia; descartado en esta propuesta.
- Contar solo activas: permite más de 500 históricas y exige revisar consultas y límites; alternativa pendiente, no elegida.
- Convertir el usuario limitado en cuenta: mezcla credenciales y permisos; preferir relación separada.

Riesgos principales: sesión abierta con permisos obsoletos, carrera entre retiro y envío, duplicación al reintentar, ampliación entre proyectos, dependencia retirada, cambio engañoso de porcentaje y atribución incorrecta al vincular. Bloqueos, revalidación, auditoría y pruebas deben cubrirlos. Al llegar a 500 acumuladas, explicar el límite sin sugerir otra invitación como continuidad equivalente.

## Pruebas requeridas y entrega

Pendientes de implementación, no ejecutadas en esta fase:

- 30 → 60 con borradores, envíos, evidencia y aclaraciones: mismos IDs, contenido y autoría; nuevas pendientes.
- Retirar/reactivar con y sin contenido; denegar lectura, borrador, envío, carga/asociación/descarga de evidencia y aclaraciones desde sesiones abiertas. Revisión histórica autorizada intacta.
- Valores de preguntas distintos, cambio posterior, reactivación y renovación conservadas; response-context y envío coherentes con [#177](REQUIRED-SEMANTICS-DESIGN.md).
- Caducidad, renovación, revocación, cookies y pestañas; aislamiento entre invitados, cuentas, proyectos e instituciones; invitado sin permiso de gestión.
- 499 → 500, rechazo de 501, retiradas que consumen cupo, reactivar sin consumirlo; carrera de dos altas y escrituras directas bajo rol real.
- Vista previa obsoleta, reintentos, conflicto de requestId, atomicidad y carreras con envío/renovación/revocación; dependencias, publicación y condiciones cambiantes.
- Cuenta vinculada con doble prueba, conflicto de participación, desvinculación y entrada por ambos medios sin duplicación ni privilegios heredados.
- Actualización poblada e instalación vacía, regresión de cuentas e invitaciones antiguas, exportes e informes; móvil, teclado, foco, axe y lector humano por separado.

Primera entrega futura: alcance editable, migración aprobada, ayuda y guía de actualización en el mismo PR. Segunda entrega futura: cuenta opcional tras aprobar su diseño detallado. #173 permanece abierto hasta cumplir todos sus criterios. Esta fase solo añade propuesta y CHANGELOG; no modifica la guía de uso vigente porque el producto aún conserva el alcance sellado.
