# SIGTA — Diseño inicial del modelo de datos

**Estado:** propuesta para revisión; no constituye aprobación institucional ni migración.
**Base rectora:** `ARQUITECTURA_SIGTA.md` y `docs/FASE_2_PLAN.md`.
**Alcance:** propuesta conceptual inicial para organización, identidad, pacientes, profesionales, agenda/turnos, clínica, documentos y auditoría. No equivale a DDL ni aprueba decisiones pendientes.

## 1. Principios

- PostgreSQL es la fuente de verdad. UUID como identificador técnico; fechas en `timestamptz` para instantes y `date` para fechas civiles.
- Separar identidad de autenticación: Supabase Auth conserva credenciales; tablas de perfil guardan datos de SIGTA y se vinculan al UUID de Auth.
- Mantener claves foráneas, `NOT NULL`, unicidad y restricciones en la base; validar también en la API.
- Los datos personales y sanitarios no se duplican en metadatos de Auth, logs, seeds ni almacenamiento público.
- Toda tabla expuesta por API debe tener grants mínimos y RLS probado antes de quedar accesible.
- Seeds exclusivamente ficticios, reproducibles e identificables como datos de desarrollo.

## 2. Entidades y atributos propuestos

Los nombres son conceptuales y deben cotejarse con el diccionario rector antes de producir DDL.

| Entidad | Atributos principales | Relaciones y restricciones |
|---|---|---|
| `auth.users` (Supabase) | UUID, email/identificador de login, estado gestionado por Auth | No duplicar credenciales; `perfiles_usuario.user_id` referencia el UUID de Auth. |
| `perfiles_usuario` | `user_id`, nombre, apellido, estado, timestamps | Un perfil por identidad; información laboral mínima. No replica credenciales ni datos clínicos. |
| `roles` | código estable, nombre, descripción, activo | Catálogo acotado a roles institucionales aprobados. No implica permisos dinámicos. |
| `usuario_rol_sede` | usuario, rol, sede, vigencia/estado | Asignación contextual; unicidad para evitar duplicados activos. Autoridad y alcance deben validarse por servidor. |
| `organizaciones` | `id`, nombre, identificador fiscal opcional, activa | Contexto institucional, cardinalidad y alcance sujetos a ARQ-D-15 y decisión de despliegue. |
| `sedes` | `id`, `organizacion_id`, nombre, `localidad_id`, dirección, `zona_horaria`, activa | FK a organización y localidad; zona horaria con identificador IANA. No implica que la sede sea propietaria de pacientes. |
| Pacientes | identidad civil mínima, fecha de nacimiento si se justifica, estado, timestamps | La organización propietaria/ámbito de acceso está pendiente F2-D-15. Evitar usar documento nacional como PK. Unicidad y tratamiento de duplicados requieren decisión. |
| Profesionales | perfil profesional, matrícula y estado | La matrícula requiere ámbito/emisor y validación institucional. Evitar asumir unicidad global sin regla confirmada. |
| `especialidades` y `profesional_especialidad` | código/nombre/estado; profesional, especialidad, vigencia | N:M conforme al rector; matrícula y habilitación requieren fuente/validación aprobadas. |
| `consultorios` | sede, código/nombre, estado | FK a sede; código único dentro de sede. Política MVP propuesta: máximo una sesión activa por consultorio a la vez. |
| `paciente_contactos` | paciente, nombre, vínculo informado, teléfono, contacto de emergencia | Nombre y canal sujetos a minimización; no implica representación legal ni acceso a SIGTA. Campos/consentimiento pendientes. |
| Representación/contacto autorizado | paciente, persona, tipo/alcance, vigencia, evidencia de verificación, revocación | El rector prevé `cuentas_paciente` y `vinculos_cuenta_paciente` para cuenta/representación futura. No habilita portal ni acceso por similitud de datos. |
| Domicilios | paciente, localidad, texto de domicilio, vigencia | Separar geografía normalizada de texto postal. Campos obligatorios y conservación institucional pendientes. |
| `coberturas`, `paciente_coberturas` | código/nombre/estado; paciente, cobertura, número de afiliado, plan/titular/vigencia | N:M temporal según rector; afiliación restringida. Facturación fuera del alcance. |
| Departamentos | código/nombre/provincia | Catálogo geográfico de Entre Ríos; fuente y licencia de datos pendientes. |
| Localidades | departamento, código/nombre | FK a departamento y unicidad según código fuente adoptado. |
| `agendas`, `agenda_bloques`, `agenda_excepciones` | profesional/sede/especialidad; día y franja civil local; excepción con inicio/fin, tipo, motivo y actores | Regla recurrente usa zona IANA de sede; excepciones con precedencia explícita; no reescriben turnos existentes. Intervalos semiabiertos `[inicio, fin)`. |
| `agenda_sesiones` | origen (bloque o excepción), profesional/especialidad/sede/consultorio/tipo, instante `inicio`/`fin`, capacidad ordinaria, máximo sobreturnos, modo/estado/versión | Franja concreta reservable; una sesión grupal contiene varios turnos. Instantes inequívocos; conservar zona/horario local como snapshot si hace falta. Exclusión temporal de sesiones por profesional y consultorio según rector. |
| `bloqueos_recursos` | profesional XOR consultorio, intervalo, causa/estado/aprobador | Incluye feriados, licencia, vacaciones o mantenimiento; exclusión con sesión requiere protocolo transaccional compartido. |
| `turnos`, `claves_idempotencia`, `turno_estado_historial` | turno con `agenda_sesion_id`, paciente y snapshots; actor/operación/clave/hash; transiciones/actor/motivo | Unicidad de clave `(actor, operación, clave)`; `turnos.agenda_sesion_id` obligatorio; historial append-only. Nombres y estados siguen al rector. |
| `permisos_sobreturno`, `usos_sobreturno` | alcance/cupo/vigencia/aprobador/motivo; cada uso ligado a turno y actor | Consumo serializado y auditado; topes y facultades pendientes de aprobación institucional. |
| `recepciones`, `atenciones` | turno único/horas/recepcionista; paciente/profesional/sede/turno opcional/estado | La recepción ve campos administrativos mínimos. Atención sin turno requiere regla aprobada. |
| `evoluciones` y entidades clínicas rectoras | atención, autor, contenido, estado, cierre, rectificación; antecedentes/alergias/diagnósticos/indicaciones/tratamientos/estudios/derivaciones/seguimientos según rector | Autoría, procedencia y tiempos; evolución cerrada inmutable, rectificación por adenda vinculada. No sumar entidades sin necesidad. |
| `documentos_clinicos` | paciente obligatorio, atención nullable, autor, categoría, fecha, Storage privado, MIME/bytes/SHA-256, versión/estado | MVP admite PDF/JPG/JPEG/PNG; relación directa con evolución queda F2-D-16. DICOM/PACS solo futuro. |
| `eventos_auditoria`, `eventos_acceso_clinico` | actor, acción, recurso, sede, instante, motivo/propósito, `request_id`, resultado | Auditoría general distinta del registro específico de lecturas/descargas clínicas; append-only y sin cuerpo clínico en logs. |

## 3. Relaciones conceptuales

```mermaid
erDiagram
  ORGANIZACIONES ||--o{ SEDES : contiene
  AUTH_USERS ||--o| PERFILES_USUARIO : identifica
  PERFILES_USUARIO ||--o{ USUARIO_ROL_SEDE : recibe
  ROLES ||--o{ USUARIO_ROL_SEDE : asigna
  SEDES ||--o{ USUARIO_ROL_SEDE : limita
  LOCALIDADES ||--o{ SEDES : ubica
  DEPARTAMENTOS ||--o{ LOCALIDADES : contiene
  SEDES ||--o{ CONSULTORIOS : dispone
  PERFILES_USUARIO ||--o| PROFESIONALES : representa
  PROFESIONALES }o--o{ ESPECIALIDADES : acredita
  PACIENTES ||--o{ PACIENTE_COBERTURAS : declara
  COBERTURAS ||--o{ PACIENTE_COBERTURAS : clasifica
  PROFESIONALES ||--o{ AGENDAS : organiza
  SEDES ||--o{ AGENDAS : aloja
  ESPECIALIDADES ||--o{ AGENDAS : ofrece
  AGENDAS ||--o{ AGENDA_BLOQUES : pauta
  AGENDAS ||--o{ AGENDA_EXCEPCIONES : ajusta
  AGENDAS ||--o{ AGENDA_SESIONES : genera
  AGENDA_BLOQUES o|--o{ AGENDA_SESIONES : materializa
  AGENDA_EXCEPCIONES o|--o{ AGENDA_SESIONES : abre
  CONSULTORIOS o|--o{ AGENDA_SESIONES : aloja
  AGENDA_SESIONES ||--o{ TURNOS : admite
  PACIENTES ||--o{ TURNOS : solicita
  CLAVES_IDEMPOTENCIA o|--o| TURNOS : resultado
  TURNOS ||--o{ TURNO_ESTADO_HISTORIAL : conserva
  TURNOS ||--o| ATENCIONES : origina
  ATENCIONES ||--o{ EVOLUCIONES : documenta
  PACIENTES ||--o{ DOCUMENTOS_CLINICOS : referencia
  ATENCIONES o|--o{ DOCUMENTOS_CLINICOS : adjunta
  AUTH_USERS ||--o{ EVENTOS_AUDITORIA : ejecuta
```

Los nombres canónicos son los del rector (`organizaciones`, `perfiles_usuario`, etc.); `AUTH_USERS` y otros identificadores Mermaid son solo alias gráficos. La asociación con Auth referencia el UUID de `auth.users`. La cardinalidad exacta de cobertura y vigencias sigue el diccionario rector. El diagrama no agrega `historias_clinicas`: el rector describe la historia longitudinal por paciente, atenciones y evoluciones. La asociación directa de documento-evolución queda pendiente F2-D-16.

## 4. Integridad, índices y transacciones

- Índices para cada FK y para búsquedas justificadas por flujos aprobados; evitar indexar indiscriminadamente información identificatoria o sanitaria.
- Restricciones únicas para códigos internos y relaciones activas cuando la regla sea inequívoca; usar restricciones parciales solo tras validar estados y temporalidad.
- `ON DELETE` restrictivo para datos clínicos, identidad y catálogos referenciados; usar baja lógica cuando corresponda. La retención legal es decisión institucional.
- Todas las operaciones sensibles se ejecutan por API de dominio y transacción PostgreSQL; el cliente no compone escrituras relacionadas independientes.
- Operaciones que compitan por recursos deben bloquear las filas de capacidad/sesión en orden consistente y comprobar disponibilidad dentro de la misma transacción.
- Una reserva pendiente ocupa capacidad solo si `estado = pendiente` y `reserva_expira_en > clock_timestamp()` en la base, evaluado después de adquirir el lock de sesión. El API no decide el vencimiento con reloj del cliente; materialización del estado `expirado` se hace en la operación transaccional, y el worker solo es auxiliar.
- Un índice único parcial puede proteger cupos concretos, pero no sustituye la serialización de consumo de capacidad agregada. La política final depende del diseño de agenda/sesión aprobado.

## 5. Claves y restricciones propuestas

- PK UUID para entidades operativas; claves naturales/códigos institucionales solo como atributos con unicidad dentro de su ámbito confirmado.
- FKs conceptuales: sede→establecimiento/localidad; consultorio→sede; agenda→profesional/sede/especialidad; sesión→agenda/consultorio; turno→sesión/paciente; atención→paciente/profesional y, cuando aplique, turno; evolución→atención/autor; documento→paciente y opcionalmente atención; auditoría→actor y recurso lógico.
- `CHECK` para intervalos y duraciones válidas; FK con `RESTRICT` para entidades clínicas; no borrar registros clínicos referenciados.
- Unicidad de turno/cupo según capacidad aprobada. Exclusión temporal en consultorio para impedir sesiones simultáneas incompatibles; su implementación exacta requiere tipos/rangos PostgreSQL y una política para intervalos adyacentes.
- Índices candidatos: FKs, agenda/consultorio e inicio de sesión, paciente/estado/fecha del turno, atención/paciente/fecha, documentos por paciente/fecha, historial por recurso/fecha, auditoría por `request_id` y actor/fecha. Revisar selectividad y minimizar índices sobre identificadores sensibles.
- Número de afiliado no es globalmente único; su unicidad, si corresponde, es por cobertura y vigencia confirmada.

## 6. Concurrencia y estados

Una reserva debe bloquear la fila de sesión/capacidad antes de calcular ocupación y crear turno, todo en una transacción. El predicado de disponibilidad excluye reservas pendientes vencidas aunque su fila todavía no se haya actualizado. Las reservas pendientes consumen capacidad solo mientras `reserva_expira_en > clock_timestamp()` después de adquirir el lock; la operación transaccional marca vencidas como `expirado` cuando las encuentra. El TTL se fija en PostgreSQL con `clock_timestamp()` después del lock; no se usa reloj de cliente ni un timestamp de inicio de transacción que pudo preceder a la espera. Dos solicitudes simultáneas se serializan por el mismo bloqueo y la segunda vuelve a contar capacidad vigente. Un job puede materializar expiraciones restantes para limpieza, nunca es la autoridad de disponibilidad.

Las transiciones de turno se validan en la API/RPC y se escriben en `turno_estado_historial`. Reprogramar conserva el turno/historial anterior y crea uno nuevo enlazado según rector; cambios en sesión ocupada requieren autorización, motivo, auditoría y comunicación posterior al commit bajo política institucional. Nunca hay edición silenciosa ni falla parcial que deje turnos huérfanos.

### 6.1 Tiempo civil, zonas horarias y DST

- Cada sede tiene una zona IANA aprobada, por ejemplo `America/Argentina/Cordoba`; no usar abreviaturas como ART ni offsets fijos como configuración recurrente.
- Los instantes materializados de sesiones, turnos, expiraciones y auditoría se guardan como `timestamptz` (instante inequívoco; representación UTC en la persistencia). En agenda recurrente se conserva día/hora civil local, zona IANA, vigencia y duración.
- Al generar una sesión se combina fecha/hora local con la zona de sede y se resuelve a UTC, guardando en la sesión el instante y, si se necesita para explicar la decisión, la fecha/hora local original, zona y offset resuelto como snapshot. El cliente recibe/manda instantes con offset o un valor civil acompañado de la zona explícita.
- Hora local inexistente en salto DST: rechazar generación o requerir corrección explícita; no desplazar silenciosamente. Hora local ambigua en retroceso DST: política institucional debe elegir primera/segunda ocurrencia o pedir selección; hasta decidir, no generar sesión ambigua automáticamente.
- Ventanas de tiempo se representan semiabiertas `[inicio, fin)`: sesiones contiguas no se solapan. `fin > inicio` siempre en UTC tras resolución.
- Un bloque que termina antes o igual a su inicio local requiere indicador/regla explícita de cruce de medianoche y fecha final del día siguiente; sin esa marca se rechaza. Limitar duración máxima y asegurar que la generación respete días feriados/excepciones y cambios DST.
- Duración es un entero positivo en minutos. Se acuerda precedencia entre duración de agenda y `tipos_consulta.duracion_sugerida_min`; la propuesta es que la sesión materializada tenga duración efectiva explícita y turnos individuales no excedan sesión, salvo reglas de capacidad grupal aprobadas.

### 6.2 Excepciones, bloqueos y solapamientos

`agenda_excepciones` usa intervalos concretos con tipo apertura/cambio/cierre y prioridad explícita frente a recurrencia. `bloqueos_recursos` aplica a profesional o consultorio; feriados se cargan como cierres versionados aprobados y no se deducen de fechas del servidor. La misma operación transaccional toma locks por profesional y consultorio en orden estable, valida sesiones existentes y bloqueos concurrentes, y rechaza solapamientos. La protección de sesión no sustituye la protección cruzada con bloqueos en otra tabla.

### 6.3 Capacidad, cancelación y sobreturnos

Capacidad ordinaria `C` y máximo excepcional `S` pertenecen a cada sesión materializada. Dentro del lock de sesión se cuentan turnos que ocupan capacidad; un `pendiente` cuenta únicamente mientras su deadline no haya vencido según reloj DB. Al expirar se marca terminal `expirado`, escribe historial y auditoría en la misma transacción. El job es reconciliación, no liberación primaria.

El último cupo queda protegido porque todas las rutas (crear, confirmar, cancelar, reprogramar, expirar, usar sobreturno) bloquean la misma sesión, revalidan la capacidad y persisten cambio + historial atómicamente. Criterio de aceptación: en N intentos concurrentes sobre un cupo queda exactamente un turno aceptado; los demás reciben conflicto tipado, sin exceder `C+S`. Solicitudes repetidas con la misma clave/actor/operación/hash devuelven exactamente el resultado previo; clave igual con contenido distinto da conflicto. Reintento de error técnico no debe guardar éxito falso.

Cancelación libera plaza solo dentro de ventana/estados autorizados; ausencia pasada no reabre cupo. Reprogramar reserva destino y terminaliza origen en una transacción de dominio, bloqueando sesiones origen/destino por ID ordenado. Sobreturno requiere permiso vigente con alcance, cuota, actor o rol elegible, motivo y aprobador; se serializan locks de sesión y permiso y se audita cada uso. Límites concretos, política de cancelación, TTL, estados iniciales y reglas de ausencia siguen decisiones institucionales pendientes.

### 6.4 Casos verificables

Pruebas sintéticas deben cubrir: transición DST con hora inexistente/ambigua; bloque nocturno; duración fuera de franja; excepción que cierra o abre; bloqueo simultáneo con generación de sesión; dos reservas del último cupo; expiración vs reserva; reintento idempotente; cancelación dentro/fuera de ventana; reprogramación concurrente; sobreturno sin permiso, con cuota agotada y en límite; ninguna operación puede superar capacidad bajo concurrencia.

## 7. D-15: ámbito institucional y acceso a pacientes

La decisión institucional ARQ-D-15 del documento rector fija institución, multiinstitución, sedes y volumen. Para evitar sobreinterpretarla, esta propuesta mantiene una subdecisión explícita F2-D-15 sobre el ámbito de propiedad/visibilidad del paciente, que debe resolverse coordinadamente con ARQ-D-15 y con ARQ-D-17 (identificación, deduplicación, contactos y tutores). No se selecciona alternativa.

| Alternativa | Identidad y duplicidad | Datos personales e historia longitudinal | Profesionales/derivaciones | RLS, permisos y auditoría |
|---|---|---|---|---|
| Paciente pertenece a institución | Identidad única por institución; evita duplicidad entre sedes de esa organización, pero exige conciliación interinstitucional | Datos administrativos visibles en sedes autorizadas; historia longitudinal institucional condicionada por relación/propósito | Derivaciones internas fluidas; interoperación externa requiere enlace/control de identidad | Policy filtra por `organizacion_id` más relación/propósito; auditar sede, actor y motivo |
| Paciente pertenece a establecimiento | Identidades duplicadas posibles entre establecimientos; requiere vínculo/índice restringido | Datos personales e historia fragmentados salvo vínculo controlado; continuidad no automática | Derivaciones requieren referencia o compartir con autorización explícita | RLS limita por establecimiento; controlar enlace identidad y fusiones auditadas |
| Paciente pertenece a sede | Máxima fragmentación y duplicidad; corrección/conciliación costosa | Datos personales y atenciones segmentados; riesgo de expediente incompleto | Derivación intersede requiere compartir o duplicar información gobernada | RLS por sede más relación clínica; puede bloquear continuidad y crea excepciones auditables |
| Paciente compartido entre sedes/establecimientos | Identidad maestra con relaciones de ámbito; exige deduplicación robusta y resolución auditada | Definir si se comparte toda historia o subconjuntos/eventos; se amplía exposición de datos personales | Facilita continuidad, pero exige acuerdos de derivación, destino y restricción | Policies por recurso/relación/propósito; auditoría distingue origen, destino y cada lectura |

No pueden cerrarse hasta resolver F2-D-15: FK/ownership del paciente; clave de deduplicación y estrategia de fusión; alcance de tablas de cobertura/contacto/domicilio; visibilidad entre sedes; condiciones de lectura clínica y administrativa; ámbito de derivaciones; granularidad RLS/helper functions; reportes; auditoría de lecturas; y si se requiere solicitud/consentimiento para compartir. Una sede de atención no debe inferirse como propietaria de identidad. Retener `paciente_id` como UUID interno no elimina estos requisitos. Profesionales y derivaciones deben respetar el mismo ámbito; no heredan acceso a una historia por haber trabajado en otra sede.

## 8. D-16: asociación documental con eventos clínicos

El documento rector exige `documentos_clinicos` con `paciente_id` obligatorio y `atencion_id` opcional; F2-D-16 mantiene pendiente si se agrega asociación directa a `evoluciones` u otros eventos asistenciales.

| Alternativa | Ventaja | Riesgo/coste |
|---|---|---|
| Solo paciente + atención opcional (rector actual) | Modelo simple, compatible con agregado clínico existente | No identifica qué evolución originó/justifica el adjunto; el consumidor debe inferirlo |
| `evolucion_id` nullable en documento | FK directa, integridad simple y consulta clara para documento propio de una evolución | Como máximo una evolución primaria por documento; requiere validar que evolución y atención pertenecen al mismo paciente |
| Relación documental tipada a evento asistencial | Permite asociar documento a múltiples evoluciones/órdenes/derivaciones con procedencia explícita | Más complejidad y restricciones; evitar FK polimórfica sin integridad. Requerir tabla puente con FKs tipadas o relaciones específicas |

Recomendación para evaluar: agregar FK nullable a evolución si el requisito confirmado es un único vínculo clínico principal; mantener `paciente_id` obligatorio y `atencion_id` opcional como contexto; validar la coherencia de que paciente de documento, atención y evolución coincidan. Si un mismo objeto necesita relacionarse a varios eventos, preferir relación explícita con FKs comprobables y cardinalidades aprobadas. Ninguna alternativa está aprobada ni modifica el rector.

El objeto se guarda privado con `documentos_clinicos` como metadato y control de acceso. Versiones/correcciones crean una nueva versión u objeto vinculado, preservan el anterior y registran autor, motivo, timestamp, hash y relación de reemplazo; no se sobrescribe silenciosamente un archivo usado clínicamente. Cargas fallidas se reconcilian como objeto huérfano o metadato incompleto sin simular atomicidad distribuida. Carga, consulta/listado, preview, emisión URL/descarga y eliminación se auditan con actor, paciente, recurso, `request_id` y resultado; emitir URL no prueba descarga. La conservación sigue F2-D-10/ARQ-D-11/D-20 según correspondencia de decisión; retención, legal hold, baja lógica, destrucción física y solicitudes de rectificación requieren política institucional/jurídica. Purga física solo por proceso autorizado, auditado y verificable.

## 9. Historia clínica y documentos

No introducir una tabla adicional `historias_clinicas` por anticipado: el rector modela la historia longitudinal desde paciente, atenciones y evoluciones. Las evoluciones cerradas no se editan ni borran silenciosamente; una adenda conserva original, autor, motivo, fecha y vínculo. Documentos referencian paciente y atención opcional conforme al rector; enlace directo a evolución es decisión F2-D-16. Storage guarda bytes privados; PostgreSQL conserva metadatos, clave opaca, tipo, hash y relación. URLs temporales no se persisten como autorización.

Preparar metadatos que permitan futura referencia a objeto DICOM/PACS sin soportar ahora visor, transferencia ni servicio PACS.

## 10. Auditoría y privacidad

El evento de auditoría usa `request_id` compartido por API, transacción y logs. Registro de dominio y cambio pueden confirmar en una misma transacción; para error técnico con rollback, la API registra el error de forma separada con acceso restringido y el mismo correlativo. Retención, acceso del auditor y motivos obligatorios deben ser aprobados. El diseño considera minimización y controles para Ley 25.326 y Ley 26.529, sujeto a revisión jurídica/institucional; no representa dictamen legal.

## 11. Decisiones previas al DDL

1. Definir propiedad/ámbito institucional del paciente (F2-D-15).
2. Confirmar perfiles, asignación de roles por sede y soporte multiestablecimiento.
3. Determinar fuente/licencia y estrategia de actualización de geografía.
4. Acordar identificadores y reglas de duplicidad de pacientes, profesionales y coberturas.
5. Resolver relación documental-evolución y necesidad de vinculación profesional-sede independiente.
6. Validar en el diccionario rector nombres y cardinalidades antes de generar migraciones.
