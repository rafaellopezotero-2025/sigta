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
| usuario_rol_sede | sede_id | uuid | Cond. | NULL | Seguridad | Ámbito sede; NULL solo para alcance global autorizado | FK sedes RESTRICT | F2-D-01/02; negar si ámbito indefinido |
| usuario_rol_sede | vigente_desde, vigente_hasta | timestamptz | Sí/No | instante servidor / NULL | Seguridad | Vigencia | fin > inicio si fin existe | — |
| usuario_rol_sede | estado | text | Sí | 'activo' candidato | Seguridad | Estado de asignación | catálogo aprobado | No se transforma en decisión institucional |
| usuario_rol_sede | asignado_por | uuid | Sí | — | Seguridad | Actor autorizante | FK perfil/Auth según diseño de actor | No autoasignación |
| usuario_rol_sede | motivo | text | Cond. | NULL | Seguridad | Justificación de cambio | minimizar | F2-D-02/03 |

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
| profesionales | `id uuid`, `user_id uuid NULL`, `matricula text NULL`, `nombre_publico text`, `activo boolean` | id/nombre/activo sí | UUID/true | PII profesional | PK; FK a perfil opcional; matrícula con emisor/ámbito y verificación por definir (F2-D-05/17) |
| especialidades | `id uuid`, `codigo text NULL`, `nombre text`, `activa boolean` | id/nombre/activa | UUID/true | Profesional; puede revelar contexto de salud | UQ código solo según catálogo aprobado (F2-D-06) |
| profesional_especialidad | `profesional_id uuid`, `especialidad_id uuid`, `principal boolean`, `vigente_desde date`, `vigente_hasta date NULL` | FKs/vigencia sí | false | Laboral | FKs RESTRICT; PK compuesta candidata; fin ≥ inicio; validez según fuente |
| consultorios | `id uuid`, `sede_id uuid`, `codigo text NULL`, `nombre text`, `activo boolean` | id/sede/nombre/activo | UUID/true | Operativa | FK sede; UQ código local si se aprueba; un slot simultáneo propuesto (F2-D-13) |
| agendas | `id uuid`, `profesional_id uuid`, `sede_id uuid`, `especialidad_id uuid`, `nombre text`, `vigente_desde date`, `vigente_hasta date NULL`, `duracion_turno_min integer`, `activa boolean` | principales sí | UUID/true | Operativa sensible | FKs; duración > 0; fin ≥ inicio; no es turno reservable |
| agenda_bloques | `id uuid`, `agenda_id uuid`, `dia_semana smallint`, `hora_inicio time`, `hora_fin time`, `cruza_medianoche boolean`, `vigente_desde date`, `vigente_hasta date NULL` | sí salvo fin | UUID/false | Operativa | FK; día rango ISO aprobado; intervalo y cruce explícitos; zona desde sede |
| agenda_excepciones | `id uuid`, `agenda_id uuid`, `inicio/fin timestamptz`, `tipo text`, `motivo text`, `actor_id uuid`, `aprobador_id uuid NULL` | agenda/rango/tipo/actor | UUID | Operativa | FK; fin>inicio; tipo controlado; cambios ocupados requieren flujo de sesión |
| agenda_sesiones | `id uuid`, `agenda_id uuid`, `agenda_bloque_id uuid NULL`, `generada_por_excepcion_id uuid NULL`, IDs de profesional/especialidad/sede/consultorio/tipo, `inicio/fin timestamptz`, `capacidad_ordinaria integer`, `max_sobreturnos integer`, `modo/estado text`, `version integer` | FKs, rango, capacidades sí | UUID/0/0/1 | Operativa/PHI contextual | FKs; fin>inicio; capacidades≥0; origen coherente; bloqueo temporal transaccional; exclusión temporal candidate sujeta a PostgreSQL/T-03 |
| turnos | `id uuid`, `agenda_sesion_id uuid`, `paciente_id uuid`, snapshots IDs/timestamps/texto, `tipo_cupo text`, `estado text`, `reserva_expira_en timestamptz NULL`, `motivo text NULL`, `creado_por uuid`, `version integer`, `reprograma_de/a uuid NULL` | id/sesión/paciente/estado/actor | UUID/1 | PII/PHI contextual | FK sesión/paciente; no FK a agenda; pendiente requiere deadline; snapshots no editables por cliente; relaciones origen/destino controladas |
| claves_idempotencia | `id uuid`, `actor_id uuid`, `operacion text`, `clave text`, `request_hash text`, `estado text`, `turno_id uuid NULL`, `resultado_minimo jsonb`, `creado_en timestamptz` | Sí | UUID/now() | Seguridad; minimizar PHI | PK; UQ(actor, operación, clave); hash distinto => conflicto; JSON limitado sin payload sensible |
| turno_estado_historial | `id uuid`, `turno_id uuid`, `estado_anterior/nuevo text`, `ocurrido_en timestamptz`, `actor_id uuid NULL`, `motivo text NULL`, `request_id uuid` | turno/nuevo/instante/request | UUID/clock | PII operativa | FK RESTRICT; append-only; transiciones de matriz rectora |
| permisos_sobreturno | `id uuid`, ámbito, `max_usos integer`, vigencia `timestamptz`, `estado text`, `motivo text`, `aprobador_id uuid` | Según modelo aprobado | UUID | Seguridad/PHI contextual | No conceder por rol general; F2-D-13 y límites rectores pendientes |
| usos_sobreturno | `id uuid`, `permiso_id uuid`, `turno_id uuid`, `agenda_sesion_id uuid`, `actor_id uuid`, `aprobador_id uuid`, `motivo text`, `usado_en timestamptz` | Sí | UUID/clock | Seguridad/PHI contextual | FKs; append-only; cuota sincronizada con lock |

## 5. Recepción, clínica, documentos y auditoría

| Tabla | Columna(s) y tipo lógico | Oblig. | Default | Sensibilidad | Restricciones/observaciones |
|---|---|---|---|---|---|
| recepciones | `id uuid`, `turno_id uuid`, `llegada_en timestamptz`, `llamado_en timestamptz NULL`, `observacion_administrativa text NULL`, `recepcionista_id uuid` | turno/actor/estado operativo | UUID | PII/operativa | FK turno UNIQUE candidata; no incluir notas clínicas; policy de una recepción vs eventos repetidos pendiente |
| atenciones | `id uuid`, `turno_id uuid NULL`, `paciente_id uuid`, `profesional_id uuid`, `sede_id uuid`, `inicio_en timestamptz`, `fin_en timestamptz NULL`, `estado text` | paciente/profesional/sede/inicio/estado | UUID/clock | PHI | `turno_id` UNIQUE nullable; FKs RESTRICT; coherencia con turno; atención sin turno requiere flujo aprobado |
| evoluciones | `id uuid`, `atencion_id uuid`, `autor_id uuid`, `registrado_en timestamptz`, `contenido text/jsonb según decisión`, `tipo text`, `estado text`, `rectifica_id uuid NULL` | relación/autor/instante/estado | UUID/clock | PHI altamente sensible | FK atención, autor y rectificación; immutable después de cierre según F2-D-18/19; formato no decidido |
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

## 7. Referencias de decisión

F2-D-01/02/03/04/05/06/07/08/09/10/11/13/14/15/16/17/18/19; ARQ-D-11/13/15/16/17/19/20/21; T-01 a T-11. Ver `MODELO_LOGICO_DATOS.md` y `INFORME_REVISION_FASE_3_2.md` para impacto/bloqueos. Los tipos aquí propuestos son hipótesis técnicas revisables, no aprobación institucional.

