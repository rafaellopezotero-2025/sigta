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
| `perfiles_usuario`–asignación–`roles` | M:N temporal | `usuario_rol_sede` cubre exclusivamente asignaciones por sede. Otros tipos de ámbito se representan según § 4.1, sin interpretar `sede_id NULL` como global. |
| `pacientes`–contactos/coberturas/identificadores | 1:N | Datos opcionales y sujetos a minimización; ownership/visibilidad depende F2-D-15. |
| `profesionales`–`especialidades` | M:N temporal | Asociación `profesional_especialidad`; habilitación y fuentes F2-D-05/06. |
| Profesional/agenda/sede/especialidad | 1:N agenda; agenda pertenece a cada contexto aprobado | Asociación profesional-sede independiente de agenda queda F2-D-17. |
| `agendas`–bloques/excepciones/sesiones | 1:N | La sesión es unidad materializada; bloque o excepción de origen según caso. |
| `agenda_sesiones`–`turnos` | 1:N acotada por capacidad | Turno siempre FK a sesión, nunca FK sustituta directa a agenda. |
| `pacientes`–`turnos` | 1:N | Reglas de incompatibilidad/duplicado requieren aprobación. |
| `turnos`–historial | 1:N append-only | Toda transición autorizada deja evento. |
| Turno–recepción / turno–atención | 1:0..1 cada una | Recepción es ficha operativa única; atención sin turno solo por flujo aprobado. |
| `recepciones`–`eventos_recepcion` | 1:N (entidad condicional propuesta) | Eventos repetidos de llegada/llamado solo si se aprueba; no duplican transiciones de `turno_estado_historial`. |
| `atenciones`–`evoluciones` | 1:N | Evolución pertenece a paciente implícito por atención y tiene autor. |
| Evolución–rectificación | 1:N lógica | Adenda conserva el original; dos representaciones físicas candidatas, sin elegir por pendientes clínicos/legales (§ 4.5). |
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
- `usuario_rol_sede(id, user_id, rol_id, sede_id, vigente_desde, vigente_hasta NULL, asignado_por, estado, motivo, ...)` representa exclusivamente el ámbito sede; `sede_id` es obligatorio. Una fila con ámbito nulo, incompleto, desconocido o jerárquicamente incoherente se rechaza/deniega; NULL nunca representa globalidad ni herencia.
- F2-D-01/F2-D-02 y ARQ-D-15/16 mantienen pendiente jerarquía y autoridad. Alternativas no seleccionadas: (a) relaciones de asignación separadas por organización, establecimiento y sede, cada una con FK real; (b) asignación con discriminador de ámbito y FK tipada explícita para ese tipo, exactamente una válida, con jerarquía comprobada; o (c) entidad de asignación de ámbitos con relaciones tipadas. Evitar `ambito_tipo + ambito_id` sin FK. `establecimientos` no se materializa sin aprobación. Un ámbito global, si se autoriza expresamente, requiere representación explícita distinta, autoridad, motivo, vigencia y auditoría; no surge de NULL.
- La API/RLS verifica tipo conocido, FK existente, entidad activa, jerarquía y vigencia. Ante ausencia o inconsistencia: deny. No se selecciona patrón ni regla de herencia.

### 4.2 Pacientes, personal y prestación

- `pacientes`: UUID PK; datos identificatorios mínimos aprobados y opcionales según F2-D-04/ARQ-D-17; `localidad_id` FK nullable si se confirma captura; `activo/estado` y timestamps. **No fijar FK de ownership aún**. Índices de búsqueda solo con criterio aprobado; no UQ por nombre ni DNI global.
- `paciente_contactos`: PK UUID; FK paciente; canales/titular/relación/finalidad/vigencia mínimos; contacto de emergencia no equivale a representación legal.
- `coberturas`, `paciente_coberturas`: catálogo y asociación temporal con FKs; validar inicio/fin y solapamientos según política aprobada. Número afiliado no globalmente único.
- `profesionales`: PK UUID; vínculo opcional a perfil de usuario; estado y datos profesionales mínimos. Matrícula no globalmente UQ sin emisor/ámbito y fuente autorizada.
- `especialidades`, `profesional_especialidad`: catálogo y asociación con vigencias, FKs y fechas coherentes. No habilitar agenda a partir de registro inactivo/vencido.
- `consultorios`: FK sede, código/nombre, activo. Restricción de una sesión activa por consultorio y no solapamiento se propone para MVP, sujeta a F2-D-13/ARQ-D-07; capacidad compartida entre sesiones queda fuera.

### 4.3 Agenda y turnos

- `agendas`: FK profesional/sede/especialidad; vigencia; duración configurada; estado. No almacena reservas/capacidad de sesión. La relación profesional-sede fuera de agenda queda F2-D-17.
- `agenda_bloques`: FK agenda; día ISO, horas civiles, vigencias y regla explícita de cruce de medianoche; validación de intervalo local y DST durante materialización.
- `agenda_excepciones`: FK agenda; rango, tipo apertura/cambio/cierre, motivo, actor y aprobador; cambios no mutan sesiones ocupadas en silencio.
- `tipos_consulta`: catálogo de clasificación operativa referenciado por sesiones y turnos; código/nombre, duración sugerida opcional, modalidad/estado. La agenda solo lo referencia si un requisito aprobado lo demanda. No almacenar diagnóstico ni asumir que etiqueta es visible a recepción. Ver diccionario.
- `agenda_sesiones`: FK agenda y procedencia coherente: bloque recurrente o excepción según flujo; una sesión manual no se deduce de FKs de origen nulas. No admitir simultáneamente `agenda_bloque_id` y `generada_por_excepcion_id` salvo regla institucional y de dominio explícitamente aprobada. Esa regla debe definir qué significa que la excepción modifica/refina el bloque, exigir que ambos pertenezcan a la misma agenda, especificar coherencia temporal y enumerar restricciones de dominio adicionales. Mientras no exista aprobación, la coexistencia es pendiente y no implementable; su ausencia no autoriza la combinación. FKs profesional/especialidad/sede/consultorio/tipo; `inicio`/`fin timestamptz`; capacidad ordinaria y máximo sobreturnos no negativos; modo/estado/version. Check `fin > inicio`; `consultorio_id` nullable solo con modalidad sin espacio autorizada. Al materializar, comparar contexto agenda/bloque/excepción con profesional, sede, especialidad y duración de la sesión; verificar consultorio de la misma sede, tipo activo y vigencias. FKs individuales no aseguran esas igualdades cruzadas. Proteger solapamientos por profesional/consultorio entre sesiones activas. La exclusión con bloqueos en otra tabla requiere función transaccional y lock compartido, no una exclusión local.
- `bloqueos_recursos`: FK a recurso exacto (profesional XOR consultorio) y contexto/sede coherente; rango `timestamptz`, causa/estado/actor. Check XOR y rango válido. Conflicto con sesiones se verifica en operación transaccional común. Entidad y atributos en diccionario.
- `turnos`: FK obligatoria a sesión y paciente; FKs operativas de contexto (`profesional_id`, `sede_id`, `especialidad_id`, `consultorio_id` condicional, `tipo_consulta_id`) y snapshots temporales obligatorios `inicio_programado`/`fin_programado`; modalidad/duración, etiquetas y `consultorio_codigo_snapshot`/`consultorio_nombre_snapshot` (`text`) son snapshots candidatos opcionales, condicionados a necesidad histórica validada y definidos en el diccionario. Incluye tipo de cupo, estado, vencimiento, actor creador, versión, motivo y enlaces `reprograma_de/a`. Al insertar, validar que referencias y tiempos coincidan con `agenda_sesiones`; conservar el contexto del momento de reserva. Valores de snapshot son inmutables después de crear el turno; cambios se expresan mediante cancelación/reprogramación y nuevo turno. El ID FK preserva identidad referencial, no el nombre histórico; snapshots textuales solo si hay necesidad de presentación probada y minimizada. Check de `pendiente` y deadline; FKs de reprogramación sin cascada. Ver diccionario.
- `claves_idempotencia`: unique `(actor_id, operacion, clave)`; hash semántico, resultado mínimo y estado. Evitar incluir PHI en clave/resultado. Reuso con payload distinto devuelve conflicto.
- `turno_estado_historial`: FK turno; estado anterior/nuevo, instante, actor/sistema, motivo, `request_id`; solo inserción por operación autorizada.
- `permisos_sobreturno` y `usos_sobreturno`: permiso con ámbito/cupo/vigencia/aprobador; cada uso enlaza turno/sesión/actor/motivo. Cuota y capacidad se consumen bajo locks coordinados; no borrar ledger.
- Índices candidatos: FKs; sesiones `(profesional_id, inicio, fin, estado)`, `(consultorio_id, inicio, fin)`; turnos `(agenda_sesion_id, estado)` y `(paciente_id, inicio_programado)`; idempotencia por unique key. Índices GiST/exclusion requieren confirmar versión/extensión PostgreSQL y predicado de estados activos.

### 4.4 Atención clínica, documentos y auditoría

- `recepciones`: PK UUID; `turno_id` UNIQUE/FK (un turno tiene 0..1 ficha vigente); marcas actuales de llegada/llamado y actor responsable según política. La unicidad impide múltiples registros principales. Las transiciones del turno siguen exclusivamente en `turno_estado_historial`.
- `eventos_recepcion` (propuesta condicional, no aprobada): relación 1:N desde la ficha para secuencias repetidas de llegada/llamado u otros eventos operativos que no sean transiciones del turno. Candidato: UUID, FK `recepcion_id`, tipo, instante, actor, `request_id` y datos complementarios mínimos. Su creación depende de justificar el historial detallado; no replica `turno_estado_historial` ni auditoría general.
- `atenciones`: paciente/profesional/sede; `turno_id` nullable unique; inicio/fin/estado. Verificar coherencia paciente/sede/profesional con turno al crear. Atención sin turno solo por flujo aprobado.
- `evoluciones`: FK atención/autor, fecha, contenido según decisión clínica y estado. Dos opciones de rectificación: (a) tabla separada `adendas` con FK a evolución original; o (b) nueva fila `evoluciones` con `rectifica_id` apuntando a la evolución original y clase/tipo de registro que identifique la adenda. En ambos casos se preservan contenido original, autoría, fecha de creación/cierre y relación; rectificación exige autor, instante y motivo. No mutar el contenido original después del cierre/firma. El nombre físico/campos y validez clínica/legal siguen F2-D-18/19, ARQ-D-19 y D-11.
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
- La recepción es 0..1 agregado operativo por turno; `turno_estado_historial` conserva transiciones; no se duplica cada evento salvo requisito de secuencia distinto aprobado.
- Referencias de turno y snapshots históricos se separan: FKs identifican entidades relacionadas; horarios programados guardan valores del momento de reserva. Los snapshots no cambian al editar agenda o catálogo.
- Auditoría general y acceso clínico son conceptos/tablas separados según el rector; cada una con propósito, lectores y retención por aprobar.
- La alternativa de identidad/propiedad de paciente queda abierta: modelar una sola estrategia antes de resolver F2-D-15 implicaría anticipar una decisión de alcance y producir políticas RLS potencialmente inseguras.

### 6.1 Alternativas para rectificación de evoluciones

Se requiere preservar el registro clínico original y toda su procedencia. No se escoge una representación física mientras sigan pendientes F2-D-18/19, ARQ-D-19 y la validación legal/médica.

| Criterio | A. Adenda como registro diferenciado | B. Nueva evolución autorreferenciada |
|---|---|---|
| Forma/relación | Tabla candidata `adendas`, FK a evolución original, FK a autor; registra fecha y motivo | Nueva fila `evoluciones`; `rectifica_id` apunta a la evolución original y un tipo/clase la identifica |
| Ventajas | Semántica explícita y posibilidad de permisos, firma/retención diferenciados | Reutiliza entidad/ciclo de vida, autoría y atención de evoluciones |
| Desventajas | Tabla y joins adicionales; definir cardinalidad, estructura y alcance de firma | Distinguir nota asistencial de rectificación; controlar ciclos y múltiples rectificaciones |
| Integridad referencial | FK RESTRICT al original y autor; validar relación con misma atención/paciente | Auto-FK RESTRICT; validar que destino exista y pertenezca al contexto clínico permitido |
| Trazabilidad y auditoría | Relación visible a original; cada alta y acceso se audita | Relación desde rectificación al original; debe poder consultarse también desde el original; cada alta/acceso se audita |
| Inmutabilidad del original | Original cerrado conserva contenido, autor, fecha y firma; adenda se agrega | Igual; nueva fila no altera original cerrado, autor, fecha ni firma |
| Complejidad de consultas | Consultas explícitas con join a `adendas`; separación más clara | Consulta de cadena/descendientes requiere autorreferencia y prevención de ciclos |
| Firma/validez documental | Definir si adenda tiene firma propia, referencia la firma original o ambas | Definir si nueva evolución rectificatoria tiene tipo/firma propia y cómo se exhibe junto al original |

En cualquiera de las opciones, se crea un registro nuevo; la referencia conserva autor, fecha/hora y motivo de rectificación y la interfaz presenta el original y su relación. No sobrescribir ni borrar silenciosamente un registro cerrado. La elección, cardinalidad, firma y validez clínica/legal siguen pendientes (F2-D-18/F2-D-19, ARQ-D-19 y D-11).

## 7. Puertas para transformar la propuesta en DDL

Bloquean el DDL que dependa de ellas: F2-D-01/ARQ-D-15 (organización/sedes); F2-D-02/03/ARQ-D-16 (roles y cuenta); F2-D-04/15/ARQ-D-17 (identificación, ownership y duplicidad); F2-D-05/06 (credenciales y especialidades); F2-D-07/ARQ-D-13 (geografía); F2-D-08/19 (cobertura); F2-D-09 (contacto/comunicación); F2-D-10/11/ARQ-D-20/21 (retención y auditoría); F2-D-13/14 (consultorios y sesiones); F2-D-16 (documentos); F2-D-18/19/ARQ-D-19 (clínica); y decisiones técnicas T-01…T-11 para versión, RPC, auditoría, Storage, backups y concurrencia.

La aprobación de este documento no equivale a resolver esas decisiones ni autoriza migraciones, código, datos reales o despliegue.
