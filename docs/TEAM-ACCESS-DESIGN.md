# Equipo y accesos

**Decisiones 1–4 aprobadas el 18 de diciembre de 2026** para [#172](https://github.com/ruzer/Acta/issues/172). Las cuatro decisiones están implementadas. La consulta individual del nombre es nueva. Se conservan los permisos y los listados, sin migraciones ni dependencias nuevas.

## Estado de las decisiones

1. **Implementada.** Equipo con cuenta e Invitaciones por enlace tienen permisos independientes.
2. **Implementada.** El encabezado conserva el nombre al entrar desde el proyecto o desde Administración, al recargar y al abrir un enlace directo, incluso fuera de los primeros 500 proyectos.
3. **Implementada.** Se reutilizan búsqueda mínima, verificación por cuenta, lista paginada y edición. Crear cuenta abre el formulario institucional existente.
4. **Implementada.** El enlace lleva a la gestión de invitaciones existente. No se implementó #173.

## Entregado y pendiente

El issue se dividió: #174 resolvió la edición con valores vigentes; #207 entregó directorio y miembros paginados, #208 la búsqueda mínima (#175) y #209 los miembros del editor (#176). El [diseño del directorio](MEMBER-DIRECTORY-DESIGN.md) conserva los contratos y sus límites. No repetir esas implementaciones ni presentar sus antiguos defectos como comportamiento actual.

Se conserva `/projects/:projectId/members`. La pantalla `TeamAccess.tsx` usa los proyectos propios de la sesión. Administración sigue usando `users/page`. El equipo usa `members/page`, la búsqueda mínima y `MemberAccessForm`, sin descargar el directorio institucional.

## Nombre del proyecto fuera del listado

El listado institucional sigue limitado a 500 proyectos. En un enlace directo a Equipo y accesos, Acta busca primero el proyecto entre los propios. Si falta y la persona administra la institución, busca en el listado institucional. Solo si ambas consultas terminan correctamente y falta el proyecto en las dos, pide el nombre por identificador. Un fallo de la lista no equivale a una ausencia.

**Contrato implementado.** `GET /api/v1/administration/projects/:projectId` recibe un UUID en la ruta y no admite parámetros de consulta. Requiere administración institucional activa de la misma institución, incluso si la persona administra el proyecto.

| Resultado | Qué devuelve |
| --- | --- |
| 200 | Solo `id` (UUID), `name` (texto) y `lifecycle` (`ACTIVE` o `ARCHIVED`) |
| 400 | Identificador inválido o parámetros de consulta |
| 401 | Sin sesión, sesión vencida o invitación por enlace |
| 403 | Cuenta sin administración institucional |
| 404 | Proyecto de otra institución o inexistente, con el mismo mensaje |

La consulta no crea membresías. En proyectos archivados se puede consultar el equipo, sin editarlo. El rol activo en el proyecto sigue determinando si se pueden gestionar invitaciones. Para recuperar el nombre no se consulta el cuestionario, las invitaciones ni las respuestas.

**Actualización.** Instala primero el servidor y después la interfaz. El servidor nuevo mantiene los listados anteriores. Si la ruta individual no existe en un servidor anterior o falla, la pantalla muestra el aviso de proyecto no encontrado y **Reintentar**, sin inventar el título.

## Recorrido

Desde Mis proyectos, abrir el proyecto y elegir «Equipo y accesos». Desde Administración → Proyectos, la acción homónima abre el mismo equipo, con retorno a Administración. Mantener las rutas existentes para enlaces guardados. Encabezado: «Equipo y accesos · Proyecto Aurora» (ejemplo ficticio), seguido por los dos apartados y explicación de su alcance. Resolver el nombre con datos ya autorizados de cada recorrido; no depender únicamente del estado de navegación. Si la carga falla, mostrar error y Reintentar; no inventar un nombre ni solicitar contenido del cuestionario para una administración que no pertenece al proyecto.

«Equipo con cuenta» lista solo miembros ordinarios de este proyecto, activos e inactivos. Una cuenta institucional es una identidad reutilizable; su rol y área aquí no alteran otros proyectos. Ejemplo: Ana administra Aurora, Bruno participa en Aurora y analiza Horizonte. Agregarlo a Aurora conserva su identidad y su acceso a Horizonte.

Texto: «El acceso permite entrar al proyecto. Para responder, también se necesitan preguntas asignadas y publicadas. El área no asigna personas automáticamente». Mantener el significado actual, sin presentar esto como capacidad nueva.

## Visibilidad y permisos reales

La fuente de autorización es `app/backend/src/administration/access.service.ts`, métodos `membershipAdmin` y `project`. Ocultar acciones no sustituye la autorización del servidor.

| Persona | Equipo con cuenta | Invitaciones por enlace |
| --- | --- | --- |
| Administración institucional de la misma institución | Gestiona membresías desde Administración, incluso sin pertenecer al proyecto | No obtiene acceso por ese permiso: requiere membresía y rol autorizado |
| ADMIN activo del proyecto (Administración) | Lista, busca candidatos y modifica miembros | Gestión existente autorizada |
| ANALYST activo (Análisis) | No obtiene gestión ni búsqueda institucional; conserva lectura de miembros del editor con su permiso propio | Gestión existente autorizada |
| STAKEHOLDER (Participación), VIEWER (Consulta) | Sin gestión ni búsqueda institucional | Sin gestión |
| Invitado solo por enlace | Sin acceso a este equipo ni directorio | Solo su recorrido de respuesta y preguntas autorizadas |

La lectura, creación, renovación y revocación de invitaciones exigen ADMIN o ANALYST del proyecto; cambiar la política exige ADMIN; no mostrar ese listado a una administración institucional ajena al equipo. Una pantalla compartida debe evaluar cada apartado por separado, sin lanzar consultas prohibidas. Administración institucional no obtiene por esta propuesta respuestas, evidencias ni decisiones. No convertir «administrativo» y «usuario final» en tipos excluyentes de persona.

## Incorporación y edición

«Agregar persona existente» busca cuentas ordinarias activas de la misma institución. Directorio mínimo: identificador, nombre visible, usuario y marca de membresía; excluye correo, credenciales, sesiones, configuración, administración institucional y accesos ajenos. Tres caracteres, modo de usuario exacto, 20 resultados por página y 60 consultas por minuto por cuenta, compartidas entre proyectos y páginas. Buscar con botón o Enter. No abrir un directorio completo al entrar ni ampliar `/users` para ADMIN de proyecto.

Seleccionar un resultado sin membresía requiere elegir rol y área conforme a las reglas vigentes. Guardar revalida institución, elegibilidad y permisos; conserva identidad y evita duplicados. «Ya está en el proyecto» requiere consultar la membresía concreta antes de afirmar «Ya tiene acceso». Si está inactiva: «Acceso desactivado» y edición explícita, sin reactivar automáticamente.

Editar desde la fila precarga rol, área y estado vigentes, muestra diferencias y mantiene confirmaciones sensibles y advertencia de retirada de la propia administración. No inferir la única administración de una página parcial. Conservar validaciones actuales de áreas, cuenta inactiva, proyecto archivado y asignaciones activas, así como `PROJECT_MEMBER_CHANGED`; no introducir reglas nuevas para eludir rechazos. Mostrar el motivo del servidor y permitir corregir sin perder la selección.

«Crear cuenta» conduce a la gestión institucional ya autorizada; para ADMIN de proyecto explicar que debe solicitarla a la administración institucional. No crear otra cuenta por proyecto ni conceder permisos institucionales para resolver esta tarea.

## Listados, estados y privacidad

Reutilizar `users/page` y `members/page`, su búsqueda, total y Ver más; páginas de hasta 500 y recuperación por `userId`. «Mostrando 500 de 620» no significa lista completa. Mantener selección al filtrar; no sustituir un fallo por el arreglo antiguo recortado. Los candidatos no ofrecen total institucional y su límite es independiente.

| Estado | Mensaje o conducta propuesta |
| --- | --- |
| Inicio de búsqueda | «Escribe al menos 3 caracteres» |
| Cargando | «Buscando cuentas…», sin quitar foco |
| Vacío | «No encontramos cuentas con esa búsqueda» |
| 401 | Recuperar sesión con el flujo existente |
| 403 | «No tienes permiso para incorporar personas a este proyecto» |
| 404 | «No se encontró el proyecto o no tienes acceso» |
| 429 | «Has realizado muchas búsquedas. Espera un minuto y vuelve a intentar»; respetar Retry-After |
| Red o servidor | «No se pudo cargar la lista. Intenta de nuevo», con Reintentar |

No registrar términos ni resultados en bitácora ni persistir candidatos en el navegador. Conservar aislamiento de caché por actor y proyecto, limpieza al salir y descarte de respuestas obsoletas. Revisar que el proxy no registre consultas. El límite reduce abuso pero no impide enumeración mediante búsquedas sucesivas autorizadas.

## Invitaciones y relación con #173

El segundo apartado explica: «Acceso por enlace a preguntas concretas, sin cuenta ordinaria ni contraseña». Reutilizar la gestión actual con sus permisos, estados, caducidad, renovación y revocación; no mezclar filas con el equipo ni mostrar identidades técnicas `invitationOnly`. No exponer enlaces secretos en listados generales, mensajes, capturas o bitácoras.

[#173](https://github.com/ruzer/Acta/issues/173) propone continuidad al agregar preguntas y renovar enlaces, además de cuenta opcional vinculada. Es una decisión separada pendiente; #172 no modifica alcance sellado, sesiones, identidad, asignaciones, historial ni el valor inicial de obligatoriedad. La propuesta de continuidad no debe aparecer como función disponible. Mantener accesible el recorrido actual de invitaciones hasta aprobar e implementar cambios.

## Alternativas y riesgos

| Alternativa | Evaluación |
| --- | --- |
| Solo cambiar el título | Poco cambio, pero no distingue mecanismos de acceso |
| Dos apartados con recorridos y permisos actuales | Recomendada: aclara sin duplicar gestión |
| Unificar cuentas e invitados en una tabla | Confunde identidad, alcance y acciones; descartada |
| Dar administración institucional o crear cuentas por proyecto | Permisos excesivos o identidades duplicadas; descartada |

Riesgos principales: exponer invitaciones a quien solo administra membresías, perder contexto al recargar, anunciar como completo un listado parcial y divergir de pantallas personalizadas por forks. Favorecer componentes nuevos e integración mínima; cualquier cambio de navegación compartida deberá revisarse por su impacto. No prometer capacidad o accesibilidad aún no medidas.

## Validación y ayuda

Antes de cerrar #172, reproducir con ADMIN sin administración institucional y cuenta externa al proyecto. Integración: misma institución permitida; otra institución, proyecto ajeno y roles no autorizados rechazados; identidad única, roles independientes, repetición sin duplicados, bitácora y validaciones conservadas. Regresión específica de administración institucional sin membresía: gestiona equipo pero no contenido ni invitaciones.

E2E: ambos puntos de entrada, enlace directo y recarga con nombre; buscar → seleccionar → incorporar → comprobar fila → editar con valores vigentes; inactivo, archivado, asignaciones activas, errores diferenciados y más de 500 miembros. Invitaciones separadas para ADMIN/ANALYST; ausencia para roles sin permiso. Probar teclado, foco al cargar y guardar, anuncios de estado, etiquetas, axe y móvil; realizar lectura con lector de pantalla humano antes de declararla verificada.

La implementación actualiza [Administración de proyectos](PROJECT-ADMINISTRATION.md), `docs/ayuda/`, `app/frontend/src/pages/Help.tsx` y pruebas de ayuda y navegación. Se usan ejemplos ficticios para distinguir cuenta institucional, rol por proyecto, administración institucional e invitación por enlace.
