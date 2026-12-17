# SIGTA — Diccionario lógico de datos (propuesta Fase 3.2)

**Estado:** propuesta de tipos y restricciones para revisión, no DDL ni autorización de implementación.
**Convenciones:** `UUID` PK salvo donde se indica; UTC como instante `timestamptz`; claves Auth referencian `auth.users(id)`. “Sí” indica obligatoriedad lógica candidata, sujeta a decisiones citadas. Tipos de estados son `text` con catálogo/check o tipo controlado a elegir; no se proponen enums ejecutables. Los nombres de esquema son ilustrativos.

## 1. Organización y geografía

| Tabla | Columna | Tipo PostgreSQL propuesto | Oblig. | Default | Sensibilidad | Descripción | Restricciones | Observaciones/decisiones |
|---|---|---:|---|---|---|---|---|---|
| organizaciones | id | uuid | Sí | UUID generado por servidor | Interno | Identidad organizativa | PK | Alcance F2-D-01/ARQ-D-15 pendiente |
| organizaciones | nombre | text | Sí | — | Organizativa | Nombre institucional | longitud/control de vacío | Denominación oficial pendiente |
| organizaciones | identificador_fiscal | text | No | NULL | Confidencial | Identificador fiscal si aplica | UQ solo tras definir ámbito/normalización | F2-D-01; no asumir universalidad |
| organizaciones | activa | boolean | Sí | true | Interno | Estado operativo | — | Baja lógica según política |
| organizaciones | created_at, updated_at | timestamptz | Sí / No | now() / NULL | Interno | Trazas de mantenimiento | — | timestamps de servidor |
| sedes | id | uuid | Sí | UUID servidor | Interno | Identidad de sede | PK | — |
| sedes | organizacion_id | uuid | Sí* | — | Interno | Organización padre | FK organizaciones RESTRICT | *Obligatorio si se confirma jerarquía; F2-D-01 |
| sedes | nombre | text | Sí | — | Organizativa | Nombre | no vacío | — |
| sedes | codigo | text | No | NULL | Interno | Código de sede | UQ dentro del ámbito confirmado | Unicidad no aprobada |
| sedes | localidad_id | uuid | No | NULL | PII contextual | Ubicación normalizada | FK localidades RESTRICT | Fuente geográfica F2-D-07 |
| sedes | direccion | text | No | NULL | Confidencial | Domicilio institucional | — | — |
| sedes | zona_horaria | text | Sí* | — | Operativa | Zona IANA para recurrencias | validar contra catálogo IANA en aplicación | *Necesaria en agendas; política/valor por sede a aprobar |
| sedes | activa | boolean | Sí | true | Interno | Estado | — | — |
| provincias | id | uuid | Sí | UUID servidor | Público de referencia | Identidad catálogo | PK | Catálogo versionado |
| provincias | codigo, nombre | text | Sí | — | Público | Código fuente y nombre | UQ condicionado a fuente | F2-D-07/ARQ-D-13; fuente/licencia pendiente |
| provincias | fuente, version_catalogo | text | No | NULL | Público | Procedencia/versionado | — | No cargar dataset oficial sin aprobación |
| departamentos | id | uuid | Sí | UUID servidor | Público referencia | Identidad | PK | — |
| departamentos | provincia_id | uuid | Sí | — | Público | Provincia | FK provincias RESTRICT | — |
| departamentos | codigo, nombre | text | Sí/No | —/NULL | Público | Código/nombre territorial | UQ (provincia, código) si la fuente lo define | F2-D-07 |
| localidades | id | uuid | Sí | UUID servidor | Público referencia | Identidad | PK | — |
| localidades | departamento_id | uuid | Sí | — | Público | Departamento | FK departamentos RESTRICT | — |
| localidades | codigo, nombre | text | Sí/No | —/NULL | Público | Código/nombre territorial | UQ (departamento, código) condicionada a fuente | — |
| localidades | activa | boolean | Sí | true | Público | Vigencia de selección | — | Catálogo histórico puede conservar inactivas |

## 2. Identidad, perfiles y autorización

| Tabla | Columna | Tipo PostgreSQL propuesto | Oblig. | Default | Sensibilidad | Descripción | Restricciones | Observaciones/decisiones |
|---|---|---:|---|---|---|---|---|---|
| auth.users | id | uuid | Sí | Auth | Secreto/identidad | Subject de Auth | PK administrada por Supabase | SIGTA no administra credenciales directamente |
| perfiles_usuario | user_id | uuid | Sí | — | Personal | Identidad Auth vinculada | PK y FK auth.users(id) ON DELETE RESTRICT | aprovisionamiento controlado |
| perfiles_usuario | nombre, apellido | text | Cond. | NULL | PII | Nombre de perfil mínimo | límites de longitud | F2-D-04/03; no clonar más datos de Auth de lo necesario |
| perfiles_usuario | activo | boolean | Sí | true | Seguridad | Estado de perfil | — | La cuenta Auth y la asignación también se verifican |
| perfiles_usuario | ultimo_acceso | timestamptz | No | NULL | Seguridad | Último acceso observado | — | No fuente única de auditoría |
| roles | id | uuid | Sí | UUID servidor | Seguridad | Rol institucional | PK | Catálogo pendiente F2-D-02 |
| roles | codigo | text | Sí | — | Seguridad | Código estable | UQ; no vacío | No equivale a rol PostgreSQL/Supabase |
| roles | nombre, descripcion | text | Sí/No | —/NULL | Seguridad | Etiquetas | — | Nomenclatura aprobada institucionalmente |
| roles | sistema | boolean | Sí | false | Seguridad | Indica rol protegido | — | Solo si lo define ciclo de administración |
| usuario_rol_sede | id | uuid | Sí | UUID servidor | Seguridad | Asignación temporal | PK | — |
| usuario_rol_sede | user_id, rol_id | uuid | Sí | — | Seguridad | Usuario y rol | FK perfil y roles RESTRICT | — |
| usuario_rol_sede | sede_id | uuid | Sí para esta tabla | — | Seguridad | Sede a la que se limita la asignación | FK sedes RESTRICT | Esta relación representa solo scope de sede. No admite NULL para indicar global; asignación sin sede se deniega. F2-D-01/02 y ARQ-D-15/16 pendientes |
| usuario_rol_sede | vigente_desde, vigente_hasta | timestamptz | Sí/No | instante servidor / NULL | Seguridad | Vigencia | fin > inicio si fin existe | — |
| usuario_rol_sede | estado | text | Sí | 'activo' candidato | Seguridad | Estado de asignación | catálogo aprobado | No se transforma en decisión institucional |
| usuario_rol_sede | asignado_por | uuid | Sí | — | Seguridad | Actor autorizante | FK perfil/Auth según diseño de actor | No autoasignación |
| usuario_rol_sede | motivo | text | Cond. | NULL | Seguridad | Justificación de cambio | minimizar | F2-D-02/03 |

### 2.1 Representación de ámbitos aún no aprobada

La estructura canónica `usuario_rol_sede` representa asignación local a una sede, no organización, establecimiento ni global. Sin seleccionar institución/jerarquía (F2-D-01, ARQ-D-15) ni catálogo/autoridad de roles (F2-D-02, ARQ-D-16), se mantienen estas alternativas de diseño:

- Si solo existen asignaciones por sede, `usuario_rol_sede.sede_id` es obligatorio.
- Si se requieren ámbitos organización/establecimiento además de sede, usar una estructura de asignación con FK tipadas a cada ámbito y una regla “exactamente un ámbito”, o tablas de asignación separadas con FKs reales. La entidad `establecimientos` solo aparece si se aprueba que existe.
- No usar un par polimórfico `ambito_tipo/ambito_id` sin FK. No interpretar `sede_id IS NULL` como global, organización o herencia.
- Una asignación sin ámbito resuelto es inválida y fail closed. Si se aprueba una función global, debe representarse explícitamente (tipo de asignación/autoridad aprobada, actor asignador, motivo, vigencia y auditoría); no se hereda por omisión.

El patrón físico y reglas de herencia quedan pendientes; la matriz RLS no evalúa ámbito desconocido como permiso.

## 3. Pacientes y datos administrativos

| Tabla | Columna | Tipo PostgreSQL propuesto | Oblig. | Default | Sensibilidad | Descripción | Restricciones | Observaciones/decisiones |
|---|---|---:|---|---|---|---|---|---|
| pacientes | id | uuid | Sí | UUID servidor | PII/PHI contextual | Identidad interna | PK | No DNI como PK |
| pacientes | nombre, apellido | text | Pendiente | — | PII alta | Nombre legal/preferido aprobado | no vacío solo si política lo requiere | Campos mínimos F2-D-04/ARQ-D-17 |
| pacientes | tipo_documento | text | No | NULL | PII alta | Tipo de identificador | catálogo futuro/controlado | F2-D-04; documentos alternativos posibles |
| pacientes | numero_documento | text | No | NULL | PII crítica | Valor civil normalizado/protegido | no UQ global; índice protegido solo si aprobado | Unicidad/ámbito F2-D-15 pendiente; considerar almacenar cifrado/hash de búsqueda separados tras threat model |
| pacientes | fecha_nacimiento | date | No | NULL | PII alta | Fecha civil | no futura si se aprueba regla | No obligatoria universalmente |
| pacientes | sexo_registral | text | No | NULL | PII sensible | Dato solo si necesidad validada | catálogo/legal pendiente | No inferir identidad de género ni uso clínico |
| pacientes | telefono, email | text | No | NULL | PII alta | Contacto del paciente | normalización/validación | No requeridos universalmente; F2-D-09 |
| pacientes | domicilio | text | No | NULL | PII alta | Texto postal | minimización | Domicilio normalizado/estructura pendiente |
| pacientes | localidad_id | uuid | No | NULL | PII | Localidad declarada | FK localidades RESTRICT | ubicación no autoriza acceso |
| pacientes | observaciones_administrativas | text | No | NULL | PII de alto riesgo | Nota administrativa acotada | prohibir contenido clínico; evitar si no se necesita | rol/campos permitidos requieren validación |
| pacientes | estado, created_at, updated_at | text, timestamptz | Sí | estado aprobado / now() | PII | Ciclo de registro | catálogo; control de cambios | No purga física por defecto |
| paciente_contactos | id, paciente_id | uuid | Sí | UUID / — | PII | Contacto asociado | PK, FK paciente RESTRICT | — |
| paciente_contactos | nombre, vinculo, telefono | text | No/Cond. | NULL | PII alta | Contacto de referencia | minimización | Emergencia no prueba representación |
| paciente_contactos | es_contacto_emergencia | boolean | Sí | false | PII sensible | Preferencia/uso operativo | — | Uso y base de contacto pendientes |
| coberturas | id, codigo, nombre | uuid, text, text | Sí | UUID / — | Administrativa | Catálogo de cobertura | PK; UQ código solo con fuente/ámbito | F2-D-08/19 |
| coberturas | activa | boolean | Sí | true | Administrativa | Vigencia del catálogo | — | — |
| paciente_coberturas | id, paciente_id, cobertura_id | uuid | Sí | UUID / — | PII sensible | Relación paciente-cobertura | PK/FKs RESTRICT | — |
| paciente_coberturas | numero_afiliado, plan | text | No | NULL | PII crítica | Datos de afiliación | no unicidad global | F2-D-08/19 |
| paciente_coberturas | vigente_desde, vigente_hasta | date | No | NULL | PII sensible | Vigencia civil | fin ≥ inicio | Solapamiento según política pendiente |

**Ownership paciente:** no se propone columna de organización/establecimiento/sede en esta tabla mientras F2-D-15 no cierre la alternativa. La ausencia de esa columna no significa acceso global: los recursos quedan detrás de API/RLS y con grants denegados hasta una regla institucional comprobable.

## 4. Profesionales, agendas y turnos

| Tabla | Columna(s) y tipo lógico | Oblig. | Default | Sensibilidad | Restricciones/observaciones |
|---|---|---|---|---|---|
| tipos_consulta | `id uuid`, `codigo text NULL`, `nombre text`, `duracion_sugerida_min integer NULL`, `modalidad text NULL`, `activa boolean`, timestamps | id/nombre/activa | UUID/true | Operativa; puede revelar salud al vincular con paciente | PK; UQ código solo con catálogo aprobado; duración positiva; FK desde sesión y turno conforme al rector; agenda solo la referenciaría si se aprueba; no codifica motivo ni diagnóstico (F2-D-06/ARQ-D-19) |
| profesionales | `id uuid`, `user_id uuid NULL`, `matricula text NULL`, `nombre_publico text`, `activo boolean` | id/nombre/activo sí | UUID/true | PII profesional | PK; FK a perfil opcional; matrícula con emisor/ámbito y verificación por definir (F2-D-05/17) |
| especialidades | `id uuid`, `codigo text NULL`, `nombre text`, `activa boolean` | id/nombre/activa | UUID/true | Profesional; puede revelar contexto de salud | UQ código solo según catálogo aprobado (F2-D-06) |
| profesional_especialidad | `profesional_id uuid`, `especialidad_id uuid`, `principal boolean`, `vigente_desde date`, `vigente_hasta date NULL` | FKs/vigencia sí | false | Laboral | FKs RESTRICT; PK compuesta candidata; fin ≥ inicio; validez según fuente |
| consultorios | `id uuid`, `sede_id uuid`, `codigo text NULL`, `nombre text`, `activo boolean` | id/sede/nombre/activo | UUID/true | Operativa | FK sede; UQ código local si se aprueba; un slot simultáneo propuesto (F2-D-13) |
| agendas | `id uuid`, `profesional_id uuid`, `sede_id uuid`, `especialidad_id uuid`, `nombre text`, `vigente_desde date`, `vigente_hasta date NULL`, `duracion_turno_min integer`, `activa boolean` | principales sí | UUID/true | Operativa sensible | FKs; duración > 0; fin ≥ inicio; no es turno reservable |
| agenda_bloques | `id uuid`, `agenda_id uuid`, `dia_semana smallint`, `hora_inicio time`, `hora_fin time`, `cruza_medianoche boolean`, `vigente_desde date`, `vigente_hasta date NULL` | sí salvo fin | UUID/false | Operativa | FK; día rango ISO aprobado; intervalo y cruce explícitos; zona desde sede |
| agenda_excepciones | `id uuid`, `agenda_id uuid`, `inicio/fin timestamptz`, `tipo text`, `motivo text`, `actor_id uuid`, `aprobador_id uuid NULL` | agenda/rango/tipo/actor | UUID | Operativa | FK; fin>inicio; tipo controlado; cambios ocupados requieren flujo de sesión |
| agenda_sesiones | `id uuid`, `agenda_id uuid`, `agenda_bloque_id uuid NULL`, `generada_por_excepcion_id uuid NULL`, IDs de profesional/especialidad/sede/consultorio/tipo, `inicio/fin timestamptz`, `capacidad_ordinaria integer`, `max_sobreturnos integer`, `modo/estado text`, `version integer` | FKs, rango, capacidades sí | UUID/0/0/1 | Operativa/PHI contextual | FKs; fin>inicio; capacidades≥0; procedencia coherente; la coexistencia de ambos orígenes queda no implementable hasta aprobación institucional explícita y definición de invariantes; bloqueo temporal transaccional; exclusión temporal candidata sujeta a PostgreSQL/T-03 |
| agenda_sesiones | `tipo_consulta_id uuid` | Sí | — | Operativa contextual | FK a `tipos_consulta`; validar que catálogo esté activo al crear sesión |
| agenda_sesiones | `agenda_id`, `agenda_bloque_id`, `generada_por_excepcion_id` (uuid) | agenda sí; origen según procedencia | — | Operativa | FKs; bloque/excepción deben pertenecer a la misma agenda. Cada origen, si existe, pertenece a la misma agenda referida. Ambos IDs no pueden coexistir hasta aprobación institucional explícita de semántica, coherencia temporal y restricciones de dominio; no inferir autorización por ausencia de regla. Si ninguno, requiere flujo manual aprobado |
| agenda_sesiones | `profesional_id`, `sede_id`, `especialidad_id`, `consultorio_id` (uuid) | tres primeras sí; consultorio condicional | — | Operativa/PHI contextual | FKs individuales más validación cruzada contra agenda y sede del consultorio; no bastan FKs independientes |
| agenda_sesiones | `inicio`, `fin` (timestamptz); `capacidad_ordinaria`, `max_sobreturnos` (integer); `modo`, `estado` (text); `version` (integer) | Sí según operación | 0/0/estado aprobado/1 | Operativa | fin>inicio; capacidad≥0; estados controlados; restricciones temporales y extensiones dependen T-03 |
| bloqueos_recursos | `id uuid` | Sí | UUID servidor | Operativa | PK |
| bloqueos_recursos | `profesional_id uuid NULL`, `consultorio_id uuid NULL` | Exactamente uno | NULL en el no aplicable | Operativa | FK a `profesionales` o `consultorios` RESTRICT; CHECK XOR; no referencia polimórfica libre |
| bloqueos_recursos | `sede_id uuid NULL` | Condicional | NULL | Operativa | FK sedes; si el recurso es consultorio debe coincidir con la sede del consultorio; para profesional, coherencia con asignación/scope vigente según F2-D-17 |
| bloqueos_recursos | `inicio`, `fin` | Sí | — | Operativa | `timestamptz`; CHECK `fin > inicio`; intervalo semiabierto `[inicio, fin)` |
| bloqueos_recursos | `causa`, `estado` | Sí | catálogo aprobado | Operativa | `text` controlado; causa no contiene clínica innecesaria; estado activo/inactivo según flujo aprobado |
| bloqueos_recursos | `actor_id`, `aprobador_id` | actor sí; aprobador condicional | actor de servidor | Seguridad | FKs al actor/perfil; separación de funciones si la política la exige |
| bloqueos_recursos | `motivo`, `created_at`, `updated_at` | motivo según política; timestamps sí | NULL/now() | Operativa | Motivo mínimo; auditoría de altas/cambios; vigencia/resolución según proceso |
| turnos | `id`, `agenda_sesion_id`, `paciente_id` (uuid) | Sí | UUID / — | PII/PHI contextual | PK; FK obligatoria sesión y paciente; sin FK directa a agenda |
| turnos | `profesional_id`, `sede_id`, `especialidad_id`, `consultorio_id NULL`, `tipo_consulta_id` (uuid) | Obligatorias según contexto; consultorio condicional | — | Operativa/PHI contextual | FKs operativas deben coincidir con sesión al crear; consultorio si aplica. Referencias no sustituyen snapshots textuales ni autorizan acceso |
| turnos | `inicio_programado`, `fin_programado` | Sí | Copia de sesión al reservar | PHI contextual | `timestamptz`; `fin > inicio`; valores históricos inmutables; no actualizar al cambiar agenda/sesión |
| turnos | Snapshots textuales de profesional, sede, especialidad y tipo; consultorio si necesario | Opcionales, solo con necesidad validada | NULL | PII/operativa | Etiquetas históricas para reconstruir/presentar contexto; no sustituyen FK, autorización o estado actual. Minimizar; inmutables tras reserva |
| turnos | `tipo_cupo`, `estado` | Sí | valor de operación aprobado | Operativa/seguridad | Catálogo/estados según arquitectura; no escritura directa cliente |
| turnos | `reserva_expira_en` | Cond. | Calculado con reloj DB | Operativa | Requerido si `estado=pendiente`; se conserva como evidencia al confirmar/expirar; TTL D-01 pendiente |
| turnos | `creado_por`, `version`, `motivo`, `reprograma_de`, `reprograma_a` | creador/versión sí; resto cond. | actor DB/1/NULL/NULL | Seguridad/PII | FK actor y auto-FKs a turnos; no cascade; cambios vía flujo de dominio |
| claves_idempotencia | `id uuid`, `actor_id uuid`, `operacion text`, `clave text`, `request_hash text`, `estado text`, `turno_id uuid NULL`, `resultado_minimo jsonb`, `creado_en timestamptz` | Sí | UUID/now() | Seguridad; minimizar PHI | PK; UQ(actor, operación, clave); hash distinto => conflicto; JSON limitado sin payload sensible |
| turno_estado_historial | `id uuid`, `turno_id uuid`, `estado_anterior/nuevo text`, `ocurrido_en timestamptz`, `actor_id uuid NULL`, `motivo text NULL`, `request_id uuid` | turno/nuevo/instante/request | UUID/clock | PII operativa | FK RESTRICT; append-only; transiciones de matriz rectora |
| permisos_sobreturno | `id uuid`, ámbito, `max_usos integer`, vigencia `timestamptz`, `estado text`, `motivo text`, `aprobador_id uuid` | Según modelo aprobado | UUID | Seguridad/PHI contextual | No conceder por rol general; F2-D-13 y límites rectores pendientes |
| usos_sobreturno | `id uuid`, `permiso_id uuid`, `turno_id uuid`, `agenda_sesion_id uuid`, `actor_id uuid`, `aprobador_id uuid`, `motivo text`, `usado_en timestamptz` | Sí | UUID/clock | Seguridad/PHI contextual | FKs; append-only; cuota sincronizada con lock |

Decisiones de `bloqueos_recursos`: el recurso único y causas/catálogos siguen la política de consultorios y sesiones F2-D-13/ARQ-D-07; el cambio de sesiones ocupadas depende F2-D-14; la coherencia entre profesional y sede depende F2-D-17. No se modela workflow de licencia laboral sin requisito aprobado.

### 4.1 Fichas completas de `tipos_consulta` y `bloqueos_recursos`

Las fichas siguientes precisan las columnas resumidas en la tabla anterior. Tipos y defaults son candidatos lógicos; no son DDL ni decisiones aprobadas.

#### `tipos_consulta`

**Propósito:** catálogo de clasificación operativa de una prestación/slot. No guarda motivo, diagnóstico ni texto clínico; su etiqueta puede revelar contexto y se limita según rol.

| Columna | Tipo PostgreSQL candidato | Nulabilidad/default | Clave/relación/restricción | Sensibilidad y observaciones |
|---|---|---|---|---|
| `id` | `uuid` | NOT NULL; UUID servidor | PK | Interno |
| `codigo` | `text` | NULL | UQ solo con fuente/catálogo aprobados; no vacío cuando exista | Interno; F2-D-06 |
| `nombre` | `text` | NOT NULL; sin default | No vacío; longitud acotada | Operativa contextual; evitar etiqueta clínica |
| `duracion_sugerida_min` | `integer` | NULL | Si existe, > 0 | Operativa |
| `modalidad` | `text` | NULL | Dominio controlado por definir | Operativa; no implica telemedicina |
| `activa` | `boolean` | NOT NULL; candidato `true` | Baja lógica; no borrar con referencias | Operativa |
| `created_at`, `updated_at` | `timestamptz` | NOT NULL `now()` / NULL mantenido por servidor | Instantes UTC | Interno |

**Relaciones/cardinalidades:** un tipo puede asociarse a 0..N sesiones y 0..N turnos; cada referencia es FK al catálogo según modelo rector. Agenda solo lo referirá si requisito aprobado. Los nombres y códigos históricos no se derivan del estado actual del catálogo.

**Índices candidatos:** UQ `codigo` solo con código aprobado; `(activa, nombre)` solo si la búsqueda operativa lo justifica; índices de FK en las tablas consumidoras. Evitar índices que faciliten inferir datos sanitarios.

**Acceso/auditoría:** lectura de campos mínimos para roles operativos autorizados; mantenimiento por flujo restringido y auditado; desactivación en vez de borrado cuando existan referencias. La fila no concede autorización clínica.

**Pendientes:** fuente, semántica, modalidad, obligatoriedad y compatibilidad (F2-D-06/ARQ-D-19); referencia por agenda solo con requisito probado.

#### `bloqueos_recursos`

**Propósito:** indisponibilidad temporal de un profesional o consultorio para impedir materializar sesiones incompatibles; no sustituye agenda ni define por sí sola licencias laborales.

| Columna | Tipo PostgreSQL candidato | Nulabilidad/default | Clave/relación/restricción | Sensibilidad y observaciones |
|---|---|---|---|---|
| `id` | `uuid` | NOT NULL; UUID servidor | PK | Operativa |
| `profesional_id` | `uuid` | NULL si no aplica | FK `profesionales(id)` RESTRICT; XOR con consultorio | Operativa/laboral |
| `consultorio_id` | `uuid` | NULL si no aplica | FK `consultorios(id)` RESTRICT; exactamente uno de los dos recursos | Operativa |
| `sede_id` | `uuid` | Condicional; sin default | FK `sedes(id)` RESTRICT; coherencia con consultorio; relación profesional-sede validada (F2-D-17) | Operativa |
| `inicio`, `fin` | `timestamptz` | NOT NULL; sin default | `fin > inicio`; intervalo `[inicio, fin)` | Operativa |
| `causa` | `text` | NOT NULL; catálogo pendiente | Dominio acotado; sin detalle clínico | Confidencial laboral/operativa |
| `estado` | `text` | NOT NULL; valor inicial pendiente | Dominio controlado; solo estado efectivo bloquea generación | Operativa |
| `actor_id` | `uuid` | NOT NULL; servidor autenticado | FK a identidad/actor según modelo | Seguridad |
| `aprobador_id` | `uuid` | NULL condicional | FK actor; separación de funciones si política lo exige | Seguridad |
| `motivo` | `text` | NULL/condicional | Minimizar, sin datos clínicos | Confidencial |
| `created_at`, `updated_at` | `timestamptz` | NOT NULL `now()` / NULL servidor | Trazas de servidor | Interno |

**Relaciones/cardinalidades:** cada bloqueo apunta a exactamente un recurso; un recurso tiene 0..N bloqueos. Sin FK directa a sesión: el conflicto se valida transaccionalmente. Solapamientos históricos/inactivos pueden conservarse; un bloqueo vigente incompatible impide nueva sesión.

**Integridad e índices candidatos:** XOR del recurso, sede coherente, rango positivo, estado controlado y cambios auditados. B-tree parcial por `(profesional_id, inicio, fin)` y `(consultorio_id, inicio, fin)` para activos; GiST/range solo con versión/extensión verificada (T-03). Índices no reemplazan lock compartido con sesiones.

**Acceso/auditoría:** lectura de gestión de recursos dentro del ámbito; altas/cambios/cancelaciones/aprobaciones solo vía API/RPC con actor, `request_id`, motivo mínimo y auditoría. Conocer un recurso no prueba permiso.

**Pendientes:** causas/estados y autoridad (F2-D-13/14, ARQ-D-07), profesional-sede (F2-D-17), solapamientos, modificación de sesiones reservadas y retención. No se infiere política laboral.

### 4.2 Snapshots de turnos y referencias operativas

Las FKs conservan identidad/integridad con maestros actuales; snapshots conservan el contexto temporal de reserva y no son fuentes de autorización.

| Dato | FK operativa candidata | Snapshot histórico candidato | Reglas ante cambio del maestro |
|---|---|---|---|
| Sesión | `agenda_sesion_id` obligatorio | rango de sesión queda también en sus campos inmutables | No reubicar silenciosamente turno; cambios siguen flujo de cancelación/reprogramación |
| Paciente | `paciente_id` obligatorio | No duplicar PII identificatoria por defecto | Desactivación no rompe referencia ni habilita borrar historia |
| Profesional | `profesional_id` | `profesional_nombre_snapshot` solo si presentación histórica lo exige | FK mantiene identidad aunque se desactive; etiqueta copiada opcional y minimizada |
| Especialidad | `especialidad_id` | `especialidad_nombre_snapshot` opcional | Desactivación/renombre no cambia el contexto reservado |
| Sede | `sede_id` | `sede_nombre_snapshot` opcional | FK retiene ubicación; snapshot solo para reconstrucción/presentación |
| Consultorio | `consultorio_id` FK si sesión asigna uno | `consultorio_codigo_snapshot text NULL`, `consultorio_nombre_snapshot text NULL` | La FK mantiene identidad relacional y coherencia con sesión/sede; snapshots opcionales para reconstruir la etiqueta histórica al reservar si código/nombre pueden cambiar y la necesidad está aprobada. Si el requisito exige mostrar esos valores históricos, decidir su obligatoriedad; no copiar si el maestro es inmutable o no aporta información adicional. Los snapshots no reemplazan FK ni autorizan acceso. NULL de consultorio solo conforme a modalidad autorizada |
| Tipo de consulta | `tipo_consulta_id` | `tipo_consulta_nombre_snapshot` opcional | FK conserva catálogo; etiqueta histórica minimizada |
| Inicio y fin | No son FK; referencia temporal derivada de sesión | `inicio_programado`, `fin_programado` (`timestamptz`) obligatorios | Inmutables tras reserva; sesión/agenda actual no los reescribe |
| Duración | No requiere FK | `duracion_min_snapshot` solo si aporta reconstrucción y se deriva de inicio/fin | Si persiste, debe coincidir con el intervalo; evitar redundancia sin necesidad |
| Modalidad | Sin tabla/FK asumida salvo catálogo aprobado | `modalidad_snapshot` condicional | Guardar solo si el rector/uso requiere contexto histórico; no asumir prestación remota |

Snapshots textuales son opcionales, se justifican por reconstrucción o comunicación y se minimizan por privacidad. Valores FK y snapshots se fijan en creación; tras atención también son inmutables. Cambiar un maestro/desactivar no modifica turnos ni sus snapshots, y un turno nunca autoriza acceso clínico por sus IDs o texto. Si se necesita cambiar la prestación, aplicar una transición visible con autorización, auditoría y nuevo turno/sesión conforme a política institucional.
### 4.3 Invariantes entre agenda y sesión

Las FK individuales prueban existencia, pero no aseguran coherencia de conjunto. Al crear/publicar sesión, el flujo transaccional valida: `agenda_id` activa; coincidencia de profesional/sede/especialidad de sesión con agenda; pertenencia del bloque y excepción a esa misma agenda; vigencia/recurrencia/fecha local y zona IANA del bloque; excepción válida para el rango y su propósito; relación profesional-especialidad/sede vigente según decisiones; consultorio activo perteneciente a la misma sede (o NULL solo en modalidad autorizada); tipo de consulta activo y compatible; rango `inicio < fin`, capacidad válida y ausencia de solapamientos/bloqueos. La coexistencia de `agenda_bloque_id` y `generada_por_excepcion_id` solo se admitirá con regla institucional y de dominio explícitamente aprobada que defina semántica de modificación/refinamiento, pertenencia de ambos registros a la misma agenda, coherencia temporal y restricciones de dominio adicionales. Hasta entonces es decisión pendiente y no implementable; ausencia de regla no autoriza coexistencia. Si ambos faltan, se requiere flujo manual identificado y autorizado. FK compuestas pueden reforzar igualdades estables; vigencias y reglas entre tablas requieren API/RPC transaccional y locks comunes. Los datos maestros actuales controlan nuevas sesiones; sesión materializada y snapshots de turno preservan el contexto histórico y no se reescriben silenciosamente.

## 5. Recepción, clínica, documentos y auditoría

| Tabla | Columna(s) y tipo lógico | Oblig. | Default | Sensibilidad | Restricciones/observaciones |
|---|---|---|---|---|---|
| recepciones | `id uuid`, `turno_id uuid UNIQUE`, `llegada_en timestamptz NULL`, `llamado_en timestamptz NULL`, `recepcionista_id uuid`, `observacion_administrativa text NULL` | turno/actor según flujo | UUID | PII/operativa | Registro principal 0..1 por turno; UNIQUE en turno. Las transiciones del turno quedan en su historial. |
| eventos_recepcion (propuesta condicional) | `id uuid`, `recepcion_id uuid`, `tipo_evento text`, `ocurrido_en timestamptz`, `actor_id uuid`, `request_id uuid`, `datos_complementarios jsonb NULL` | FK/tipo/instante/actor/request requeridos | UUID/servidor | PII operativa | 1:N propuesta para eventos repetidos independientes, pendiente de aprobación operativa. FK RESTRICT, tipo controlado, JSON allowlist sin clínica, append-only. Índices `(recepcion_id, ocurrido_en)`/`(actor_id, ocurrido_en)` candidatos; acceso por recepción/sede. No duplica historial de transición ni auditoría transversal. |
| atenciones | `id uuid`, `turno_id uuid NULL`, `paciente_id uuid`, `profesional_id uuid`, `sede_id uuid`, `inicio_en timestamptz`, `fin_en timestamptz NULL`, `estado text` | paciente/profesional/sede/inicio/estado | UUID/clock | PHI | `turno_id` UNIQUE nullable; FKs RESTRICT; coherencia con turno; atención sin turno requiere flujo aprobado |
| evoluciones | `id uuid`, `atencion_id uuid`, `autor_id uuid`, `registrado_en timestamptz`, `contenido text/jsonb según decisión`, `tipo text`, `estado text`, `rectifica_id uuid NULL` | relación/autor/instante/estado | UUID/clock | PHI altamente sensible | FK atención, autor y auto-FK; en alternativa autorreferenciada, la nueva rectificación apunta a la evolución original; el contenido original queda inmutable tras cierre/firma. Estructura no seleccionada por F2-D-18/19/ARQ-D-19/D-11 |
| adendas (alternativa, no seleccionada) | `id uuid`, `evolucion_id uuid`, `autor_id uuid`, `registrado_en timestamptz`, `motivo text`, `contenido_rectificacion text/jsonb` | Sí | UUID/clock | PHI crítica | FKs a evolución/autor RESTRICT; fila nueva e inmutable; preserva contenido/autor/fecha originales y registra autor/fecha/motivo de rectificación. Solo existe si se elige registro separado (F2-D-18/19, ARQ-D-19/D-11) |
| documentos_clinicos | `id uuid`, `paciente_id uuid`, `atencion_id uuid NULL`, `storage_bucket/path text`, `nombre_original text NULL`, `mime_type text`, `tamano_bytes bigint`, `sha256 text`, `categoria/estado text`, `subido_por uuid`, `subido_en timestamptz`, `version integer` | paciente/objeto/tipo/autor | UUID/clock | PHI crítica | FKs; bytes positivos; path privado opaco; no URL pública; F2-D-16 decide vínculo evolución; conservación F2-D-10 |
| eventos_auditoria | `id uuid`, `actor_id uuid NULL`, `accion/recurso_tipo/resultado text`, `recurso_id uuid NULL`, `sede_id uuid NULL`, `ocurrido_en timestamptz`, `request_id uuid`, `metadata_minima jsonb` | acción/resultado/instante/request | UUID/clock | Seguridad/confidencial | Append-only, allowlist JSON, no SQL/PHI/token; rol lectura separado |
| eventos_acceso_clinico | `id uuid`, actor, paciente/recurso/sede, acción, propósito, resultado, instante, `request_id` | Sí salvo actor desconocido | UUID/clock | PHI/metadatos críticos | Concepto distinto de auditoría general; solo lecturas/descargas clínicas; lecturas restringidas y auditadas |

## 6. Reglas de tipos, defaults e índices

- `uuid` para identificadores SIGTA; Auth UUID externo administrado por Supabase. No usar `serial` como identificador público de paciente.
- `timestamptz` para instantes; `date` para vigencias civiles; `time` para recurrencias; `interval` puede servir en cálculo, no sustituye duración/capacidad validada.
- `text` + catálogo/control de dominio para estados mientras el ciclo no sea estable; enums PostgreSQL complican evolución y no se eligen aún.
- `integer` para duración/cupo no negativo; `bigint` para bytes; `boolean` solo para atributos binarios genuinos; `jsonb` solo para metadata acotada/resultado mínimo con esquema y allowlist, no como reemplazo de columnas relacionales.
- UUID generado por base/servidor; `now()` solo para timestamps informativos. El vencimiento de reserva usa reloj de base evaluado después de adquirir lock según ARQ §§ 22/27, no default del cliente.
- FK con `RESTRICT` para clínica/auditoría; no `ON DELETE CASCADE` sobre datos de salud/evidencia.
- Índices de FK y patrones de consulta aprobados. Evitar índices que habiliten búsqueda global de identificadores sensibles; definir protección y rotación con threat model.
- Todas las restricciones de unicidad/temporalidad dependen de decisiones indicadas. Índices GiST y extensiones deben validarse en la versión PostgreSQL/Supabase elegida (T-03).

### 6.1 Índices candidatos para entidades incorporadas

- `tipos_consulta`: índice único en `codigo` solo si existe catálogo/código oficial aprobado; índice por `activa, nombre` para selección operativa si la consulta lo justifica. Evitar indexar o exponer clasificaciones que revelen motivos clínicos.
- `bloqueos_recursos`: B-tree parcial por `profesional_id, inicio, fin` y por `consultorio_id, inicio, fin` para bloqueos vigentes; GiST sobre rango/recurso solo si se confirma extensión/version y mecanismo. Las consultas/locks coordinados siguen siendo necesarios frente a `agenda_sesiones`.
- `agenda_sesiones`: índice de FK `tipo_consulta_id`; integridad cruzada validada por API/RPC/constraint compuesta donde viable.
- Turnos snapshots: indexar FKs requeridas por relaciones/reportes autorizados; no crear índices para nuevos snapshots textuales salvo patrón de consulta justificado.

### 6.2 Cobertura de entidades del modelo lógico

Todas las tablas candidatas del modelo se describen arriba o en § 2–5, e incluyen fichas completas de `bloqueos_recursos` y `tipos_consulta`, `usuario_rol_sede`, agenda/sesiones, turnos, recepción (incluido `eventos_recepcion` como propuesta condicional), clínica, Storage y ambas auditorías. Los siguientes nombres son conceptos/alternativas, no tablas seleccionadas: `establecimientos` (solo si se aprueba ese nivel jerárquico), ámbito de autorización tipado (FKs explícitas, no ID polimórfico), identificadores alternativos/conciliación de paciente (F2-D-04/15), `adendas` (una de dos representaciones de rectificación), `eventos_recepcion` (entidad condicional pendiente de aprobación), `cuentas_paciente`/`vinculos_cuenta_paciente` (portal/vinculación condicionados al rector), `notificaciones`/outbox (solo si se aprueba comunicación F2-D-09), `historias_clinicas` (no se materializa; historia longitudinal por paciente/atención/evolución), permisos detallados dinámicos (no se agrega catálogo), y `DICOM/PACS` (futuro fuera de este diseño). `actor`, `recurso_auditable` y ámbito son conceptos de referencia/autorización y no implican tabla genérica adicional.

## 7. Referencias de decisión

F2-D-01/02/03/04/05/06/07/08/09/10/11/13/14/15/16/17/18/19; ARQ-D-11/13/15/16/17/19/20/21; T-01 a T-11. En particular, F2-D-01/02 y ARQ-D-15/16 condicionan el ámbito de las asignaciones; F2-D-18/19, ARQ-D-19 y D-11 condicionan rectificación clínica. Ver `MODELO_LOGICO_DATOS.md` y `INFORME_REVISION_FASE_3_2.md` para impacto/bloqueos. Los tipos aquí propuestos son hipótesis técnicas revisables, no aprobación institucional.
