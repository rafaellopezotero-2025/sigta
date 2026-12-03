# ARQUITECTURA SIGTA – Versión 1.0 (propuesta)

**Sistema Integral de Gestión de Turnos y Atención Ambulatoria**  
Estado: documento preparado para presentar como propuesta de versión 1.0; pendiente de aprobación humana y validaciones. Los componentes y mecanismos descritos son diseño, no funcionalidades implementadas.  
Fecha de elaboración: 2 de diciembre de 2026 · Revisión documental: 3 de diciembre de 2026.

## 1. Alcance e inspección del repositorio

Se inspeccionó `rafaellopezotero-2025/sigta` en la rama remota `main`: `README.md` contiene `# sigta` y `ARQUITECTURA_SIGTA.md` está en la raíz del repositorio; la ruta `docs/ARQUITECTURA_SIGTA.md` no existe. El conector permite recuperar el documento raíz, aunque no enumerar todo el árbol. Al inicio de esta revisión, el checkout local `work/sigta` estaba limpio pero desactualizado: su `main` en `e75650e` adelantaba en un commit a la referencia local `origin/main` (`fb00af0`), pero contenía solo `README.md` y una arquitectura 0.1 bajo `docs/`, sin el documento raíz. Antes de trasladar esta revisión al checkout, la copia de trabajo `docs/ARQUITECTURA_SIGTA.md` coincidía con el documento remoto raíz. No se encontraron archivos de aplicación o migraciones en la instantánea local para conservar. El documento revisado se ubica ahora en la raíz del checkout como cambio local sin commit; esta revisión no publica ni sincroniza cambios en GitHub.

El sistema se plantea para una institución ambulatoria, con posibilidad de más de una sede. Debe contemplar personal administrativo y de recepción, profesionales, administradores institucionales, auditores clínicos y pacientes. El portal de pacientes puede llegar después; desde el comienzo se prevé una asociación segura entre una cuenta Auth y uno o más pacientes (por representación legal validada), sin habilitar el portal como parte del MVP. Antes de modelar datos reales deben definirse alcance institucional, flujos clínicos, conservación documental, contingencia, responsables y requisitos normativos aplicables.

## 2. Arquitectura general

### 2.1 Principios

- Aplicación web modular: React, TypeScript y Vite en cliente; PostgreSQL como fuente de verdad.
- Supabase autohospedado en Ubuntu, administrado mediante Docker Compose. No depender de Lovable ni de Supabase Cloud.
- Identidad autenticada mediante Supabase Auth; permisos de negocio modelados en tablas propias y aplicados en la base con RLS.
- La interfaz nunca recibe credenciales `service_role` ni credenciales PostgreSQL privilegiadas. La clave pública/anon identifica al cliente; la autorización efectiva la determinan Auth, RLS y grants.
- Datos clínicos y metadatos documentales privados por defecto; mínimo privilegio, trazabilidad y separación de responsabilidades.
- Migraciones SQL versionadas como fuente de verdad del esquema. Los cambios de esquema se promueven entre entornos de forma reproducible.
- Los procesos administrativos y de mantenimiento usan rutas controladas, credenciales separadas y auditoría. Las funciones privilegiadas no deben convertirse en una vía para omitir políticas.

### 2.2 Capas y flujo

1. **Navegador:** SPA React; formularios con validación de entrada y UX accesible. No es frontera de seguridad.
2. **Entrada HTTPS:** proxy inverso (por ejemplo, Caddy o Nginx) termina TLS, aplica límites de tamaño/rate y enruta a la web o al gateway Supabase. No publicar puertos internos.
3. **API Supabase:** Kong como gateway; Auth emite JWT; PostgREST expone únicamente esquemas/API autorizados; Realtime se habilita solo donde exista necesidad y autorización RLS; Storage gestiona objetos privados.
4. **Persistencia:** PostgreSQL con RLS, claves, constraints, índices y funciones acotadas. Supabase Storage usa PostgreSQL para metadatos y un backend de objetos configurado según la edición self-hosted elegida.
5. **Operación:** Compose, secretos fuera del repositorio, copias de seguridad cifradas, monitorización, alertas y procedimientos documentados de recuperación.

La SPA puede consumir PostgREST y Storage con el JWT del usuario. Las escrituras que requieran reglas de negocio transaccionales deben resolverse en constraints, funciones SQL seguras o una API de dominio acotada; no deben confiar en validaciones del cliente. Evitar duplicar reglas críticas entre componentes React.

Para operaciones clínicas, reserva y modificación de sesiones con turnos se requiere una API de dominio SIGTA server-side como frontera de orquestación y captura de errores. La tecnología concreta y su alojamiento quedan por decidir. La API conserva el contexto autenticado del usuario, genera un `request_id` que el cliente no puede elegir y llama RPC autorizadas; no expone ni utiliza `service_role` en el navegador. Auth y otras operaciones expresamente autorizadas pueden conservar acceso directo. No se presupone auditoría propia de Kong o PostgREST.
Antes de implementar, la API de dominio debe contar con un contrato técnico detallado, independiente de la tecnología que se seleccione. Como mínimo, debe especificar:

1. Validación de firma, emisor, audiencia, expiración y demás claims pertinentes del JWT emitido por Supabase Auth.
2. Identificación y preservación del usuario autenticado durante toda la operación; el cliente no puede suplantar actor ni `request_id`.
3. Verificación de roles, permisos vigentes y alcance institucional/sede con datos autorizados del dominio.
4. Operaciones de dominio y RPC permitidas, sus límites transaccionales y los invariantes que deben comprobarse en PostgreSQL.
5. Separación entre operaciones ordinarias con contexto/permisos del usuario y operaciones privilegiadas acotadas, con credenciales server-side específicas y permisos mínimos.
6. Manejo de errores esperados, errores técnicos, rollback y registro posterior a rollback cuando corresponda, sin divulgar detalles internos.
7. Generación, propagación y persistencia correlacionada de `request_id` desde el ingreso hasta RPC, auditoría y logs técnicos.
8. Idempotencia, alcance de claves, hash semántico, respuesta a repetición y tratamiento de reintentos.
9. Validación de entradas y respuestas, límites de tamaño y minimización de datos sensibles.
10. Auditoría de operaciones sensibles, lecturas clínicas, denegaciones y acciones privilegiadas.

Este contrato es un requisito pendiente de especificación y validación; no selecciona framework, lenguaje ni mecanismo de despliegue. Ninguna credencial privilegiada se incorpora al frontend.

### 2.3 Diagrama de componentes

```mermaid
flowchart LR
  U[Personal asistencial y administrativo] -->|HTTPS| RP[Proxy inverso TLS]
  RP -->|archivos estáticos| WEB[SPA React + TypeScript + Vite]
  WEB -->|Auth y operaciones permitidas| K[Kong / Gateway Supabase]
  WEB -->|reservas, cambios de sesión y lecturas clínicas| API[API de dominio SIGTA<br/>server-side requerido]
  API -->|JWT del usuario / RPC| K
  K --> AUTH[Supabase Auth]
  K --> REST[PostgREST]
  K --> ST[Supabase Storage]
  K -. opcional .-> RT[Realtime]
  AUTH --> DB[(PostgreSQL)]
  REST --> DB
  ST --> DB
  ST --> OBJ[(Backend de objetos privado)]
  DB --> AUD[Auditoría de dominio]
  API -->|auditoría técnica en transacción separada| DB
  DB --> BK[Backups cifrados]
  OBJ --> BK
  OPS[Operación / monitoreo] --> RP
  OPS --> K
  OPS --> DB
```

El diagrama es lógico. Los contenedores y dependencias exactos deben fijarse a versiones compatibles, documentadas y probadas de Supabase self-hosted antes de configurar Compose.

## 3. Modelo entidad-relación

El modelo prioriza claves UUID, integridad referencial, marcas temporales con zona UTC (`timestamptz`) y restricciones explícitas. Los catálogos geográficos deben conservar códigos/fuentes y permitir actualización controlada. La geografía sirve a domicilios y sedes; no determina permisos.

```mermaid
erDiagram
  organizaciones ||--o{ sedes : contiene
  auth_users ||--o| perfiles_usuario : tiene
  perfiles_usuario ||--o{ usuario_rol_sede : asignado
  roles ||--o{ usuario_rol_sede : concede
  sedes ||--o{ usuario_rol_sede : limita
  provincias ||--o{ departamentos : contiene
  departamentos ||--o{ localidades : contiene
  localidades ||--o{ pacientes : domicilio
  pacientes ||--o{ paciente_contactos : registra
  perfiles_usuario ||--o| profesionales : vincula
  profesionales ||--o{ profesional_especialidad : posee
  especialidades ||--o{ profesional_especialidad : clasifica
  profesionales ||--o{ agendas : publica
  sedes ||--o{ agendas : aloja
  agendas ||--o{ agenda_bloques : define
  especialidades ||--o{ agendas : ofrece
  agendas ||--o{ agenda_excepciones : ajusta
  agendas ||--o{ agenda_sesiones : genera
  agenda_bloques o|--o{ agenda_sesiones : pauta
  especialidades ||--o{ agenda_sesiones : presta
  agenda_excepciones o|--o{ agenda_sesiones : apertura_excepcional
  tipos_consulta ||--o{ agenda_sesiones : clasifica
  pacientes ||--o{ turnos : solicita
  profesionales ||--o{ turnos : atiende
  especialidades ||--o{ turnos : clasifica
  sedes ||--o{ turnos : recibe
  tipos_consulta ||--o{ turnos : clasifica
  claves_idempotencia ||--o| turnos : resultado
  agenda_sesiones ||--o{ turnos : reserva
  turnos ||--o{ turno_estado_historial : cambia
  permisos_sobreturno ||--o{ usos_sobreturno : autoriza
  turnos ||--o| usos_sobreturno : consume
  turnos ||--o| recepciones : registra
  turnos ||--o| atenciones : origina
  pacientes ||--o{ atenciones : recibe
  profesionales ||--o{ atenciones : documenta
  atenciones ||--o{ evoluciones : contiene
  atenciones ||--o{ documentos_clinicos : adjunta
  pacientes ||--o{ documentos_clinicos : referencia
  auth_users ||--o{ eventos_auditoria : ejecuta
```

`auth_users` representa `auth.users` administrado por Supabase Auth; no se replica ni se modifica directamente desde la aplicación. Las tablas de negocio se ubican en un esquema expuesto cuidadosamente (por ejemplo `public` con grants mínimos) o en esquemas no expuestos mediante endpoints controlados. No almacenar datos clínicos en `user_metadata` o claims JWT editables por el usuario.
Los diagramas de esta sección y de la sección 14.2 son representaciones complementarias del mismo modelo lógico: aquí se presenta el núcleo inicial y en 14.2 se muestran las relaciones añadidas por la ampliación funcional. No son modelos independientes. El diccionario inicial de la sección 4 y el diccionario ampliado resumido de la sección 14.3 describen ese mismo modelo con distinto nivel y momento de detalle. Los identificadores de entidades en ambos diagramas siguen los nombres físicos de tablas en `snake_case` plural que usa el diccionario; `auth_users` es solo el alias gráfico de `auth.users`, administrada por Supabase.

La convención canónica es `permisos_sobreturno`, `usos_sobreturno` y `eventos_auditoria`. `eventos_acceso_clinico` es una entidad distinta y específica para lecturas/descargas clínicas; no sustituye ni renombra la auditoría general. Ambas conservan correlación mediante `request_id` según el tipo de evento.

## 4. Diccionario de datos inicial

Los campos son una base de diseño, no un contrato clínico definitivo. `id` se entiende como UUID PK; tablas operativas incluyen `created_at`, `created_by` cuando corresponda y, si procede, `updated_at`, `updated_by`, `deleted_at` y `deleted_by`. La baja lógica no debe aplicarse por defecto a registros clínicos; las correcciones clínicas se realizan mediante adendas trazables.

| Entidad | Campos principales | Reglas / propósito |
|---|---|---|
| `organizaciones` | `id`, `nombre`, `identificador_fiscal` nullable, `activa` | Tenant organizativo; datos opcionales requieren decisión institucional. |
| `sedes` | `id`, `organizacion_id`, `nombre`, `localidad_id`, `direccion`, `zona_horaria`, `activa` | Zona horaria IANA; horarios locales se interpretan en la sede. |
| `perfiles_usuario` | `user_id` FK Auth, `nombre`, `apellido`, `activo`, `ultimo_acceso` | Perfil laboral mínimo; no incluir datos clínicos ni contraseñas. |
| `roles` | `id`, `codigo`, `nombre`, `descripcion`, `sistema` | Catálogo de roles; códigos estables. |
| `usuario_rol_sede` | `id`, `user_id`, `rol_id`, `sede_id` nullable, `vigente_desde`, `vigente_hasta`, `asignado_por` | Asignaciones limitables por sede; acceso global explícito y raro. |
| `provincias` | `id`, `nombre`, `codigo` | Catálogo; incluir Entre Ríos y conservar fuente/fecha de sincronización. |
| `departamentos` | `id`, `provincia_id`, `nombre`, `codigo` nullable | Unicidad dentro de provincia. |
| `localidades` | `id`, `departamento_id`, `nombre`, `codigo` nullable, `activa` | Unicidad según catálogo oficial disponible; no asumir código universal. |
| `pacientes` | `id`, `tipo_documento`, `numero_documento` normalizado, `nombre`, `apellido`, `fecha_nacimiento`, `sexo_registral` nullable, `telefono` nullable, `email` nullable, `domicilio`, `localidad_id`, `observaciones_administrativas` | Índice de búsqueda; unicidad documental debe considerar institución, tipo y excepciones justificadas. Evitar duplicados por nombre. |
| `paciente_contactos` | `id`, `paciente_id`, `nombre`, `vinculo`, `telefono`, `es_contacto_emergencia` | Acceso limitado; definir si se admiten datos de menores/tutores. |
| `profesionales` | `id`, `user_id` nullable, `matricula`, `nombre_publico`, `activo` | Cuenta asociada opcional; datos de credencial según verificación institucional. |
| `especialidades` | `id`, `nombre`, `codigo` nullable, `activa` | Catálogo administrado. |
| `profesional_especialidad` | `profesional_id`, `especialidad_id`, `principal`, `vigente_desde`, `vigente_hasta` | PK compuesta o UUID; vigencias controladas. |
| `agendas` | `id`, `profesional_id`, `sede_id`, `especialidad_id`, `nombre`, `vigente_desde`, `vigente_hasta`, `duracion_turno_min`, `activa` | Regla general de agenda; no representa una franja reservable ni posee capacidad de sesión. |
| `agenda_bloques` | `id`, `agenda_id`, `dia_semana`, `hora_inicio`, `hora_fin`, `vigente_desde`, `vigente_hasta` | Define franjas recurrentes; manejar cruces de medianoche y cambios horarios explícitamente. |
| `agenda_excepciones` | `id`, `agenda_id`, `inicio`, `fin`, `tipo`, `motivo`, `actor_id`, `aprobador_id` nullable | Cambio/apertura/cierre puntual; no altera turnos ya reservados sin transición explícita. |
| `agenda_sesiones` | `id`, `agenda_id`, `agenda_bloque_id` nullable, `generada_por_excepcion_id` nullable, `profesional_id`, `especialidad_id`, `sede_id`, `consultorio_id` nullable, `tipo_consulta_id`, `inicio`, `fin`, `capacidad_ordinaria`, `max_sobreturnos`, `modo`, `estado`, `version` | Franja concreta reservable; se origina en un bloque recurrente o apertura/cambio excepcional. Inmutable tras reservar; cambios cancelan/recrean con historial. |
| `turnos` | `id`, `agenda_sesion_id` FK obligatoria, `paciente_id`, `tipo_consulta_id`, `especialidad_id`, `inicio_programado`, `fin_programado`, `profesional_id`, `sede_id`, `tipo_cupo`, `estado`, `reserva_expira_en` nullable, `motivo`, `creado_por`, `version`, `reprograma_de/a` | FK a sesión; copia histórica protegida y validada al crear. Sin FK directa a `agendas`. `pendiente` requiere `reserva_expira_en`; el deadline se conserva como evidencia al confirmar/expirar. Reprogramación crea turno enlazado, no cambia la sesión original. |
| `claves_idempotencia` | `id`, `actor_id`, `operacion`, `clave`, `request_hash`, `estado` (éxito/rechazo de dominio), `turno_id` nullable FK, `resultado_minimo`, `creado_en` | UNIQUE `(actor_id, operacion, clave)`; serializa reintentos y almacena resultado técnico mínimo sin PHI innecesaria. |
| `turno_estado_historial` | `id`, `turno_id`, `estado_anterior`, `estado_nuevo`, `ocurrido_en`, `actor_id`, `motivo` nullable | Append-only; registra cancelación, ausente, reprogramación y cambios. |
| `recepciones` | `id`, `turno_id` único, `llegada_en`, `llamado_en` nullable, `observacion_administrativa` nullable, `recepcionista_id` | Sala de espera; restringir notas y evitar información clínica innecesaria. |
| `atenciones` | `id`, `turno_id` único nullable, `paciente_id`, `profesional_id`, `sede_id`, `inicio_en`, `fin_en` nullable, `estado` | Episodio de atención; definir atención sin turno y contingencia. |
| `evoluciones` | `id`, `atencion_id`, `autor_id`, `registrado_en`, `contenido`, `tipo`, `estado`, `rectifica_id` nullable | Entrada inmutable tras firma/cierre; adenda enlazada para corregir. El contenido puede requerir campos estructurados según decisión clínica. |
| `documentos_clinicos` | `id`, `paciente_id`, `atencion_id` nullable, `storage_bucket`, `storage_path`, `nombre_original`, `mime_type`, `tamano_bytes`, `sha256`, `categoria`, `subido_por`, `subido_en`, `estado` | El objeto es privado; metadatos y autorización deben concordar con las políticas Storage y RLS. No guardar URL pública. |
| `eventos_auditoria` | `id`, `actor_id` nullable, `accion`, `recurso_tipo`, `recurso_id`, `sede_id`, `ocurrido_en`, `request_id`, `resultado`, `metadata_minima` | Solo anexar; no guardar texto clínico, tokens, contraseñas ni contenido completo de consultas. Proteger acceso y retención. |

Tipos propuestos: fechas `date`; tiempos absolutos `timestamptz`; horas de agenda `time`; capacidad y tamaño como enteros positivos; estados como catálogo controlado o enums solo si la evolución del ciclo es compatible. Usar restricciones `CHECK`, `NOT NULL`, FK e índices parciales para reforzar invariantes. Documento, teléfono y email requieren reglas de normalización que no destruyan el valor original necesario.

## 5. Matriz de roles y permisos

Las acciones se autorizan por combinación de rol, sede asignada, relación asistencial y contexto de atención. La matriz resume permisos máximos; RLS y controles de dominio deben aplicar el menor privilegio. Un usuario puede tener más de un rol, con cuentas personales (sin usuarios compartidos).

| Acción | Administrador institucional | Admisión / recepción | Profesional tratante | Auditor clínico | Infraestructura |
|---|---:|---:|---:|---:|---:|
| Gestionar sedes, catálogos y agendas | Sí | No | No | Lectura acotada | No desde la app |
| Gestionar asignación de roles | Sí, con auditoría | No | No | Solo lectura | Provisionamiento de emergencia separado |
| Buscar y registrar datos identificatorios | Sí, según necesidad | Sí, mínimo necesario | Identificación de pacientes de su atención | Solo si justificado | No |
| Reservar/reprogramar/cancelar turnos | Sí | Sí, sedes asignadas | Turnos propios según política | No | No |
| Registrar llegada y sala de espera | Sí | Sí | Ver cola asignada | No | No |
| Leer historia clínica | No por defecto; acceso excepcional trazado | No | Sí, relación asistencial/autorización | Lectura justificada y auditada | No |
| Crear evolución y adjuntar documento clínico | No | No | Sí, atención propia | No | No |
| Corregir evolución firmada | No | No | Adenda, no edición destructiva | No | No |
| Reportes operativos | Sí, agregados o necesarios | Resumen de sede | Agenda propia | Según mandato | Métricas técnicas sin contenido |
| Consultar auditoría | Sí, sin contenido clínico | No | Eventos propios relevantes, si se habilita | Sí, alcance aprobado | Logs técnicos separados |
| Administrar PostgreSQL / copias | No | No | No | No | Operadores autorizados, fuera de UI |

El rol `administrador institucional` no equivale automáticamente a acceso clínico. Debe existir un procedimiento de emergencia (“break glass”) explícito, limitado en tiempo y alcance, con motivo obligatorio, notificación y revisión posterior. Las cuentas de servicio son distintas de usuarios humanos.

## 6. Estrategia RLS

### 6.1 Reglas

- Activar RLS en todas las tablas expuestas por API, incluyendo tablas de roles, vistas/materialized views y tablas creadas en futuras migraciones.
- Definir `GRANT` mínimos por rol PostgreSQL (`anon`, `authenticated` y roles internos); RLS no reemplaza los grants.
- Policies por acción (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) y por fila; no conceder `ALL` como atajo. La mayoría de tablas clínicas no permite borrado desde cliente.
- Determinar sede/rol desde tablas propias verificadas, no desde metadata editable enviada por cliente. Las funciones helper deben fijar `search_path`, validar identidad con `auth.uid()`, tener permisos mínimos y evitar recursión de RLS.
- Control de pacientes: alcance institucional y finalidad asistencial; el personal administrativo puede consultar campos identificatorios necesarios, no evoluciones. Profesionales acceden a información clínica por asignación/atención propia, siguiendo reglas institucionales.
- Control de profesional: pertenencia a agenda/turno/atención y sede. Control de recepción: solo datos administrativos de la cola de su sede.
- Storage: buckets privados y paths generados por servidor/función confiable, asociados al ID del documento; validar permisos para cargar, leer, reemplazar y borrar. La política del objeto debe cruzarse con `documentos_clinicos` y el contexto del usuario. No confiar en un UUID difícil de adivinar como control de acceso.
- Tablas de auditoría solo con inserción mediante mecanismo controlado y lectura restringida; no permitir `UPDATE`/`DELETE` al cliente.
- Vistas no deben evadir RLS (`security_invoker` cuando la versión de PostgreSQL lo soporte y corresponda); revisar funciones `SECURITY DEFINER`, RPC, triggers y jobs por bypass accidental.
- Las operaciones de `service_role` omiten RLS: nunca exponer su secreto al navegador. Procesos que la usen requieren límites, validación, logging y secretos separados.

### 6.2 Matriz de políticas orientativa

| Tabla | `SELECT` | `INSERT` | `UPDATE` | `DELETE` |
|---|---|---|---|---|
| Perfiles y asignaciones | propio; administración autorizada | administrador/provisionamiento | propietario con campos limitados o administrador | deshabilitado; revocar vigencia |
| Catálogos | autenticados | administrador | administrador | restringido; desactivar en vez de borrar |
| Pacientes y contactos | sede y propósito según rol | recepción/autorizado | campos según rol; cambios identificatorios auditables | deshabilitado |
| Agendas, bloques, excepciones y sesiones | sede autorizada y solo disponibilidad/campos operativos | función de generación/cambio autorizada | RPC de cambios; una sesión con turnos no se edita en el mismo registro | deshabilitado; cancelar y conservar historial |
| Turnos e historial | sede/relación según rol mediante vistas/RPC con columnas mínimas | únicamente RPC de reserva/reprogramación | únicamente RPC de transición; snapshots protegidos; historial append-only | deshabilitado |
| Recepciones | recepción de sede y profesional de agenda propia, campos mínimos | recepción | eventos/transiciones permitidos | deshabilitado |
| Atenciones y evoluciones | profesional vinculado/autorización clínica; auditoría excepcional | profesional con atención habilitada | borrador propio antes de cierre; luego adenda | deshabilitado |
| Documentos y objetos | autorización clínica sobre paciente/atención; administrativo sin contenido | profesional autorizado | metadatos acotados; objeto inmutable/versionado | proceso de retención aprobado, no UI ordinaria |
| Auditoría | auditor/admin autorizado; sin secretos ni texto clínico | mecanismo confiable | deshabilitado | deshabilitado |

Las políticas exactas dependen del flujo real. Antes de producción se deben probar casos positivos y negativos con JWT reales y usuarios de cada rol, incluida llamada directa a REST/Storage que omita por completo la interfaz.

## 7. Arquitectura de almacenamiento documental

- Bucket privado separado para documentación clínica. No usar buckets públicos ni URL permanentes compartibles.
- La tabla `documentos_clinicos` es el catálogo y vínculo de autorización; el objeto se direcciona por ruta interna opaca, por ejemplo `organizacion_id/paciente_id/documento_uuid/archivo`, evitando nombres, DNI o especialidad en el path.
- Carga restringida por tamaño, tipo permitido y autorización. Validar MIME real y extensión; considerar antivirus/sandbox fuera del proceso web y límites contra archivos comprimidos maliciosos. Imágenes y PDF requieren tratamiento de contenido activo y metadatos EXIF.
- Calcular hash SHA-256, tamaño y tipo detectado en proceso confiable. El hash apoya integridad, no reemplaza autorización. Definir si se conservan originales y derivados de visualización.
- Crear documento/metadata y objeto con flujo compensatorio: estados `pendiente`, `disponible`, `fallido` y reconciliación de objetos huérfanos. Evitar transacciones que aparenten atomicidad entre PostgreSQL y backend de objetos cuando no existe.
- Descargas mediante autorización en cada solicitud y URL firmada de duración corta si el diseño la requiere. Evitar cache público, logs de URL firmada y enlaces en analytics.
- Retención, bloqueo legal, rectificación, eliminación y exportación deben definirse con dirección médica y asesoría legal. La eliminación lógica del registro no debe dejar datos huérfanos ni contradecir obligaciones de conservación.
- Cifrado en tránsito TLS y en reposo en volumen/backend y copias; rotar claves con procedimiento probado. Mantener backups de DB y objetos coordinados y probar restauración consistente.

## 8. Estructura de carpetas propuesta

```text
sigta/
├── apps/
│   └── web/
│       ├── src/
│       │   ├── app/                 # rutas, providers, composición
│       │   ├── modules/             # auth, pacientes, agendas, recepción, clínica...
│       │   ├── shared/              # UI, validación, errores, utilidades
│       │   ├── services/             # cliente Supabase y adaptadores
│       │   └── types/                # tipos generados desde esquema
│       ├── public/
│       └── tests/
├── supabase/
│   ├── config.toml
│   ├── migrations/                  # SQL versionado y revisado
│   ├── seed/                        # solo catálogos/datos sintéticos
│   └── tests/                       # pruebas SQL/RLS
├── infra/
│   ├── compose/                     # Compose base y overrides por entorno
│   ├── proxy/                       # configuración TLS/rutas
│   ├── scripts/                     # backup, restore, health, tareas operativas
│   └── monitoring/                  # métricas/alertas, sin PHI en etiquetas
├── docs/
│   ├── ARQUITECTURA_SIGTA.md
│   ├── ADR/                          # decisiones arquitectónicas
│   ├── runbooks/                     # instalación, backup, recuperación, incidentes
│   └── seguridad/
├── .github/workflows/               # CI sin secretos productivos
├── .env.example                     # nombres y ejemplos no secretos
├── .gitignore
└── README.md
```

La estructura es orientativa: comenzar con un workspace sencillo y extraer paquetes compartidos cuando haya consumidores reales. No poner secretos, dumps reales, adjuntos ni datos de pacientes en Git. Tipos generados no sustituyen validación de entrada ni políticas.

## 9. Estrategia de Docker Compose

- Mantener Compose de desarrollo aislado de producción. Desarrollo puede usar Supabase CLI/Compose oficial fijado a versión; producción usa configuración self-hosted versionada, con versiones e imágenes fijadas y procedimiento de actualización.
- Servicios esperables según configuración: `db`, `auth`, `rest`, `storage`, `kong`, `studio` (administración restringida), `meta` si se necesita, `realtime` si se utiliza, `imgproxy` si se necesita, proxy TLS y el servicio de aplicación `api-sigta` requerido para operaciones clínicas auditadas y cambios de sesión. No activar componentes innecesarios.
- Redes internas para base y servicios; solo proxy publica puertos. `api-sigta` permanece en red privada y accede a RPC/autorización/auditoría con credencial server-side limitada. DB y Studio no se exponen a Internet; Studio solo por VPN/red administrativa o se deshabilita fuera de tareas aprobadas.
- Volúmenes persistentes explícitos para PostgreSQL, objetos Storage y estado requerido. Los volúmenes no son backups.
- `healthcheck`, `restart` acotado, límites de recursos revisados, logs con rotación, usuario no root cuando lo permita la imagen y actualización por despliegue controlado.
- Secretos por archivo/gestor externo de secretos; `.env` local ignorado por Git y permisos restrictivos. Rotación documentada para JWT secret, credenciales DB/RPC y de auditoría limitadas, `service_role` (si una operación excepcional la requiere), SMTP y cifrado de Storage.
- Separar `compose.yaml` base, override de desarrollo y configuración de producción; no colocar contraseñas predeterminadas o datos clínicos de prueba en imágenes.
- Actualizaciones: revisar notas de versión y compatibilidad del stack Supabase, tomar backup verificable, probar restore y migración en staging, ventana de cambio, monitoreo y rollback. No actualizar imágenes con `latest`.

Compose es adecuado para una instalación inicial de un único host, no ofrece por sí solo alta disponibilidad ni recuperación ante pérdida del host. Requisitos de continuidad pueden exigir almacenamiento y PostgreSQL administrados de otra forma, manteniendo independencia de Supabase Cloud.

## 10. Estrategia de instalación en Ubuntu

No se ejecutó ni se propone ejecutar una instalación en este análisis. La guía futura debe seguir este orden y validarse sobre una versión Ubuntu LTS aún por acordar:

1. Relevar entorno: responsable del servidor, dominio, DNS, IP fija, usuarios, volumen de datos, crecimiento, disponibilidad, RPO/RTO y conectividad; decidir host y entornos separados.
2. Preparar Ubuntu actualizado, usuario administrativo nominal, SSH con claves, MFA donde esté disponible, firewall de mínimo acceso, sincronización horaria, particiones/volúmenes y monitoreo del host.
3. Instalar Docker Engine y Compose desde repositorios oficiales verificados; limitar acceso al socket Docker, que equivale a privilegio administrativo.
4. Clonar una versión etiquetada del repositorio; revisar configuración e imágenes fijadas. Generar secretos únicos fuera de Git y comprobar permisos; no reutilizar claves entre entornos.
5. Configurar DNS/TLS y proxy inverso; verificar certificados, encabezados, límites de solicitud y ausencia de puertos internos expuestos.
6. Inicializar PostgreSQL/Supabase con configuración self-hosted compatible; aplicar migraciones en orden y cargar exclusivamente catálogos/datos sintéticos.
7. Ejecutar smoke checks de Auth, RLS, API, Storage privado, logs, healthchecks y límites de red antes de habilitar acceso de usuarios.
8. Configurar backups cifrados fuera del host, retención, monitoreo, alertas y restauración de ensayo. Registrar RPO/RTO alcanzados.
9. Habilitar usuarios por alta nominal, MFA/política de autenticación institucional, asignación revisada de roles y capacitación. No importar datos reales hasta aprobar privacidad, seguridad y operación.
10. Operación continua: parches, escaneo de vulnerabilidades, rotación de secretos, revisión de accesos, pruebas de recuperación, respuesta a incidentes y gestión de cambios.

Las versiones concretas de Ubuntu, Docker y Supabase deben fijarse durante la implementación tras verificar compatibilidad vigente; no se fijan aquí para evitar una receta caduca.

## 11. Estrategia de pruebas

La estrategia debe automatizarse gradualmente y ejecutarse en CI con datos sintéticos, sin PHI ni credenciales productivas.

- **Unitarias:** validadores, cálculos de disponibilidad, estados de turno, reglas de agenda y componentes de interfaz.
- **Integración DB:** migraciones desde base vacía, constraints, funciones transaccionales, concurrencia en reserva, generación de auditoría y restricciones de transición.
- **Expiración y auditoría:** medir `reserva_expira_en` contra reloj DB; dos reservas sobre el último cupo con pendiente vencido; materialización idempotente por reserva y por worker; denegación de dominio comprometida; excepción técnica con rollback y registro secundario correlacionado por `request_id`.
- **Cambio de sesión:** probar cambio/cancelación con cero, uno y muchos turnos; reubicación parcial prohibida; límites de capacidad; historial y copias de contexto preservados; cola de salida creada en transacción y reintento de notificación tras fallo.
- **RLS/Auth:** matriz automatizada por rol/sede/relación clínica; usuario anónimo, usuario de otra sede, profesional no asignado, administrador sin acceso clínico, revocación de rol y expiración JWT. Probar SQL/API/Storage directamente.
- **API/contrato:** permisos, esquemas y errores; verificar que respuestas no revelen más datos que los necesarios.
- **Flujo end-to-end:** alta/búsqueda de paciente, agenda y disponibilidad, reserva concurrente, recepción, atención, evolución, adjunto privado, cancelación y auditoría.
- **Seguridad:** análisis estático y dependencias, escaneo de imágenes, secret scanning, controles OWASP, carga/abuso de documentos, rate limiting y revisión de funciones privilegiadas. Pen test antes de producción y tras cambios importantes.
- **Operación:** backup/restore de PostgreSQL y objetos, recuperación ante corrupción/pérdida del host, rotación de claves, actualización de versión, observabilidad y prueba de alertas.
- **Usabilidad y accesibilidad:** teclado, lectores de pantalla, errores comprensibles, sesiones expiradas y tiempos de espera de recepción.

Los criterios de aceptación deben incluir invariantes y evidencias: cero acceso cruzado fuera de política, cero doble reserva bajo concurrencia, documento privado sin sesión/autorización, evolución cerrada no editable destructivamente y restauración dentro del RTO/RPO acordado. Este documento no ejecuta pruebas.

## 12. Riesgos de seguridad y mitigaciones

| Riesgo | Impacto | Mitigación de diseño/operación |
|---|---|---|
| Política RLS ausente o permisiva | Exposición/modificación masiva de datos | RLS por defecto, grants mínimos, CI de casos negativos, revisión de cada migración y auditoría independiente. |
| Filtración de `service_role` o secreto JWT | Bypass de RLS y suplantación | Secretos solo servidor, secret scanning, rotación y respuesta a exposición; nunca frontend, logs ni repositorio. |
| Acceso clínico excesivo por rol administrativo | Exposición de información sensible | Separar privilegio operativo del clínico, alcance por sede/finalidad, break-glass y revisión de eventos. |
| URL o bucket documental público | Descarga no autorizada | Buckets privados, URL breve, autorización por metadata+relación, pruebas anónimas y control de caché/logs. |
| Servidor único comprometido o perdido | Caída y pérdida de datos | Hardening, segmentación, monitoreo, backups externos cifrados, restore probado y plan de continuidad. |
| Docker/socket expuesto | Control total del host | Restringir daemon/socket, puertos internos, usuarios/grupos y acceso SSH; Docker no es frontera contra operador privilegiado. |
| Archivo malicioso, exceso de tamaño o malware | Compromiso del personal/servidor | Allowlist, límites, inspección de contenido, antivirus, aislamiento, actualizaciones y entrega segura. |
| Error humano en identificación o duplicados | Atención sobre paciente incorrecto | Búsqueda robusta, confirmación de identidad, deduplicación asistida y trazabilidad; no fusionado destructivo. |
| Doble reserva/race condition | Fallo operativo y riesgo asistencial | Garantía transaccional en DB, bloqueo/constraint apropiado, idempotencia y pruebas concurrentes. |
| Auditoría incompleta o contiene datos sensibles | Imposibilidad de investigar o fuga adicional | Esquema mínimo, append-only, acceso restringido, reloj sincronizado, retención y alertas. |
| Logs, analítica o backups con PHI | Copia secundaria no protegida | Minimización, redacción, cifrado, controles de acceso, retención y pruebas de restauración/expurgo. |
| Robo de sesión / XSS / equipo compartido | Uso indebido de cuenta | MFA según política, expiración y revocación, CSP, protección XSS, cierre de sesión, bloqueo de estación y cuentas nominales. |
| Dependencia de componente/versiones desactualizadas | Explotación conocida | Versiones fijadas, SBOM, revisión de avisos, parcheo ensayado y ventana de mantenimiento. |
| Interrupción eléctrica/red/ISP | Imposibilidad de atender | Procedimiento de contingencia manual seguro, recuperación, sincronización posterior y objetivos RTO/RPO definidos. |

Tratar nombres, documentos, turnos y registros clínicos como datos sensibles. Definir con asesoría legal y responsables institucionales las obligaciones aplicables de privacidad, historia clínica, consentimiento, acceso, rectificación, conservación, notificación de incidentes y transferencias/ubicación de datos antes del uso real. La jurisdicción de Entre Ríos/Argentina y el carácter sanitario hacen esta validación una condición de diseño, no una configuración que pueda presumirse resuelta por la tecnología.

## 13. Plan de desarrollo incremental

Cada fase debe cerrar con revisión funcional, seguridad y aceptación de responsables. No comenzar una fase con reglas de negocio críticas sin validar con usuarios del proceso.

| Fase | Alcance | Salida verificable |
|---|---|---|
| 0. Descubrimiento y decisiones | Roles reales, sedes, flujos, identidad, reglas de turnos, datos clínicos, continuidad, requisitos legales, volumen y amenazas | ADRs, mapa de procesos, alcance MVP, modelo validado y criterios de aceptación. |
| 1. Base técnica segura | Estructura web, migraciones, CI, entornos, Auth, perfiles, roles por sede, auditoría inicial, RLS base y Compose de desarrollo | Inicio de sesión funcional; pruebas de acceso denegado; guía de desarrollo. |
| 2. Catálogos y pacientes | Geografía de Entre Ríos, profesionales, especialidades, sedes, pacientes y contactos | CRUD según permisos, búsqueda y controles de duplicados; migraciones reproducibles. |
| 3. Agenda y turnos | Agendas, disponibilidad, capacidad, estados, reservas, cancelación y reprogramación | Sin doble reserva bajo concurrencia; historial completo; interfaz operativa. |
| 4. Recepción | Llegadas, sala de espera, llamados y estados de atención | Cola por sede/agenda con datos mínimos y trazabilidad. |
| 5. Historia clínica | Atenciones, evoluciones, cierre/adendas y permisos clínicos | Acceso por relación asistencial, correcciones trazables y revisión clínica. |
| 6. Documentación | Carga/consulta privada de PDF e imágenes, validación, hashes, backups y retención | Pruebas de Storage/RLS, restauración DB+objetos y controles de archivo. |
| 7. Dashboard y reportes | Indicadores operativos primero; agregados clínicos solo si aprobados | Consultas con control de alcance, privacidad y rendimiento. |
| 8. Endurecimiento y piloto | Pen test, backup/restore, procedimientos, capacitación, monitoreo, migración de datos si se autoriza | Aprobación de salida a producción, RTO/RPO medidos, plan de reversa e incidentes. |

### Decisiones pendientes antes de implementación

El registro consolidado con responsables de aprobación, estado y observaciones está en la sección 27 (D-01 en adelante). Incluye alcance institucional, roles, flujos operativos, datos de pacientes, historia clínica, documentos, geografía, infraestructura y validaciones legales, médicas y de seguridad.

---

Este documento habilita una revisión de arquitectura. La implementación debe comenzar solo después de aprobar el alcance y resolver las decisiones que afecten permisos, historia clínica, retención documental y operación.

## 14. Identidad, recursos y entidades funcionales

Esta ampliación complementa y, cuando se indica, precisa los supuestos iniciales de las secciones anteriores. Mantiene React/TypeScript/Vite, PostgreSQL, Supabase autohospedado en Ubuntu, Docker Compose y ausencia de dependencia de Lovable o Supabase Cloud.

### 14.1 Cuenta del paciente y representación

Auth identifica personas que inician sesión; el dominio SIGTA define qué pueden ver. `auth.users` no es la tabla de pacientes. Incorporar `cuentas_paciente` (`auth_user_id` único, estado, método/fecha de verificación, creado_en) y `vinculos_cuenta_paciente` (`cuenta_id`, `paciente_id`, tipo: titular/representante, vigencia, evidencia_verificacion_id, estado, revocado_en`). Un proceso de vinculación requiere verificar identidad y evitar que conocer DNI/fecha de nacimiento permita apropiarse de una historia. El vínculo no otorga acceso a otros familiares por similitud de datos. Para menores y representación se exige validación institucional/documentada, límites temporales y revisión ante mayoría de edad o pérdida de representación.

El rol paciente no puede convertirse en profesional/admisión por metadata ni modificar vínculos. Un portal futuro accedería solo a operaciones de autoservicio aprobadas (turnos propios, datos autorizados, solicitudes de copia), a través de vistas/RPC específicas y políticas RLS. No se presume que el paciente pueda editar el contenido de la historia clínica. Las obligaciones sobre acceso, representantes y menores deben validarse legal e institucionalmente.

### 14.2 Entidades funcionales incorporadas y justificación

Las entidades se incorporan para responder a los flujos pedidos. Se implementan solo cuando el MVP las necesite; no crear catálogos o tablas vacías por anticipación.

| Entidad nueva | Relaciones y campos esenciales | Por qué se necesita / límite |
|---|---|---|
| `coberturas` | organización, nombre, identificador externo opcional, activa | Catálogo de obra social/prepaga/particular; no sustituye facturación. |
| `paciente_coberturas` | paciente, cobertura, número de afiliado, plan, titular, vigencia, estado, fuente/verificación | Relación temporal N:M; una cobertura anterior se conserva como historia, no se sobrescribe. Restringir número de afiliado. |
| `tipos_consulta` | código, nombre, duración sugerida, modalidad, activa | Clasifica turno/atención (primera vez, control, etc.); no codifica diagnóstico. |
| `consultorios` | sede, nombre/código, activo | Recurso físico de una sede; opcional solo para actividad sin consultorio asignado. Política inicial: una sesión activa por consultorio en cualquier instante. |
| `agenda_sesiones` (franjas concretas) | FK a agenda; origen por bloque recurrente o excepción; profesional, especialidad, sede, consultorio nullable, tipo de consulta, inicio/fin, capacidad ordinaria, máximo de sobreturnos, modo, estado, versión | Única franja reservable. Tipo de consulta obligatorio; distingue cupo de paciente y exclusividad temporal del recurso. |
| `turnos` | FK obligatoria a `agenda_sesion_id`, paciente y tipo; snapshots de profesional/especialidad/sede/horario, tipo de cupo, estado/expiración, enlaces de reprogramación | Reserva un cupo de sesión; sin FK a `agendas`. Snapshot inmutable para conservar contexto histórico. |
| `agenda_excepciones` | agenda, rango/fecha-hora, tipo (cierre, apertura, cambio), motivo, autor | Ajusta una pauta recurrente sin editarla destructivamente. |
| `bloqueos_recursos` | profesional o consultorio, rango temporal, causa (feriado/licencia/vacaciones/mantenimiento), estado, aprobador | Unifica indisponibilidades; evita tablas duplicadas por tipo. La solicitud laboral de licencia queda fuera del alcance inicial. |
| `configuracion_disponibilidad` | ámbito (organización/sede/especialidad), umbrales de cupo libre y colores, vigencia | Semáforo derivado; nunca representa garantía de reserva. Valores visibles y accesibles además del color. |
| `permisos_sobreturno` | sede, sesión opcional, profesional/rol/persona, tipo de consulta opcional, máximo de usos, vigencia, estado, motivo base, aprobador | Concesión acotada; no se infiere de rol admin. Cada uso individual queda registrado y serializado. |
| `usos_sobreturno` | permiso, sesión, turno, actor, aprobador, motivo y momento | Ledger inmutable; reserva cuota concurrentemente y conserva uso aun si el turno se cancela. |
| `claves_idempotencia` | actor, operación, clave, hash del pedido, estado, turno resultado opcional | UNIQUE actor/operación/clave para que reintentos devuelvan el mismo resultado. |
| `antecedentes_clinicos` | paciente, tipo, descripción estructurada/texto, fuente, vigencia, autor, estado | Resumen longitudinal actualizado; correcciones versionadas y origen visible. No reemplaza evoluciones fuente. |
| `alergias` | paciente, sustancia, reacción, severidad, estado, fuente, autor, verificada_en | Riesgo clínico persistente; cambios conservan historia y autoría. |
| `diagnosticos` | paciente, atención opcional, código/sistema/versión, texto, estado, inicio/fin, autor | Problema longitudinal o diagnóstico de una atención; conservar el sistema terminológico usado. |
| `indicaciones` | atención, autor, fecha, contenido/plantilla, estado (borrador/firmada/anulada), firma y adenda | Acto clínico versionado; vinculable a estudios/tratamientos. |
| `tratamientos` | paciente, diagnóstico/atención opcional, tipo, detalle, inicio/fin, estado, autor | Plan de tratamiento y seguimiento; no asumir prescripción electrónica interoperable. |
| `estudios_complementarios` | atención/paciente, tipo/código, indicación, estado, fechas, resultado/documento asociado | Orden, estado y resultado resumido; DICOM/imágenes voluminosas permanecen en PACS o almacenamiento especializado futuro. |
| `derivaciones` | paciente, atención, origen, destino/especialidad, motivo, fecha, estado, documento | Seguimiento de continuidad entre profesionales; limitar datos visibles al destino autorizado. |
| `seguimientos` | derivación/tratamiento/paciente, responsable, fecha objetivo, estado, resultado | Tarea de continuidad clínica; no usar como canal de mensajería abierta. |
| `notificaciones` | destinatario, canal, plantilla, referencia de recurso, estado, programada/enviada, proveedor_id | Registro y cola de salida transaccional (outbox); el contenido enviado debe ser mínimo y no revelar diagnóstico. Sin credenciales en filas. |
| `configuracion_institucional` | organización/sede, clave allowlist, valor tipado, vigencia, actualizado_por | Solo configuraciones funcionales no secretas; secretos y parámetros de infraestructura nunca aquí. |
| `eventos_acceso_clinico` | actor/paciente/recurso/acción/propósito/sede/momento/request_id/resultado | Auditoría de lecturas, descargas y operaciones sensibles; append-only con acceso muy restringido. |

`agenda_sesiones` se crea a partir de `agendas` + `agenda_bloques` + excepciones (una apertura excepcional puede no tener bloque recurrente) y es la autoridad para reserva. Días feriados nacionales/provinciales son un catálogo de cierres cargado/versionado por la institución, no una suposición automática de calendario. `bloqueos_recursos` permite auditar el motivo sin mezclar ausencia laboral ni información médica del empleado.

Relaciones del modelo ampliado (se suman al ER inicial; las entidades opcionales se activan según alcance):

```mermaid
erDiagram
  auth_users ||--o| cuentas_paciente : autentica
  cuentas_paciente ||--o{ vinculos_cuenta_paciente : vincula
  pacientes ||--o{ vinculos_cuenta_paciente : pertenece
  pacientes ||--o{ paciente_coberturas : posee
  coberturas ||--o{ paciente_coberturas : cubre
  especialidades ||--o{ agendas : ofrece
  agendas ||--o{ agenda_sesiones : genera
  agenda_bloques o|--o{ agenda_sesiones : pauta
  especialidades ||--o{ agenda_sesiones : presta
  agendas ||--o{ agenda_excepciones : modifica
  agenda_excepciones o|--o{ agenda_sesiones : apertura_excepcional
  profesionales ||--o{ agenda_sesiones : asignado
  consultorios ||--o{ agenda_sesiones : aloja
  tipos_consulta ||--o{ agenda_sesiones : clasifica
  agenda_sesiones ||--o{ turnos : admite
  tipos_consulta ||--o{ turnos : snapshot_tipo
  claves_idempotencia ||--o| turnos : resultado
  profesionales ||--o{ bloqueos_recursos : indisponible
  consultorios ||--o{ bloqueos_recursos : indisponible
  profesionales ||--o{ permisos_sobreturno : habilitado
  organizaciones ||--o{ configuracion_institucional : configura
  pacientes ||--o{ antecedentes_clinicos : registra
  pacientes ||--o{ alergias : declara
  pacientes ||--o{ diagnosticos : presenta
  atenciones ||--o{ diagnosticos : determina
  atenciones ||--o{ indicaciones : produce
  pacientes ||--o{ tratamientos : recibe
  pacientes ||--o{ estudios_complementarios : requiere
  atenciones ||--o{ estudios_complementarios : indica
  pacientes ||--o{ derivaciones : tiene
  derivaciones ||--o{ seguimientos : genera
  tratamientos ||--o{ seguimientos : controla
  auth_users ||--o{ notificaciones : recibe
  auth_users ||--o{ eventos_acceso_clinico : actor
  pacientes ||--o{ eventos_acceso_clinico : recurso
```

Las filas de agenda se materializan como sesiones concretas para poder aplicar bloqueos de rango y capacidad. `turnos.agenda_sesion_id` es obligatorio; `turnos` no tiene relación directa a `agendas`. Los campos de sesión repetidos en `turnos` son snapshots históricos: se validan contra `agenda_sesiones` al crear y quedan congelados. `tipo_consulta_id` debe coincidir con el tipo admitido en la sesión, salvo regla institucional explícita. Los catálogos/configuración se relacionan con la sede u organización por FK/ámbito; no se dibujan todas las FK de auditoría para mantener legible el diagrama.

### 14.3 Diccionario ampliado resumido

| Grupo | Entidad | Claves y atributos relevantes |
|---|---|---|
| Identidad | `cuentas_paciente` | `id`, `auth_user_id` UNIQUE FK Auth, `estado`, `verificado_en` |
| Identidad | `vinculos_cuenta_paciente` | `id`, `cuenta_id`, `paciente_id`, `tipo`, `vigente_desde/hasta`, `estado`, `verificado_por`, `revocado_en` |
| Cobertura | `coberturas` | `id`, `organizacion_id` nullable, `codigo_externo`, `nombre`, `activa` |
| Cobertura | `paciente_coberturas` | `id`, `paciente_id`, `cobertura_id`, `numero_afiliado`, `plan`, `titular`, `vigencia_desde/hasta`, `verificada_en` |
| Agenda | `tipos_consulta` | `id`, `codigo`, `nombre`, `duracion_sugerida_min`, `modalidad`, `activa` |
| Agenda | `consultorios` | `id`, `sede_id`, `codigo`, `nombre`, `activo` |
| Agenda | `agenda_sesiones` | `id`, `agenda_id`, `agenda_bloque_id` nullable, `generada_por_excepcion_id` nullable, `profesional_id`, `especialidad_id`, `sede_id`, `consultorio_id` nullable, `tipo_consulta_id`, `inicio`, `fin`, `capacidad_ordinaria`, `max_sobreturnos`, `modo`, `estado`, `version` |
| Agenda | `agenda_excepciones` | `id`, `agenda_id`, `inicio`, `fin`, `tipo`, `motivo`, `actor_id`, `aprobador_id` |
| Agenda | `bloqueos_recursos` | `id`, `profesional_id` XOR `consultorio_id`, `inicio`, `fin`, `tipo`, `estado`, `aprobador_id` |
| Agenda | `configuracion_disponibilidad` | `id`, `ambito_id`, `umbral_amarillo`, `vigencia_desde/hasta` |
| Agenda | `permisos_sobreturno` | `id`, `sede_id`, `agenda_sesion_id` nullable, `profesional_id`/`rol_id`/`user_id`, `tipo_consulta_id` nullable, `maximo_usos`, `vigente_desde/hasta`, `estado`, `motivo_base`, `aprobador_id` |
| Agenda | `usos_sobreturno` | `id`, `permiso_id`, `agenda_sesion_id`, `turno_id`, `actor_id`, `aprobador_id`, `motivo`, `usado_en`, `estado` |
| Agenda | `turnos` | `id`, `agenda_sesion_id` FK, `paciente_id`, `tipo_consulta_id`, `especialidad_id`, `inicio_programado`, `fin_programado`, `profesional_id`, `sede_id`, `tipo_cupo`, `estado`, `reserva_expira_en`, `motivo`, `reprograma_de/a`, `version` |
| Plataforma | `claves_idempotencia` | `id`, `actor_id`, `operacion`, `clave`, `request_hash`, `estado`, `turno_id` nullable FK, `resultado_minimo`, `creado_en`; UNIQUE `(actor_id, operacion, clave)` |
| Clínica | `antecedentes_clinicos` | `id`, `paciente_id`, `tipo`, `contenido`, `fuente`, `vigencia`, `estado`, `autor_id`, `version` |
| Clínica | `alergias` | `id`, `paciente_id`, `sustancia/codigo`, `reaccion`, `severidad`, `estado`, `fuente`, `autor_id`, `verificada_en` |
| Clínica | `diagnosticos` | `id`, `paciente_id`, `atencion_id`, `sistema_codigo`, `codigo`, `texto`, `estado`, `autor_id`, `vigencia` |
| Clínica | `indicaciones` | `id`, `atencion_id`, `autor_id`, `contenido`, `estado`, `version`, `firmado_en`, `rectifica_id` |
| Clínica | `tratamientos` | `id`, `paciente_id`, `diagnostico_id`, `tipo`, `detalle`, `vigencia`, `estado`, `autor_id` |
| Clínica | `estudios_complementarios` | `id`, `paciente_id`, `atencion_id`, `tipo_codigo`, `indicacion`, `estado`, `resultado_resumen`, `documento_id` |
| Clínica | `derivaciones` | `id`, `paciente_id`, `atencion_id`, `origen_id`, `destino`, `motivo`, `estado`, `fecha` |
| Clínica | `seguimientos` | `id`, `paciente_id`, `derivacion_id`/`tratamiento_id`, `responsable_id`, `fecha_objetivo`, `estado`, `resultado` |
| Plataforma | `notificaciones` | `id`, `destinatario_id`, `canal`, `plantilla`, `recurso_ref`, `estado`, `programada_en`, `enviada_en`, `proveedor_ref` |
| Plataforma | `configuracion_institucional` | `id`, `organizacion_id`, `sede_id`, `clave_allowlist`, `valor_tipado`, `vigencia`, `actualizado_por` |

Reglas compartidas: vigencias usan intervalos semiabiertos `[desde, hasta)` para evitar ambigüedad en límites; filas auditables incluyen actor y timestamps. Datos identificatorios y clínicos deben separarse en respuestas/API por permiso. Para catálogos terminológicos guardar sistema, versión y código, evitando texto libre como único identificador cuando exista codificación aprobada.

## 15. Reserva transaccional, concurrencia e idempotencia

### 15.1 Modelo y garantías distintas

Una **sesión/franja** (`agenda_sesiones`) tiene inicio/fin, capacidad y recursos asignados. Sus turnos consumen capacidad. En modo individual, capacidad efectiva es 1; en modo grupal puede ser mayor, pero todos los pacientes pertenecen a una única sesión clínica. Una capacidad >1 no autoriza que un profesional atienda sesiones distintas solapadas ni que un consultorio aloje dos sesiones incompatibles.

La exclusividad temporal del profesional y del consultorio se garantiza sobre las sesiones, no contando los turnos. En PostgreSQL, diseñar restricciones de exclusión GiST sobre `tstzrange(inicio, fin, '[)')` con igualdad de `profesional_id` y, separadamente, `consultorio_id`, para sesiones que no estén canceladas; evaluar `btree_gist` y su compatibilidad en el stack fijado. Si un consultorio admite actividades simultáneas, modelarlo como recurso/capacidad explícita y no desactivar toda protección. Los bloqueos de recurso deben usar rangos y participar en las mismas comprobaciones de disponibilidad. La configuración de exclusiones y cualquier extensión son decisiones de migración futuras, no se crean en este análisis.

La capacidad máxima es un contador agregado por sesión. No se puede expresar con una simple `CHECK` sobre filas de turnos: se serializa por sesión dentro de una transacción con `SELECT ... FOR UPDATE`, se cuentan turnos en estados que ocupan cupo y se inserta si `ocupados < capacidad`. Toda creación/reprogramación debe pasar por la misma función de dominio; quitar permiso de INSERT/UPDATE directo a `turnos` para el cliente.

La opción base es `READ COMMITTED` más locks explícitos y constraints, porque cada lectura posterior a una espera de lock ve el commit anterior. Si se adopta `SERIALIZABLE`, la función/backend debe reintentar errores de serialización con la misma clave idempotente. No confiar en una consulta previa sin lock ni en el aislamiento por sí solo.

### 15.2 Reserva propuesta

La operación se expone como RPC de reserva con privilegios mínimos (o backend de dominio que invoque la misma función). Es una sola transacción PostgreSQL: validar `auth.uid()` y permiso vigente; reclamar una clave idempotente; bloquear sesión; comprobar sede, estado, horario, cobertura/regla si se exige, bloqueos y capacidad; validar permiso de sobreturno cuando se supera capacidad; insertar turno, historial y evento de auditoría; confirmar respuesta idempotente. Constraints de FK/unique/exclusion siguen siendo la última defensa frente a carreras y escrituras no previstas.

Pseudoflujo no ejecutable (no es una migración):

```text
reserve(session_id, patient_id, idempotency_key, request_hash, overbook_reason?):
  BEGIN
  verificar que actor autenticado está activo y puede reservar en la sede
  insertar (actor, idempotency_key, request_hash, estado=pending)
    si ya existe: si request_hash difiere -> conflicto; si terminó -> devolver resultado previo
  SELECT agenda_sesiones WHERE id=session_id FOR UPDATE
  materializar bajo este lock turnos pendientes de esta sesión cuyo reserva_expira_en <= reloj DB:
    pasar a expirado; insertar historial y auditoría, en la transacción actual
  comprobar sesión abierta, dentro de vigencia y sin bloqueo/excepción de cierre
  SELECT paciente WHERE id=patient_id FOR UPDATE
  comprobar que no existe otro turno activo para paciente en intervalo incompatible
  contar turnos activos que consumen capacidad
  si ocupados_ordinarios >= capacidad_ordinaria: SELECT permiso FOR UPDATE;
    validar vigencia, alcance, cuota permiso, tope extra de sesión, motivo y aprobador;
    insertar en `usos_sobreturno` una fila inmutable (sin exceder ambos límites)
  insertar turno con estado inicial permitido; si pendiente, fijar reserva_expira_en=clock_timestamp()+TTL
  insertar transición inicial y evento de auditoría en la misma transacción
  guardar el resultado en clave idempotente
  COMMIT
```

La clave idempotente tiene unicidad por actor/operación/clave y un hash del payload semántico. Un reintento idéntico devuelve el mismo resultado; reutilizar una clave con payload distinto es conflicto. Rechazos de dominio esperados (sin cupo, permiso vencido, solapamiento) se retornan como resultado tipado y se guardan en la clave idempotente sin aplicar cambios al turno; reintentar la misma operación devuelve el mismo rechazo y una nueva intención usa clave nueva. La reserva aceptada, el turno, el historial y el uso de sobreturno se confirman en la misma transacción. Errores internos inesperados revierten y permiten un nuevo intento con esa clave. Las violaciones previstas de restricciones de exclusión/UNICIDAD se traducen a conflicto de disponibilidad sin exponer detalles internos.

Para evitar deadlocks en reprogramación, bloquear sesiones origen/destino en orden determinista de ID, comprobar de nuevo capacidad y recursos y cambiar estado + crear nuevo turno dentro de la transacción, dejando historial de ambos. Los estados y su consumo se definen en la matriz 22.7; no existe un estado libremente editable por cliente. Transiciones válidas se limitan con tabla/catálogo y función. Control optimista `version` protege ediciones concurrentes no reservacionales, pero no reemplaza bloqueos.

### 15.3 Pruebas concurrentes propuestas

Con base descartable y datos sintéticos, lanzar N sesiones simultáneas intentando reservar un mismo último cupo: exactamente una gana; las restantes reciben conflicto. Probar clave idempotente repetida, misma clave con payload diferente, sobrecupo válido/inválido/límite alcanzado, dos sesiones distintas con profesional solapado, dos sesiones con consultorio solapado, reservas grupales hasta capacidad y una más, cancelación seguida de liberación si se aprueba, reprogramación concurrente, vencimiento de permiso, excepción de agenda, bloqueo por licencia y transiciones inválidas. Ejecutar tanto RPC con JWT de roles distintos como constraints desde transacciones SQL de pruebas; confirmar que la protección persiste bajo concurrencia real, `READ COMMITTED` y reintentos. Medir latencia/contención en sesiones populares; nunca resolverlo solo deshabilitando RLS o usando exclusión mutua en el navegador.

## 16. Autorización clínica, continuidad y auditoría

### 16.1 Matriz detallada

`C` = crear; `L` = leer; `M` = modificar solo borrador; `A` = adenda/cierre trazable; `-` = no acceso por defecto. El alcance de sede y relación asistencial condiciona todos los permisos.

| Recurso / operación | Recepción | Profesional tratante | Admin institucional | Auditor clínico | Paciente/representante futuro | Operador infraestructura |
|---|---|---|---|---|---|---|
| Perfil laboral y asignaciones | propio | propio | L/C/M de roles, auditado | L de cambios necesarios | perfil propio de portal | sin uso aplicativo |
| Identificación/contacto paciente | C/L/M administrativo mínimo en sede | L para su atención; M datos clínicos no | L/M solo datos administrativos necesarios | L solo caso auditado/mandato | L/M de campos de contacto aprobados | - |
| Cobertura y afiliación | C/L/M administrativo | L cuando afecta atención | L/M administrativo | L agregado o mandato | L/M solicitud pendiente de validar | - |
| Agenda/sesión/consultorio | L disponibilidad; operar cola | L/M agenda propia según permiso | C/L/M de configuración, nunca fuerza clínica | L de configuración | L disponibilidad publicada | - |
| Turnos | C/L/M operación de sede | L y M de agenda propia; acciones aprobadas | C/L/M administrativo auditado | L para auditoría | C/L/cancelar sus turnos según política | - |
| Recepción/sala | C/L/M de sede | L de su sesión | L/M administrativo necesario | - | L estado mínimo si futuro | - |
| Antecedentes/alergias/diagnósticos | - | C/L/A según paciente bajo relación vigente | - | L solo alcance formal, enmascarado donde proceda | L de información liberada; solicitudes de corrección | - |
| Evoluciones/indicaciones/tratamientos/estudios | - | C/M borrador/A cierre, autoría propia | - | L solo lectura justificada | L/copia conforme derechos aplicables; sin editar contenido | - |
| Derivación/seguimiento | - | C/L/M de casos vinculados | - | L con mandato | L estado/solicitud limitada | - |
| Documento clínico e imagen | - | C/L en atención/paciente permitido | - | L justificada y auditada | L/exportación aprobada | acceso técnico break-glass operativo, no clínico |
| Notificación | L estado de entrega operativo mínimo | L estado propio | administración de plantillas/canales sin PHI | L registro requerido | L mensajes propios | credenciales vía secret store, no tabla |
| Eventos acceso/auditoría | - | eventos propios permitidos | L eventos administrativos, no contenido clínico | L completo del alcance asignado | L de accesos propios conforme procedimiento | logs técnicos separados |

### 16.2 Relación asistencial, continuidad y reemplazos

La autorización clínica es una intersección: cuenta activa + función profesional vigente + sede permitida + relación asistencial válida + propósito/recurso permitido. La relación se funda en turno/atención asignada, derivación aceptada, equipo tratante activo o cobertura de reemplazo con vigencia y alcance explícitos. Los turnos anteriores no otorgan acceso perpetuo automáticamente. Para continuidad de tratamiento puede mantenerse asignación clínica explícita con motivo, responsable y vencimiento; al vencer se revoca sin borrar registros. El profesional conserva lectura de sus propias actuaciones según política institucional y obligación de custodia, pero no acceso general a todo paciente visto alguna vez.

Un reemplazo es una fila temporal `coberturas_profesionales` (reemplazante, reemplazado, sede, recursos/pacientes, desde/hasta, motivo, aprobador). No transferir autoría ni habilitar modificaciones de registros cerrados; las nuevas entradas identifican al autor efectivo. La revocación de usuario, rol, sede, relación o reemplazo debe impactar en las siguientes consultas al evaluar el estado vigente en DB, no depender de un claim de rol de larga vida. Para eventos Realtime sensibles, preferir no emitir contenido clínico; requerir nueva autorización/consulta tras cada notificación.

### 16.3 Break-glass

Acceso de emergencia requiere autenticación reforzada, rol elegible, paciente específico, motivo obligatorio, duración corta, alcance de solo lectura salvo acción clínica firmada y alerta a responsable de privacidad/seguridad. Se registra solicitud, aprobación (si el tiempo lo permite), uso, recursos leídos, inicio/fin y revisión posterior. Sin aprobación inmediata, aplicar política institucional predefinida y revisión obligatoria. No crear un rol genérico permanente ni desactivar RLS. La excepción se evalúa por fila/función, caduca automáticamente y puede revocarse al instante. El detalle del motivo debe ser limitado y no replicarse a logs generales.

### 16.4 RLS y trazabilidad de lecturas

Tablas clínicas no se exponen con SELECT directo a `authenticated`. RLS se activa igual como defensa en profundidad; las lecturas pasan por funciones/vistas de dominio con `auth.uid()` comprobado, autorización vigente y `eventos_acceso_clinico` registrado en la misma transacción antes de devolver los datos. Evitar `SECURITY DEFINER` amplio: propietario no superuser dedicado, `search_path` fijo, argumentos validados, grants solo a `authenticated`, sin SQL dinámico y función pequeña revisada. Las consultas de paciente/portal usan rutas separadas.

Para descargas, registrar autorización y emisión de URL corta/identificador de descarga; correlacionar con logs del Storage para resultado de transferencia y no registrar la URL firmada/token. La auditoría debe distinguir consulta, lista de resultados, detalle, exportación y descarga. Los accesos de servicio y consultas administrativas también se auditan. Las pruebas confirman que lecturas rechazadas no devuelven datos y generan evento de denegación según la política de auditoría.

Policies: no confiar en `user_metadata`; no hacer `UPDATE` general de columnas de estado/autoría; revocaciones se reflejan en vigencias. Probar RLS con rol de base real (`authenticated`), JWT de cada perfil, sede cruzada, rol revocado, relación vencida, paciente vinculado/representante y caso break-glass. Agregar pruebas de `EXPLAIN`/índices para helper functions; evitar políticas lentas que provoquen bypass tentador.

## 17. Historia clínica longitudinal y documentos

La historia clínica agrega eventos de múltiples atenciones en orden temporal y conserva procedencia: antecedentes y alergias vigentes + diagnósticos longitudinales + episodios (`atenciones`) + evoluciones, indicaciones, tratamientos y estudios vinculados + derivaciones/seguimiento + documentos y consentimientos. Cada dato clínico lleva autor, fecha de registro, fecha efectiva cuando difiere, sede, estado, fuente y firma/cierre si aplica. Los catálogos clínicos y terminologías requieren versión y responsable de mantenimiento.

Los estados mínimos son `borrador`, `cerrado/firmado`, `anulado_con_motivo` y `adenda`. Un borrador solo lo edita el autor o reemplazante expresamente permitido antes del cierre, con versiones/auditoría. Cerrar produce una representación inalterable con marca temporal, autor y mecanismo de firma acordado; si se corrige, una adenda referencia el registro y expresa la corrección sin sobrescribirlo. No se debe llamar “firma digital” a un login/checkbox: el valor jurídico y mecanismo criptográfico de firma requiere decisión y validación específica. El registro de estudios rechazados/abandonados también necesita estado y motivo si el proceso lo requiere.

Documentos: MIME admitidos para esta fase `application/pdf`, `image/jpeg` (extensiones `.jpg` y `.jpeg`) e `image/png`; validar firma binaria/contenido, extensión, tamaño, dimensiones/resolución y malware. Metadatos incluyen paciente, atención opcional, título/categoría, fecha del documento, emisor/origen, nombre original saneado, MIME detectado, bytes, SHA-256, clave/versión del objeto, uploader, estado, retención y vínculo clínico. Mantener bucket privado; no poner información personal en rutas ni URL pública. Registrar preview, lectura, descarga, exportación y resultado de autorización.

Backups coherentes coordinan snapshots PostgreSQL con versión de objetos y manifiesto de hashes. Restauración de ensayo verifica referencias, cantidad/hash y acceso privado antes de habilitar usuarios. Para DICOM futuro, agregar entidad de estudio/serie/instancia con identificadores interoperables y proveedor PACS/VNA separado; no guardar series voluminosas como adjuntos ordinarios ni construir visor ahora. La documentación de esta etapa admite PDF/JPG/JPEG/PNG y deja DICOM/PACS como integración futura.

## 18. Geografía e inspección del repositorio de localidades

Se consultó `rafaellopezotero-2025/localidades_entre_rios` en su rama `main`: el repositorio reporta tamaño pequeño (4 KB) y se pudo recuperar `README.md`, que solo contiene `# localidades_entre_rios`. La búsqueda del conector GitHub no indexó resultados de código. Las herramientas disponibles en esta sesión permiten recuperar archivos conocidos, pero no enumerar el árbol del repositorio; no fue posible verificar lista completa de archivos, formatos, campos, fuentes ni licencia. No se atribuye al repositorio ningún CSV/JSON ni licencia no observados. Antes de reutilizarlo, revisar el árbol y cada archivo, encabezados/codificación, procedencia/fecha y `LICENSE`/avisos. Hasta esa verificación, tratarlo como fuente no validada y no cargarlo en SIGTA.

Mecanismo reproducible recomendado: elegir fuente oficial aprobada (por ejemplo, catálogo geográfico nacional publicado por datos.gob.ar/IGN/INDEC, con contrato de uso y actualización verificados), registrar URL exacta, fecha de descarga, licencia, versión, hash y esquema; importar a staging con identificadores externos y filas crudas; validar provincia-departamento-localidad, duplicados, huérfanos, nombres/códigos y diferencias con versión anterior; revisión de cambios; aplicar upsert por identificador estable, no por nombre; conservar alias/cambios de nombre y fecha de vigencia; publicar el catálogo en una migración/dataset versionado reproducible. Provincia debe ser entidad raíz y permitir carga progresiva de provincias adicionales; Entre Ríos es primer subconjunto, no jerarquía hardcodeada. No derivar permisos ni nacionalidad de localidad.

## 19. Supabase self-hosted, entornos y operación

No se inspeccionó servidor y no se infieren CPU/RAM/discos/IP/puertos disponibles. La topología es condicional a relevamiento y versiones compatibles. Desarrollo local, pruebas y producción deben aislarse:

| Entorno | Propósito | Datos/secretos | Acceso |
|---|---|---|---|
| Desarrollo | trabajo de equipo | sintéticos; secretos locales efímeros | localhost/red desarrolladores |
| Pruebas/CI | migraciones, RLS, concurrencia, regresión | fixtures sintéticos reconstruibles; secretos CI acotados | runners aislados, sin producción |
| Staging | ensayo de actualización/backup y aceptación | sintéticos o anonimizados con autorización y controles | acceso limitado |
| Producción | operación sanitaria | datos reales; secretos únicos | usuarios autorizados y operadores nominales |

Servicios lógicos: proxy inverso TLS/SPA; gateway Kong; Auth; PostgREST; Storage; PostgreSQL; Studio solo acceso administrativo restringido; Realtime, imgproxy, Meta y otros solo si se justifican. Respetar el Compose oficial compatible para la versión elegida en lugar de inventar topología/puertos. Perímetro público previsto: HTTPS 443 y, solo si se decide, 80 para redirección/desafío ACME. Todos los puertos de DB, Auth, REST, Storage, Kong upstream, Studio, métricas y administración permanecen en redes internas/no publicados; los números concretos se documentan luego de elegir versión/proxy/host y verificar colisiones. SSH se limita a red/VPN/allowlist operativa, no se asume puerto ni disponibilidad.

Redes: `edge` para proxy y entrada; `backend` interna para gateway/servicios; `data` interna para DB/Storage según necesidades. Solo proxy publica puertos. Volúmenes separados para DB, objetos y configuración persistente; cifrado de disco/volumen y monitoreo de espacio. Secretos fuera del control de versiones; rotación y ownership definidos. TLS externo con renovación automatizada y prueba de expiración; TLS interno según modelo de amenaza y stack. Métricas/logs centralizados sin DNI, nombres, diagnósticos, tokens ni contenido; retención de logs y separación de eventos clínicos. Alertar por backups fallidos, disco, error de Auth, tasa de 4xx/5xx, actividad administrativa y expiración TLS.

Backups: base consistente (dump lógico más WAL/PITR si se selecciona), objetos, configuración no secreta y procedimiento de restauración; cifrado y copia fuera del host/cuenta/riesgo físico; claves de cifrado respaldadas por separado con acceso doble controlado. Definir RPO/RTO, retención y borrado seguro con dirección. Ensayos periódicos de restauración en entorno aislado, confirmación de integridad referencial/hash y ensayo documentado de recuperación completa. Los contenedores/volúmenes no son backup. Producción requiere staging y rollback por versión; upgrade no se hace con `latest` ni sin backup restaurable.

## 20. Requisitos legales y operativos: estado de verificación

Esta sección identifica normas nacionales encontradas en fuentes oficiales; no es dictamen legal y su aplicabilidad concreta depende del tipo de institución, jurisdicción, tratamiento y normas complementarias vigentes. El enlace debe volver a verificarse al aprobar diseño y antes de puesta en producción.

| Fuente oficial revisada | Contenido que impacta arquitectura | Estado |
|---|---|---|
| [Ley 25.326, Protección de Datos Personales](https://www.argentina.gob.ar/normativa/nacional/ley-25326-64790/texto) | Información de salud es dato sensible; deberes de tratamiento, finalidad, seguridad y derechos del titular. | Norma nacional localizada; interpretación y obligaciones concretas requieren asesoría. |
| [Ley 26.529 actualizada, Derechos del Paciente, Historia Clínica y Consentimiento Informado](https://www.argentina.gob.ar/normativa/nacional/ley-26529-160432/actualizacion) | Intimidad/confidencialidad, contenido e integridad de historia, titularidad del paciente, acceso/copia y custodia. Texto actualizado indica plazo mínimo de custodia de diez años desde la última actuación. | Requisito de diseño a considerar; precisar alcance, excepciones y procedimiento con asesoría. |
| [Decreto 1089/2012](https://www.argentina.gob.ar/normativa/nacional/decreto-1089-2012-199296/texto) | Reglamenta Ley 26.529, incluidos acceso por representante y requisitos operativos. | Revisar junto a norma y normativa complementaria. |
| [Ley 27.706](https://www.argentina.gob.ar/normativa/nacional/ley-27706-380710/texto) y [Decreto 393/2023](https://www.argentina.gob.ar/normativa/nacional/decreto-393-2023-387475/texto) | Programa federal de informatización e interoperabilidad de HCE; confidencialidad, trazabilidad, seguridad, acceso restringido, conservación y marco de interoperabilidad/firma. | Diseñar evitando bloqueos a interoperabilidad; confirmar estándares, registro y etapas vigentes con autoridad competente. |
| [Ley Entre Ríos 10.672 (Boletín Oficial)](https://www.entrerios.gov.ar/boletin/calendario/Boletin/2019/Mayo/10669-81.pdf) | Norma provincial localizada sobre exhibición de derechos/copia de historia clínica en 48 horas para establecimientos/profesionales habilitados en la provincia. | Confirmar texto consolidado, vigencia y procedimientos locales aplicables. |

Requisitos de diseño derivados a validar: responsable institucional de custodia; procedimientos para acceso/copia autenticada dentro de plazo aplicable; registro cronológico, íntegro, recuperable y trazable; control de cambios y adendas; consentimiento informado integrado cuando corresponda; derechos del paciente y representación; protección de datos sensibles; minimización y finalidad; separación de acceso clínico/administrativo; conservación y disposición segura; interoperabilidad federal/terminologías; autenticación de profesionales; respuesta a incidentes y notificaciones si correspondieran. Los detalles de firma digital/electrónica, registro/interoperabilidad con sistema federal, alojamiento/transferencias, inscripción de bases, consentimiento y tratamiento de menores requieren confirmación profesional/jurídica, no se infieren del stack.

Operación debe asignar responsables: dirección médica aprueba contenido/estados; seguridad/privacidad revisa accesos e incidentes; custodio procesa solicitudes de pacientes; TI administra infraestructura sin usar datos clínicos ordinariamente; auditor revisa trazabilidad. Documentar canal para acceso/corrección, contingencia, incidente, exportación, retención, destrucción autorizada y notificación. El plazo legal citado no debe codificarse como una política de borrado sin análisis de legislación provincial, estado del paciente, tipo de registro y última actuación.

## 21. Decisiones que requieren aprobación antes de implementar

Las decisiones se clasifican por autoridad; ninguna propuesta técnica asigna decisiones institucionales que aún no fueron tomadas.

### A. Aprobación institucional

- Alcance institucional, multi-sede, volumen y procesos ambulatorios incluidos.
- Roles operativos finales, alcance de portal en MVP, políticas de acceso, continuidad, reemplazos y break-glass.
- Capacidad grupal, duración, reglas de agenda, qué estados consumen cupo, liberación por cancelación/ausencia, máximo y autorización de sobreturnos.
- Aceptación de la política MVP de una sesión por consultorio; reglas de autorización, reemplazo/cancelación de sesiones y canal/plazo de notificación a pacientes.
- Datos obligatorios del paciente, uso de coberturas, contactos/tutores, catálogo de tipos de consulta y flujos de recepción.
- Contenido y cierre de historia clínica, indicaciones, diagnósticos, derivaciones, firma requerida y proceso de corrección.
- Límites de archivos, canales/notificaciones y qué contenido puede comunicarse.
- Infraestructura y operación: ubicación/proveedor, disponibilidad, RPO/RTO, presupuesto, responsables y calendario de mantenimiento.

### B. Resolución arquitectónica del equipo

- Diseño normalizado `agendas` → `agenda_bloques`/`agenda_excepciones` → `agenda_sesiones` → `turnos`.
- Contrato y tecnología de la API de dominio SIGTA requerida para RPC clínicas, cambios de sesión y registro secundario de errores de auditoría.
- Estrategia PostgreSQL de constraints, locks, advisory locks coordinados, RPC de dominio e idempotencia conforme a las reglas aprobadas.
- Separación de esquemas/tablas administrativas y clínicas, RLS, vistas y grants mínimos; pipeline de pruebas sintéticas.
- Algoritmo formal del semáforo una vez fijadas las reglas de capacidad.
- Estructura de Compose, red, secretos, backups, monitoreo y proceso de actualización, condicionados al relevamiento del host y versiones.
- Procedimiento reproducible de carga geográfica después de elegir fuente/licencia aprobada.

### C. Validación jurídica, médica o de seguridad

- Normativa aplicable a institución/jurisdicción, privacidad, custodia, acceso/copia, conservación/expurgo, consentimiento y representación de menores.
- Validez de cierre y mecanismos de firma; obligaciones de historia clínica digital, interoperabilidad, registros/profesionales y estándares vigentes.
- Alcance clínico de antecedentes, alergias, diagnósticos, tratamientos, estados de atención y terminología.
- Evaluación de amenazas, break-glass, logging de acceso denegado, exposición de datos, retención de auditoría y respuesta a incidentes.
- Aprobación de ubicación y protección de backups/datos, requisitos de seguridad del proveedor y pruebas de recuperación.

**Estado de autorización:** esta arquitectura se prepara para aprobación como versión 1.0. No autoriza iniciar implementación, crear migraciones, instalar servicios, tocar servidores, bases de datos, GitHub ni producción. Se requiere autorización expresa e independiente para implementar.

## 22. Integridad, concurrencia y capacidad

### 22.1 Flujo de agenda y claves definitivos

```mermaid
flowchart LR
  A[agendas: regla general] --> B[agenda_bloques: pauta semanal]
  A --> X[agenda_excepciones: cambios puntuales]
  B --> S[agenda_sesiones: franja concreta y recursos]
  X --> S
  S --> T[turnos: reservas]
  T --> H[turno_estado_historial]
  T --> R[recepciones]
  T --> E[atenciones]
```

`agenda_sesiones` es autoridad temporal y de recursos; `turnos` reserva una sesión y conserva snapshots de horario, sede, profesional y tipo. Los snapshots mantienen evidencia aunque agenda/catálogos cambien; escritura solo por función y sin actualización posterior. Se recomienda que agenda/sesión/turno tengan FK, y que la función valide que `agenda_id` de la sesión corresponde a la regla base, el bloque recurrente (si aplica) y la excepción aprobada. Reprogramación siempre deja el turno anterior en estado terminal y crea uno nuevo enlazado por `reprograma_de`/`reprograma_a`; no mover el mismo turno entre sesiones.

### 22.2 Matriz de concurrencia

| Invariante / carrera | Defensa primaria | Defensa adicional / límite |
|---|---|---|
| Dos sesiones solapadas del mismo profesional | Exclusion constraint GiST de rango semiabierto + `profesional_id` en `agenda_sesiones` activas | Todas las escrituras por función de sesión; bloqueos ordenados. |
| Dos sesiones en el mismo consultorio | MVP: exclusion constraint GiST por `consultorio_id` sobre sesiones activas; máximo una sesión simultánea por consultorio. No aplica si consultorio es NULL porque la actividad no lo asigna. | Sesión grupal sigue siendo una sesión con varios turnos. Capacidad compartida entre sesiones concurrentes queda fuera del MVP; se modelaría después como recurso/cupo explícito. |
| Sesión vs. bloqueo profesional | Función de mutación adquiere lock transaccional del recurso `profesional:<id>`, consulta intervalos de ambas tablas y rechaza intersección | Constraint en sesiones no cubre la tabla de bloqueos; no afirmar que lo hace. Writes directos revocados. |
| Sesión vs. bloqueo consultorio | Igual mecanismo con lock de `consultorio:<id>` y validación cruzada | No lo garantiza una exclusion constraint situada solo en `agenda_sesiones`. |
| Crear sesión y bloqueo simultáneamente | Ambas rutas toman el mismo advisory transaction lock por recurso antes de leer/escribir; mutación y validación ocurren en una transacción | Generación de sesiones desde bloque/excepción también toma lock de agenda y recursos. Si toca varios, adquirir todas las claves en orden lexicográfico estable para reducir deadlocks. |
| Dos reservas simultáneas compiten por cupo | Bloqueo `FOR UPDATE` de la fila `agenda_sesiones`; contar estados ocupantes e insertar en la misma transacción | No permitir DML directo; capacidad no se expresa con CHECK por fila. |
| Mismo paciente reserva dos sesiones solapadas | Bloquear fila `pacientes` con `FOR UPDATE`, verificar rangos ocupantes y tomar decisión de dominio | Si la política prohíbe universalmente solapamiento, exclusion constraint adicional en snapshots de `turnos` ocupantes. Permitir excepciones clínicas solo por función autorizada explícita. |
| Idempotencia ante reintento | UNIQUE(actor/operación/idempotency_key); comparar hash del payload | Misma petición devuelve resultado; clave reutilizada con payload distinto devuelve conflicto. |
| Dos reprogramaciones simultáneas | Lock de turno origen + sesiones origen/destino por ID ordenado; control `version` | Restricción de estados evita mover/eliminar dos veces; registrar historial y auditoría. |
| Carrera contra permiso de sobreturno | Lock `FOR UPDATE` del permiso y sesión; verificar vigencia, alcance, límite y usos | UNIQUE idempotency más `usos_sobreturno` append-only. |
| Vencimiento de pendiente contra dos reservas concurrentes | En cada reserva: bloquear la sesión, materializar pendientes expirados, contar ocupación vigente y reservar en la misma transacción | El proceso de limpieza comparte el bloqueo y el orden; aunque no se ejecute, el predicado temporal excluye el cupo vencido. |
| Cambiar/cancelar sesión con turnos | RPC de gestión toma el bloqueo de sesión y recursos; procesa en bloque turnos afectados, historial y sesión sustituta/cancelación | No editar rango/recursos/capacidad sobre el mismo registro ni enviar notificación antes del commit; usar cola de salida y reintentos de entrega. |

Los advisory locks son coordinación de todas las rutas de escritura, no una restricción declarativa universal. Constraints protegen conflictos dentro de su propia relación; para reglas entre sesiones y bloqueos de tablas distintas se requiere serialización común y revocar escrituras que la omitan. Un operador con privilegio superuser puede siempre saltar controles: se gestiona por separación, acceso nominal, logging y procedimientos, no se presenta como garantía RLS.
**Protocolo común obligatorio de integridad (diseño):** toda escritura que pueda cambiar disponibilidad, capacidad o exclusividad de turnos debe pasar por el mismo protocolo transaccional de dominio: generación de sesiones, reserva, confirmación, cancelación, reprogramación, alta/cambio de bloqueos de agendas o consultorios, uso de sobreturnos y expiración/materialización. Cada operación debe adquirir los mismos locks por recurso en orden determinista, volver a validar bajo lock, aplicar constraints/RPC/transacción y persistir estados, historial y auditoría de forma coherente. No se habilitarán rutas alternativas de escritura directa que puedan eludir estas garantías. Estos mecanismos están propuestos, no implementados; su integridad deberá validarse mediante pruebas de concurrencia y rutas negativas antes de habilitar uso real.

### 22.3 Vencimiento y materialización de reservas pendientes

`reserva_expira_en` es un `timestamptz` absoluto generado por la base después de bloquear la sesión al aceptar una reserva pendiente: `clock_timestamp()` + TTL institucional. No usar el reloj del cliente ni `now()`/`transaction_timestamp()` en una transacción que pudo esperar por un lock. El cliente no envía ni extiende el plazo. La liberación lógica es inmediata al cumplirse `reserva_expira_en <= clock_timestamp()`: los cálculos de capacidad y semáforo cuentan un pendiente solo mientras su vencimiento sea futuro. No se espera al cron/job para volver a ofrecer el cupo.

Al intentar una reserva, la RPC primero bloquea `agenda_sesiones FOR UPDATE`; dentro de ese lock toma los pendientes vencidos de la misma sesión, actualiza estado a `expirado`, agrega `turno_estado_historial` y evento de auditoría, y luego calcula los ocupados vigentes. Esa transición y la reserva compiten en la misma serialización. Si dos clientes intentan el último cupo, el primero que obtiene el lock materializa expiraciones y reserva; el segundo espera, ve el commit previo y devuelve resultado idempotente/conflicto. Nunca se calcula disponibilidad contra una lectura previa sin lock.

Un proceso periódico puede materializar vencimientos de sesiones inactivas para completar historial/indicadores, pero no libera capacidad ni sostiene la garantía. Debe tomar el lock de sesión primero, igual que la RPC, procesar por sesión, usar lotes `SKIP LOCKED` si corresponde y reintentar fallos. Las pantallas usan una función de disponibilidad que aplica el mismo predicate temporal aunque el estado todavía figure `pendiente`. La transición a `expirado` es terminal y queda auditada; una solicitud nueva requiere una clave idempotente nueva.

### 22.4 Política de consultorio y cambios de sesión reservada

**Política inicial recomendada para el MVP:** a lo sumo una sesión activa por consultorio para cualquier intervalo. Una sesión grupal puede alojar varios turnos hasta su capacidad; eso no constituye sesiones simultáneas. `consultorio_id` puede ser nulo únicamente para teleconsulta/actividad que no asigna espacio físico. La capacidad de personas del consultorio no habilita sesiones paralelas. Si luego se necesita uso simultáneo por distintas prestaciones, aprobarlo como ampliación con recurso compartido explícito, capacidad, conflictos y nuevas pruebas; no inferirlo del campo de consultorio.

Una sesión con turnos no se edita en lugar. Para cambiar horario, profesional, consultorio, tipo o capacidad, el actor con permiso de gestión de agenda en la sede solicita el cambio con motivo y obtiene el aprobador requerido por política institucional. La API SIGTA bloquea sesión, recursos y turnos afectados en orden determinista y valida la sustitución. Para reprogramar, la política inicial es todo o nada: debe existir destino válido para cada turno activo; si falta uno, se rechaza la transacción completa. En la transacción se cierran primero la sesión anterior y sus turnos (`reprogramado` enlazado a un nuevo turno); luego se crea la sesión sustituta y todas las reservas nuevas, historiales, auditorías y mensajes mínimos en la cola de salida transaccional (outbox) de `notificaciones`. Si la decisión es cancelar sin reemplazo, se cancelan todos los turnos activos con motivo explícito y se cancela la sesión en esa misma transacción. No se sobrescriben los datos históricos de la sesión ni se modifica silenciosamente un horario comunicado. La política de excepción/cancelación parcial requiere aprobación institucional expresa; no es el comportamiento por defecto.

Si reemplazo/cupo no está disponible, el proceso debe rechazar la operación en bloque o aplicar una decisión de cancelación aprobada; nunca descartar turnos implícitamente. La entrega externa de notificaciones ocurre tras el commit, con estado, reintentos y alerta operativa si falla; el mensaje no contiene información clínica. Política de canal, plazo, texto, consentimiento/contactabilidad, aprobación y eventual oferta de alternativas son decisiones institucionales. Cancelar una sesión sin reemplazo sigue el mismo flujo, conserva los turnos y registra motivo/autorizador/fecha.

### 22.5 Política de sobreturnos

Recomendar por defecto (sujeto a aprobación institucional): cada sesión tiene `capacidad_ordinaria` y `max_sobreturnos` finito; la capacidad absoluta es su suma. Una reserva usa cupo ordinario mientras quede capacidad. Superada esta, la RPC exige un permiso activo que cubra sede, profesional, sesión/fecha, tipo de consulta y actor o rol, motivo no vacío y aprobador identificable. Rechaza si se alcanza cualquiera de los dos límites: máximo adicional de sesión o máximo de usos del permiso. No se considera suficiente el rol de administrador.

Cada utilización crea `usos_sobreturno` ligada al turno y al permiso con actor, aprobador, momento y motivo; esa fila es inmutable. Lock de sesión + lock del permiso serializa consumo. La cancelación libera ocupación de sesión, pero no devuelve automáticamente el uso de autorización: evita reutilización cíclica del mismo permiso. Solo un responsable distinto puede marcar el uso como revocado por error administrativo, con razón y evento auditado; no borra el hecho histórico. Reprogramar a otra sesión libera el asiento anterior según regla de cancelación y consume nueva autorización si la sesión destino ya alcanzó capacidad ordinaria. El límite de sesión no puede superarse aun si el permiso tiene cuota mayor.

### 22.6 Matriz de capacidad y semáforo

| Regla/medida | Definición propuesta |
|---|---|
| Capacidad total ordinaria | `C = capacidad_ordinaria` de una sesión concreta; no se hereda de la regla semanal. |
| Ocupados | Conteo de turnos activos en estados que reservan/ocupan, clasificados por `tipo_cupo` ordinario/sobreturno; `pendiente` ocupa solo si `reserva_expira_en > clock_timestamp()` en la base. |
| Libres ordinarios | `L = max(0, C - ocupados_ordinarios)`; se muestra sin prometer reserva. |
| Tope excepcional | `S = max_sobreturnos`; ocupación excepcional adicional no puede exceder `S` ni cuota del permiso. |
| Libre total autorizable | `LT = max(0, C + S - ocupados_totales)`; disponibilidad excepcional requiere permiso, por lo que no se ofrece como cupo general al público. |
| Ocupación | `P = 100 * ocupados_totales / (C + S)` para el indicador total; mostrar también `ocupados_ordinarios/C` y usos excepcionales. Si capacidad efectiva es cero, mostrar “no disponible”, no dividir. |
| Verde | Sesión abierta, sin bloqueo y con libres ordinarios, con P menor al umbral amarillo configurado. |
| Amarillo | Sesión abierta, sin bloqueo y con libres ordinarios, con P igual o superior al umbral amarillo; el umbral queda en configuración institucional. |
| Rojo/Completa | Sin cupo ordinario o sesión cerrada/bloqueada; si solo queda capacidad excepcional, indicar “requiere autorización” y no color verde. |
| Cancelación | Solo se admite antes del inicio de la sesión y dentro de la ventana aprobada; entonces libera el cupo y el semáforo se recalcula. Tras iniciar la sesión no se permite cancelar para volver a vender ese cupo; la corrección operativa se registra por flujo distinto. No borra historial ni devuelve uso de permiso automáticamente. |
| Ausencia | Ocupa capacidad consumida de la sesión realizada; no abre cupo retroactivo. Antes de la hora de corte se debe cancelar/liberar mediante transición autorizada, no marcar ausente. |
| Reprogramación | Turno origen libera/queda terminal según transición y el nuevo se cuenta en la sesión destino en una sola operación lógica transaccional. |

El semáforo se calcula por sesión para reservar. Resúmenes por profesional, día o tipo de consulta agregan capacidad/ocupación de sesiones compatibles, nunca mezclan sedes sin indicar alcance. Mostrar `libres / capacidad`, ocupados y si aplica cupos excepcionales además del color; soportar texto/icono accesible. La pantalla puede usar caché/lectura agregada con marca `actualizado_en`, pero la RPC de reserva vuelve a comprobar todo bajo lock. El semáforo es observación y no un mecanismo de exclusión ni garantía de que el último cupo continúe libre.

### 22.7 Matriz de estados de turnos

| Estado | Consume capacidad | Transiciones válidas | Quién puede ejecutarlas / auditoría |
|---|---:|---|---|
| `pendiente` | Sí hasta `reserva_expira_en`; al vencer deja de contar aun antes del job de materialización | `confirmado`, `cancelado`, `reprogramado`, `expirado` | Sistema crea; paciente futuro/recepción confirma o cancela dentro de política; vencimiento registra evento del sistema. |
| `confirmado` | Sí | `en_recepcion`, `cancelado`, `ausente`, `reprogramado` | Recepción registra llegada; paciente/recepción cancela según ventana; sistema puede marcar ausencia tras corte y revisión. |
| `en_recepcion` | Sí | `en_espera`, `ausente` (con motivo) | Recepción de sede; actor, hora y motivo. Después del inicio no hay cancelación que libere cupo. |
| `en_espera` | Sí | `en_atencion`, `ausente` | Recepción inicia sala; profesional/recepción según política llama o cierra ausencia. |
| `en_atencion` | Sí hasta cierre | `atendido` | Profesional asignado/reemplazo cierra; enlaza atención y autor. |
| `atendido` | Histórico, ya no afecta disponibilidad de sesiones futuras | Ninguna; corrección por adenda clínica | Profesional autoriza cierre; evento de cierre y vínculo a atención. |
| `cancelado` | No | Ninguna | Solicitante permitido/recepción/profesional según ventana; motivo, actor y timestamp. |
| `expirado` | No | Ninguna | Sistema, a partir de expiración; transición/hora se auditan. |
| `ausente` | Sí como cupo consumido de sesión pasada; no reabre capacidad | Ninguna; corrección administrativa solo por flujo auditado | Sistema o recepción autorizado tras hora límite; evidencia de marca. |
| `reprogramado` | No en la sesión anterior; nuevo turno consume sesión destino | Ninguna | Función de reprogramación crea enlace origen-destino e historial en ambos. |

La reserva ordinaria entra `confirmado` o `pendiente` según si existe una etapa real de confirmación; esa decisión no se da por tomada. El cliente no actualiza el campo `estado`. RPC específicas implementan cada transición, verifican transición permitida/rol/sede/versión, escriben `turno_estado_historial`, actualizan recepción/atención relacionadas y registran auditoría en la misma transacción. Vencimiento de pendiente, regla de ausente y ventana de cancelación requieren parámetros institucionales aprobados.

## 23. Separación administrativa, columnas y auditoría de denegaciones

La tabla `pacientes` contiene identidad/contacto administrativo y no incorpora evolución, diagnóstico, alergia ni texto clínico. Datos clínicos viven en esquema privado no expuesto directamente. El esquema expuesto por PostgREST debe ofrecer vistas/RPC de propósito limitado. Recepción consulta una vista administrativa con columnas explícitamente permitidas (identificador interno, nombre, documento según necesidad, contacto mínimo y localidad), filtrada por sede y RLS; jamás tiene grants a las tablas clínicas. No se usa `SELECT *`.

Opciones y elección propuesta:

- **Esquema privado + API de dominio/vistas invoker:** frontera principal. `clinical` y tablas internas no se incluyen en `db-schemas` expuestos; exponer `api` con funciones/views de columnas seleccionadas. Las vistas usan semántica invoker disponible en la versión elegida; revisar propietario y RLS para impedir bypass.
- **Grants por columna:** defensa adicional para campos puntuales cuando se mantenga tabla expuesta; son más frágiles ante columnas nuevas y no reemplazan RLS. Requerir CI que falle si aparece nueva columna sensible sin política.
- **RPC de lectura clínica:** ruta obligatoria para registrar evento de acceso antes de devolver datos; el cliente no consulta directamente las tablas clínicas. Funciones fijan `search_path`, autorización, selección de columnas y límites de resultado.

Recepción puede listar cola con ID opaco, nombre mínimo, hora y estado; no obtiene motivo clínico, diagnóstico, nota de evolución ni tipo de estudio. Si `tipo_consulta` puede revelar salud, ocultarlo o reducirlo a una etiqueta operativa; aprobarlo con responsable médico. El auditor obtiene datos de expediente solo por mandato explícito, lectura sin escritura y bitácora.

La auditoría separa `lista`, `detalle`, `consulta_clínica`, `vista_previa`, `descarga`, `exportación`, `denegado` y cambios. Registra actor, paciente/recurso, sede, propósito, `request_id`, fecha, resultado y origen de sistema, sin copiar datos clínicos al log. El `request_id` lo genera la API de dominio SIGTA al recibir cada petición, se propaga como parámetro a RPC y se reutiliza en su registro de auditoría; el cliente no puede fijarlo ni escribir auditoría.

Una denegación de dominio esperada (por ejemplo, relación asistencial insuficiente o sesión sin cupo) se devuelve como resultado tipado, no como excepción: la RPC inserta el evento `denegado` y confirma la transacción; la API SIGTA lo convierte en una respuesta de acceso rechazado. Para excepciones SQL que revierten la transacción, la API SIGTA es el componente responsable: recibe el resultado/error de su llamada, clasifica un rechazo de autorización como `denegado` o un fallo inesperado como `error_técnico`, y escribe en una segunda transacción usando una operación/credencial server-side de auditoría con permisos solo de inserción. Registra código/clase sanitizada, request_id, actor autenticado si se conoce y recurso opaco si está disponible; no almacena texto SQL, payload clínico, tokens ni parámetros sensibles. El diseño no atribuye captura ni escritura de estos eventos a Kong o PostgREST. El contrato de error y su persistencia se deberán implementar y probar; hasta entonces la cobertura de errores técnicos es un riesgo pendiente. No exponer existencia de paciente al usuario no autorizado.

Las descargas registran autorización/emisión de URL temporal y se correlacionan con logs de Storage para conocer transferencia efectiva; no afirmar que el evento de emisión prueba que el archivo se descargó. Vista previa y exportación se distinguen, con exportaciones como operación específica y justificación si contiene varios registros. RLS continúa como barrera para cualquier ruta; grants de lectura directa para personal administrativo sobre tablas clínicas son cero.

## 24. Matriz consolidada de permisos de acceso clínico

| Rol | Identificación / agenda | Historia clínica | Documentos | Exportación / auditoría |
|---|---|---|---|---|
| Recepción | Columnas administrativas mínimas, turnos/cola solo sede asignada; no consulta ni cambia recurso clínico | Sin acceso | Sin acceso | Sin exportación; eventos administrativos propios acotados |
| Profesional | Pacientes con atención/relación vigente, sede y propósito; edición solo de datos administrativos propios permitidos | Lectura relacionada; crea borrador; cierra; corrección por adenda | Carga/lee por relación asistencial vigente | Exportación de paciente puntual solo si autorizada y auditada |
| Administrador institucional | Gestión de roles, catálogos, agendas y datos administrativos necesarios | Ningún acceso automático; acceso break-glass solo si elegible | Ningún acceso ordinario | Auditoría administrativa; no contenido clínico |
| Auditor clínico | Solo identificación necesaria para el alcance del caso | Solo lectura por mandato, tiempo y alcance; sin modificar | Solo lectura auditada | Puede consultar eventos del caso y exportar informe de auditoría permitido |
| Paciente/representante futuro | Datos propios y turnos/solicitudes permitidos tras vinculación verificada | Consulta/copia según política legal aprobada, no edita notas | Consulta/copia liberada conforme derechos | Historial de accesos propios según procedimiento aprobado |
| Infraestructura | Sin acceso aplicativo ordinario | Sin acceso funcional; acceso técnico de emergencia controlado y auditado | Mantenimiento de almacenamiento con datos cifrados y acceso excepcional | Logs técnicos, no cuerpo clínico; toda emergencia revisada |

Los permisos dependen de usuario nominal, estado vigente, sede, rol, vínculo asistencial y operación. La administración institucional no hereda permisos clínicos. Revocación de cuenta/rol/sede/relación afecta consultas siguientes al leer estado actual de DB; cerrar sesión/revocar refresh token complementa, pero no sustituye la revocación en RLS.

## 25. Categorías de decisión y registro de cambios

### 25.1 Clasificación

La lista de aprobaciones de la sección 21 queda ordenada así: **institución** decide capacidad y ausencia/cancelación, alcance del portal, roles, datos y flujos, firma, coberturas, notificaciones y objetivos operativos; **arquitectura/equipo** decide estructuras, constraints, funciones, RLS, mecanismo de sesión/cupos y pipeline sujeto a esos requisitos; **validación jurídica/médica/seguridad** confirma retención, acceso de paciente/representantes, firma, interoperabilidad, clasificación de información, manejo de denegaciones e incidentes. La institución puede aprobar una opción diferente, que se documentará como ADR antes de implementación.

### 25.2 Cambios respecto de la segunda revisión

| Tema | Definición incorporada en la propuesta 1.0 |
|---|---|
| Modelo turnos/agendas | Elimina relación obsoleta `agendas → turnos`; `turnos.agenda_sesion_id` es obligatorio y hay snapshots históricos de horario, profesional, sede y tipo. |
| Flujo agenda | Unifica `agendas` como regla, `agenda_bloques` recurrentes, `agenda_excepciones`, `agenda_sesiones` concretas y `turnos` como reservas. |
| Concurrencia | Explicita que exclusions son intra-tabla; conflictos con bloqueos cruzan tablas y exigen advisory locks compartidos, transacción y DML restringido. |
| Paciente concurrente | Añade serialización por paciente y alternativa de exclusion constraint si la política prohíbe todo solapamiento. |
| Sobreturnos | Añade máximo por sesión y permiso, aprobador, motivo, lock concurrente, uso append-only y regla de cancelación/reprogramación. |
| Semáforo | Añade fórmulas de cupo y ocupación, umbral configurable y diferencia entre vista y confirmación transaccional. |
| Ciclo de turno | Define estados/transiciones, capacidad consumida, actores autorizados y auditoría; restringe actualización directa del estado. |
| Datos administrativos/clínicos | Define esquema no expuesto, vistas con columnas explícitas y cero grants clínicos para recepción. |
| Auditoría | Distingue lista, detalle, vista previa, descarga, exportación y denegación; define escritura independiente para excepciones que abortan la transacción. |
| Aprobaciones | Clasifica decisiones institucionales, de arquitectura y de validación jurídica/médica/seguridad; agrega criterios explícitos para aprobar v1.0. |

## 26. Criterios para aprobar la arquitectura SIGTA versión 1.0

La arquitectura puede congelarse como versión 1.0 cuando las personas responsables revisen y acepten:

1. El alcance institucional, roles, sedes, portal/paciente y procesos incluidos en primera etapa.
2. ER y diccionario coherentes: `agendas` → bloques/excepciones → sesiones concretas → turnos FK a sesión, sin FK directa obsoleta a agenda.
3. Reglas de capacidad, cupos de sobreturno, vencimiento/cancelación/ausencia y transiciones de estado aprobadas por operación/médicos.
4. Garantías y límites de concurrencia aceptados: exclusion constraints dentro de sesiones/turnos, locks para reglas cruzadas, RPC única de escritura e idempotencia.
5. Acceso por rol/sede/relación clínica, continuidad, reemplazos, break-glass y revocación aprobados por dirección y seguridad.
6. Separación de columnas/esquemas, auditoría de lecturas/denegaciones y pruebas negativas de RLS aprobadas.
7. Modelo de historia clínica, firma/cierre/adendas, acceso/copia, conservación y representación validados por responsables médico-jurídicos.
8. Gestión de documentos, backup coordinado, límites de archivo y preparación DICOM/PACS aprobados.
9. Fuente/licencia de geografía confirmada; repositorio de localidades no se usa hasta inspeccionar el árbol completo y licenciamiento.
10. Entornos, despliegue Compose y controles operativos fijados después del relevamiento real del host; RPO/RTO aprobados y restore ensayable.
11. Estrategia de pruebas con datos sintéticos y criterios de aceptación de concurrencia, RLS, estados, documentos, auditoría y recuperación.
12. ADRs de decisiones técnicas, riesgos residuales, responsables, plan incremental y proceso de cambio acordados.

La aprobación de arquitectura v1.0 es independiente de autorizar la implementación. No se realizaron cambios en GitHub, infraestructura, servidores ni bases de datos. La implementación requiere aprobación expresa posterior.

## 27. Revisión final y estado de aprobación

| Punto revisado | Resultado | Cambio realizado | Decisión pendiente, si corresponde |
|---|---|---|---|
| Vencimiento de reservas pendientes | Consistente: la liberación lógica no depende del worker | TTL se fija con reloj de la base luego del lock; capacidad/semáforo comparan contra `clock_timestamp()`; RPC materializa `expirado` dentro del lock y worker solo completa sesiones inactivas | Institución aprueba duración del TTL y si se usa estado inicial `pendiente` |
| Dos reservas concurrentes por último cupo | Garantía definida para las rutas autorizadas | `FOR UPDATE` de sesión, materialización, recuento e inserción en una transacción; segundo solicitante ve el commit previo; idempotencia y rechazo tipado | Validar y probar la implementación de la función en la futura fase de desarrollo |
| Auditoría de denegaciones y fallos SQL | Responsabilidad definida sin atribuir funciones no verificadas a Kong/PostgREST | API server-side SIGTA genera/propaga `request_id`; denegaciones de dominio se auditan y confirman en la RPC; errores técnicos con rollback se registran desde API en transacción separada con credencial de auditoría restringida | Seleccionar runtime/credencial y verificar contrato de captura, sanitización, persistencia y correlación mediante pruebas |
| Consultorios | Política MVP explícita propuesta | Una sesión activa por consultorio en cualquier instante; varios pacientes pueden compartir una misma sesión grupal; capacidad compartida entre sesiones queda como ampliación | Aprobación institucional de esta política y de cuándo `consultorio_id` puede quedar vacío |
| Sesión con pacientes asignados | Procedimiento sin edición silenciosa | Reprogramación de todo o nada; cancelación explícita de toda la sesión; cierre, nueva sesión, transiciones, historial, auditoría y cola de salida en una transacción; notificación posterior al commit | Institución define autoridad/aprobador, cancelación parcial excepcional, canales, texto y plazo de notificación |
| ER y diccionario | Coherentes para agendas, sesiones y reservas | `turnos` referencia `agenda_sesion_id` y conserva snapshots; sin relación directa obsoleta con `agendas`; tipo/especialidad/consultorio explícitos | Confirmar tipo de consulta, obligatoriedad de consultorio y atributos clínicos con institución |
| Concurrencia y capacidad | Coherente con límites declarados | Constraints resuelven solapamientos dentro de sesiones; locks coordinados resuelven conflictos sesión-bloqueo entre tablas; cupos ordinarios y sobreturnos separados | Probar constraints/locks y la compatibilidad de extensiones en versiones elegidas |
| Estados y RLS | Coherentes con disponibilidad y actores | `expirado` terminal; pendientes solo ocupan hasta vencimiento; estado cambia por RPC; recepción no lee columnas ni tablas clínicas | Institución aprueba ventanas de cancelación/ausencia/confirmación y permisos finales |
| Historia clínica y documentos | Sin cambios de alcance; mantienen separación clínica/admin y registro de lectura/descarga | Se conserva ruta clínica privada por RPC/API, adendas y almacenamiento privado; fallos de lectura tienen categoría de auditoría diferenciada | Validación médica/jurídica de firma, acceso/copia, conservación y casos de representación |
| Despliegue | Coherente con la API requerida, sin asumir recursos de host | Compose incluye `api-sigta` como servicio lógico privado; solo proxy publica puertos y secretos de auditoría son server-side limitados | Runtime, host, puertos disponibles, capacidad, ubicación y RPO/RTO se deciden tras relevamiento |

### Decisiones técnicas definidas en la propuesta

- Modelo normalizado `agendas` → bloques/excepciones → sesiones → turnos, con snapshots inmutables y cambios por transiciones trazables.
- Reserva serializada por sesión y por paciente, vencimiento lógico con reloj de base y materialización del estado `expirado` sin depender del worker.
- Una sesión simultánea por consultorio como política MVP propuesta; el uso compartido entre sesiones se excluye del MVP.
- Reprogramación de una sesión con turnos: todo o nada; cancelación separada y explícita. API de dominio server-side para estas operaciones y accesos clínicos.
- Errores esperados auditados dentro de la transacción; errores técnicos posteriores a rollback registrados por la API mediante transacción independiente y credencial restringida.
- Las definiciones anteriores son decisiones del diseño. La política de consultorios, reglas operativas y límites de reserva siguen sujetos a aprobación institucional; ninguna de estas funciones está implementada.

### Registro consolidado de decisiones pendientes

Todos los estados permanecen **Pendiente**. Los responsables se expresan como cargos/áreas por designar; no se presumen aprobaciones ni titulares.

| ID | Decisión | Categoría | Responsable de aprobación | Estado | Observaciones |
|---|---|---|---|---|---|
| D-01 | TTL de reservas pendientes | Institucional / operativa | Responsable institucional de agenda (a designar) | Pendiente | El diseño usa `reserva_expira_en`; falta fijar duración y alcance. |
| D-02 | Estado inicial: pendiente o confirmado | Institucional / operativa | Admisión y responsable de agenda (a designar) | Pendiente | Define vencimiento y confirmación del turno. |
| D-03 | Capacidad individual o grupal por tipo de sesión | Institucional / médica | Dirección médica y operaciones (a designar) | Pendiente | Un grupo sigue siendo una sola sesión; cupos por fijar. |
| D-04 | Límite de sobreturnos por sesión y por permiso | Institucional / médica | Dirección médica y responsable de agenda (a designar) | Pendiente | Se proponen topes finitos; valores no definidos. |
| D-05 | Ventanas y responsables de cancelación | Institucional / operativa | Responsable institucional de agenda (a designar) | Pendiente | Determina cuándo se libera el cupo. |
| D-06 | Regla de ausencia, corte horario y correcciones | Institucional / médica-operativa | Dirección médica y recepción (a designar) | Pendiente | El diseño no reabre capacidad de sesiones pasadas. |
| D-07 | Política MVP de consultorios | Institucional / operativa | Institución y operaciones (a designar) | Pendiente | Propuesta: máximo una sesión simultánea por consultorio; excepciones remotas sin consultorio. |
| D-08 | Autoridad y procedimiento para reprogramar/cancelar sesiones | Institucional / operativa | Patrocinador institucional y responsable de agenda (a designar) | Pendiente | Reprogramación todo o nada propuesta; cancelar requiere motivo y auditoría. |
| D-09 | Canales, plazos, textos y fallos de notificación | Institucional / privacidad | Institución, privacidad/seguridad y asesoría jurídica (a designar) | Pendiente | Notificación no debe revelar información clínica; outbox requiere reintentos y alertas. |
| D-10 | Alcance del portal de pacientes en MVP | Institucional | Patrocinador institucional (a designar) | Pendiente | La vinculación de identidad se prevé; habilitación de portal no está decidida. |
| D-11 | Firma, integridad y conservación de historia clínica | Médica / jurídica | Dirección médica y asesoría jurídica (a designar) | Pendiente | Definir mecanismos, plazos y procedimientos aplicables. |
| D-12 | Acceso de pacientes y representantes, incluidos menores | Jurídica / médica / privacidad | Asesoría jurídica, dirección médica y privacidad (a designar) | Pendiente | Verificación de representación y entrega de copia deben validarse. |
| D-13 | Fuente oficial, licencia y mantenimiento de localidades | Institucional / jurídica | Responsable de datos institucional y asesoría jurídica (a designar) | Pendiente | Repositorio actual no se considera fuente validada. |
| D-14 | Infraestructura, ubicación, continuidad, RPO y RTO | Institucional / técnica / seguridad | Patrocinador, TI y seguridad (a designar) | Pendiente | Requiere relevamiento real de host, red, recursos y presupuesto. |
| D-15 | Alcance institucional, multiinstitución, cantidad de sedes y volumen operativo | Institucional / operativa | Patrocinador institucional (a designar) | Pendiente | El diseño permite sedes; el alcance efectivo no está aprobado. |
| D-16 | Roles, MFA/SSO, altas/bajas y recertificación de permisos | Institucional / seguridad | Institución y responsable de seguridad (a designar) | Pendiente | Las cuentas son nominales; proveedor y política de autenticación no definidos. |
| D-17 | Campos obligatorios, identificación, deduplicación, contactos y tutores | Institucional / médica / privacidad | Admisión, dirección médica y privacidad (a designar) | Pendiente | No usar datos reales hasta aprobar la política y pruebas de migración. |
| D-18 | Coberturas: vigencia, validación y posible alcance de autorizaciones/facturación | Institucional / operativa | Administración y patrocinador institucional (a designar) | Pendiente | Facturación no está incluida en el alcance funcional inicial. |
| D-19 | Nivel de estructura clínica, plantillas, terminologías y consentimiento | Médica / jurídica | Dirección médica y asesoría jurídica (a designar) | Pendiente | Complementa la decisión de firma/conservación de D-11. |
| D-20 | Formatos/límites documentales, almacenamiento, copias y estrategia futura DICOM/PACS | Institucional / técnica / médica | Dirección médica, TI y seguridad (a designar) | Pendiente | PDF/JPG/JPEG/PNG en esta etapa; límites y ubicación por definir. |
| D-21 | Protocolo de incidentes, derechos de acceso/corrección y respuesta operativa | Jurídica / seguridad / institucional | Asesoría jurídica, seguridad y custodio institucional (a designar) | Pendiente | Definir responsables, plazos, evidencia y canales. |

### Validaciones médicas, jurídicas y de seguridad pendientes

- Aprobación del modelo clínico, terminologías, estados, cierre, adendas y firma.
- Interpretación aplicable de privacidad, custodia, acceso/copia, conservación, representación y derechos del paciente.
- Revisión de amenazas, break-glass, logging de denegaciones, retención de auditoría, gestión de incidentes y controles de proveedores.
- Validación de canales de notificación y mensajes permitidos para no divulgar datos de salud.

### Aspectos técnicos a implementar y probar

La arquitectura describe mecanismos propuestos, no mecanismos instalados o ejecutándose. Durante desarrollo deberán implementarse y verificarse:

- Constraints de exclusión GiST y disponibilidad/uso de la extensión `btree_gist`.
- Advisory locks compartidos y orden de bloqueo para conflictos entre sesiones, bloqueos y recursos.
- RPC de reserva, reprogramación, vencimiento y transiciones de turno.
- API server-side `api-sigta` y su autenticación/autorización.
- Credencial de auditoría separada, restringida y de solo inserción.
- Captura, clasificación, sanitización, persistencia y correlación de errores mediante `request_id`.
- Outbox, reintentos, alerta de fallos y reconciliación de entrega de notificaciones.
- Pruebas positivas y negativas de RLS, por rol, sede, relación asistencial y almacenamiento.
- Compatibilidad de Compose, PostgreSQL, Supabase, funciones, vistas y extensiones en las versiones fijadas.
- Pruebas concurrentes, de restauración y de actualización sin usar datos reales de pacientes.

Riesgos residuales: la API y credenciales aún no existen ni fueron seleccionadas; constraints/locks/RPC/RLS no se ejecutaron ni probaron; la entrega del outbox requiere monitoreo operativo; el servidor y los puertos disponibles no fueron inspeccionados; y la fuente/licencia geográfica no está confirmada.

**Evaluación:** el documento está listo para presentarse a aprobación como **Arquitectura SIGTA – Versión 1.0 (propuesta)**. No está aprobado ni habilita implementación. No se programó la aplicación, no se crearon migraciones o bases, no se ejecutaron servicios/Docker Compose y no se modificaron servidores ni GitHub.

## 28. Aprobación y control de cambios de Arquitectura SIGTA 1.0

La aprobación de esta arquitectura **no autoriza la implementación**. Toda implementación necesita autorización expresa, separada y posterior. Las decisiones institucionales de la tabla D-01 a D-21 deben asignarse a responsables y contar con aprobación documentada antes de construir los flujos que dependen de ellas. Las validaciones jurídicas, médicas y de seguridad deben quedar registradas con su evidencia y alcance.

Las decisiones técnicas relevantes se documentarán mediante ADR (Architecture Decision Records), con ID, contexto, alternativas, decisión, consecuencias, responsable, estado y fecha. Una modificación posterior a una decisión aprobada deberá referenciar el ADR y registrar motivo, impacto sobre datos/seguridad/operación, revisión de áreas afectadas, aprobación y versión del documento. No se considera aprobado ningún campo de este formulario hasta completarlo y registrar la aceptación institucional.

| Campo de aprobación | Dato |
|---|---|
| Responsable institucional | Pendiente de designación |
| Responsable técnico | Pendiente de designación |
| Responsable médico | Pendiente de designación |
| Responsable de seguridad | Pendiente de designación |
| Responsable de validación jurídica | Pendiente de designación |
| Fecha de aprobación | Pendiente |
| Versión aprobada | Pendiente |
| Observaciones / condiciones | Pendiente |

**Estado de aprobación:** Pendiente. La presentación como versión 1.0 no equivale a aprobación, y la aprobación no sustituye la autorización expresa e independiente para iniciar el desarrollo.
