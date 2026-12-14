# SIGTA — Plan de Fase 2: diseño del modelo de datos

## Estado y propósito

Este documento prepara la Fase 2, que comienza con el diseño y la revisión del modelo de datos. No crea tablas, migraciones, políticas, datos semilla ni módulos funcionales. La arquitectura de referencia es [`../ARQUITECTURA_SIGTA.md`](../ARQUITECTURA_SIGTA.md), documento rector cuya aprobación institucional permanece pendiente. El contenido de este plan no aprueba decisiones institucionales.

La fase debe convertir el modelo lógico de arquitectura en un diseño verificable y revisable antes de autorizar cualquier SQL. Debe resolver dependencias, marcar las decisiones abiertas y evitar modelar campos o flujos clínicos sin responsable institucional.

## Alcance propuesto

1. Acordar los casos de uso iniciales y los límites de datos para el primer módulo funcional, sin ampliar el alcance a historia clínica/documentos hasta contar con sus decisiones y controles.
2. Revisar el ER y diccionario existentes, normalizar nombres físicos, cardinalidades, opcionalidad, borrado/retención y ownership por organización/sede.
3. Definir por entidad clasificación de datos, actor responsable, estados/transiciones, auditoría, alcance RLS y necesidad de API server-side.
4. Precisar restricciones de integridad, índices y garantías transaccionales con casos positivos/negativos y concurrencia.
5. Entregar un diseño lógico y físico propuesto, una secuencia de migraciones futuras y una matriz de pruebas de base de datos para revisión técnica e institucional.
6. Obtener aprobación del diseño y decisiones aplicables. La preparación documental de Fase 2 no autoriza por sí sola crear migraciones ni iniciar implementación.

## Entidades iniciales a evaluar

La lista es una base para delimitar el primer corte; no implica que todas deban implementarse juntas ni que sus campos estén aprobados.

| Grupo | Entidades candidatas del documento rector | Revisión requerida |
|---|---|---|
| Identidad y alcance | `perfiles_usuario`, `roles`, `usuario_rol_sede`, relación a `auth.users` | Ciclo de alta/baja, asignación y vigencia; quién administra roles; alcance global o por sede. |
| Organización y geografía | `organizaciones`, `sedes`, `provincias`, `departamentos`, `localidades` | Confirmar institución/sedes del MVP, catálogo oficial y proceso de actualización. |
| Pacientes | `pacientes`, `paciente_contactos` | Minimización de datos, identificación/duplicados, menores y representantes, campos obligatorios y retención. |
| Prestadores | `profesionales`, `especialidades`, `profesional_especialidad` | Fuente y validación de matrículas, vigencias y vínculo con cuenta de usuario. |
| Agenda y turnos | `agendas`, `agenda_bloques`, `agenda_excepciones`, `agenda_sesiones`, `turnos`, `turno_estado_historial`, `claves_idempotencia`, `permisos_sobreturno`, `usos_sobreturno` | Alcance del primer módulo, capacidad, reservas pendientes, concurrencia, expiración, cancelación y reprogramación. |
| Auditoría | `eventos_auditoria` | Eventos obligatorios, datos mínimos, acceso, retención y correlación `request_id`. |

`recepciones`, `atenciones`, `evoluciones`, `documentos_clinicos` y `eventos_acceso_clinico` se consideran posteriores o condicionadas a una definición funcional y clínica explícita; no se anticipan en el primer corte sin necesidad aprobada.

## Integridad, constraints y transacciones a especificar

- Claves primarias UUID y claves foráneas explícitas, con política de `ON DELETE` justificada para cada relación y sin borrado en cascada que destruya historial clínico/operativo.
- `NOT NULL`, `CHECK`, unicidades y restricciones de exclusión donde el dominio requiera evitar solapamientos; precisar el rango y el alcance institucional/sede. No inferir unicidad por nombre.
- Índices para FKs, búsquedas operativas y predicados RLS; justificar índices parciales y estrategia de búsqueda minimizando exposición de datos identificatorios.
- Consistencia entre sesión y snapshot histórico del turno: qué valores se copian, cuáles son inmutables, cómo se conserva el historial al cancelar o reprogramar.
- Reserva concurrente del último cupo, idempotencia, autorización de sobreturno y expiración de reservas pendientes mediante transacciones y bloqueo/constraint; la disponibilidad no debe depender solo de un job programado.
- Atomicidad de transiciones e historial/auditoría. Definir cómo registrar errores técnicos posteriores a rollback con el mismo `request_id` y separar esos registros de rechazos de dominio.
- RLS y grants revisados por operación, usuario, rol, sede y relación asistencial. Privilegios de funciones, `search_path`, vistas y bypasses deben quedar documentados.

Estas son condiciones para diseñar y revisar el modelo, no una especificación SQL ni autorización para crearlo.

## Secuencia de migraciones prevista (sin generar archivos)

Una vez aprobado el diseño, evaluar una secuencia mínima, idempotente en despliegue y revisable:

1. Extensiones/esquemas estrictamente necesarios y convenciones comunes aprobadas.
2. Catálogos de organización, sedes y geografía, solo con fuentes y carga autorizadas.
3. Roles, asignaciones y perfiles vinculados a Auth sin modificar `auth.users` directamente.
4. Profesionales, especialidades y relaciones.
5. Pacientes con minimización, constraints e índices acordados.
6. Agenda, sesiones, turnos, historial e idempotencia en migraciones separadas por agregado funcional.
7. Grants, RLS, funciones y policies para cada agregado; no exponer una tabla antes de contar con sus controles.

Los números, nombres, orden definitivo, contenidos, datos semilla y estrategia de rollback se fijarán después de la revisión. No se incluyen migraciones SQL en esta tarea. Cada etapa debe poder probarse en una base local descartable y promoverse de forma reproducible.

## Estrategia de pruebas de base de datos

- Crear fixtures exclusivamente sintéticos y no identificables; nunca copiar pacientes reales.
- Validar creación desde una base vacía, orden de migraciones, upgrade desde versión anterior, rollback documentado cuando sea seguro y consistencia de schema diff.
- Probar constraints/FKs/uniqueness en casos válidos e inválidos; verificar que eliminaciones y cambios no rompan historial.
- Probar acceso positivo y negativo con JWT de cada rol y sede, incluyendo llamadas directas a PostgREST/Storage que omitan la interfaz, permisos revocados y sesiones vencidas.
- Probar invariantes transaccionales: dos solicitudes para el último cupo, reintentos idempotentes, conflicto de reprogramación, transición no permitida y expiración concurrente.
- Verificar que lecturas/escrituras denegadas no filtren contenido clínico ni secretos y que errores post-rollback conserven `request_id` sin atribuir causas técnicas como denegaciones de dominio.
- Mantener tests SQL/integración en una ubicación acordada (por ejemplo `supabase/tests/`) y ejecutarlos con Supabase CLI en entorno local aislado; no iniciar servicios como parte de este plan.

## Dependencias y decisiones abiertas

Antes de cerrar diseño, relacionar las decisiones pendientes de [`../ARQUITECTURA_SIGTA.md`](../ARQUITECTURA_SIGTA.md), en particular:

- institución, sedes, alcance multi-organización y responsables;
- roles, alcance por sede, MFA, altas/bajas y acceso de emergencia;
- campos identificatorios/admisibles, menores, representantes, retención y privacidad;
- reglas de agenda, capacidad, consultorio, duración, sobreturnos, expiración, cancelación y comunicación;
- nomencladores oficiales y sincronización geográfica/profesional;
- operación, versión exacta de Supabase self-hosted/PostgreSQL y compatibilidad de migraciones;
- requisitos legales, consentimiento, auditoría, conservación y recuperación de datos.

Cada decisión debe tener responsable institucional, estado y evidencia de aprobación. Las preguntas sin respuesta quedan como bloqueos explícitos, no se resuelven por inferencia técnica.

La versión actualmente fijada es pnpm 11.25.0. Se recomienda evaluar pnpm 11.29.0, una versión compatible 11.x con correcciones de seguridad publicadas por el proyecto; cambiar el pin requiere ejecutar la instalación congelada y verificaciones con esa versión. La excepción de edad de `lucide-react@1.87.0` sigue siendo necesaria mientras el lockfile conserve esa versión publicada hace menos de 24 horas y pnpm aplique su ventana predeterminada de 24 horas. Retirarla exige esperar a que venza el umbral o adoptar y validar una versión ya madura. No se realizó actualización masiva de dependencias.

## Criterios de aceptación propuestos para Fase 2

- Alcance y casos de uso del corte inicial documentados y trazables a la arquitectura.
- ER y diccionario consistentes, con cardinalidad, ownership, nulabilidad y reglas de borrado revisadas.
- Estados/transiciones, constraints, límites de transacción, concurrencia e idempotencia especificados.
- Clasificación de datos, matriz de acceso/RLS y operaciones que requieren API server-side revisadas.
- Plan de migraciones futuras y matriz de pruebas de DB aprobados como diseño, con responsables de decisiones pendientes identificados.
- Compatibilidad de la versión elegida de Supabase CLI, PostgreSQL y distribución self-hosted confirmada antes de ejecutar migraciones.
- Sin decisiones institucionales asumidas ni datos reales. La creación de SQL/código queda sujeta a la autorización que corresponda después de esta fase.
