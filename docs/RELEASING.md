# Versionado y releases de Acta

**Proceso para preparar y publicar releases.** La primera release pública es [v0.2.0](https://github.com/ruzer/Acta/releases/tag/v0.2.0). Titularidad, autorización, AGPL-3.0-only y DCO 1.1 están confirmados. La publicación del código exige superar el gate remoto; la release formal requiere además CI, configuración y revisión. El [manifiesto](../PUBLIC-SNAPSHOT-MANIFEST.md) demuestra pruebas del snapshot, no autorización legal ni una release.

## Política de versiones

Se prepara [Semantic Versioning](https://semver.org/lang/es/) en formato **MAJOR.MINOR.PATCH**:

| Incremento | Intención |
|---|---|
| PATCH | Correcciones compatibles de bugs o seguridad |
| MINOR | Funcionalidad compatible y deprecaciones anunciadas |
| MAJOR | Cambios incompatibles del contrato público |

El contrato público incluye API documentada, configuración, formatos de intercambio y requisitos de actualización/persistencia. No basta con que TypeScript compile para afirmar compatibilidad. Antes de 1.0 no se promete estabilidad absoluta; los cambios incompatibles deben anunciarse, agruparse en un incremento MINOR de `0.x` y acompañarse de instrucciones de migración. PATCH seguirá reservado para cambios compatibles. Una corrección de seguridad que rompa compatibilidad debe decirlo y usar la versión apropiada.

### Publicación de 0.13.0 — Equipo e invitaciones

La base publicada es [Acta v0.13.0](https://github.com/ruzer/Acta/releases/tag/v0.13.0)
del 24 de diciembre de 2026, etiqueta anotada sobre el commit
`427b5416b85cd60b5579d54d728a6e4899eb5fae` del [PR #231](https://github.com/ruzer/Acta/pull/231).
El 23 de diciembre que figura en el registro de cambios corresponde a la preparación.

Desde v0.12.1 se incorporaron los cambios de acceso y asignación, los guardados
simultáneos y la gestión de preguntas por enlace. Las [notas](releases/v0.13.0.md)
explican la compatibilidad de clientes estrictos y el cambio de 14 a 15
migraciones. Revisa el [ensayo](UPGRADE-REHEARSAL.md) y verifica el respaldo.
La versión publicada usa PostgreSQL 18.7 y Node 26.15.0.

Pasaron el [CI de main](https://github.com/ruzer/Acta/actions/runs/51459920936)
y [CodeQL](https://github.com/ruzer/Acta/actions/runs/51459920940) en ese commit.
Como el CI no se inicia al crear una etiqueta, se ejecutó con
`gh workflow run ci.yml --ref v0.13.0`. El [CI de la etiqueta](https://github.com/ruzer/Acta/actions/runs/51574644248)
también pasó en el mismo commit.

### Preparación de 0.12.1 — Accesos y claridad del editor

Base publicada: tag v0.12.0, commit `a16d3ee0b7eda30fb8fd065e468b7503d4f40b6e`.
El PR #189 (`43b36f5`) preparó la versión con los cambios de Miembros (#179),
los motivos de los controles y el cambio de tema (#184 y #187), y el panel de
preguntas (#187 y #188, primera fase de #183). Antes de publicar se incorporan
las actualizaciones de dependencias, sus licencias y las imágenes indicadas en las
[notas de 0.12.1](releases/v0.12.1.md). Comprueba el commit del último merge,
incluidos estos cambios, y su propio CI antes de etiquetar.

Se prepara PATCH sin cambios de contrato, variables o esquema. Comprueba que
Compose y CI usen PostgreSQL 18.7 y que la imagen de Go 1.27.5 coincida por
digest en las dos etapas de VersityGW y en CI. Las dos etapas deben aplicar el
mismo [ajuste de dependencias](../docker/versity/UPSTREAM-MODIFICATIONS)
para compilar con `x/net` 0.64.0. Las imágenes de Node pasan a 26.14.0.
Se conservan las 14 migraciones. Actualizar frontend/backend juntos, con respaldo
verificado, mismos secretos y volúmenes, y recarga de pestañas. Los diseños #175,
#176 y #177 siguen sin aprobar ni implementar; la Fase 2 de #183 queda fuera.
No se acreditan dispositivos físicos ni lectores de pantalla reales.

El [ensayo](UPGRADE-REHEARSAL.md) registra v0.12.0 → candidata y restauración,
con SHA, conteos y huellas. Para admitir esta base, el propietario autorizó
únicamente adaptar el script de ensayo y sus pruebas, además del alcance de
versiones/documentación; no cambia el código de aplicación. La ruta histórica
13 → 14 se conserva; desde v0.12.0 se exige 14 → 14 y no se excluye fecha límite
ni su migración de las huellas.

Exigir `verify`, `secrets`, `selfhosting`, `guided-install` y `codeql` en verde
sobre la cabeza final. El propietario revisa y fusiona. **Únicamente una persona
expresamente autorizada**, después de comprobar CI y CodeQL del commit exacto
del merge, creará allí el tag anotado `v0.12.1`. Quien publique ejecutará
`gh workflow run ci.yml --ref v0.12.1` y comprobará el mismo SHA: CI no escucha tags.
Es una instrucción futura: esta preparación no ejecuta esa publicación.
Los enlaces absolutos `blob/v0.12.1` no acreditan existencia del tag.
La fecha 2026-11-27 de CHANGELOG identifica la preparación. No se publica tag,
Release o imágenes, no se fusiona ni se despliega desde esta tarea.

### Preparación de 0.12.0 — Seguimiento y pulido del piloto

Base comprobada: `e2e3a41d7306cfc006eab82b0e2e3e72855f1670`, merge del PR #165.
Incluye #154 (preparación), #155 (reloj de la prueba de autoguardado),
#156 (menos lecturas al guardar borradores), #157 (zoom, ayuda y aviso de
almacenamiento), #158 (cierre documental anterior), #159 (formulario), #160
(fechas y horas), #164 (consolida #161–#163: Atención, filtros, Participación y
revisión seguida) y #165 (movimiento sutil).
Las [notas de 0.12.0](releases/v0.12.0.md) conservan las mediciones históricas
y todas las tandas del 21 de noviembre: 300/300 guardados espaciados correctos y
94/150 en ráfagas. Persisten 56 fallos y no se acredita capacidad institucional.
F/G no cambiaron los archivos de autoguardado ni el servicio de respuestas;
no se presenta una nueva medición de carga.

Es MINOR por las funciones añadidas. Desde v0.11.0 hay una migración aditiva,
`202611180001_response_due_at`: 13 → 14 migraciones, columna nueva nula en los
proyectos existentes. Las imágenes usan Node 26.13.1; las cookies no cambian.
Actualizar frontend y backend juntos, con respaldo verificado y recarga de
pestañas. Revisar la zona de la organización: `DEFAULT_TIMEZONE` conserva UTC
por omisión y ahora también gobierna la Bitácora y la hora de guardado.

El [ensayo final del 24 de noviembre](UPGRADE-REHEARSAL.md#resultado-sobre-el-código-final-ejecutado-el-2026-11-24)
registra v0.11.0 → `e2e3a41` y su restauración, con huellas por fila, migración,
sesión y evidencia. El del 22 de noviembre sobre `b9cbe64` permanece como
histórico; no acredita por sí solo los lotes F/G. El cierre documental conserva
el código final: `git diff --stat e2e3a41 HEAD` debe enumerar solo `.md`.
Si cambia el producto, hace falta revisar la evidencia de la nueva candidata.

**Decisión antes de publicar:** el formulario usa la obligatoriedad de la pregunta;
Participación y Atención cuentan la de la asignación a la persona. Una pregunta
etiquetada Opcional puede contar como obligatoria pendiente. El propietario debe
elegir entre corregirlo en otro cambio antes de publicar o publicar con el
[límite documentado](releases/v0.12.0.md#límites-conocidos). Este cierre no modifica
ese comportamiento.

Exigir `verify`, `secrets`, `selfhosting`, `guided-install` y `codeql` en verde
sobre la cabeza final. El propietario revisa y fusiona. Publicar requiere su
autorización expresa posterior y comprobar los cinco checks del merge exacto.
Solo entonces corresponde crear allí el tag anotado `v0.12.0`, publicar
«Acta v0.12.0» como Latest con estas notas y ejecutar
`gh workflow run ci.yml --ref v0.12.0`, verificando el mismo SHA: CI no escucha
push de tags. Los enlaces de las notas ya apuntan de forma absoluta a
`blob/v0.12.0`; no acreditan que el tag exista antes de publicarlo.
Si se publica otro día, el propietario ajusta la fecha del encabezado de 0.12.0
en CHANGELOG antes de elegir el commit definitivo; vuelve a comprobar sus controles.
La preparación no publica imágenes ni actualiza instalaciones derivadas.

### Preparación de 0.11.0 — Continuidad y piloto institucional

Base verificada `7aaa10c71cdbacc4cb06f8a4b45face93f8c806a`: seis commits y 18
archivos desde v0.10.0, con #134 y #135. Es MINOR por el nuevo nombre de cookie
con lectura temporal de la anterior y la evidencia de operación. No hay nuevos
endpoints, migraciones ni dependencias externas. Las [notas](releases/v0.11.0.md)
registran el diff de contratos, compatibilidad, límites y versiones comprobadas.

Para actualizar: backup verificado, mismo proyecto y volúmenes, frontend/backend
juntos, revisar consumidores de `fgeo_session` y recargar pestañas. El [ensayo](UPGRADE-REHEARSAL.md)
comprueba continuidad desde 0.10.0 y restauración; el salto directo desde 0.9.0
requiere un ensayo de la instalación. Las [mediciones](RESOURCE-REFERENCE.md)
son referencias, no mínimos garantizados.

Exigir `verify`, `secrets`, `selfhosting`, `guided-install` y `codeql` en verde
sobre el SHA elegido. El mantenedor revisa y fusiona manualmente. **Solo con
una autorización expresa posterior**, verificar los cinco checks del merge
exacto, crear allí el tag anotado `v0.11.0`, publicar «Acta v0.11.0» como Latest
usando `docs/releases/v0.11.0.md` (convertir enlaces relativos en enlaces absolutos
al tag), y ejecutar `gh workflow run ci.yml --ref v0.11.0`: CI no escucha push
de tags. Comprobar que esa ejecución corresponde al mismo SHA. No se publican
imágenes ni se actualizan downstreams. Notas y versiones en Git no acreditan
que el tag o la Release ya existan.

### Preparación de 0.10.0 — CSV, informes y usuarios en lote

La preparación tomó como referencia publicada [v0.9.0](https://github.com/ruzer/Acta/releases/tag/v0.9.0).
El pulido de uso se integró mediante el PR #131; el PR #132 partió de
`b47d4de95603a3b2c9d57624ccb8526a7c5faf34`: **20 commits y 41 archivos** desde
v0.9.0, antes de los commits de preparación. Incluye los PR #125–#131.
El PR #132 se integró en `5ebe9781b298d6d2bdd42cea7da56ede151525a4`.
Las [notas de 0.10.0](releases/v0.10.0.md#evidencia-verificada) registran versiones,
contratos, resultados locales y CI del PR y del merge, con sus límites.

Es MINOR: CSV convierte al formato existente en el navegador, Informe usa el
exporte de decisiones existente y usuarios en lote añade dos endpoints. No
cambian las definiciones anteriores: el conteo reproducible de controladores pasa
de 97 a 99 rutas y el diff de contratos añade 83 líneas, sin eliminaciones.
Los comandos están en las [notas](releases/v0.10.0.md#compatibilidad-entre-versiones).
No hay migraciones después de
`202611090001_auth_retention`. El frontend 0.10.0 no puede crear usuarios en lote
con backend 0.9.0; actualizar ambos juntos y recargar las pestañas. Una pestaña
0.9.0 sigue usando los contratos anteriores, pero no muestra las funciones nuevas.
No se promete una instalación heterogénea: la comparación de contratos no sustituye
un ensayo de todos los recorridos con versiones mezcladas.

El PR #132 solo modificó las cinco versiones/lockfile y documentación.
Para cualquier ajuste documental previo a publicar se mantiene el proceso:
Exigir `verify`, `secrets`, `selfhosting`, `guided-install` y `codeql` en verde en
el SHA final del PR; el maintainer lo fusiona manualmente. **Solo después de nueva
autorización expresa**: verificar CI/CodeQL del merge exacto, crear allí el tag
anotado `v0.10.0`, publicar Release «Acta v0.10.0» como Latest con el contenido de
`docs/releases/v0.10.0.md` y comprobar CI del tag. El workflow CI no escucha tags:
usar `gh workflow run ci.yml --ref v0.10.0` y verificar que resuelve el mismo SHA.
Este procedimiento no incluye publicar imágenes Docker ni actualizar downstreams.

### Preparación de 0.9.0 — Operación, seguridad y revisión

La base es [v0.8.0](https://github.com/ruzer/Acta/releases/tag/v0.8.0).
**0.9.0** empaqueta los cambios ya integrados: administración de áreas y visibilidad
institucional de proyectos, captura y revisión, exporte Markdown, proxies y
límites de acceso, retención de autenticación, backup/restauración automatizados,
CodeQL, Node 26 y VersityGW 1.11.0 compilado con Go 1.27.4, que corrige
GO-2026-6859 (`net/http`, caída de HTTP/1 por una carrera con `MaxBytesReader`).
nginx pasa de 1.30.5 a 1.30.6. La base verificada es
`9ab6cabb3b9e1b5ffa0d4232926e5a6ef5625ad8`, con el PR #119 integrado.
Los PR y límites se identifican en las
[notas de la versión](releases/v0.9.0.md).

Se mantiene MINOR de `0.x` con **una incompatibilidad acotada y anunciada**:
`GET /api/v1/system` añade `security.clientIpFromProxy` a una salida estricta.
Los clientes y servidores de 0.8.0 y 0.9.0 no deben mezclarse para esa pantalla.
El resto del diff de contratos es aditivo. La migración
`202611090001_auth_retention` solo concede DELETE de sesiones al rol de aplicación;
no modifica ni borra filas durante la migración. El mantenimiento posterior sí
elimina registros de autenticación caducados con la retención documentada.

Para actualizar: respaldar y verificar la copia, actualizar **frontend y backend
juntos**, aplicar migraciones oficiales, recargar las pestañas abiertas y verificar
Sistema, login, proyectos y evidencia. Los forks deben adaptar el contrato de
Sistema, fusionar la migración y probar en su propia rama. Las notas explican cómo
usar los helpers de backup antes de actualizar una instalación v0.8.0.

Se actualizan únicamente versiones internas y documentación; no dependencias
externas. El PR exige `verify`, `secrets`, `selfhosting`, `guided-install` y
`codeql` verdes y merge manual. Después, solo con autorización expresa, verificar
el CI y CodeQL del commit exacto resultante de main, crear allí el tag **anotado**
`v0.9.0` y comprobar el CI del tag. El workflow CI no se dispara por push de tags:
utiliza su disparador manual existente, `gh workflow run ci.yml --ref v0.9.0`, y
comprueba que la ejecución resuelve el mismo SHA antes de declarar el gate verde.
Publica la Release como **Latest** únicamente en la fase autorizada; no confundas
el CI de main con una ejecución del tag.
No crear imágenes Docker ni actualizar downstreams. La fecha del changelog y el
PR de preparación no equivalen a una release publicada.

### Preparación de 0.8.0 — Instalación guiada, Configuración y segundo logotipo

La base es [v0.7.0](https://github.com/ruzer/Acta/releases/tag/v0.7.0).
**0.8.0** reúne dos PRs: [#39](https://github.com/ruzer/Acta/pull/39)
(asistente de primera instalación opcional, `scripts/install.sh`, Administración →
Configuración) y [#40](https://github.com/ruzer/Acta/pull/40) (personalización
institucional: segundo logotipo opcional, entidad del segundo logotipo, jerarquía
visual y formulario de Apariencia con vista previa).

Es MINOR porque añade funcionalidad compatible: rutas nuevas (`/setup/*`,
`/settings`, `/system`, imágenes públicas de la institución), campos aditivos en
`GET /configuration/public` y variables opcionales (`SETUP_WIZARD`,
`APP_LOGO_SECONDARY`, `APP_SECONDARY_NAME`). **Incluye migraciones**, a diferencia
de 0.7.0, pero son aditivas (no reescriben ni borran datos): `202610120001_installation_setup_settings`
(tablas `InstallationSetup`, `OrganizationSettings` y `BrandingAsset`; registra la
instalación como completada si ya hay un administrador) y
`202610130001_secondary_logo` (un valor de enumeración y una columna nullable). No
cambian permisos de dominio, escrituras de respuestas, estados persistidos,
almacenamiento de evidencia, autenticación ni invitaciones.

Un cambio de comportamiento visible para quien ya personalizaba Acta: lo que la
infraestructura define por variable se muestra como «administrado externamente»
y ya no se puede cambiar desde la aplicación; `docker-compose.yml` dejó de
inyectar valores por defecto de apariencia. Un fork debe fusionar las migraciones
y traducir las acciones de bitácora nuevas en sus catálogos propios.

Los manifiestos, las referencias entre paquetes y el lockfile se preparan en
0.8.0 sin actualizar dependencias externas. Las
[notas de la versión](releases/v0.8.0.md) incluyen la actualización desde v0.7.0,
los límites conocidos y la evidencia del CI de la base. El PR de preparación
requiere CI verde y merge manual del maintainer. Después se debe verificar el CI
del `main` resultante antes de crear un tag anotado `v0.8.0` sobre ese commit
exacto y publicar la GitHub Release como Latest. Verificar también el CI del tag.
La preparación y la fecha del changelog no constituyen por sí solas una
publicación; no se publican imágenes Docker ni se actualizan downstreams en este
proceso.

### Preparación de 0.7.0 — Decisiones y bitácora trazables, uso con volumen

La base es [v0.6.1](https://github.com/ruzer/Acta/releases/tag/v0.6.1).
**0.7.0** reúne cinco iteraciones de mejora continua
([#33](https://github.com/ruzer/Acta/pull/33) a
[#37](https://github.com/ruzer/Acta/pull/37)): invitaciones, importación,
revisión con «Siguiente por revisar», Administración › Proyectos, cuestionarios
y registros con cientos de elementos, decisiones con su extracto, bitácora que
nombra qué ocurrió y filtro de actores simplificado.

Es MINOR porque añade funcionalidad compatible: un endpoint de **lectura**
(`GET /projects/:projectId/decisions`, solo ADMIN y ANALYST) y campos aditivos en
`GET /projects/:projectId/history` (`subject`, `invitationActors`, filtro
`actorKind`; `actors` pasa a listar solo cuentas, más el actor filtrado). El
contrato de exportación no cambia. No hay migraciones, ni cambios de permisos,
escrituras, estados persistidos, almacenamiento, autenticación o invitaciones.
Un fork que consuma `history` debe revisar `actors` y los campos nuevos
(`docs/CONTRACTS-2E.md`).

Los manifiestos, las referencias entre paquetes y el lockfile se preparan en
0.7.0 sin actualizar dependencias externas. Las
[notas de la versión](releases/v0.7.0.md) incluyen la evidencia del CI de la
base. El PR de preparación requiere CI verde y merge manual del maintainer.
Después se debe verificar el CI del `main` resultante antes de crear un tag
anotado `v0.7.0` sobre ese commit exacto y publicar la GitHub Release como
Latest. Verificar también el CI del tag. La preparación y la fecha del changelog
no constituyen por sí solas una publicación; no se publican imágenes Docker ni
se actualizan downstreams en este proceso.

### Preparación de 0.6.1 — Grupos, publicación conjunta y foco

La base es [v0.6.0](https://github.com/ruzer/Acta/releases/tag/v0.6.0).
**0.6.1** reúne las correcciones compatibles de los PR
[#29](https://github.com/ruzer/Acta/pull/29),
[#30](https://github.com/ruzer/Acta/pull/30) y
[#32](https://github.com/ruzer/Acta/pull/32): controles globales de grupos,
actualización del cuestionario antes de la vista previa de operaciones masivas
y conservación del foco tras registrar una revisión.
No cambia contratos, backend, permisos, configuración ni migraciones.

Los manifiestos, las referencias entre paquetes y el lockfile se preparan en
0.6.1, sin actualizar dependencias externas. Las
[notas de la versión](releases/v0.6.1.md) incluyen la evidencia del CI de la base.
El PR de preparación requiere CI verde y merge manual del maintainer. Después
se debe verificar el CI del `main` resultante antes de crear un tag anotado
`v0.6.1` sobre ese commit exacto y publicar la GitHub Release como Latest.
Verificar también el CI del tag. La preparación y la fecha del changelog no
constituyen por sí solas una publicación; no se publican imágenes Docker ni se
actualizan downstreams en este proceso.

### Preparación de 0.6.0 — Dirección C

La base anterior es [v0.5.0](https://github.com/ruzer/Acta/releases/tag/v0.5.0). **0.6.0** corresponde a una evolución compatible y sustancial de la presentación del frontend (Dirección C: jerarquía, navegación, cuestionario, aportaciones, conflictos, aclaraciones, decisiones, participantes e invitaciones) y a la actualización de seguridad de VersityGW, compilado desde su fuente oficial. Un patch `0.5.x` no describe ese alcance. No se documenta un cambio incompatible de API, configuración o formatos de intercambio.

SemVer trata `0.y.z` como desarrollo inicial. La política de Acta adopta MINOR para evolución compatible sustancial y PATCH para correcciones compatibles, sin prometer estabilidad absoluta antes de 1.0. Esta versión conserva backend, dominio, contratos, permisos, reglas de publicación y almacenamiento; no añade migraciones. Las únicas modificaciones fuera del frontend y la documentación son las de la compilación de VersityGW (`docker/versity/` y la etapa equivalente del `Dockerfile` del backend).

Raíz, frontend, backend, contracts, referencias internas y lockfile se preparan coherentemente en 0.6.0 mediante PR que solo modifica versiones, changelog y documentación de release. La preparación no equivale a publicación: verificar CI del commit final antes de crear el tag y la GitHub Release. Las releases publicadas son inmutables; no mover ni reemplazar tags. Las [notas de la versión](releases/v0.6.0.md) resumen el alcance para administradores y usuarios técnicos.

Se conservan los límites del contrato: el acceso del invitado no expone su destinatario previsto y la revisión no entrega un origen estructurado independiente del actor. La UI no inventa esos datos ni acredita identidad a partir del enlace. El [informe de la Dirección C](design/ACTA-DIRECTION-C-IMPLEMENTATION.md) registra alcance, pruebas y límites; el [changelog](../CHANGELOG.md) resume los cambios para usuarios.

Los forks permanecen en su base estable actual durante esta preparación. Después de publicar v0.6.0 deben verificar su tag y commit, probar la actualización en una rama propia y hacer backup antes de desplegar. No actualizar instalaciones directamente desde `main`. Seguir [invitaciones](EXTERNAL-INVITATIONS.md), [configuración](CONFIGURATION.md) y [backup/restauración](BACKUP-RESTORE.md).

## Preparar, verificar y autorizar

- [ ] Revisar [docs/ayuda](ayuda/README.md) contra la versión candidata y actualizar su «Referencia de código» con versión, commit y fecha. La prueba anti-deriva no sustituye comprobar las respuestas y los permisos descritos.

1. Conservar LICENSE, DCO y avisos; cerrar el [checklist GitHub](GITHUB-SETUP.md). Responsable inicial de release: Cristóbal Ruz Escobar, como maintainer designado.
2. Cerrar el alcance desde `main`, revisar PR y cambios de seguridad, datos, permisos, compatibilidad y dependencias. No trasladar historia privada al changelog.
3. Ejecutar lint, typecheck, Prisma validate, unit/component, integración PostgreSQL, build y scans. Ejecutar Playwright completo sin skips nuevos ni retries que oculten fallos. Registrar commit exacto, entorno y resultados reales.
4. Para la primera release y cambios de instalación/storage: validar Docker desde cero, S3 real, evidencia autorizada, persistencia y backup/restore en recursos descartables. Nunca utilizar volúmenes productivos. [Verificación](VERIFICATION.md).
5. Revisar guías, traducciones de documentación aplicables, capturas y notices; documentar plataformas/provider realmente ensayados. Actualizar el manifiesto sin reutilizar un PASS anterior como si fuera actual.
6. Elegir versión y actualizar coherentemente los manifiestos/lockfile afectados mediante PR. Pasar las entradas relevantes de `Unreleased` a una sección versionada y fechada en [CHANGELOG](../CHANGELOG.md); dejar nuevo `Unreleased`. Repetir verificaciones afectadas por esos cambios.
7. Tras review/merge y autorización explícita, crear el tag de esa versión sobre el commit verificado y preparar GitHub Release con cambios, actualización, riesgos, plataformas y assets aprobados. Es un paso futuro: no se proporcionan automatismos de publicación aquí.
8. Si posteriormente existen imágenes públicas aprobadas, construirlas desde ese mismo commit, revisar licencias/scans, identificar versiones/digests y registrar procedencia. Hoy no hay publicación a registros ni garantía multiarch. No añadir paquetes o contenedores a una release solo porque se pudieron compilar.
9. Probar los archivos efectivamente distribuidos y enlazar soporte y reporte privado. Si aparece un defecto, documentarlo y preparar corrección; no sobrescribir silenciosamente la release. Volver atrás en código no revierte migraciones: seguir la restauración coordinada.

Un scan con hallazgos relevantes necesita evaluación y resolución; no se desactiva para publicar. No hay calendario, SLA, LTS ni soporte indefinido de versiones. Cualquier política futura de ramas mantenidas deberá publicarse explícitamente. [SUPPORT](../SUPPORT.md) · [SECURITY](../SECURITY.md).
