# SIGTA — Modelo lógico de datos (propuesta Fase 3.2)

**Estado:** propuesta lógica para revisión; no aprobada para migración ni implementación. No contiene DDL.
**Base rectora:** `ARQUITECTURA_SIGTA.md` (en especial §§ 3–5, 14, 17–24 y 27–28), `docs/fase-2/`, `docs/fase-3/` y `docs/fase-3-1/`.
**Convenciones:** UUID para claves internas; instantes `timestamptz`; tiempo civil recurrente `date`/`time` más zona IANA; intervalos temporales semiabiertos `[inicio, fin)`. `PK`, `FK`, `UQ` y `IDX` son anotaciones de diseño, no SQL ejecutable.

## 1. Alcance, supuestos y límites

Este documento traduce conceptos existentes a candidatos lógicos y marca en cada caso lo que no puede cerrarse sin aprobación. No crea una decisión sobre propiedad de pacientes, catálogo de roles, campos identificatorios, clínica, retención o despliegue. Las referencias `F2-D-xx`, `F2-T-xx` y `ARQ-D-xx` conservan el significado de sus registros fuente.

La separación lógica sugerida es por dominios (`core`, `scheduling`, `clinical`, `audit`) y una frontera de API con vistas/funciones seleccionadas. Es una organización candidata, no decisión de nombres de esquemas. Ningún objeto clínico debe exponerse directamente solo porque esté en un esquema accesible por PostgREST. Supabase Auth administra `auth.users`; SIGTA no replica credenciales.

No se incorpora una tabla independiente `historias_clinicas`: la historia longitudinal se obtiene de paciente, atenciones, evoluciones, adendas y documentos autorizados. No se agrega un catálogo dinámico de permisos ni estructuras de facturación, mensajería externa, interoperabilidad o PACS al MVP por anticipado.

## 2. Identidad global frente a registro institucional del paciente (F2-D-15)

Es una decisión bloqueante para ownership, unicidad, deduplicación y RLS. El diseño rector conserva `pacientes` y no fija FK de ownership mientras siga pendiente F2-D-15. Por tanto, las columnas de ámbito se muestran como **alternativas mutuamente excluyentes**, no como columnas simultáneas aprobadas.

| Alternativa | Patrón lógico candidato | Beneficio | Coste/riesgo y condición |
|---|---|---|---|
| Identidad/registro por institución | `pacientes` pertenece a la organización; sedes usan el mismo registro | Continuidad y deduplicación dentro de autoridad institucional única | El acceso clínico sigue requiriendo relación asistencial; definir límites entre organizaciones y la búsqueda. |
| Registro administrativo por establecimiento o sede | `pacientes` tiene ámbito propietario explícito; relación controlada con otros registros si procede | Aislamiento y responsabilidad local claros | Duplicación, conciliación y continuidad intersede más complejas; no fusionar historia automáticamente. |
| Identidad compartida con pertenencias/accesos explícitos | Identidad maestra y vínculos de ámbito/relación como concepto separado | Facilita continuidad sin convertir sedes en propietarios exclusivos | Requiere autoridad de identidad común, reglas de creación/enlace, no enumeración y auditoría granular. Solo materializar una entidad de pertenencia si se aprueba el caso. |

La ubicación del turno, atención o empleo del profesional no otorga acceso al expediente. Aun si se comparte un único `pacientes.id`, la autorización clínica se decide por actor, asignación vigente, relación asistencial específica, paciente/atención, operación, finalidad y vigencia. Una consulta de identidad administrativa no incluye evolución, alergias, documentos ni contactos ajenos al propósito.

**Propuesta neutral para avanzar el modelo:** conservar el identificador interno `pacientes.id` y representar su ámbito de propiedad como decisión sin cerrar; no fijar `organizacion_id`, `establecimiento_id` ni `sede_id` hasta aprobación. El modelo lógico de autorización debe admitir más de una sede sin que la pertenencia administrativa produzca visibilidad clínica. La migración que materialice ownership queda bloqueada por F2-D-15, ARQ-D-15 y ARQ-D-17.

## 3. Relaciones y cardinalidades candidatas

| Relación | Cardinalidad lógica | Integridad/nota |
|---|---|---|
| `organizaciones`–`sedes` | 1:N | `sedes.organizacion_id` requerido si se confirma el nivel organizativo rector. |
| Geografía provincia–departamento–localidad | 1:N en cada nivel | Código/fuente se fija con F2-D-07/ARQ-D-13; no usar geografía como ámbito de autorización. |
| `auth.users`–`perfiles_usuario` | 1:0..1 | `perfiles_usuario.user_id` PK/FK a Auth; altas/bajas pasan por flujo confiable. |
| `perfiles_usuario`–`usuario_rol_sede`–`roles` | M:N temporal | Asignación tiene actor autorizante, ámbito, vigencia y estado; no autoasignación. |
| `pacientes`–contactos/coberturas/identificadores | 1:N | Datos opcionales y sujetos a minimización; ownership/visibilidad depende F2-D-15. |
| `profesionales`–`especialidades` | M:N temporal | Asociación `profesional_especialidad`; habilitación y fuentes F2-D-05/06. |
| Profesional/agenda/sede/especialidad | 1:N agenda; agenda pertenece a cada contexto aprobado | Asociación profesional-sede independiente de agenda queda F2-D-17. |
| `agendas`–bloques/excepciones/sesiones | 1:N | La sesión es unidad materializada; bloque o excepción de origen según caso. |
| `agenda_sesiones`–`turnos` | 1:N acotada por capacidad | Turno siempre FK a sesión, nunca FK sustituta directa a agenda. |
| `pacientes`–`turnos` | 1:N | Reglas de incompatibilidad/duplicado requieren aprobación. |
| `turnos`–historial | 1:N append-only | Toda transición autorizada deja evento. |
| Turno–recepción / turno–atención | 1:0..1 cada una | Atención sin turno solo por flujo aprobado; una atención deriva como máximo de un turno. |
| `atenciones`–`evoluciones` | 1:N | Evolución pertenece a paciente implícito por atención y tiene autor. |
| Evolución–adenda | 1:N | Rectifica sin sobrescribir; estructura/firma pendiente F2-D-18/19. |
| Paciente–documento; atención–documento | paciente 1:N requerido; atención 1:0..N opcional | Asociación directa evolución/evento pendiente F2-D-16. |
| Actor/recurso–auditoría | 1:N lógico | Referencias auditables pueden ser opacas; no FK con cascada que borre evidencia. |

## 4. Tablas candidatas, claves, integridad e índices

El detalle de columnas está en `DICCIONARIO_DATOS.md`. Los índices indicados son candidatos sujetos a consultas reales, cardinalidad, datos sensibles y mediciones; no se crean automáticamente.

### 4.1 Organización, autenticación y autorización

- `organizaciones(id, nombre, identificador_fiscal, activa, created_at, updated_at)`: PK UUID. UQ de identificador fiscal solo si su obligatoriedad, ámbito y normalización se aprueban.
- `sedes(id, organizacion_id, nombre, localidad_id, direccion, zona_horaria, activa, ...)`: FK organización y localidad. `zona_horaria` debe ser identificador IANA válido; código de sede UQ dentro de ámbito aprobado.
- `provincias`, `departamentos`, `localidades`: FKs jerárquicas y UQ de código únicamente conforme a fuente oficial/licenciada y ámbito de catálogo.
- `perfiles_usuario(user_id, nombre, apellido, activo, ultimo_acceso, ...)`: PK/FK `auth.users(id)`. No guardar contraseñas, tokens ni privilegios mutables en metadata Auth.
- `roles(id, codigo, nombre, descripcion, sistema)`: UQ `codigo`; catálogo exacto pendiente F2-D-02/ARQ-D-16.
- `usuario_rol_sede(id, user_id, rol_id, sede_id NULL, vigente_desde, vigente_hasta NULL, asignado_por, estado, motivo, ...)`: FKs perfil/rol/sede/actor; check de vigencia; `sede_id NULL` solo para asignaciones globales expresamente aprobadas. Índices por usuario/estado/vigencia y ámbito.

### 4.2 Pacientes, personal y prestación

- `pacientes`: UUID PK; datos identificatorios mínimos aprobados y opcionales según F2-D-04/ARQ-D-17; `localidad_id` FK nullable si se confirma captura; `activo/estado` y timestamps. **No fijar FK de ownership aún**. Índices de búsqueda solo con criterio aprobado; no UQ por nombre ni DNI global.
- `paciente_contactos`: PK UUID; FK paciente; canales/titular/relación/finalidad/vigencia mínimos; contacto de emergencia no equivale a representación legal.
- `coberturas`, `paciente_coberturas`: catálogo y asociación temporal con FKs; validar inicio/fin y solapamientos según política aprobada. Número afiliado no globalmente único.
- `profesionales`: PK UUID; vínculo opcional a perfil de usuario; estado y datos profesionales mínimos. Matrícula no globalmente UQ sin emisor/ámbito y fuente autorizada.
- `especialidades`, `profesional_especialidad`: catálogo y asociación con vigencias, FKs y fechas coherentes. No habilitar agenda a partir de registro inactivo/vencido.
- `consultorios`: FK sede, código/nombre, activo. Restricción de una sesión activa por consultorio y no solapamiento se propone para MVP, sujeta a F2-D-13/ARQ-D-07; capacidad compartida entre sesiones queda fuera.

### 4.3 Agenda y turnos

- `agendas`: FK profesional/sede/especialidad; vigencia; duración configurada; estado. No almacena reservas/capacidad de sesión.
- `agenda_bloques`: FK agenda; día ISO, horas civiles, vigencias y regla explícita de cruce de medianoche; validación de intervalo local y DST durante materialización.
- `agenda_excepciones`: FK agenda; rango, tipo apertura/cambio/cierre, motivo, actor y aprobador; cambios no mutan sesiones ocupadas en silencio.
- `agenda_sesiones`: FK agenda y opcionales a bloque/excepción; FKs profesional/especialidad/sede/consultorio/tipo; `inicio`/`fin timestamptz`; capacidad ordinaria y máximo sobreturnos no negativos; modo/estado/version. Check `fin > inicio`; origen consistente; `consultorio_id` nullable solo con modalidad sin espacio autorizada. Proteger solapamientos por profesional/consultorio entre sesiones activas. La exclusión con bloqueos en otra tabla requiere función transaccional y lock compartido, no una exclusión local.
- `bloqueos_recursos`: FK a sede/contexto y referencia exactamente a profesional XOR consultorio; rango `timestamptz`, causa/estado/actor. Check XOR y rango válido. Conflicto con sesiones se verifica en operación transaccional común.
- `turnos`: FK obligatoria a sesión y paciente; snapshots protegidos de horario, profesional, sede, especialidad/tipo; tipo de cupo, estado, vencimiento, actor creador, versión, motivo, enlaces `reprograma_de/a`. Los snapshots deben ser coherentes al insertar y luego no reescribirse por cambios de catálogo/sesión. Check de `pendiente` y deadline; FKs de reprogramación sin cascada.
- `claves_idempotencia`: unique `(actor_id, operacion, clave)`; hash semántico, resultado mínimo y estado. Evitar incluir PHI en clave/resultado. Reuso con payload distinto devuelve conflicto.
- `turno_estado_historial`: FK turno; estado anterior/nuevo, instante, actor/sistema, motivo, `request_id`; solo inserción por operación autorizada.
- `permisos_sobreturno` y `usos_sobreturno`: permiso con ámbito/cupo/vigencia/aprobador; cada uso enlaza turno/sesión/actor/motivo. Cuota y capacidad se consumen bajo locks coordinados; no borrar ledger.
- Índices candidatos: FKs; sesiones `(profesional_id, inicio, fin, estado)`, `(consultorio_id, inicio, fin)`; turnos `(agenda_sesion_id, estado)` y `(paciente_id, inicio_programado)`; idempotencia por unique key. Índices GiST/exclusion requieren confirmar versión/extensión PostgreSQL y predicado de estados activos.

### 4.4 Atención clínica, documentos y auditoría

- `recepciones`: PK UUID; FK única a turno; llegada/llamado, estado operativo, actor; no notas clínicas. Índices por turno y cola `(sede, estado, llegada)` si sede se obtiene o denormaliza de forma consistente.
- `atenciones`: paciente/profesional/sede; `turno_id` nullable unique; inicio/fin/estado. Verificar coherencia paciente/sede/profesional con turno al crear. Atención sin turno solo por flujo aprobado.
- `evoluciones`: FK atención/autor, fecha, contenido según decisión clínica, tipo/estado, `rectifica_id` opcional. No edición destructiva tras cierre/firma; firmas y estados requieren F2-D-18/19.
- `documentos_clinicos`: paciente obligatorio, atención nullable, metadatos (bucket/path opacos, nombre con exposición controlada, MIME detectado, tamaño, SHA-256, categoría, versión/estado, autor/fechas). Path UQ si aplica y no contiene PII; bucket privado. No URL pública. `evolucion_id` no se agrega mientras F2-D-16 no decida.
- `eventos_auditoria`: eventos de cambios administrativos/operativos y resultado; append-only y minimizados. `request_id` UUID/identificador de correlación; no guardar contenido clínico, tokens ni valores de entrada.
- `eventos_acceso_clinico`: entidad distinta de auditoría general, para lectura/detalle/vista previa/emisión URL/descarga/exportación; actor, paciente/recurso, sede, propósito permitido, `request_id`, resultado/instante. No afirmar que emisión de URL prueba descarga.
- Índices de eventos por `(request_id)`, `(actor_id, ocurrido_en)` y recurso/fecha solo con límites de retención/aplicación; particionamiento no se presupone antes de medir volumen.

Las entidades adicionales `cuentas_paciente`/`vinculos_cuenta_paciente` del rector solo se materializan al aprobar portal/vinculación y verificación; `notificaciones`/outbox solo si se adopta el flujo rector de comunicación. No se incorporan aquí como necesarias para Fase 3.2.

## 5. Reglas de integridad transversales

1. FK restrictivas para pacientes, atenciones, evoluciones, turnos, historial y documentos; no cascade delete de datos clínicos o evidencia.
2. Validar consistencia multicolumna (paciente/atención/documento; profesional/agenda/sesión; sesión/turno) mediante FK compuestas cuando sean prácticas o funciones acotadas cuando intervengan reglas transaccionales.
3. Instantes en `timestamptz`; bloques en tiempo civil y zona IANA. No usar offsets fijos ni inferir zona del host.
4. Rangos de sesión/bloqueo semiabiertos `[inicio, fin)` y `fin > inicio`; DST ambiguo/inexistente debe rechazarse o resolverse por política explícita.
5. Historiales de turno, evoluciones cerradas/adendas, uso de sobreturno y auditoría son append-only desde el rol ordinario.
6. Baja lógica solo para catálogos/identidades donde la política lo permita. No borrar físicamente datos clínicos sin decisión de conservación F2-D-10/ARQ-D-11/20.
7. `CHECK` valida fila, no concurrencia entre filas; no confiar en `CHECK` para capacidad agregada, solapamiento entre tablas ni cuotas.
8. Restricciones únicas/parciales solo tras definir estados activos, identidad, ámbito y excepciones. No crear unicidad de documento civil global ni duplicados heurísticos por nombre.

## 6. Justificación de decisiones de diseño

- Se conserva `agenda_sesiones` como unidad reservable y `turnos.agenda_sesion_id` como FK obligatoria, en línea con el rector; sin FK directa de turno a regla de agenda.
- Se separa Auth de perfil y rol de autorización: el UUID Auth identifica al usuario; `usuario_rol_sede` y relaciones servidoras vigentes determinan alcance.
- Se mantiene agenda administrativa y clínica en dominios distintos; recepción no requiere grants a tablas clínicas.
- Se mantiene documento clínico con paciente obligatorio y atención opcional; no se elige vínculo a evolución ni se incorpora relación polimórfica (F2-D-16).
- Se mantiene consultorio como recurso único de sesión simultánea propuesta para MVP; sesión grupal conserva capacidad propia, sin capacidad compartida entre sesiones.
- Auditoría general y acceso clínico son conceptos/tablas separados según el rector; cada una con propósito, lectores y retención por aprobar.
- La alternativa de identidad/propiedad de paciente queda abierta: modelar una sola estrategia antes de resolver F2-D-15 implicaría anticipar una decisión de alcance y producir políticas RLS potencialmente inseguras.

## 7. Puertas para transformar la propuesta en DDL

Bloquean el DDL que dependa de ellas: F2-D-01/ARQ-D-15 (organización/sedes); F2-D-02/03/ARQ-D-16 (roles y cuenta); F2-D-04/15/ARQ-D-17 (identificación, ownership y duplicidad); F2-D-05/06 (credenciales y especialidades); F2-D-07/ARQ-D-13 (geografía); F2-D-08/19 (cobertura); F2-D-09 (contacto/comunicación); F2-D-10/11/ARQ-D-20/21 (retención y auditoría); F2-D-13/14 (consultorios y sesiones); F2-D-16 (documentos); F2-D-18/19/ARQ-D-19 (clínica); y decisiones técnicas T-01…T-11 para versión, RPC, auditoría, Storage, backups y concurrencia.

La aprobación de este documento no equivale a resolver esas decisiones ni autoriza migraciones, código, datos reales o despliegue.

