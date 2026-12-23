# Self-hosting

Despliegue de un solo host con PostgreSQL y VersityGW, sin alta disponibilidad. Linux ARM64 está verificado localmente y Linux x86_64 en CI (GitHub Actions), dentro del [alcance ensayado](VERIFICATION.md#plataformas-y-evidencia-vigente). El hardware, la virtualización y el rendimiento de una institución requieren validación propia. Acta se distribuye bajo AGPL-3.0-only; los componentes de terceros conservan sus propios avisos.

## Elegir el recorrido

| Necesidad | Recorrido |
|---|---|
| Evaluar en tu computadora | [Demo ficticia](../README.md#quiero-probarlo-con-datos-ficticios) |
| Comenzar sin datos de ejemplo | [Instalación vacía y administrador](../README.md#quiero-instalar-una-instancia-vacía) |
| Instalar en un servidor | Arranque vacío + red/HTTPS de esta guía |
| Desarrollar código | [Desarrollo](DEVELOPMENT.md) |
| Comprobar despliegue sobre datos descartables | [Verificación](VERIFICATION.md) |

## Antes de instalar

Si la instalación se usará para evaluar el producto, sigue el [kit de piloto con personas](pilot/README.md). Separa la preparación técnica de la sesión observada y verifica un respaldo antes de empezar. Las guías de uso no sustituyen la aceptación de la infraestructura.

Docker, Docker Compose **2.24.4+**, conexión para descargar dependencias/imágenes y disco persistente. No necesitas Node, Go ni PostgreSQL en el host.

**Sin mínimos garantizados.** Hay [mediciones de referencia](RESOURCE-REFERENCE.md) de CPU, RAM, imágenes y volúmenes con cinco usuarios ficticios concurrentes, importación CSV y evidencia de varios MiB. Son una ejecución breve ARM64, no capacidad garantizada. Dimensiona según carga, evidencia, retención y backups, y mide en tu entorno antes de comprometer capacidad. El tamaño máximo por archivo y otros límites están en [Configuración](CONFIGURATION.md); no equivalen a requisitos mínimos del servidor.

### Cuántas personas pueden escribir a la vez

En el [ensayo de cinco minutos](RESOURCE-REFERENCE.md#carga-sostenida-de-borradores)
cada persona guardó diez veces. La segunda columna indica en cuánto tiempo
se completó el 95 % de los guardados, redondeado a centésimas de segundo.
Los máximos incluyen el arranque conjunto.

| Personas escribiendo | p95 | Mayor espera |
| --- | ---: | ---: |
| 10 en un proyecto | 2,03 s | 3,48 s |
| 25 en un proyecto | 4,11 s | 7,70 s |
| 50 en un proyecto | 7,65 s | 14,76 s |
| 25 en cada uno de dos proyectos | 6,60 s | 12,36 s |

**Si todos empiezan juntos**, 17 de 50 personas en un mismo proyecto esperaron al menos 10 s. Con 25 en un solo proyecto ninguna llegó
a ese tiempo. En las [ráfagas anteriores](RESOURCE-REFERENCE.md#ráfagas-de-50-guardados)
también hubo esperas cercanas a 15 s.

Usa estas cifras para planear una prueba con tus propios cuestionarios.
Mide los errores y la espera durante los picos y en los minutos siguientes.
Comprueba que los límites de tiempo del proxy y del servidor permitan
esperar el turno y completar el guardado. Cada proceso mantiene su propia
cola en memoria. Un reinicio pierde los turnos pendientes. Comprueba que
la pantalla confirme el guardado antes de cerrar.

## Quick Start local

Hay dos caminos equivalentes (ver [Instalación guiada y Configuración](ADMIN-CENTER.md)). Desde la raíz, con DEMO_SEED=false:

**Guiado.** `sh scripts/install.sh` comprueba Docker, arranca los servicios y muestra la dirección del asistente de primera instalación con su código de un solo uso. No necesitas `.env`. Si el código caduca: `docker compose exec backend node scripts/setup-token.mjs`.

En **Personalización**, revisa **Zona horaria**. El asistente propone la del navegador
si es válida y todavía no existe una elección guardada o definida por el servidor;
puedes cambiarla antes de finalizar. Sin configuración, Acta usa **UTC**, lo que
afecta la hora de guardado, los plazos, las revisiones y la Bitácora. Una zona ya
configurada no se reemplaza al abrir el asistente desde otra computadora.
Consulta la [prioridad de configuración](CONFIGURATION.md#opcional--branding).

**Avanzado.** Con `.env` (opcional; los valores por defecto funcionan sin él):

```sh
cp .env.example .env
docker compose up --build
```

En otra terminal:

```sh
docker compose ps
docker compose exec backend node scripts/bootstrap-admin.mjs
```

Espera PostgreSQL, object-storage, backend y frontend saludables. Los trabajos secrets-init, migrate y storage-init deben finalizar correctamente; no son servicios permanentes. Abre [localhost:4317](http://localhost:4317), inicia sesión y cambia la contraseña temporal (con el asistente no hay contraseña temporal: eliges la tuya).

Para ejecución en segundo plano usa `docker compose up --build -d --wait`. Si no termina correctamente, revisa `docker compose ps -a` y logs del servicio afectado. No compartas logs sin revisar datos sensibles. No borres volúmenes para intentar reparar el arranque. Con `SETUP_WIZARD=disabled` el asistente no se ofrece y el administrador se crea siempre con `bootstrap-admin`.

## Servidor real: acceso y HTTPS

Por defecto, el frontend está publicado **solo en 127.0.0.1:4317 del host Docker**. Desde otra computadora, localhost se refiere a esa otra computadora. PostgreSQL 5432 y S3 9000 quedan en la red interna; no tienen puertos públicos. No hay consola de storage expuesta.

Para evaluar remotamente sin exposición pública puedes establecer un túnel SSH autorizado al puerto loopback del servidor. Debes acceder con el origen que coincide con APP_ORIGIN. El túnel es una opción operativa; su configuración y permisos dependen del host y no fueron parte del gate del snapshot.

Para acceso estable, utiliza el reverse proxy que ya operes (Caddy, Nginx o Traefik, por ejemplo). Ninguno es dependencia obligatoria del proyecto. El proxy termina TLS y reenvía al frontend local, incluyendo las rutas `/api`; conserva Host y esquema de la solicitud.

1. Configura DNS y un certificado válido para el dominio elegido.
2. En `.env` (o con `sh scripts/install.sh --origin https://…` en una instalación nueva), establece APP_ORIGIN al origen HTTPS exacto, NODE_ENV=production y COOKIE_SECURE=true. Mantén DEMO_SEED=false.
3. Configura el proxy al loopback del frontend y conserva sus límites de carga/timeouts. El proxy necesita permitir el tamaño de evidencia autorizado; Nginx incluido limita cuerpos a 21 MiB.
4. Configura `TRUSTED_PROXY_CIDRS` con los CIDRs reales del proxy externo. Mantén `TRUSTED_PROXY_HOPS=1` con el Compose base, cuyo backend no publica puerto; si cambias esa topología, usa 0 hasta asegurar que solo recibe tráfico confiable. nginx sobrescribe `X-Forwarded-For`, no agrega el enviado por el cliente.
5. Aplica configuración con `docker compose up --build -d --wait` y prueba login, cambio de contraseña y upload/download autorizado desde el origen HTTPS.
6. Restringe puertos de administración y protege acceso a Docker y backups.

**Integración de proxy: guía operativa, no receta TLS verificada para un proxy específico.** Un proxy en otro contenedor no puede alcanzar el host mediante su propio 127.0.0.1; necesita una red/topología explícita. No expongas DB o almacenamiento para resolverlo. No uses CORS comodín ni desactives CSRF.

Verifica `docker compose exec frontend nginx -t` y el estado «Dirección IP del cliente» en Configuración → Sistema. Antes de abrir el servicio, ensaya en una instancia ficticia que diez contraseñas incorrectas de una cuenta desde A no bloquean su acceso válido desde B y que una cabecera falsificada no altera la dirección. Docker Desktop o NAT pueden ocultar la IP original; no se corrige confiando en cualquier encabezado. Procedimiento y cómo volver a cero: [IP detrás del proxy](PROXY-TRUST.md).

## Dónde se guardan los datos

| Volumen | Contenido |
|---|---|
| pgdata | Base de datos PostgreSQL |
| objectdata | Archivos, metadata, IAM y marcador de formato de VersityGW |
| evidence | Evidencia LOCAL histórica, cuando existe; no reemplaza objectdata |
| db-secrets / api-secrets | Credenciales propietarias y limitadas de aplicación |
| object-secrets / provision-secrets | Identidad del almacenamiento y aprovisionamiento |

El nombre real suele llevar el prefijo del proyecto Compose. Conserva ese nombre al actualizar y comprueba los volúmenes antes de operar. `stop`, `restart` y recrear contenedores conservan volúmenes; eliminarlos destruye los datos que contienen. Usa [los scripts de backup, verificación y restauración](BACKUP-RESTORE.md#scripts-para-operadores) o su receta manual. Los scripts requieren Node en el host, crean copias privadas fuera de Git y restauran únicamente en un proyecto nuevo; no borran datos. Verifica también los assets externos de marca y ensaya la recuperación antes de depender de una copia.

## Secretos y privacidad

Los campos vacíos de secretos se generan una sola vez y se conservan en volúmenes privados. La API no recibe credenciales propietarias de PostgreSQL ni root del storage. Cambiar overrides posteriormente no rota credenciales: consulta [Configuración](CONFIGURATION.md). Protege `.env` y los volúmenes; nunca los subas al repositorio.

VersityGW es un servicio S3 para guardar adjuntos privados. Las descargas pasan por la autorización del backend; no habilites acceso público al bucket. La interfaz no requiere fuentes/CDN/analytics externos. El build sí descarga dependencias públicas.

## Actualizar

**Si pasas a la versión que usa la asignación al responder**, antes de activarla
[cuenta las diferencias por proyecto](REQUIRED-SEMANTICS-DESIGN.md#diagnóstico-de-solo-lectura-por-proyecto)
con la consulta de solo lectura y avisa a los equipos. Una pregunta marcada como
opcional puede exigir respuesta para una persona y una marcada como obligatoria
puede admitir solo un comentario para otra. Se conservan las asignaciones y los
envíos anteriores. Cada corrección se valida con la asignación vigente.
No se necesita migrar ni igualar datos. Las invitaciones nuevas pueden incluir preguntas obligatorias. Renovar el enlace de una invitación existente conserva sus asignaciones.

Actualiza el servidor antes o junto con la interfaz. Pide a quienes usan Acta que
recarguen las pestañas abiertas, también si entraron por enlace. Una pestaña
anterior puede seguir mostrando la regla de la pregunta. La interfaz nueva
necesita las consultas de contexto del servidor.

1. Lee el changelog y confirma compatibilidad de aplicación, PostgreSQL y provider.
2. Ejecuta y verifica un backup coordinado de DB, objetos y configuración.
3. Conserva `.env`, nombre del proyecto Compose y volúmenes. Cambiar de directorio no debe cambiar la identidad del despliegue.
4. Ejecuta `docker compose up --build -d --wait` con la nueva versión autorizada. El trabajo de migración aplica migraciones versionadas; nunca uses db push. Una instalación existente conserva su configuración y usuarios, y no vuelve a ver el asistente de primera instalación.
5. Verifica salud, login y una descarga conocida. Cambiar código hacia atrás no revierte automáticamente las migraciones; usa una restauración coordinada si hace falta volver.

Para pasar de **v0.12.1 a v0.13.0**, revisa las [notas](releases/v0.13.0.md#actualización-desde-v0121) y el [ensayo con restauración](UPGRADE-REHEARSAL.md).
Usa PostgreSQL 18.7 y Node 26.15.0, incluida la inicialización de secretos. Detén las escrituras y verifica el respaldo antes de aplicar la migración 15. Mantén el nivel de aislamiento `READ COMMITTED`. Actualiza servidor e interfaz juntos, en ese orden. Recarga las pestañas abiertas. No uses el código anterior sobre la base migrada. Para volver, restaura la copia previa en un destino nuevo con la versión anterior y verifica los datos antes de darle acceso.
Si partes de v0.12.0, consulta además las [notas de v0.12.1](releases/v0.12.1.md#actualización-desde-v0120).
Si partes de v0.11.0, consulta primero las [notas de v0.12.0](releases/v0.12.0.md#actualización-desde-v0110): ese salto sí añade la fecha límite. Conserva configuración y volúmenes, actualiza frontend y
backend juntos y recarga las pestañas. Comprueba el tag publicado y su commit
antes de actualizar una instalación: la rama de preparación no es una release.

Para el salto anterior **v0.10.0 → v0.11.0**, consulta las [notas](releases/v0.11.0.md#actualización-desde-v0100)
y el [ensayo ejecutado](UPGRADE-REHEARSAL.md). La sesión anterior se conserva;
los nuevos accesos emiten `acta_session`. Adapta herramientas/proxies que lean
el nombre anterior. No hay nuevas migraciones ni endpoints. Comprueba siempre
el tag publicado y la autorización antes de actualizar. El salto directo desde
v0.9.0 conserva las mismas instrucciones de backup, pero no fue ensayado aquí.

Para actualizar **v0.9.0 → v0.10.0**, verifica primero el tag y su commit en las
[releases oficiales](https://github.com/ruzer/Acta/releases) y la autorización de
tu instalación. Sigue las [notas de la versión](releases/v0.10.0.md#actualización-desde-v090):
backup verificado, mismo proyecto Compose y volúmenes, actualización conjunta de
frontend/backend y recarga de las pestañas. No hay migraciones ni variables nuevas.
El frontend nuevo necesita el backend nuevo para crear usuarios en lote; no
actualices una instalación desde una rama de preparación.

Para actualizar de **v0.8.0 a v0.9.0**, sigue las [notas de la versión](releases/v0.9.0.md#actualización-desde-v080): backup verificado, migración `202611090001_auth_retention`, frontend y backend juntos, y recarga de pestañas. El contrato estricto de Sistema no admite mezclar estas dos versiones. Configura `TRUSTED_PROXY_CIDRS` si existe un proxy externo autorizado; no confíes en cualquier dirección.

La actualización histórica de v0.7.0 a v0.8.0 se conserva en sus [notas](releases/v0.8.0.md#instalación-y-actualización).

No ejecutes `down --volumes` sobre datos que quieras conservar. Mantén disponibilidad de la versión previa y su backup; no mezcles escritores de versiones distintas.

## Supervisión

Healthchecks: PostgreSQL consulta la DB; VersityGW responde a `/_health`; API comprueba DB/bucket; frontend sirve su documento. Monitorea además disco, memoria, logs y backups. Un 200 no acredita integridad de todos los objetos ni reemplaza supervisión.

## Instalaciones anteriores y almacenamiento avanzado

Esta sección es solo para continuidad de instalaciones existentes. Conserva nombre Compose, credenciales, códigos de organización y volúmenes originales. Una instalación LOCAL mantiene sus archivos históricos en evidence: activar S3 no los mueve y no autoriza borrar ese volumen. Registros MINIO legados se leen mediante el adaptador S3 con bucket/claves correctos.

MinIO es legacy, con riesgos upstream; no se recomienda para instalaciones nuevas. No montes un volumen físico de un provider sobre otro ni mantengas dos implementaciones escribiendo el mismo volumen. Cambiar S3_ENDPOINT no migra archivos.

Consulta [Proveedores S3](S3-PROVIDERS.md) para overrides y límites. El recorrido básico sigue utilizando únicamente VersityGW; los endpoints externos deben ser aprovisionados por el operador y no se declaran verificados.
