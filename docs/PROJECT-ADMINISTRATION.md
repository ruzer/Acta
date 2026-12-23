# Administración y visibilidad de proyectos

## Qué pasaba

Una persona administradora creaba un proyecto y otra administradora de la misma institución **no lo veía**; además, el proyecto aparecía en «Mis proyectos», lo que hacía pensar que era suyo.

**Causa real**: la única lista de proyectos (`GET /projects`) devuelve los proyectos en los que la cuenta tiene **acceso activo al proyecto**, y Administración → Proyectos la reutilizaba. Al crear un proyecto solo se hace miembro ADMIN a quien lo crea. No era un filtro de interfaz ni un fallo de aislamiento: era la regla de acceso al proyecto aplicada a una pantalla que debía mostrar la institución. El modelo de autorización no tenía una limitación de fondo: la administración ya podía gestionar quién pertenece a un proyecto (`/projects/:id/members`), solo que no tenía forma de **encontrarlo**.

## Modelo de permisos (sin cambios de fondo)

| Quién | Qué alcanza |
|---|---|
| **Administración de la institución** (`isOrganizationAdmin`) | Usuarios, áreas, configuración, crear proyectos y gestionar los accesos a cualquier proyecto de su institución. **No** abre respuestas, evidencias ni decisiones. |
| **ADMIN de proyecto** | Administra el proyecto del que es miembro, incluidos los accesos al proyecto. |
| **ANALYST** | Prepara, publica y revisa dentro de los proyectos de los que es miembro. |
| **VIEWER** | Consulta lo habilitado en sus proyectos. |
| **STAKEHOLDER** | Responde lo que se le asignó. |
| **Invitación** (invitado externo) | Una cuenta solo-invitación con rol STAKEHOLDER y alcance fijo a las preguntas de su enlace. |

Todo acceso al contenido de un proyecto exige **acceso activo** a él; la administración de la institución no lo sustituye. Una organización no ve nada de otra.

## Qué se cambia

- **Mis proyectos**: los proyectos donde tengo acceso. Sin cambios.
- **Administración → Proyectos**: hasta 500 proyectos de la institución, con estado (activo o archivado), quién los administra («Sin administrador activo» cuando no hay ninguno), el rol propio o «Sin acceso» y las acciones **Equipo y accesos** y, solo si participo, **Abrir**. Es solo metadatos: `GET /administration/projects` (solo administración de la institución) no devuelve contenido.
- **Unirse es explícito**: para trabajar en un proyecto ajeno, la administración se agrega como miembro en «Equipo y accesos»; queda en la bitácora (`PROJECT_MEMBER_CHANGED`). Ver el proyecto en la lista no concede nada.
- Si administras la institución, puedes abrir un enlace guardado de **Equipo y accesos** aunque el proyecto quede fuera de los primeros 500 proyectos. Comprueba el nombre en el título. Si la consulta falla, pulsa **Reintentar**. En un proyecto archivado solo puedes consultar el equipo. [Cómo se recupera el nombre](TEAM-ACCESS-DESIGN.md#nombre-del-proyecto-fuera-del-listado).

## ¿Hace falta SUPERADMIN? No

- Una instalación atiende a **una** institución. Lo que sería «administración de la instalación» ya es de quien opera el servidor: variables de entorno, `bootstrap-admin`, `setup-token` y las copias de seguridad. La configuración de la aplicación (Configuración) pertenece a la institución.
- Todo lo que faltaba (encontrar proyectos, repararlos, darles administrador) cabe en el rol de administración de la institución sin darle acceso al contenido.
- Un SUPERADMIN añadiría un privilegio por encima de toda la institución, difícil de acotar y de auditar. Se reconsidera solo si Acta pasa a alojar varias instituciones en una instalación.
- «GUEST» ya existe como invitación; no requiere un rol nuevo.

## Casos límite

- **Proyecto creado por otra administración**: si aparece en la lista; se pueden ver los accesos al proyecto y agregar miembros.
- **Sin administrador activo** (por ejemplo, la cuenta se desactivó): se marca en la lista y la administración le asigna uno. Desactivar una cuenta no reescribe accesos a proyectos.
- **Archivado**: se lista; no admite cambios de acceso al proyecto.
- **Cuentas desactivadas**: no cuentan como administradoras ni como miembros activos.
- **Otra institución**: no aparece, y acceder a su proyecto por URL responde 404.
- **Escalamiento**: ningún rol de proyecto puede agregarse como administrador de otro proyecto ni crear administración de la institución; la lista no cambia ningún permiso existente.

## Seguir la participación

En **Atención → Ver participación**, la administración y el equipo analista del proyecto ven quién empezó, quién guarda borradores y quién envió sus respuestas. **Filtrar participación** y **Ordenar participación** ayudan a encontrar pendientes. «Completo» no significa revisado: solo que ya se enviaron las preguntas obligatorias que aplican a esa persona. Si solo tiene preguntas opcionales, debe enviarlas todas para aparecer como completo.

**Copiar recordatorio** prepara un texto con las personas y sus preguntas obligatorias pendientes. El botón de cada fila prepara el aviso únicamente para esa persona. Pégalo tú en el medio acordado con el equipo. Acta no envía mensajes ni incluye respuestas o contraseñas. Si el dispositivo no permite copiar, ofrece el texto seleccionable. Un participante o lector no puede abrir este seguimiento; administrar la institución tampoco otorga acceso automático.

## Fecha límite para responder

Al **Crear proyecto**, **Fecha límite para responder (opcional)** puede dejarse vacía. Para cambiarla después, abre **Administración → Proyectos → Fecha límite** en la fila del proyecto y pulsa **Guardar fecha límite**. Borrar el valor quita el plazo. Se guarda hasta el final del día en la zona horaria de la instalación, también si ese día cambia el horario.

Mi trabajo y Atención muestran si falta tiempo, vence hoy o ya venció. Participación cuenta las personas con plazo vencido y preguntas obligatorias pendientes. La fecha solo orienta: **no cierra el proyecto ni impide guardar o enviar**. Cambiarla requiere administración de la institución; la consulta mantiene los accesos del proyecto. Administración institucional puede consultar este dato general sin obtener respuestas ni evidencia.

## Primeros pasos y ayuda

Atención muestra **Primeros pasos** mientras no hay respuestas enviadas. Usa preguntas, accesos y asignaciones actuales para retirar las tareas completadas. Puede replegarse y desaparece con el primer envío. El analista solicita a la administración los accesos que no puede conceder; la tarjeta no amplía permisos. **Ayuda**, en el menú de cuenta, reúne las guías de los roles actuales. La administración institucional ve todas; el lector recibe orientación para consultar sus proyectos.

## Atención sin repeticiones

Una pregunta aparece una sola vez: primero conflictos o respuestas listas, después aclaraciones, pendientes de otras personas y preguntas sin asignación. «Otras preguntas» reúne lo que no entró en esos grupos. Los filtros mantienen las mismas acciones. Los contadores del resumen pueden coincidir porque una pregunta puede tener conflicto y aclaración a la vez.

Atención anuncia los envíos nuevos desde la visita anterior; cuenta cada envío, no los borradores. La fecha de visita se guarda en este navegador por cuenta y proyecto, sin respuestas. La primera visita no anuncia novedades; otro navegador tiene su propio historial.


## Actualizar el acceso al proyecto

Abre **Más herramientas** → **Equipo y accesos** dentro del proyecto. Si administras la institución, también puedes entrar por **Administración** → **Proyectos** → **Equipo y accesos**. Comprueba el nombre del proyecto en el título.

En **Equipo con cuenta**, una cuenta institucional sirve para distintos proyectos. Ana puede responder en Aurora y analizar en Horizonte. Cambiar su rol en Aurora conserva su acceso a Horizonte. Solo la administración institucional puede usar **Crear cuenta**. Si falta una cuenta, pídele que la cree.

En **Invitaciones por enlace**, pulsa **Gestionar invitaciones** para dar acceso a preguntas concretas sin cuenta ordinaria ni contraseña. Este apartado solo aparece si administras o analizas el proyecto. La administración institucional por sí sola no da acceso a las invitaciones, respuestas, evidencias ni decisiones.

En **Gestionar invitaciones**, elige **Administrar preguntas** en la ficha. Desmarca en **Preguntas actuales** para retirar. Marca en **Historial** para recuperar o elige preguntas nuevas. Caben 500 preguntas distintas. Retirar no libera lugares. Revisa la **Vista previa** y pulsa **Confirmar cambios**. Si alguien cambió la invitación o sus respuestas, pulsa **Recargar y revisar** y comprueba la selección antes de continuar.

En **Agregar persona existente**, usa **Buscar por nombre o usuario** para incorporar una cuenta existente. Escribe al menos 3 caracteres y pulsa **Buscar** o Intro. Los acentos cuentan. Marca **Usuario exacto** para buscar un usuario completo. Aparecen hasta 20 personas por vez. Con **Ver más** puedes seguir. Si alcanzas el límite, espera un minuto antes de volver a buscar.

Compara nombre y usuario antes de pulsar **Elegir**. **Ya está en el proyecto** indica que hay un registro. Al elegirlo, Acta comprueba si **Ya tiene acceso** o si tiene el **Acceso desactivado**. Solo marca el acceso como activo si corresponde. Si la persona aún no tiene cuenta, pide apoyo a la administración de la institución.

Para cambiar un acceso sin volver a buscar, pulsa **Editar acceso** en la fila de la persona.

1. Elige la cuenta. Si ya pertenece al proyecto, se cargan su rol, área y estado actuales, incluso si su acceso está inactivo.
2. Cambia solo lo necesario. El resumen muestra las diferencias; **Sin cambios** indica que el botón no enviará una operación. Para agregar una cuenta, **Selecciona un rol** exige una elección explícita; nunca se asigna Administración por omisión.
3. Pulsa **Guardar acceso al proyecto**. Los ascensos a Administración, quitar un área existente y desactivar el acceso abren **Confirmar cambio de acceso**. **Cancelar**, **Cerrar** o Escape vuelven al formulario sin guardar y devuelven el foco al botón.
4. Si quitas tu propia Administración o desactivas tu acceso, aparece «Estás quitando tu propio acceso de administración». Acta comprueba la lista completa, aunque hayas buscado un nombre. Si nadie más tiene Administración activa, aparece además «Eres la única administración activa de este proyecto; después solo la administración de la institución podrá devolverla». Revisa esa consecuencia antes de confirmar. Si la comprobación falla, vuelve a pulsar **Guardar acceso al proyecto** cuando recuperes la conexión.
5. Comprueba **Operación guardada.** Si aparece un error, los valores propuestos permanecen para corregirlos. El servidor sigue validando los permisos y las asignaciones activas; una confirmación no omite esas reglas.

Estos avisos ayudan a decidir; no agregan una prohibición de retirar al último administrador ni cambian permisos. El directorio completo sigue reservado a la administración de la institución. La búsqueda del proyecto solo incluye cuentas activas de esa institución y excluye las invitaciones por enlace.

## Localizar personas en listas grandes

Cuando hay más de 500 cuentas o miembros, **Mostrando 500 de 620** indica cuántas personas ves y cuántas coinciden en total. Pulsa **Ver más** para ampliar la lista. También puedes escribir parte del nombre o del usuario y pulsar **Buscar**. Los acentos cuentan. **Quitar búsqueda** vuelve a la lista sin filtro. Si falla la carga, pulsa **Reintentar**.

En **Equipo con cuenta**, la búsqueda de la tabla recorre los accesos del proyecto. La búsqueda de **Agregar persona existente** encuentra cuentas activas de la institución. Aunque la persona no esté en la página visible, Acta comprueba su acceso antes de ofrecer agregarla.

Si el proyecto tiene más de 500 miembros, en **Asignar participantes**, **Agregar participantes** o **Vista previa** usa **Buscar miembros por nombre o usuario** y pulsa **Buscar** o Intro. También puedes pulsar **Ver más**. El total incluye a todos los miembros que coinciden. Solo puedes elegir participantes activos. **Quitar búsqueda** conserva tu selección.

### Compatibilidad al actualizar

Actualiza primero el servidor y después la interfaz. Para proyectos que faltan en ambos listados, la interfaz necesita `GET /api/v1/administration/projects/:projectId`. Un servidor anterior no podrá mostrar el nombre en ese caso. La consulta solo devuelve identificador, nombre y estado, sin conceder acceso al contenido ni a las invitaciones.

Las lecturas de personas son `GET /api/v1/users/page` y `GET /api/v1/projects/:projectId/members/page`. Para incorporar cuentas se necesita además `GET /api/v1/projects/:projectId/member-candidates`. Las rutas anteriores siguen devolviendo arreglos con un máximo de 500 filas y los mismos permisos. Los clientes anteriores conservan ese límite. El editor actualizado consulta `GET /api/v1/projects/:projectId/questionnaire/members/page` cuando el cuestionario trae 500 miembros. Solo Administración del proyecto y Analista pueden consultar esas páginas. La búsqueda se limita a miembros del proyecto y excluye invitaciones por enlace. Consulta el [diseño aprobado](MEMBER-DIRECTORY-DESIGN.md) para ver los filtros y el orden.

### Privacidad de la búsqueda

Quien administra un proyecto puede encontrar nombres y usuarios de otras áreas de su institución. El límite de 60 consultas por minuto por cuenta se aplica a la búsqueda de candidatos para dar acceso, sumando proyectos, modos y páginas. No se aplica a la lista de miembros del editor. Reduce las consultas masivas, aunque permite descubrir nombres con búsquedas sucesivas. La tabla interna `InvitationRateBucket` cuenta también estas consultas con claves separadas y sin guardar el texto. La bitácora registra los cambios de acceso. No guarda búsquedas ni resultados.

Antes de habilitar la búsqueda, revisa el registro de accesos de nginx y de cualquier proxy o herramienta de monitoreo. Excluye los parámetros de la ruta de candidatos. La dirección completa incluye lo que se escribió y un registro predeterminado podría conservarlo. Compruébalo con un nombre ficticio.

## Actualizar el alcance de invitaciones

Para habilitar la edición instala la migración, el servidor y la interfaz compatible en la misma ventana de mantenimiento.

1. Detén las escrituras. [Respalda y verifica](BACKUP-RESTORE.md) la base y los archivos. Conserva la configuración de la versión anterior.
2. Comprueba que las transacciones del servidor usan `READ COMMITTED`. Aplica la migración `202612200001_invitation_scope_extension`. Desde v0.12.1 se pasa de 14 a 15 migraciones. Verifica que ninguna quede pendiente.
3. Actualiza el servidor. Comprueba en una copia que solo las asignaciones activas cuentan para el avance y que las retiradas siguen en el historial de revisión.
4. Instala la interfaz compatible. Solo entonces habilita la edición.

Para volver atrás, detén las escrituras y restaura el respaldo verificado y los archivos en un destino nuevo con la versión anterior. Comprueba los datos antes de redirigir el acceso. Si hubo actividad posterior, conserva también ese estado y acuerda cómo conciliarlo. No borres el historial ni uses el servidor anterior sobre una base con retiros nuevos.

La ficha de gestión devuelve las preguntas activas en `questionIds` y las retiradas en `retiredQuestionIds`. Estas últimas cuentan para el límite de 500 y no se muestran a quien responde. Si falta el segundo campo, la interfaz reconoce un servidor anterior y oculta la edición. El cliente anterior valida estrictamente la respuesta y puede pedir una actualización. Recarga las pestañas abiertas después de actualizar ambas partes.

### Operación del servidor

Solo Administración y Analista con acceso activo al proyecto pueden cambiar las preguntas de una invitación sin cuenta. Administrar la institución no basta. Ambas solicitudes usan la sesión de cuenta y la protección habitual contra solicitudes ajenas.

- `POST /api/v1/projects/:projectId/invitations/:id/questions/preview` recibe la versión esperada y dos listas de preguntas, altas y retiros. Devuelve los cambios previstos, los totales y una huella. Indica si hay borrador o envío sin mostrar el contenido.
- `POST /api/v1/projects/:projectId/invitations/:id/questions/confirm` recibe la misma selección, la huella y un identificador de solicitud. El servidor vuelve a comprobar todo antes de guardar. Repetir la misma solicitud devuelve el mismo recibo. Si cambió la selección o se reutiliza el identificador con otros datos, responde 409 sin guardar. Vuelve a revisar los cambios.

El enlace y la persona se conservan. Una pregunta nueva toma la obligatoriedad de su última revisión publicada. Reactivar recupera la asignación original. Incluye las preguntas de las que dependan las elegidas. El límite histórico es de 500 distintas. Retirar no libera lugares. La persona pierde acceso a lo retirado en la siguiente solicitud, incluso con una pestaña abierta. Puede quedarse sin preguntas activas sin que figure como entrega completa.

Preparar cambios en una invitación vencida no la renueva. Una revocada no admite cambios. Consulta los [campos, errores y reglas de confirmación](INVITATION-CONTINUITY-DESIGN.md#contrato-final-para-revisión).
