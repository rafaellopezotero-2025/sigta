# SIGTA — Integridad, concurrencia y auditoría

**Estado:** diseño lógico para revisión; no incluye SQL, funciones, triggers ni políticas ejecutables.
**Criterio:** la base es autoridad de integridad y concurrencia; API de dominio autentica, valida contexto y orquesta contratos transaccionales. No hay DML directo desde el navegador para operaciones críticas.

## 1. Alcance y componentes

Las reglas aplican a agendas/sesiones/turnos, historia clínica y documentos según `ARQUITECTURA_SIGTA.md` §§ 14, 17–24 y 27, `docs/fase-2/` y los invariantes de Fase 3.1. Los detalles de TTL, estado inicial, cancelaciones, sobreturnos, firma, retención y autorización permanecen pendientes. No se usan datos reales.

Una operación crítica tiene una entrada de API con JWT verificado y `request_id` generado en servidor; valida actor/asignación/relación vigentes; invoca RPC o función acotada bajo JWT del usuario; DB vuelve a validar restricciones mutables y serializa los recursos; la mutación, historial y auditoría obligatoria confirman o revierten conjuntamente. Los errores luego de rollback los observa la API y clasifica en flujo separado de auditoría restringida (T-06). Kong/PostgREST no se consideran auditores automáticos.

## 2. Prevención de reservas duplicadas y carreras

### 2.1 Protocolo por sesión

Toda creación, confirmación, cancelación, expiración, sobreturno o reprogramación que afecte a una sesión toma el mismo bloqueo de autoridad para `agenda_sesiones` dentro de una transacción, antes de leer ocupación. Tras esperar por el lock, se lee estado fresco y se calcula capacidad; no se usa conteo precalculado, semáforo, caché ni reloj del cliente para autorizar una plaza.

1. Verificar idempotencia `(actor, operación, clave)` y hash semántico. Mismo hash devuelve el resultado ya confirmado; mismo identificador con contenido distinto produce conflicto.
2. Bloquear la sesión y las filas/permisos que participen, en orden determinista (IDs ascendentes; para múltiples recursos, orden global definido por tipo/ID).
3. Validar que sesión está activa y dentro de ventana; revalidar identidad del paciente, permisos, incompatibilidad de otra reserva y recursos.
4. Bajo el lock, materializar reservas pendientes vencidas de esa sesión como `expirado`, insertar historial/auditoría en la misma transacción y liberar su ocupación lógica.
5. Contar estados que ocupan cupo; `pendiente` ocupa si y solo si su deadline en base sigue futuro al momento de contar. Rechazar si no hay cupo autorizado.
6. Crear turno, snapshots, resultado idempotente, historial inicial, uso de sobreturno si aplica y auditoría de éxito de modo atómico.
7. Commit y devolver respuesta. Cualquier error inesperado hace rollback de toda mutación; la API puede registrar el fallo técnico por canal restringido con el mismo `request_id`.

### 2.2 Vencimiento de reservas pendientes

La liberación de capacidad es lógica, no espera a que un job cambie la fila: una reserva ocupa mientras `estado = pendiente` y `reserva_expira_en > clock_timestamp()` de PostgreSQL. El deadline se define con el reloj de base dentro de la operación y luego de adquirir el bloqueo de sesión; el TTL concreto y momento de inicio (creación/confirmación) quedan sujetos a D-01/D-02. No usar `now()` si la transacción pudo esperar al lock ni fecha/hora cliente.

Al encontrar una reserva vencida dentro de la operación serializada, la función la transiciona explícitamente a `expirado`, conserva el deadline, agrega `turno_estado_historial` y auditoría del sistema en la misma transacción. Worker periódico puede materializar vencimientos de sesiones inactivas o reconciliar, pero no es requisito para anunciar/autorizar disponibilidad. La actualización del estado es idempotente: terminal `expirado` no vuelve a procesarse.

### 2.3 Garantía del último cupo

Dos peticiones que compiten por el último cupo bloquean la misma sesión. La segunda espera y luego vuelve a contar contra el commit de la primera; como resultado, como máximo una reserva obtiene la plaza. Una restricción de exclusión/índice puede proteger duplicados de una plaza fija, pero no reemplaza el lock transaccional para capacidad agregada. Condición de aceptación al implementarse: N solicitudes concurrentes por un cupo dan exactamente una reserva aceptada y N−1 conflictos tipados, sin exceder `capacidad_ordinaria + max_sobreturnos`.

## 3. Duplicidad por paciente y reprogramación

- La reserva valida duplicidad bajo bloqueo/serialización apropiado para la clave natural operacional aprobada (paciente, periodo/servicio/estado); hasta aprobar F2-D-04/15 y política de solapamiento, no crear unicidad global arbitraria.
- Si se exige evitar turnos incompatibles concurrentes de un paciente, toda ruta debe compartir protocolo por `paciente_id` además del lock de sesión. Para reprogramar bloquea sesión origen/destino y paciente en orden determinista para evitar carreras cruzadas.
- Idempotencia evita que reintentos HTTP o timeout posterior al commit produzcan turnos duplicados. La clave es única por actor/operación; hash incluye solo campos semánticos necesarios, nunca PHI libre.
- Reprogramar no muta la sesión asignada al turno original ni reusa el mismo turno: origen termina en `reprogramado`, se crea turno destino relacionado, y ambos historiales/auditorías se guardan en una transacción de dominio. Reserva destino y liberación origen deben tener semántica definida frente al cupo y sobreturno.

## 4. Sesión y consultorio

Política propuesta MVP: como máximo una sesión activa en un consultorio en cualquier instante. La capacidad de pacientes pertenece a la sesión; una sesión grupal admite varios turnos, pero no crea sesiones paralelas ni capacidad compartida entre sesiones. Actividad autorizada sin espacio físico puede tener `consultorio_id` nulo. La capacidad compartida del consultorio entre sesiones concurrentes queda como ampliación, sujeta a caso de uso y decisión F2-D-13/ARQ-D-07.

Solapamientos de sesiones del mismo profesional o consultorio pueden protegerse con restricción temporal PostgreSQL de intervalos semiabiertos `[inicio, fin)`, predicada por estados activos y versión/extensión verificadas. El bloqueo de profesional/consultorio que vive en otra tabla no queda cubierto por esa exclusión: creación de sesión y bloqueo deben adquirir el mismo lock por recurso, validar conflictos entre tablas y escribir en una transacción. Una transacción que usa varios recursos los bloquea en orden estable; toda escritura directa que omita el protocolo debe revocarse.

## 5. Estados, transiciones y auditoría de turnos

Estados y ocupación siguen el rector (§ 22.7): pendiente ocupa hasta vencimiento; confirmado/en recepción/en espera/en atención ocupan según ciclo; atendido es histórico; cancelado, reprogramado y expirado son terminales y no ocupan una sesión futura; ausente de sesión pasada no reabre cupo. Estado inicial, ventana de cancelación, corte de ausencia y política de confirmación permanecen pendientes D-01/02/05/06.

Cada transición se valida contra estado anterior, actor autorizado, versión esperada, ventana y contexto; no aceptar update directo de `estado` desde cliente. Incrementar versión evita escrituras perdidas. En una sola transacción se actualiza estado, agrega historial append-only y evento auditoría; se actualiza recepción/atención y cupos relacionados cuando corresponda. Error de versión/transición no muta parcialmente. Historial contiene actor autenticado o sistema, instante DB, anterior/nuevo, motivo mínimo y `request_id`.

## 6. Sobreturnos y capacidad

Capacidad ordinaria `C` y máximo de sobreturnos `S` pertenecen a sesión. Ocupación se divide ordinaria/extraordinaria. Un sobreturno requiere permiso activo con ámbito, vigencia, elegibilidad, cuota disponible, actor/aprobador y motivo; el rol administrativo por sí solo no lo concede. La sesión y permiso se bloquean antes de contar usos, evitando dos consumos simultáneos de la última autorización. `usos_sobreturno` se conserva como ledger; cancelar turno no elimina el hecho de que se consumió permiso. Política de reversión de error administrativo y cuotas espera decisión institucional.

El semáforo es informativo y posiblemente cacheado; muestra libre/ocupado, actualizado_en y cupo ordinario frente a excepcional. No autoriza reserva; la operación transaccional recalcula. Umbrales, valores C/S y estado de sesión siguen aprobación.

## 7. Integridad clínica y documentos

- `atenciones` separa encuentro clínico de turno. Turno puede originar a lo sumo una atención; atención sin turno solo en flujo autorizado. La FK turno única no basta: comprobar coherencia paciente, profesional, sede y estado antes de insertar.
- `evoluciones` pertenecen a atención y autor profesional. Borrador puede evolucionar bajo política; cierre/firma hace que el contenido sea inmutable. Corrección posterior es adenda vinculada con autor, fecha, motivo y referencia; no sobrescribir ni borrar original. Estructura, firma y reglas legales dependen F2-D-18/19 y D-11.
- Documento referencia paciente requerido, atención opcional según rector. No se agrega FK a evolución mientras F2-D-16 no se cierre. Si se resuelve, verificar que paciente/documento/atención/evolución coincidan. Bucket privado y path opaco; autorización comprueba metadatos y contexto, no path conocido.
- DB y Storage no comparten una transacción ACID. Flujo candidato usa estados de carga, confirmación y reconciliación; objetos huérfanos/fallos se detectan sin fingir atomicidad. Versiones conservan procedencia/hash y no reemplazan silenciosamente archivos usados clínicamente.
- No se diseña eliminación física de PHI. Retención, rectificación, legal hold, baja y disposición requieren F2-D-10/ARQ-D-11/20 y revisión jurídica.

## 8. Auditoría de operaciones sensibles

### 8.1 Categorías y contenido mínimo

Auditoría general (`eventos_auditoria`) registra cambios de cuentas/roles/catálogos, agenda, turno y resultado operativo. Auditoría de acceso clínico (`eventos_acceso_clinico`) registra lista, detalle, consulta clínica, preview, carga, emisión de URL, descarga y exportación. Conceptos distintos con lectores, retención e índices propios. Evento mínimo: actor/sistema/desconocido, acción, tipo e ID opaco del recurso, sede/ámbito, instante, resultado, `request_id`, propósito/motivo cuando aplique. No registrar PHI en payload, token, credencial, SQL ni URL firmada.

### 8.2 Fallos y rollback

- **Denegación de dominio esperada:** flujo devuelve rechazo tipado sin excepción que deshaga el registro; la RPC escribe evento `denegado` en transacción que confirma el rechazo, según política.
- **Rechazo RLS/grant antes de RPC:** Postgres/PostgREST no garantiza evento de SIGTA. Si la solicitud pasó por `api-sigta`, la API clasifica respuesta genérica sin inferir si la fila existe y puede registrar denegación en canal separado con el `request_id`.
- **Error técnico con rollback:** el evento dentro de transacción también revierte. API captura el error ya sanitizado, completa rollback y luego registra `error_técnico` en una transacción/canal restringido separado usando escritor limitado. No atribuirlo al gateway.
- **DB/sink caído:** no afirmar que hubo auditoría durable. Alertar y marcar no confirmado; fallar cerrado en operaciones cuya auditoría durable sea requisito. El tratamiento de la indisponibilidad del canal independiente se define en T-06/T-10.

Una respuesta de error no distingue existencia de paciente ajeno. El `request_id` es generado por servidor y compartido entre middleware, RPC, auditoría y logs; valor cliente se ignora. No se guardan parámetros clínicos para “depurar”.

## 9. Riesgos y alternativas

| Riesgo | Control primario | Alternativa/decisión pendiente |
|---|---|---|
| Conteo sin lock permite sobre-reserva | Lock de sesión y recuento luego del lock | Implementación concreta/aislamiento se valida con PostgreSQL fijado (T-03/07) |
| Lock de sesión no serializa duplicidad paciente | Lock por paciente/clave de política y orden determinista | F2-D-04/15 define identidad y solapamiento aceptable |
| Constraint temporal no cubre bloqueo de otra tabla | Lock compartido por recurso para ambas rutas | Probar con versión/extensión final; no asumir garantía cruzada automática |
| Pool conserva contexto de actor anterior | JWT por petición o `SET LOCAL` dentro de transacción y reset comprobado | Preferencia PostgREST JWT; driver SQL requiere T-11/ADR |
| Auditoría revierte con operación | Captura API posterior al rollback/canal restringido | Sink, semántica y fail-closed T-06/10 |
| RLS modela sede como autorización clínica | Exigir relación asistencial separada en cada recurso | Cerrar F2-D-15 y pruebas de aislamiento |
| Mutación clínica destructiva o pérdida de procedencia | Cierre inmutable/adenda y FK restrictivas | Firma/retención por D-11/18/19 |
| DB y Storage divergen | Estados de transferencia y reconciliación observable | Formatos, límites, escaneo, backup F2-T-08/09/D-20 |

## 10. Pruebas de aceptación futuras (no ejecutadas)

Con datos sintéticos, probar N reservas simultáneas por último cupo; vencido pendiente compitiendo con reserva; dos llamadas de misma idempotencia; misma clave/diferente hash; cancelación vs confirmación; dos reprogramaciones cruzadas con locks ordenados; dos consumos del último sobreturno; sesión vs bloqueo concurrente; expiración materializada por request y worker; fallo SQL con rollback y auditoría secundaria correlacionada; caída de sink; transición inválida/version obsoleta; evolución cerrada y adenda; intento de borrar clínica; Storage sin autorización, URL expirada y cruce de paciente/sede; restauración conjunta DB/objetos cuando se defina el entorno.

Estas son pruebas propuestas, no resultados. No se ejecutaron migraciones, servicios ni operaciones de base de datos.

