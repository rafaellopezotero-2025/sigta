# SIGTA — Informe de revisión de Fase 3.2

**Estado:** paquete de diseño lógico propuesto para revisión técnica; no aprobado para implementación.
**Rama observada:** `feature/sigta-fase3-preparacion`.
**HEAD observado:** `70e056cfa3eebe51027d0a83778e31b75850f9a7`.
**Alcance de trabajo:** creación de cinco documentos en `docs/fase-3-2/`; no se modificaron arquitectura rectora, documentación previa, código ni infraestructura.

## 1. Resumen ejecutivo

Se elaboró un modelo lógico candidato para PostgreSQL y Supabase self-hosted, con columnas/tipos propuestos, FKs, integridad, índices candidatos y una matriz conceptual RLS. Se completó con protocolos conceptuales de concurrencia, idempotencia, capacidad, historial clínico, Storage y auditoría. Los documentos mantienen explícitos los puntos no aprobados y las alternativas para evitar que una propuesta técnica se interprete como decisión institucional.

La propuesta no está lista para convertirse íntegramente en migraciones. En particular, F2-D-15 bloquea la definición de ownership/visibilidad/unicidad de pacientes y las políticas RLS asociadas; F2-D-01/02 junto con ARQ-D-15/16 impiden determinar una jerarquía definitiva de ámbitos y asignaciones. También requieren cierre los roles/ciclo de cuentas, requisitos clínicos, documentos/conservación, reglas operativas de agenda/turnos y decisiones de implementación identificadas en Fase 2 y Arquitectura. Puede continuarse con revisión y refinamiento sin datos reales.

## 2. Documentos entregados

| Documento | Alcance |
|---|---|
| `MODELO_LOGICO_DATOS.md` | Alternativas de identidad/registro institucional; relaciones; tablas candidatas; integridad e índices; justificaciones y puertas previas al DDL. |
| `DICCIONARIO_DATOS.md` | Tipos PostgreSQL propuestos, obligatoriedad, defaults, sensibilidad, restricciones y decisiones abiertas por grupo de tablas/campos. |
| `DISEÑO_SEGURIDAD_RLS.md` | Auth/JWT, ámbitos, separación administrativa/clínica, matriz RLS conceptual y defensa de privilegios/acceso cruzado. |
| `DISEÑO_INTEGRIDAD_CONCURRENCIA_AUDITORIA.md` | Reserva bajo lock, deadline/expiración, cupo concurrente, idempotencia, estados, clínica/documentos y auditoría incluyendo rollback. |
| `INFORME_REVISION_FASE_3_2.md` | Trazabilidad, decisiones, inconsistencias, riesgos, bloqueos y recomendación de continuidad. |

Esta revisión actualiza los cinco documentos existentes; no agrega documentos.

## 3. Trazabilidad con Fase 2 y Fase 3.1

| Fuente | Elementos conservados |
|---|---|
| `ARQUITECTURA_SIGTA.md` §§ 3–5, 14, 17–24, 27–28 | Tablas/nombres canónicos; `agenda_sesiones` como unidad reservable; FK obligatoria `turnos.agenda_sesion_id`; snapshots; estados; TTL; capacidad ordinaria/sobreturnos; consultorio MVP propuesto; API de dominio; auditoría general frente a acceso clínico; Storage privado; retención/aprobación. |
| Fase 2 `DISEÑO_MODELO_DATOS.md` | UUID; separación Auth/perfil; datos mínimos; integridad PostgreSQL; zona IANA/UTC; bloqueos, idempotencia, sesiones, historial y documentos. |
| Fase 2 `MATRIZ_SEGURIDAD_RLS.md` | Denegar por defecto; grants + RLS; diferencias entre roles Supabase/SQL/negocio; JWT del usuario a RPC; no `service_role` en frontend; API como responsable post-rollback; F2-D-15/F2-D-16 no resueltas. |
| Fase 2 `DECISIONES_PENDIENTES.md` | Se preservan los IDs `F2-D-xx`, técnicos `T-xx` (referidos como F2-T-xx según Fase 3.1), dependencias y puertas de aprobación. |
| Fase 3.0 (`docs/fase-3/`) | Propuestas de roles, plan, decisiones y bloqueos tratados como propuestas condicionadas; no se interpretan como aprobaciones. |
| Fase 3.1 | Modelo conceptual, diccionario, cardinalidades, seguridad y decisiones pendientes usados como límite; no se convierten conceptos propuestos en entidades aprobadas sin justificación. |

## 4. Decisiones heredadas y tratamiento

Las siguientes son decisiones/propuestas **del diseño rector**, no evidencia de aprobación institucional o implementación: Auth separado de perfil; UUID interno; sesión concreta como unidad de reserva; turnos con snapshot y transición; RPC/API para operaciones sensibles; historia longitudinal por paciente/atención/evolución sin tabla `historias_clinicas` independiente; documentos con paciente obligatorio y atención opcional; objetos Storage privados; `service_role` fuera del navegador; auditoría de lectura clínica separada de auditoría general; y garantía de capacidad en transacción con vencimiento lógico por reloj DB.

Se conservan las propuestas rectoras de una sesión simultánea por consultorio, reprogramación todo o nada, expiración materializada `expirado`, adendas y auditoría técnica posterior al rollback como diseños que aún requieren pruebas/decisiones o aprobación indicada en la Arquitectura. No se implementó ninguna.

## 5. Decisiones pendientes y efecto en el diseño lógico

| ID | Pendiente | Efecto/bloqueo |
|---|---|---|
| ARQ-D-15 / F2-D-01 | Institución, establecimiento, sedes, tenant y alcance MVP | Jerarquía organizativa y FKs de ámbito. |
| F2-D-15 + ARQ-D-17 / F2-D-04 | Propiedad/identidad paciente, campos mínimos, duplicados y visibilidad intersede | Bloquea ownership, unicidad de documentos, conciliación, búsqueda y RLS de paciente/contactos/coberturas/clínica. |
| F2-D-02/03 + ARQ-D-16 | Catálogo de roles, altas/bajas, MFA/SSO, recuperación y autoridad | Bloquea asignaciones y matriz final de permisos. |
| F2-D-05/06/17 | Fuente y verificación de matrículas/especialidades; relación profesional-sede | Bloquea elegibilidad profesional y ámbito de agenda. |
| F2-D-07 / ARQ-D-13 | Dataset geográfico, licencia, códigos y mantenimiento | Bloquea catálogo estable y restricciones únicas. |
| F2-D-08/19 | Coberturas, atributos y vigencias | Define obligatoriedad, acceso y validación temporal. |
| F2-D-09 | Contacto, comunicación, base/canal y errores | Define captura mínima y si corresponde outbox/notificación. |
| F2-D-10/11 / ARQ-D-11/20/21 | Retención clínica/documental, auditoría, custodio y acceso | Bloquea disposición, lectores, auditoría histórica y eventual particionamiento. No diseñar purga física aún. |
| F2-D-13/14, ARQ-D-07 | Capacidad, sobreturnos, consultorio, autoridad/cancelación de sesiones ocupadas | Bloquea índices temporales finales, parámetros y transacciones operativas. |
| F2-D-16 | Vínculo documental a evolución/evento | Se mantiene solo paciente obligatorio + atención opcional del rector. |
| F2-D-18/19 / ARQ-D-19 | Evolución, contenido estructurado, estados, firma y rectificaciones | Bloquea forma física/inmutabilidad de clínica. |
| T-01…T-11 | Gateway, API, versión PostgreSQL/Supabase, secretos, red, auditoría, idempotencia, Storage, backups, observabilidad y conexión | Bloquea implementación, extensiones, roles/grants, RPC y pruebas de operación. |

## 6. Inconsistencias detectadas y resolución documental

1. **Fase 3.1 no equivale a modelo lógico:** sus conceptos no fijaban ownership, tipos, grants ni constraints. La propuesta los expresa como candidatos y marca los cierres institucionales que faltan.
2. **Identidad compartida puede confundirse con acceso compartido:** se establece explícitamente que UUID/identidad administrativa común no autoriza lectura clínica, incluso dentro de una organización o entre sedes. La sede donde ocurrió una atención no concede acceso a otra historia.
3. **Ownership de pacientes sin decisión:** se detectó que fijar FK institucional o de sede antes de F2-D-15 produciría una decisión implícita. El diccionario deja esa columna sin seleccionar y explica que denegar por defecto no supone exposición global.
4. **Auditoría general frente a auditoría de acceso clínico:** se mantiene la separación rectora entre `eventos_auditoria` y `eventos_acceso_clinico`. Se explicita que los errores SQL revertidos requieren observación de `api-sigta` y escritura secundaria restringida; no se atribuye función de auditoría automática a gateway/PostgREST.
5. **Capacidad y restricciones temporales:** se separan cupo agregado (lock/transacción), exclusiones de solapamiento (posible GiST) y conflictos sesión-bloqueo en distintas tablas (lock compartido). Ninguna restricción simple o semáforo se presenta como garantía completa.
6. **Alcance conceptual frente a funcionalidades futuras:** no se añade facturación, portal, sistema de permisos dinámicos, tabla `historias_clinicas`, vínculo documental polimórfico ni PACS al núcleo por anticipación. Elementos rectores condicionales (vínculos de cuenta paciente/outbox) quedan sujetos a aprobación/caso real.

### 6.1 Observaciones de la revisión y correcciones realizadas

| Observación | Corrección documental |
|---|---|
| Seguridad enumera organización/establecimiento/sede, pero `usuario_rol_sede` solo representa sede; NULL podía leerse como global | Se declara `sede_id` obligatorio en esta asignación y NULL inválido/deny. Se documentan asignaciones tipadas con FKs reales como alternativas, se excluye ID polimórfico y se prohíbe herencia/global implícita. F2-D-01/02 y ARQ-D-15/16 continúan pendientes. |
| El diccionario resumía `bloqueos_recursos` y `tipos_consulta` sin cubrir todos los atributos | Se incorporan fichas completas por columna con tipos, nulabilidad/defaults, claves/FK, cardinalidades, invariantes, sensibilidad, acceso/auditoría, índices candidatos y pendientes. Se confirma cobertura de entidades del modelo. |
| Rectificación podía representarse de dos formas sin diferenciar alcance | Se comparan adenda en tabla diferenciada y nueva evolución autorreferenciada (`rectifica_id` apunta al original). Ambas preservan original, autoría, fecha y motivo. La opción y validez médica/legal siguen pendientes. |
| Recepción mezclaba registro principal y eventos repetidos | Se establece `recepciones.turno_id UNIQUE` (0..1 por turno); transiciones siguen en `turno_estado_historial`. `eventos_recepcion` 1:N se documenta como entidad condicional para secuencias independientes, con campos, acceso, auditoría y prohibición de duplicar transiciones. Materializarla requiere aprobación operativa. |
| FKs separadas podían sugerir integridad completa entre agenda y sesión | Se enumeran invariantes de pertenencia/origen, coincidencia de profesional/sede/especialidad, consultorio dentro de sede, tipo válido, vigencias y horarios. Se aclara que las FKs individuales no verifican coherencia cruzada; exige FK compuesta cuando viable o validación transaccional. |
| Snapshots de turno estaban descritos genéricamente | Se separan FKs operativas y valores históricos: profesional, especialidad, sede, consultorio, tipo y rango programado; modalidad/duración y etiquetas quedan condicionadas por necesidad. Se define el efecto de cambios/desactivación y la inmutabilidad, sin usar snapshots para autorizar. |
| Tipos de sesión y origen de sesión podían contradecir catálogo/agenda | Se alinea `tipos_consulta` con referencias de sesión/turno del rector; agenda solo lo referiría si se aprueba. La procedencia bloque/excepción se valida contra la misma agenda; coexistencia solo si la excepción refina el bloque explícitamente. |

La revisión cruzada mantiene nombres y relaciones consistentes. `establecimientos`, esquemas alternativos de asignación, `adendas` (si no se elige autorreferencia), `eventos_recepcion`, portal/outbox y otras alternativas permanecen condicionados/no aprobados; los nombres conceptuales no equivalen a tablas autorizadas.

No se modificaron las fuentes para resolver contradicciones: cualquier discrepancia normativa se conserva como dependencia del documento rector y registro de decisiones autorizadas.

## 7. Riesgos técnicos pendientes

- Hasta resolver F2-D-15 no se pueden probar ni aprobar políticas reales de paciente, deduplicación o lectura intersede; exponer `pacientes` sin dicha decisión sería un riesgo crítico.
- La combinación exacta de versión self-hosted, PostgreSQL, extensión `btree_gist`, rangos, roles Supabase/PostgreSQL y semántica de vistas/RLS debe verificarse antes de DDL (T-03/T-11).
- Los locks de capacidad requieren que **todas** las escrituras estén encapsuladas en el mismo protocolo; una ruta de DML omitida anula la garantía.
- Operación idempotente, estados de rollback y sink de auditoría no existen hasta implementarse y probarse; no se puede prometer auditoría durable durante indisponibilidad del backend.
- DB y Storage no comparten atomicidad. Carga huérfana, recuperación conjunta, versiones, límites, escaneo y conservación necesitan diseño operativo aprobado.
- Tipos/constraints de datos identificatorios requieren threat model de cifrado, búsqueda, rotación, unicidad y minimización; indexar documentos civiles amplía impacto de filtración.
- Forma clínica, firma, adendas, acceso de representantes/menores, auditoría, retención y eliminación requieren validación médica, jurídica y de privacidad.
- La API, gateway, red, secretos, entorno Ubuntu, copias, RPO/RTO y responsable operativo están pendientes; un modelo lógico no prueba seguridad de despliegue.
- Aunque se definieron alternativas seguras para roles por ámbito, falta escoger un modelo institucional de jerarquía y autoridad; hasta entonces no se debe resolver asignación por herencia ni permitir alcance global.
- La coherencia entre FK de agenda/sesión puede requerir FKs compuestas con claves únicas de soporte o funciones transaccionales; diseño exacto y coste deben verificarse contra el esquema/versiones objetivo.
- La representación de adendas continúa abierta: no se eligió entre nueva evolución con `rectifica_id` y tabla separada `adendas`; clínica, legal, firma y validez deben resolver F2-D-18/19/ARQ-D-19/D-11.
- `eventos_recepcion` es propuesta condicional: falta confirmar si los eventos repetidos requieren historial dedicado y definir tipos, correcciones, lectores y retención; el registro principal es 0..1 por turno y las transiciones quedan en `turno_estado_historial`.

## 8. Bloqueos y condiciones para Fase 3.3

Fase 3.3 podría producir diseño físico/migraciones de una entidad solo tras: revisar y aprobar formalmente este modelo; registrar las decisiones aplicables con autoridad/evidencia; escoger esquema expuesto/privado y frontera de escritura; confirmar versiones/extensiones; y acordar pruebas automatizadas. Antes de migrar pacientes/RLS deben cerrarse F2-D-15, identidad/campos/duplicados y roles. Antes de agenda transaccional deben cerrarse parámetros operativos pertinentes y T-07, y definirse la transacción/locks. Antes de clínica/documentos, validar modelo médico, firma, acceso, retención, Storage y restauración.

La fase siguiente no debe usar información real ni desplegar un servicio mientras falten aprobación institucional, revisión legal/privacidad, pruebas de aislamiento y backup/restore en entorno controlado. El orden de los bloqueos puede permitir entregas independientes de catálogos no sensibles, pero no implica permiso para crear migraciones en esta tarea.

## 9. Recomendación de continuidad

**Recomendación: apto para revisión técnica del diseño lógico; no apto todavía para declarar el esquema cerrado ni iniciar migraciones de pacientes, RLS clínica, turnos o documentos.** La propuesta permite observaciones y una ronda de decisiones institucionales enfocada, sin detener todo el avance: puede revisarse primero organización/Auth/roles y fijarse el orden de aprobación de F2-D-15, operación de turnos y clínica. La implementación requiere aprobación expresa posterior.

## 10. Alcance verificado de esta entrega

Se inspeccionaron el estado Git inicial, rama/HEAD y los documentos rectores/de Fase 2 y Fase 3.1 utilizados. Estado inicial observado: rama `feature/sigta-fase3-preparacion`, HEAD `70e056cfa3eebe51027d0a83778e31b75850f9a7`, con modificaciones previas en seis documentos de `docs/fase-3/` y `docs/fase-3-1/` sin seguimiento. Esos cambios son ajenos a esta tarea y se preservaron.

El texto visible de la solicitud termina en “sin conceder acceso clínico indiscrimin…”. El análisis cubre identidad compartida entre sedes, segmentación de datos y prohibición de inferir autorización clínica; no se presupone contenido adicional no recibido.

El estado Git inicial de esta revisión era: rama `feature/sigta-fase3-preparacion`, HEAD `70e056cfa3eebe51027d0a83778e31b75850f9a7`; seis modificaciones preexistentes en `docs/fase-3/` y directorio preexistente sin seguimiento `docs/fase-3-1/`. Se preservaron. Esta revisión se limita a los cinco documentos de `docs/fase-3-2/`; no se modificaron fuentes rectoras ni otras fases.

No se ejecutaron SQL, migraciones, instalaciones, servicios, pruebas de base, Docker ni despliegues. El documento describe pruebas futuras, no resultados. La revisión editorial no cierra decisiones institucionales ni autoriza Fase 3.3.
