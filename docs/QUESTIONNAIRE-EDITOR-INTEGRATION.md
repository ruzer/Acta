# Integración del editor de cuestionarios

El cuestionario sigue siendo la estructura de un proyecto: temas, preguntas y seguimientos. Escribir, Organizar y Revisar son vistas del mismo contenido. Las operaciones individuales y la experiencia del participante se conservan.

## Asignar una pregunta a una persona

En **Asignar participantes**, elige a la persona y revisa **Participación requerida**. Al asignar por primera vez, Acta propone el valor de **Pregunta obligatoria**. Puedes cambiarlo para esa persona. Si ya tenía una asignación, incluso si estaba inactiva, aparece su elección anterior.

Antes de **Guardar asignación**, revisa el aviso si hay una diferencia o una reactivación. Por ejemplo, una pregunta inicialmente obligatoria puede quedar opcional para una persona. Si retiras y reactivas esa asignación, seguirá siendo opcional salvo que la cambies. Editar la pregunta no modifica las asignaciones. Cambiar una asignación puede afectar los pendientes y las decisiones vigentes.

Al crear una [invitación](EXTERNAL-INVITATIONS.md), revisa qué preguntas serán obligatorias. En **Agregar participantes** por lote, se preselecciona **Usar el valor de cada pregunta**. Las reactivadas conservan su elección; **Obligatorias** y **Opcionales** la sustituyen al crear o reactivar. Revisa los totales y las excepciones por pregunta antes de confirmar.

## Selección y operaciones por lote

**IMPLEMENTADO:** Editor mantiene el ID de la pregunta activa separado de los IDs seleccionados. Hay selección individual, de grupo por `groupParentId`, tema completo, página de hasta 40 preguntas y todos los resultados filtrados. La selección no necesita nodos DOM fuera de la página.

Búsqueda, tema, estado de publicación y área responsable delimitan resultados. Cambiar de página conserva selección; cambiar filtros la limpia con aviso. Grupo y tema pueden incluir elementos fuera del filtro y lo anuncian explícitamente. Las archivadas permanecen consultables y no se incorporan mediante los controles de selección.

`BulkDialog` reutiliza el diálogo nativo y los controles existentes. La configuración precede a la revisión del servidor y a la confirmación. Un cambio concurrente exige actualizar/revisar; un fallo de transporte conserva el mismo requestId para reintentar la confirmación idempotente. Las respuestas exitosas reales producen feedback y recarga de datos, sin éxito optimista.

El área no asigna personas. Añadir participantes conserva las asignaciones activas existentes y su obligatoriedad. Publicar no agrega automáticamente dependencias y conserva las revisiones inmutables. [Semántica y límites](BULK-QUESTIONNAIRE-OPERATIONS.md).

Si el proyecto tiene más de 500 miembros, en **Asignar participantes**, **Agregar participantes** o **Vista previa** usa **Buscar miembros por nombre o usuario** y pulsa **Buscar** o Intro. También puedes pulsar **Ver más**. El total incluye a todos los miembros que coinciden. Solo puedes elegir participantes activos. **Quitar búsqueda** conserva tu selección.

## Componentes

### Acciones no disponibles en el editor

- Editar tema conserva el foco y muestra el motivo si hay preguntas publicadas o archivadas: el nombre y la descripción están protegidos.
- Con una búsqueda activa, Expandir todos los grupos, Contraer todos los grupos y el control de cada fila explican que todos los grupos ya se muestran desplegados. Limpia la búsqueda para volver a plegarlos. Pulsarlos mientras no están disponibles no cambia el plegado guardado ni la selección.
- Nueva pregunta y + Agregar pregunta explican la falta de un área activa, también si ya hay preguntas. Pide a la administración de la institución que la active en Administración. Antes de crear una pregunta debe existir un tema.
- Una pregunta archivada sigue visible para consulta. No muestra una casilla inutilizable: el texto aclara que no se puede seleccionar.
- En la edición de un borrador, **Tema al que pertenece** aparece arriba del contenido. Elige el destino y guarda el tema junto con tus cambios. **Cambiar de tema** permite hacerlo sin editar el contenido. Ambos caminos mueven el grupo completo (principal y todos sus seguimientos) al final del destino. El aviso distingue entre su único seguimiento y varios seguimientos, y muestra sus nombres. Si alguna integrante no es borrador, el tema queda como texto y el motivo nombra a esa pregunta.
- No cambies el vínculo de seguimiento y el tema en el mismo guardado: guarda uno antes de hacer el otro. El servidor conserva el orden del grupo y las posiciones reservadas; un reintento con información anterior se rechaza sin repetir el movimiento.
- El aviso **Se movió a «tema» · Ver** permite encontrar la pregunta. **Ver** abre Escribir, despliega el tema y enfoca la fila resaltada durante 1,2 segundos; con movimiento reducido, el resalte es fijo. Los filtros de Organizar se conservan al volver.

Mover arriba o abajo explica cuándo el tema o la pregunta ya está en un extremo. La paginación avisa si estás en la primera o última página. Publicar muestra los problemas concretos que hay que resolver; revisar un lote pide completar su configuración o actualizar una vista previa que haya cambiado.

El menú Más acciones está en el pie y abre hacia arriba con desplazamiento propio, fuera del cuerpo desplazable. Sus opciones caben en la ventana sin quedar recortadas por el cuerpo del panel. Escape cierra primero ese menú.

Estos motivos son visibles y están asociados con sus controles. No cambian los permisos ni las reglas del servidor.

### Controles no disponibles

`Button`, `Input`, `Select`, `Textarea`, `Checkbox` y `Radio` comparten el estado `unavailable`, que exige un `reason` no vacío. El motivo se muestra como texto y se asocia con `aria-describedby`; no sustituye el nombre del control ni desaparece si hay un error de validación. Para varios controles relacionados, `describedBy` puede señalar un motivo visible común, cuya asociación debe comprobarse en las pruebas.

Un botón no disponible conserva el foco con `aria-disabled` y bloquea clic, Enter, Espacio y el envío del formulario. No añade un contenedor que cambie los selectores directos de menús o tablas. Los campos que puedan habilitarse más adelante mantienen su control nativo bloqueado con el motivo al lado; un valor que nunca cambia en ese contexto utiliza `UnavailableValue` como texto, con etiqueta y explicación.

El identificador externo de una pregunta existente, el código interno de la instalación y los valores administrados externamente se muestran como texto seleccionable con su motivo. El identificador se conserva al guardar; los valores de infraestructura no se envían como cambios.

El puntero normal indica que una acción no está disponible. `aria-busy="true"` reserva el puntero de espera a una operación ocupada. `disabled` exige `aria-busy` explícito y verdadero mientras la operación está ocupada. Las restricciones de datos usan `unavailable` con su motivo; no se admite un bloqueo sin explicación. Los campos de solo lectura que sirven para copiar conservan esa función y requieren `readOnlyReason`, visible y asociado aunque haya un error.

### Estructura del editor

- `Organize`: filtros, paginación, selección y barra contextual. Comunica la lista visible al inspector compartido.
- `QuestionInspector`: contenido, jerarquía de acciones y recorrido compartidos entre Escribir y Organizar.
- `useQuestionInspectorLocation`: identidad abierta e historial del panel desde Editor.
- `bulk-selection`: recorrido de descendientes estructurales; nunca usa condiciones para ampliar selección.
- `BulkDialog`: configuración, preview, corrección, inclusión explícita de dependencias y confirmación.
- `Editor`: feedback e invalidación de caché después de la operación.
- `editor.css`: controles de selección, resumen y reflow, acotados al editor.

**VERIFICADO localmente:** tests de selección a 10/50/120/304 preguntas, independencia del inspector, alcance de filtros/páginas, cancelación, conflictos y reintentos. Playwright incluye el recorrido de 304 preguntas y cuatro anchos. Los conteos finales y el estado del gate se mantienen en [Operaciones masivas](BULK-QUESTIONNAIRE-OPERATIONS.md#verificación).

**PENDIENTE / fuera de alcance:** archivado, borrado, reemplazo de participantes, condiciones, prioridad y trazabilidad masivos. No hay nuevos estados de aprobación ni una entidad Questionnaire. Este cambio no crea una release ni modifica la versión de paquetes.


La misma regla se aplica en las demás pantallas: la restricción indica qué falta,
y los estados de espera solo corresponden a una operación real en curso. Consulta
[los casos de acceso, importación, invitaciones y respuesta](ayuda/SOLUCION-DE-PROBLEMAS.md#una-acción-está-atenuada-o-un-dato-no-se-puede-editar).

## Abrir y recorrer preguntas

En **Escribir** y **Organizar**, el título subrayado y su flecha abren el mismo panel. El nombre accesible corresponde al enunciado; la flecha no agrega otro destino. El atajo **Editar pregunta** conserva el mismo nombre en ambos modos.

Primero aparecen la pregunta y sus opciones; después, los datos y las acciones secundarias. La acción principal y Más acciones permanecen al pie. El panel se superpone a la lista sin estrecharla y ocupa toda la pantalla en móvil.

El panel muestra texto y ayuda completos, tipo, opciones ordenadas o filas y columnas de matriz, tema, área responsable, participantes activos, estado y obligatoriedad. **Cambiar de tema** aparece solo junto al tema de un borrador y conserva los bloqueos de grupo. Un borrador con errores o una principal pendiente de publicar prioriza **Editar pregunta**; un borrador listo prioriza **Publicar**. No tener participantes es una advertencia que no impide publicar. Una publicada prioriza **Revisar respuestas**. Hay como máximo dos acciones secundarias; configurar, mover arriba/abajo, seleccionar grupo y archivar están en **Más acciones**.

**Pregunta anterior** y **Pregunta siguiente** recorren los resultados filtrados y desplegados de Organizar, cruzando páginas de 40 sin cambiar las casillas. En Escribir recorren los temas desplegados y su orden actual. Una pregunta contextual fuera del filtro lo indica sin inventar una posición. Abrir desde enlace directo despliega el tema o los antecesores necesarios, sin limpiar filtros. La pregunta abierta se marca con `aria-current` y se mantiene a la vista.

`question=<id>` añade una entrada al abrir; recorrer o abrir otra pregunta con el panel ya abierto reemplaza esa entrada. Atrás y Escape cierran; un enlace directo válido prepara una entrada del editor cerrado para que Atrás no salga del editor. Un id inexistente muestra un aviso y retira el parámetro. Abrir, recorrer y cerrar no consultan otra vez el cuestionario. El foco entra en el encabezado y vuelve al origen al cerrar, sin robar una interacción posterior.

Las pestañas **Escribir**, **Organizar** y **Revisar publicación** conservan sus nombres y explican su propósito. El selector de Organizar se llama **Contenido / Respuestas**. El panel mide 456 px y se superpone desde 900 px, sin estrechar la lista; debajo usa un diálogo de pantalla completa. No agrega una columna ni cambia la tipografía de la fila abierta. Estos cambios no acreditan una prueba con personas ni un lector de pantalla físico.

### Movimiento y presencia del panel

`useInspectorPresence` mantiene la última pregunta durante la salida y cancela el cierre anterior si se abre otra. La instancia compartida permanece montada; recorrer preguntas actualiza el contenido sin otra entrada. El cierre lógico actualiza el historial inmediatamente. Editar, asignar, cambiar de tema y las demás acciones omiten la salida decorativa para abrir su destino sin espera.

Las transiciones usan solo `opacity` y `transform`: entrada de 180 ms en escritorio, 280 ms en móvil y salida de 120 ms, con curva `cubic-bezier(0.32, 0.72, 0, 1)`. El movimiento reducido mantiene únicamente el fundido; la interacción con teclado elimina la duración. La salida concluye con `transitionend` del panel o un respaldo según la duración CSS; los eventos de hijos no la terminan. Se conserva `qe-enter` para otros usos y se neutraliza únicamente en este panel.

La cabecera y la barra principal reservan su propio espacio; el cuerpo central se desplaza. La altura sigue el área visible del navegador móvil cuando aparece el teclado. Cerrar detalle o Atrás regresan a la lista. Más acciones tiene desplazamiento propio y en móvil abre una hoja inferior; Cerrar acciones vuelve al detalle. Los objetivos del panel tienen al menos 44 px de alto.

Los valores anteriores describen la implementación. Las medidas reales, capturas y resultados de las pruebas se registran en el PR de este cambio; no acreditan pruebas con personas ni dispositivos físicos.
