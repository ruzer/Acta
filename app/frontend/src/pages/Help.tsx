import type { ReactNode } from "react";
import type { ProjectView } from "@requirements/contracts";
import { PageHeader } from "../ui/semantic";
type Guide = "participant" | "administration" | "review";
const editorMembersHelp = (
  <>
    <p>
      En Gestionar invitaciones, elige <strong>Administrar preguntas</strong>.
      Desmarca en Preguntas actuales para retirar o marca en Historial para
      reactivar. Caben 500 preguntas distintas. Retirar no libera lugares.
      Usa Vista previa y pulsa Confirmar cambios. Si algo cambió, pulsa
      Recargar y revisar. Se conserva el avance con el mismo enlace vigente.
    </p>
    <p>
      Al asignar por primera vez a una persona, Acta usa el valor inicial de la
      pregunta. Revisa <strong>Participación requerida</strong> antes de
      guardar. Al reactivar se conserva la elección anterior, salvo que la
      cambies. Cada invitación nueva toma el valor de cada pregunta. Renovar el
      enlace conserva la asignación.
    </p>
    <p>
      Si el proyecto tiene más de 500 miembros, en{" "}
      <strong>Asignar participantes</strong>,{" "}
      <strong>Agregar participantes</strong> o <strong>Vista previa</strong>,
      usa <strong>Buscar miembros por nombre o usuario</strong> y pulsa{" "}
      <strong>Buscar</strong> o Intro. También puedes pulsar{" "}
      <strong>Ver más</strong>. El total incluye a todos los miembros que
      coinciden. Solo puedes elegir participantes activos.{" "}
      <strong>Quitar búsqueda</strong> conserva tu selección.
    </p>
  </>
);
export const helpGuides: Record<Guide, { title: string; content: ReactNode }> =
  {
    participant: {
      title: "Guía de Participante",
      content: (
        <>
          <p>
            Necesitas la dirección de Acta, tu usuario, contraseña temporal y un
            archivo de prueba autorizado. No uses información sensible. Si
            entras por invitación, usa{" "}
            <a href="https://github.com/ruzer/Acta/blob/main/docs/EXTERNAL-INVITATIONS.md">
              la guía de invitaciones
            </a>
            .
          </p>
          <ol>
            <li>
              Abre la dirección recibida. Escribe <strong>Usuario</strong> y{" "}
              <strong>Contraseña</strong>; pulsa <strong>Iniciar sesión</strong>
              . No compartas tu acceso.
            </li>
            <li>
              En <strong>Cambia tu contraseña temporal</strong>, llena{" "}
              <strong>Contraseña actual</strong>,{" "}
              <strong>Nueva contraseña</strong> y{" "}
              <strong>Repetir nueva contraseña</strong>. Pulsa{" "}
              <strong>Actualizar contraseña</strong>. Vuelve a{" "}
              <strong>Iniciar sesión</strong> con la nueva contraseña.
            </li>
            <li>
              En <strong>Hola</strong>, cada proyecto muestra su fecha límite si
              está disponible. Puedes seguir respondiendo después del plazo.
              Revisa tu avance; <strong>No aplica</strong> no cuenta. Abre el
              proyecto y pulsa <strong>Responder</strong>. Revisa los límites y
              el contador. La indicación junto a la respuesta corresponde a tu
              asignación. Si es opcional para ti y la envías sin respuesta,
              explica el motivo en el comentario.
            </li>
            <li>
              Acta guarda el borrador tras una pausa. Espera el aviso; aún no lo
              envías. <strong>Guardar y salir</strong> permite continuar
              después. Si recargas con texto pendiente, elige{" "}
              <strong>Restaurar texto de esta pestaña</strong>;{" "}
              <strong>Continuar</strong> permite retomar. Si te falta
              información, pulsa <strong>Necesito consultar esto</strong>. La
              pregunta anterior queda <strong>Por consultar</strong>. Puedes
              pulsar <strong>Deshacer</strong> durante ocho segundos; tu
              borrador se conserva.
            </li>
            <li>
              Si necesitas un comprobante, abre{" "}
              <strong>Adjuntar evidencia</strong>, usa{" "}
              <strong>Seleccionar evidencia</strong> y pulsa{" "}
              <strong>Adjuntar al borrador</strong>. Espera{" "}
              <strong>
                Evidencia adjunta al borrador. Todavía no se ha enviado.
              </strong>{" "}
              Revisa el nombre del archivo.
            </li>
            <li>
              Cuando termines, pulsa <strong>Enviar respuesta</strong>. Busca el
              aviso <strong>Respuesta enviada</strong>; Acta puede abrir la
              siguiente pregunta. Cada una se envía por separado. Si aparece{" "}
              <strong>Actualizando tu avance…</strong>, espera a que Acta
              compruebe qué preguntas quedan pendientes.
            </li>
            <li>
              En <strong>Mi trabajo</strong>, pulsa{" "}
              <strong>Responder aclaración</strong> en el aviso{" "}
              <strong>Una aclaración espera tu respuesta</strong>. Después de
              enviar una respuesta, también puedes abrir{" "}
              <strong>Consultar aclaraciones</strong>. Completa{" "}
              <strong>Tu aclaración</strong> y pulsa{" "}
              <strong>Enviar aclaración</strong>. Busca{" "}
              <strong>Aclaración enviada</strong>; puede abrirse otra pregunta.
            </li>
            <li>
              Consulta <strong>Ayuda</strong> en el menú de tu cuenta. Al
              terminar, abre ese menú y pulsa <strong>Cerrar sesión</strong>,
              sobre todo si compartes la computadora.
            </li>
          </ol>
          <p>
            Si una acción está atenuada, lee la explicación junto al control:
            indica qué falta o si ya estás en la primera o última página. Si hay
            una operación en curso, espera a que termine. Los enlaces privados y
            los recordatorios de solo lectura se pueden copiar.
          </p>
          <h3>Abrir y recorrer preguntas</h3>
          <p>
            En una pantalla amplia, el panel se superpone sin estrechar la
            lista. En móvil ocupa toda la pantalla; Cerrar detalle o Atrás
            regresan a la lista. La acción principal permanece al pie y Más
            acciones abre una hoja inferior; Cerrar acciones vuelve al detalle.
            Con movimiento reducido solo hay fundido y con teclado el cambio es
            inmediato.
          </p>
          <p>
            En Escribir y Organizar, pulsa el título subrayado para abrir la
            pregunta completa, incluidas sus opciones, área y participantes.
            Editar pregunta es el atajo para un borrador. Cambiar de tema está
            junto al tema. Más acciones reúne la configuración, el orden, la
            selección de grupo y el archivado. El panel prioriza Editar pregunta
            si hay pendientes, Publicar si el borrador está listo y Revisar
            respuestas si ya está publicada.
          </p>
          <p>
            Primero aparecen la pregunta y sus opciones; después, los datos y
            las acciones secundarias. La acción principal y Más acciones
            permanecen al pie. El panel se superpone a la lista sin estrecharla
            y ocupa toda la pantalla en móvil.
          </p>
          <p>
            Pregunta anterior y Pregunta siguiente recorren los resultados
            visibles sin perder filtros ni selección. La dirección guarda la
            pregunta abierta; Atrás o Escape cierran el panel y devuelven el
            foco a la lista. En Organizar, Contenido reúne la preparación y
            Respuestas muestra las aportaciones. Las pestañas Escribir,
            Organizar y Revisar publicación conservan sus nombres.
          </p>
          <h3>Si algo no funciona</h3>
          <ul>
            <li>
              <strong>No fue posible iniciar sesión con esos datos.</strong>{" "}
              Revisa usuario y contraseña; si sigue ocurriendo, pide ayuda a
              quien te dio acceso. No mandes tu contraseña por chat.
            </li>
            <li>
              <strong>No se pudo guardar:</strong> revisa la causa indicada.
              <strong> Tu texto sigue aquí</strong> no confirma el guardado.
              Conserva la página y avisa al coordinador.
            </li>
            <li>
              Si no ves el proyecto o la pregunta, pide que revisen tu acceso y
              asignación. No uses la cuenta de otra persona.
            </li>
          </ul>
        </>
      ),
    },
    administration: {
      title: "Guía de Administración",
      content: (
        <>
          <p>Necesitas acceso de administración y permiso en el proyecto.</p>
          <p>
            Una persona tiene un solo perfil por proyecto. Quien coordina el
            acceso con perfil de Administración no puede pedir aclaraciones ni
            registrar decisiones con esa cuenta: para la revisión, crea o usa
            una cuenta con perfil Analista.
          </p>
          <p>
            Abre <strong>Más herramientas</strong> →{" "}
            <strong>Equipo y accesos</strong> o entra desde Administración →
            Proyectos. Comprueba el nombre del proyecto. Si administras la
            institución y el proyecto no aparece entre los primeros 500
            proyectos, abre el enlace guardado de Equipo y accesos. Si no se
            carga el nombre, pulsa Reintentar.
          </p>
          <p>
            En <strong>Equipo con cuenta</strong>, una cuenta institucional
            sirve para distintos proyectos. Ana puede responder en Aurora y
            analizar en Horizonte. Cambiar su rol en Aurora conserva su acceso a
            Horizonte. Solo la administración institucional puede usar{" "}
            <strong>Crear cuenta</strong>.
          </p>
          <p>
            En <strong>Invitaciones por enlace</strong>, pulsa{" "}
            <strong>Gestionar invitaciones</strong> para dar acceso a preguntas
            concretas sin cuenta ordinaria ni contraseña. Solo aparece si
            administras o analizas el proyecto. Administrar la institución por
            sí solo no da acceso a invitaciones, respuestas, evidencias ni
            decisiones.
          </p>
          <p>
            En <strong>Agregar persona existente</strong>, usa{" "}
            <strong>Buscar por nombre o usuario</strong>. Escribe al menos 3
            caracteres y pulsa <strong>Buscar</strong>. Marca{" "}
            <strong>Usuario exacto</strong> si conoces el usuario completo.
            Compara el nombre y el usuario antes de pulsar{" "}
            <strong>Elegir</strong>. Si ves <strong>Acceso desactivado</strong>,
            la persona sigue en el proyecto. Revisa si debes activar su acceso.
            Para crear una cuenta nueva, pide apoyo a la administración de la
            institución.
          </p>
          <p>
            En la fila, <strong>Editar acceso</strong> carga su rol, área y
            estado actuales. Revisa el resumen antes de
            <strong> Guardar acceso al proyecto</strong>. Con
            <strong> Sin cambios</strong> no se envía nada. Acta pide confirmar
            ascensos a Administración, quitar el área o desactivar el acceso;
            también avisa si pierdes tu propia administración. Acta revisa todos
            los accesos antes de avisarte si eres la única administración
            activa.
          </p>
          <p>
            Si hay más de 500 cuentas o miembros, pulsa <strong>Ver más</strong>{" "}
            o escribe un nombre o usuario y pulsa <strong>Buscar</strong>. El
            total corresponde a tu búsqueda. Usa{" "}
            <strong>Quitar búsqueda</strong> para volver a la lista. Si falla la
            carga, pulsa <strong>Reintentar</strong>.
          </p>
          <ol>
            <li>
              Pide al equipo técnico confirmar un{" "}
              <a href="https://github.com/ruzer/Acta/blob/main/docs/BACKUP-RESTORE.md">
                respaldo verificado
              </a>
              . Anota fecha y responsable; no se hace desde esta pantalla.
            </li>
            <li>
              En <strong>Administración</strong> → <strong>Proyectos</strong> →{" "}
              <strong>Crear proyecto</strong>, completa{" "}
              <strong>Nombre del proyecto</strong>,{" "}
              <strong>Identificador externo</strong> y{" "}
              <strong>Descripción</strong>. Puedes indicar{" "}
              <strong>Fecha límite para responder (opcional)</strong>; no
              bloquea respuestas. Pulsa <strong>Crear proyecto</strong>.
            </li>
            <li>
              En <strong>Áreas</strong> → <strong>Crear área</strong>, completa{" "}
              <strong>Nombre del área</strong> y{" "}
              <strong>Código del área</strong>. Pulsa{" "}
              <strong>Crear área</strong>; conserva el código. Un área no asigna
              personas.
            </li>
            <li>
              En <strong>Usuarios</strong> →{" "}
              <strong>Crear varios usuarios</strong>, pega la tabla: Usuario,
              Nombre, Proyecto, Rol, Área. Usa los códigos anteriores; máximo 50
              filas, sin contraseñas. Pulsa <strong>Revisar usuarios</strong>;
              confirma con el botón que indica cuántas cuentas creará.
            </li>
            <li>
              En <strong>Entrega de acceso</strong>, pulsa{" "}
              <strong>Imprimir hoja de entrega</strong> si la necesitas. Entrega
              a cada persona solo su hoja, en privado. Las contraseñas aparecen
              una vez; deben cambiarlas al entrar. Pulsa{" "}
              <strong>Cerrar entrega</strong>.
            </li>
            <li>
              Abre el proyecto vacío: <strong>Cuestionario</strong> →{" "}
              <strong>Importar cuestionario</strong> →{" "}
              <strong>Descargar plantilla CSV</strong>. Completa una fila por
              pregunta y guarda como CSV UTF-8. Selecciona el archivo, pulsa{" "}
              <strong>Revisar archivo</strong>, revisa cantidades y áreas, y{" "}
              <strong>Confirmar importación</strong>;{" "}
              <a href="https://github.com/ruzer/Acta/blob/main/docs/IMPORTING-QUESTIONNAIRES.md">
                instrucciones
              </a>
              .
            </li>
            <li>
              En <strong>Cuestionario</strong> → <strong>Organizar</strong> →{" "}
              <strong>Seleccionar preguntas</strong>, elige el alcance. Pulsa{" "}
              <strong>Agregar participantes</strong>, marca personas. Se
              preselecciona Usar el valor de cada pregunta; las reactivadas
              conservan su elección. Obligatorias y Opcionales sustituyen el
              valor al crear o reactivar. Las activas se conservan. Revisa los
              totales y las excepciones por pregunta. Pulsa{" "}
              <strong>Revisar lote</strong> y confirma la cantidad indicada.
              Vuelve a seleccionar solo lo autorizado:{" "}
              <strong>Publicar seleccionadas</strong> →{" "}
              <strong>Revisar lote</strong>, revisa y confirma. Asignar no
              publica.
            </li>
            <li>
              Consulta <strong>Atención</strong>,{" "}
              <strong>Primeros pasos</strong> y <strong>Participación</strong>.
              Usa <strong>Copiar recordatorio</strong> para avisar por tu medio
              habitual. Consulta <strong>Ayuda</strong> en tu cuenta. Cuando
              haya decisiones, abre <strong>Decisiones</strong> →{" "}
              <strong>Informe para imprimir</strong>;{" "}
              <a href="https://github.com/ruzer/Acta/blob/main/docs/PROJECT-REPORT.md">
                instrucciones
              </a>
              . Revisa los{" "}
              <a href="https://github.com/ruzer/Acta/blob/main/docs/PROJECT-ADMINISTRATION.md">
                accesos al proyecto
              </a>
              .
            </li>
          </ol>
          <h3>Abrir y recorrer preguntas</h3>
          {editorMembersHelp}
          <p>
            En una pantalla amplia, el panel se superpone sin estrechar la
            lista. En móvil ocupa toda la pantalla; Cerrar detalle o Atrás
            regresan a la lista. La acción principal permanece al pie y Más
            acciones abre una hoja inferior; Cerrar acciones vuelve al detalle.
            Con movimiento reducido solo hay fundido y con teclado el cambio es
            inmediato.
          </p>
          <p>
            En Escribir y Organizar, pulsa el título subrayado para abrir la
            pregunta completa, incluidas sus opciones, área y participantes.
            Editar pregunta es el atajo para un borrador. Cambiar de tema está
            junto al tema. Más acciones reúne la configuración, el orden, la
            selección de grupo y el archivado. El panel prioriza Editar pregunta
            si hay pendientes, Publicar si el borrador está listo y Revisar
            respuestas si ya está publicada.
          </p>
          <p>
            Primero aparecen la pregunta y sus opciones; después, los datos y
            las acciones secundarias. La acción principal y Más acciones
            permanecen al pie. El panel se superpone a la lista sin estrecharla
            y ocupa toda la pantalla en móvil.
          </p>
          <p>
            Pregunta anterior y Pregunta siguiente recorren los resultados
            visibles sin perder filtros ni selección. La dirección guarda la
            pregunta abierta; Atrás o Escape cierran el panel y devuelven el
            foco a la lista. En Organizar, Contenido reúne la preparación y
            Respuestas muestra las aportaciones. Las pestañas Escribir,
            Organizar y Revisar publicación conservan sus nombres.
          </p>
          <h3>Si algo no funciona</h3>
          <ul>
            <li>
              En el editor, Editar tema explica cuándo el nombre está protegido
              por preguntas publicadas o archivadas. Con una búsqueda activa,
              limpia la búsqueda para contraer los grupos. Si falta un área
              activa, pide a la administración de la institución que la active.
              Una pregunta archivada se puede consultar, pero no seleccionar. En
              la edición de un borrador, elige Tema al que pertenece antes de
              guardar o usa Cambiar de tema. Se mueve el grupo completo al final
              del destino. El aviso distingue entre su único seguimiento y
              varios seguimientos, y muestra sus nombres. Si una pregunta del
              grupo no está en borrador, se muestra su nombre y el tema queda
              fijo. Cambia el tema y el vínculo de seguimiento en guardados
              separados. Después, Ver lleva a la pregunta en su nuevo lugar. El
              identificador externo de una pregunta existente, el código interno
              de la instalación y los valores administrados externamente se
              muestran como texto seleccionable con su motivo. El identificador
              se conserva al guardar; los valores de infraestructura no se
              envían como cambios. Para importar, elige el archivo y corrige la
              vista previa. Para crear usuarios en lote, pega y revisa la tabla.
              Los recordatorios requieren preguntas obligatorias pendientes y el
              informe requiere una decisión vigente para imprimirse.
            </li>
            <li>
              <strong>
                No tienes permiso para administrar la institución.
              </strong>{" "}
              Pide revisar tu acceso; no uses otra cuenta.
            </li>
            <li>
              <strong>
                Este proyecto ya contiene estructura. La importación requiere un
                proyecto vacío.
              </strong>{" "}
              No borres trabajo: pide un proyecto nuevo.
            </li>
            <li>
              Si pierdes una contraseña temporal, usa <strong>Usuarios</strong>{" "}
              → <strong>Restablecer contraseña</strong> para esa persona; no
              repitas el lote.
            </li>
          </ul>
        </>
      ),
    },
    review: {
      title: "Guía de Revisión",
      content: (
        <>
          <p>
            Necesitas acceso como Analista. Trabaja con las respuestas del
            piloto. Una decisión de prueba no aprueba un procedimiento oficial.
          </p>
          <ol>
            <li>
              En <strong>Mis proyectos</strong>, pulsa{" "}
              <strong>Revisar respuestas</strong> en el proyecto del piloto y
              abre la pregunta. Lee el enunciado y las aportaciones de cada
              persona. La misma pregunta puede ser obligatoria para una persona
              y opcional para otra. Consulta el compromiso de cada persona en
              Participantes. Un envío no significa que se haya aprobado su
              contenido.
            </li>
            <li>
              Consulta los archivos adjuntos que tengas permiso de ver. Si falta
              información, abre <strong>Otras acciones</strong> →{" "}
              <strong>Solicitar aclaración</strong>. Selecciona{" "}
              <strong>Respuesta sobre la que necesitas aclaración</strong>,
              escribe <strong>Pregunta de aclaración</strong> y pulsa{" "}
              <strong>Enviar solicitud</strong>.
            </li>
            <li>
              Espera que la persona responda. Vuelve a la pregunta y lee su
              aclaración. Si quedó resuelta, pulsa{" "}
              <strong>Cerrar aclaración</strong>, escribe{" "}
              <strong>Motivo</strong> y confirma. Cerrar una aclaración no
              registra una decisión.
            </li>
            <li>
              Cuando tengas sustento suficiente, pulsa{" "}
              <strong>Registrar decisión</strong>. Completa{" "}
              <strong>Decisión acordada</strong>, <strong>Alcance</strong> y{" "}
              <strong>Comentario interno</strong>; anota{" "}
              <strong>Excepciones (opcional)</strong> cuando existan. Marca las
              respuestas y demás fuentes que realmente revisaste. No selecciones
              todo sin leerlo.
            </li>
            <li>
              Revisa el texto y pulsa <strong>Registrar como validada</strong>.
              Comprueba que la decisión aparece en <strong>Decisiones</strong>.
              Si hay información faltante o un conflicto sin resolver, no
              confirmes solo para terminar la tarea: avisa al coordinador.
            </li>
            <li>
              Abre <strong>Informe para imprimir</strong> y pulsa{" "}
              <strong>Imprimir o guardar como PDF</strong>. Revisa nombre del
              proyecto, decisión, fecha y fuentes en la vista previa. Sigue{" "}
              <a href="https://github.com/ruzer/Acta/blob/main/docs/PROJECT-REPORT.md">
                la guía del informe
              </a>
              ; guarda o imprime solo donde esté autorizado. Consulta{" "}
              <strong>Participación</strong> y{" "}
              <strong>Copiar recordatorio</strong> desde{" "}
              <strong>Atención</strong>. En tu cuenta está{" "}
              <strong>Ayuda</strong>. Cierra sesión al terminar.
            </li>
          </ol>
          <h3>Abrir y recorrer preguntas</h3>
          {editorMembersHelp}
          <p>
            En una pantalla amplia, el panel se superpone sin estrechar la
            lista. En móvil ocupa toda la pantalla; Cerrar detalle o Atrás
            regresan a la lista. La acción principal permanece al pie y Más
            acciones abre una hoja inferior; Cerrar acciones vuelve al detalle.
            Con movimiento reducido solo hay fundido y con teclado el cambio es
            inmediato.
          </p>
          <p>
            En Escribir y Organizar, pulsa el título subrayado para abrir la
            pregunta completa, incluidas sus opciones, área y participantes.
            Editar pregunta es el atajo para un borrador. Cambiar de tema está
            junto al tema. Más acciones reúne la configuración, el orden, la
            selección de grupo y el archivado. El panel prioriza Editar pregunta
            si hay pendientes, Publicar si el borrador está listo y Revisar
            respuestas si ya está publicada.
          </p>
          <p>
            Primero aparecen la pregunta y sus opciones; después, los datos y
            las acciones secundarias. La acción principal y Más acciones
            permanecen al pie. El panel se superpone a la lista sin estrecharla
            y ocupa toda la pantalla en móvil.
          </p>
          <p>
            Pregunta anterior y Pregunta siguiente recorren los resultados
            visibles sin perder filtros ni selección. La dirección guarda la
            pregunta abierta; Atrás o Escape cierran el panel y devuelven el
            foco a la lista. En Organizar, Contenido reúne la preparación y
            Respuestas muestra las aportaciones. Las pestañas Escribir,
            Organizar y Revisar publicación conservan sus nombres.
          </p>
          <h3>Si algo no funciona</h3>
          <ul>
            <li>
              <strong>
                Revisa los campos indicados antes de registrar la decisión.
              </strong>{" "}
              Lee los errores marcados, completa los campos y elige el sustento
              de la decisión antes de volver a confirmar.
            </li>
            <li>
              <strong>
                Información actualizada. Tu texto se conservó: revisa las
                fuentes antes de registrar.
              </strong>{" "}
              Otra operación cambió la pregunta; revisa la información
              nuevamente. No confirmes sin comprobarla.
            </li>
            <li>
              Si no ves una respuesta o un archivo, pide revisar tus permisos.
              No pidas que te compartan una cuenta ni el archivo por un medio no
              autorizado.
            </li>
          </ul>
        </>
      ),
    },
  };
export function availableGuides(
  organizationAdmin: boolean,
  roles: ProjectView["role"][],
): Guide[] {
  if (organizationAdmin) return ["participant", "administration", "review"];
  return [
    ...new Set(
      roles.flatMap((role): Guide[] =>
        role === "ADMIN"
          ? ["administration"]
          : role === "ANALYST"
            ? ["review"]
            : role === "STAKEHOLDER"
              ? ["participant"]
              : [],
      ),
    ),
  ];
}
export function Help({
  organizationAdmin,
  roles,
}: {
  organizationAdmin: boolean;
  roles: ProjectView["role"][];
}) {
  const guides = availableGuides(organizationAdmin, roles);
  return (
    <>
      <PageHeader
        title="Ayuda"
        lead="Pasos para trabajar en Acta según tu acceso."
      />
      {!guides.length && (
        <p>
          Tu acceso es de consulta o todavía no tienes un proyecto asignado.
          Abre Mis proyectos para ver lo disponible; pide apoyo a quien
          administra los accesos.
        </p>
      )}
      <nav aria-label="Guías de ayuda">
        {guides.map((id) => (
          <p key={id}>
            <a href={`#help-${id}`}>{helpGuides[id].title}</a>
          </p>
        ))}
      </nav>
      {guides.map((id) => (
        <section key={id} aria-labelledby={`help-${id}`}>
          <h2 id={`help-${id}`}>{helpGuides[id].title}</h2>
          {id === "administration" && (
            <p>
              Crear cuentas y áreas requiere administración de la institución.
              Si administras solo un proyecto, solicita esas tareas a quien
              tenga ese permiso.
            </p>
          )}
          {helpGuides[id].content}
        </section>
      ))}
    </>
  );
}
