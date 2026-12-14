# SIGTA — Diseño inicial del modelo de datos

**Estado:** propuesta para revisión; no constituye aprobación institucional ni migración.
**Base rectora:** `ARQUITECTURA_SIGTA.md` y `docs/FASE_2_PLAN.md`.
**Alcance:** entidades iniciales de identidad, organización, pacientes y profesionales.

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
| `auth.users` (Supabase) | UUID, email/identificador de login, estado gestionado por Auth | No duplicar credenciales; `profiles.user_id` referencia al UUID de Auth. |
| `profiles` / perfiles de usuario | `user_id`, nombre visible, estado, timestamps | Un perfil por identidad; información mínima necesaria. El esquema y nombre definitivos se alinean con el rector. |
| `roles` | código estable, nombre, descripción, activo | Catálogo acotado a roles institucionales aprobados. No implica permisos dinámicos. |
| `usuario_rol_sede` | usuario, rol, sede, vigencia/estado | Asignación contextual; unicidad para evitar duplicados activos. Autoridad y alcance deben validarse por servidor. |
| Establecimientos | identificador, nombre, estado, datos administrativos mínimos | Un establecimiento agrupa sedes. Datos identificatorios reales solo tras definición institucional. |
| Sedes | establecimiento, nombre/código, localidad, estado | FK a establecimiento y localidad. Delimita el contexto habitual de asignación de roles. |
| Pacientes | identidad civil mínima, fecha de nacimiento si se justifica, estado, timestamps | La organización propietaria/ámbito de acceso está pendiente D-15. Evitar usar documento nacional como PK. Unicidad y tratamiento de duplicados requieren decisión. |
| Profesionales | perfil profesional, matrícula y estado | La matrícula requiere ámbito/emisor y validación institucional. Evitar asumir unicidad global sin regla confirmada. |
| Especialidades | código/nombre/estado | Catálogo con relación muchos-a-muchos profesional-especialidad si el rector lo confirma. |
| Consultorios | sede, código/nombre, estado | Clave única de consultorio dentro de una sede. Política MVP propuesta: una sesión simultánea por consultorio. |
| Contactos de paciente | paciente, tipo/canal, valor, preferencia/estado | Datos minimizados; autorización/consentimiento y verificación de contacto pendientes. No implica representación legal. |
| Vínculos de contacto/representación | paciente, persona de contacto (si SIGTA la administra), vínculo, alcance, vigencia/estado, evidencia | No equiparar contacto con representante legal. Incluir solo con alcance y evidencia de autorización aprobados; no habilita portal automáticamente. |
| Domicilios | paciente, localidad, texto de domicilio, vigencia | Separar geografía normalizada de texto postal. Campos obligatorios y conservación institucional pendientes. |
| Coberturas / obras sociales | identificador, nombre, estado | Catálogo; relación paciente-cobertura con número de afiliado y vigencia si se confirma en alcance. No almacenar datos contractuales no solicitados. |
| Departamentos | código/nombre/provincia | Catálogo geográfico de Entre Ríos; fuente y licencia de datos pendientes. |
| Localidades | departamento, código/nombre | FK a departamento y unicidad según código fuente adoptado. |
| Agendas profesionales | profesional, sede, especialidad, vigencia/estado | Agenda administra horarios habituales y parámetros; vínculo profesional-sede independiente queda pendiente D-17. |
| Reglas/ franjas de agenda | agenda, día/intervalo local, duración | Asegurar inicio < fin, duración positiva, zona horaria institucional y no solapamiento incompatible. Repetición/excepciones requiere diseño temporal concreto. |
| Excepciones y bloqueos | agenda/sesión, intervalo, tipo, autor/motivo | Modelar feriados, licencias y bloqueos con trazabilidad; no duplicar reglas en frontend. |
| Sesiones | agenda, consultorio, inicio/fin, capacidad | Recurso concreto reservable; restricción de solapamiento por consultorio para MVP una sesión simultánea. Capacidad compartida queda futura. |
| Turnos | sesión, paciente, estado, vencimiento si pendiente, clave de idempotencia | FK a sesión/paciente; estados explícitos e historial append-only; capacidad comprobada transaccionalmente. Política de sobreturno requiere autorización institucional. |
| Historial de turnos | turno, estado anterior/nuevo, actor, instante, motivo, `request_id` | Inmutable desde flujos ordinarios; preservar transiciones y reprogramaciones. |
| Atenciones | turno/paciente, profesional, sede, inicio/fin, estado | Vincula el encuentro asistencial. Reglas para atención sin turno requieren aprobación. |
| Evoluciones | atención, autor, contenido clínico, estado, timestamps | Cierre impide edición/borrado silencioso; correcciones mediante adenda/rectificación vinculada y auditada. |
| Antecedentes, diagnósticos, indicaciones, tratamientos y seguimientos | paciente/atención/evolución según dominio, autor, fechas, estado | No todos requieren tabla separada: definir estructura conforme a arquitectura clínica y catálogo aprobado; mantener procedencia y temporalidad. |
| Documentos clínicos | paciente, atención opcional, autor, tipo, fecha, clave de objeto, metadatos, estado | Bucket privado; formatos PDF/JPG/JPEG/PNG; hash/tamaño/MIME verificado. Asociación directa a evolución queda D-16. DICOM/PACS solo preparación futura. |
| Auditoría | actor, acción, resultado, entidad, ID de registro, motivo, `request_id`, fecha | Minimizar payload; registro append-only con acceso y retención controlados. No copiar contenido clínico a logs. |

## 3. Relaciones conceptuales

```mermaid
erDiagram
  AUTH_USERS ||--|| PROFILES : identifica
  PROFILES ||--o{ USUARIO_ROL_SEDE : recibe
  ROLES ||--o{ USUARIO_ROL_SEDE : asigna
  ESTABLECIMIENTOS ||--o{ SEDES : contiene
  LOCALIDADES ||--o{ SEDES : ubica
  DEPARTAMENTOS ||--o{ LOCALIDADES : contiene
  SEDES ||--o{ CONSULTORIOS : dispone
  PROFILES ||--o| PROFESIONALES : representa
  PROFESIONALES }o--o{ ESPECIALIDADES : acredita
  PACIENTES }o--o{ COBERTURAS : declara
```

La asociación con Auth es lógica mediante el UUID externo del esquema Auth. La cardinalidad exacta de cobertura, especialidad y las restricciones temporales necesitan confirmación del diccionario rector y decisiones institucionales. El diagrama no agrega `historias_clinicas`: el rector describe la historia longitudinal por paciente y sus atenciones/evoluciones. La vinculación documental directa con una evolución está pendiente, pues el rector enlaza documentación clínica con paciente y, opcionalmente, atención.

## 4. Integridad, índices y transacciones

- Índices para cada FK y para búsquedas justificadas por flujos aprobados; evitar indexar indiscriminadamente información identificatoria o sanitaria.
- Restricciones únicas para códigos internos y relaciones activas cuando la regla sea inequívoca; usar restricciones parciales solo tras validar estados y temporalidad.
- `ON DELETE` restrictivo para datos clínicos, identidad y catálogos referenciados; usar baja lógica cuando corresponda. La retención legal es decisión institucional.
- Todas las operaciones sensibles se ejecutan por API de dominio y transacción PostgreSQL; el cliente no compone escrituras relacionadas independientes.
- Operaciones que compitan por recursos deben bloquear las filas de capacidad/sesión en orden consistente y comprobar disponibilidad dentro de la misma transacción.
- La reserva pendiente se considera lógicamente vigente solo si `estado` es pendiente y `vence_en > transaction_timestamp()`. La escritura que detecta vencimiento puede marcarla expirada en la transacción; un proceso de limpieza es auxiliar, no fuente exclusiva de disponibilidad.
- Un índice único parcial puede proteger cupos concretos, pero no sustituye la serialización de consumo de capacidad agregada. La política final depende del diseño de agenda/sesión aprobado.

## 5. Claves y restricciones propuestas

- PK UUID para entidades operativas; claves naturales/códigos institucionales solo como atributos con unicidad dentro de su ámbito confirmado.
- FKs conceptuales: sede→establecimiento/localidad; consultorio→sede; agenda→profesional/sede/especialidad; sesión→agenda/consultorio; turno→sesión/paciente; atención→paciente/profesional y, cuando aplique, turno; evolución→atención/autor; documento→paciente y opcionalmente atención; auditoría→actor y recurso lógico.
- `CHECK` para intervalos y duraciones válidas; FK con `RESTRICT` para entidades clínicas; no borrar registros clínicos referenciados.
- Unicidad de turno/cupo según capacidad aprobada. Exclusión temporal en consultorio para impedir sesiones simultáneas incompatibles; su implementación exacta requiere tipos/rangos PostgreSQL y una política para intervalos adyacentes.
- Índices candidatos: FKs, agenda/consultorio e inicio de sesión, paciente/estado/fecha del turno, atención/paciente/fecha, documentos por paciente/fecha, historial por recurso/fecha, auditoría por `request_id` y actor/fecha. Revisar selectividad y minimizar índices sobre identificadores sensibles.
- Número de afiliado no es globalmente único; su unicidad, si corresponde, es por cobertura y vigencia confirmada.

## 6. Concurrencia y estados

Una reserva debe bloquear la fila de sesión/capacidad (o recurso de cupo) antes de calcular ocupación y crear turno, todo en una transacción. El predicado de disponibilidad excluye reservas pendientes vencidas aunque su fila todavía no se haya actualizado. Las reservas pendientes consumen capacidad solo mientras `vence_en > transaction_timestamp()`; la operación transaccional marca vencidas como `expirado` cuando las encuentra. Dos solicitudes simultáneas se serializan por el mismo bloqueo y la segunda vuelve a contar capacidad confirmada/pendiente vigente. Un job puede materializar expiraciones restantes para limpieza, nunca es la autoridad de disponibilidad.

Las transiciones de turno (pendiente, confirmado, cancelado, expirado y demás estados definidos por el rector) se validan en servidor y se escriben con historial. Reprogramar conserva el turno/historial anterior y crea relación/evento explícito según decisión de modelo. Cambios en sesión ocupada requieren autorización; cancelación o reubicación explícita, auditoría, notificación post-commit conforme política institucional y ningún cambio silencioso. Una falla parcial no puede dejar pacientes sin vínculo ni duplicar capacidad.

## 7. Historia clínica y documentos

No introducir una tabla adicional `historias_clinicas` por anticipado: el rector modela la historia longitudinal desde paciente, atenciones y evoluciones. Las evoluciones cerradas no se editan ni borran silenciosamente; una adenda conserva original, autor, motivo, fecha y vínculo. Documentos referencian paciente y atención opcional conforme al rector; enlace directo a evolución es decisión D-16. Storage guarda bytes privados; PostgreSQL conserva metadatos, clave opaca, tipo, hash y relación. URLs temporales no se persisten como autorización.

Preparar metadatos que permitan futura referencia a objeto DICOM/PACS sin soportar ahora visor, transferencia ni servicio PACS.

## 8. Auditoría y privacidad

El evento de auditoría usa `request_id` compartido por API, transacción y logs. Registro de dominio y cambio pueden confirmar en una misma transacción; para error técnico con rollback, la API registra el error de forma separada con acceso restringido y el mismo correlativo. Retención, acceso del auditor y motivos obligatorios deben ser aprobados. El diseño considera minimización y controles para Ley 25.326 y Ley 26.529, sujeto a revisión jurídica/institucional; no representa dictamen legal.

## 9. Decisiones previas al DDL

1. Definir propiedad/ámbito institucional del paciente (D-15).
2. Confirmar perfiles, asignación de roles por sede y soporte multiestablecimiento.
3. Determinar fuente/licencia y estrategia de actualización de geografía.
4. Acordar identificadores y reglas de duplicidad de pacientes, profesionales y coberturas.
5. Resolver relación documental-evolución y necesidad de vinculación profesional-sede independiente.
6. Validar en el diccionario rector nombres y cardinalidades antes de generar migraciones.

