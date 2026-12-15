# SIGTA — Decisiones institucionales propuestas

**Estado:** propuestas para aprobación. Ninguna alternativa está aprobada por este documento.
**Dependencia rectora:** `ARQUITECTURA_SIGTA.md`, especialmente D-15, D-16, D-17, D-19, D-20 y las aprobaciones de las secciones 21 y 27.
**Dependencias Fase 2:** F2-D-02, F2-D-04, F2-D-09, F2-D-10, F2-D-15 y F2-D-16.

## 1. Ámbito de identidad y acceso a pacientes — F2-D-15

El ámbito organizativo rector (ARQ-D-15) define qué organizaciones y sedes existen; la decisión F2-D-15 define cómo se identifica al paciente y qué alcance de identidad/acceso se comparte. No debe deducirse propiedad del hecho de que una atención ocurra en una sede.

| Alternativa | Ventajas | Desventajas y duplicidad | Historia y derivaciones | RLS y complejidad | Efecto futuro |
|---|---|---|---|---|---|
| **1. Paciente perteneciente a la institución y compartido entre sus sedes** | Identidad única dentro de la institución; facilita admisión intersede, búsqueda y continuidad interna. | Posibles duplicados entre instituciones distintas; exige proceso de conciliación institucional y control de coincidencias. | Historia longitudinal institucional; derivación interna más simple, pero cada lectura clínica sigue sujeta a relación, propósito y permisos. | Complejidad media. Ownership por institución y autorizaciones clínicas/administrativas adicionales; RLS no debe hacer que todo el personal de todas las sedes vea historia completa. | Adecuado para ampliar sedes de una misma entidad; la interoperabilidad entre instituciones requiere acuerdo y vinculación de identidades explícita. |
| **2. Paciente perteneciente a una sede** | Límite organizativo sencillo; menor exposición transversal inicial. | Duplica identidad al atender en otra sede; reconciliación y fusión frecuentes, riesgo de expediente fragmentado o atención a persona equivocada. | Historia fragmentada; derivación intersede necesita referencia, autorización o copia controlada. | Complejidad baja inicial, alta al añadir intercambio, deduplicación y merge. Policies sencillas solo si la excepción entre sedes es rara y gobernada. | Migrar a identidad compartida después es costoso y puede exigir conciliación masiva y rediseño de ownership. |
| **3. Identidad maestra institucional única y acceso clínico delimitado por relaciones asistenciales, propósito y permisos** | Evita duplicar el núcleo de identidad entre sedes; separa “quién es” de “quién puede ver”; protege continuidad con mínimo privilegio. | Mayor complejidad de autorización, búsqueda y auditoría; coincidencias nunca deben exponer datos antes de confirmar ámbito. Los duplicados entre instituciones siguen requiriendo proceso separado. | Historia potencialmente longitudinal, pero cada evento se entrega solo al equipo autorizado; derivaciones crean relación explícita y acceso limitado al contexto compartido. | Complejidad alta. RLS/functions deben comprobar ámbito, relación vigente, sede, propósito y estado; se requieren pruebas negativas rigurosas y auditoría de lectura. | Escala mejor a más sedes y permite preparar interoperabilidad sin compartir automáticamente historias entre instituciones. |

**Recomendación técnica:** evaluar la alternativa 3 si la institución confirma una única autoridad responsable de identidad para todas las sedes. Si el alcance inicial es una institución con sedes y se necesita una opción más simple, la alternativa 1 es una base operable, complementada igualmente con autorización clínica por relación. No recomiendo la alternativa 2 salvo que exista una necesidad institucional de separar registros por sede y se acepte el costo de conciliación. La recomendación no elige la política institucional ni resuelve la relación con otras instituciones.

**Aprobación requerida:** patrocinador institucional, admisión, dirección médica, privacidad/seguridad y asesoría jurídica deben decidir ámbito, acceso intersede, derivaciones, deduplicación, fusiones y evidencia de autorización. Hasta entonces bloquea ownership/FKs definitivos de pacientes, condiciones RLS, contactos/coberturas, búsquedas transversales y lectura clínica.

## 2. Roles y permisos institucionales — F2-D-02

La matriz de trabajo está en [`MATRIZ_ROLES_PERMISOS_PROPUESTA.md`](MATRIZ_ROLES_PERMISOS_PROPUESTA.md). La institución debe aprobar nombres, alcance, segregación de funciones, asignación por sede, recertificación y MFA/SSO (ARQ-D-16). Principios propuestos:

- Cuentas humanas nominales; asignaciones vigentes y revocables en datos de servidor; no confiar en `user_metadata` ni en permisos del frontend.
- El administrador técnico opera host y servicios fuera de la aplicación y **no** obtiene lectura clínica ni acceso de negocio por defecto.
- Administrador institucional y de sede gestionan recursos solo dentro de su ámbito; la administración no confiere permiso clínico.
- Recepción accede a datos administrativos mínimos para identificar, reservar y gestionar cola, nunca a evoluciones, diagnósticos o documentos clínicos.
- El profesional recibe acceso clínico solo para pacientes/atenciones vinculadas y autorizadas, con autoría y contexto.
- El auditor tiene lectura delimitada por mandato, finalidad y periodo; no modifica datos fuente.
- Usuario sin asignación activa: denegación de operaciones y datos de negocio; puede conservar únicamente la operación de sesión/Auth permitida.

La administración de roles debe tener doble control cuando lo determine la política institucional; no habilitar autoasignación. Las cuentas break-glass son un procedimiento separado, temporal, motivo obligatorio y revisión posterior, no un rol permanente.

## 3. Identidad, datos y duplicidad — F2-D-04 / ARQ-D-17

**Propuesta para evaluar:** UUID interno aleatorio como PK no semántica; los identificadores civiles son atributos clasificados, cifrados/protegidos según decisión de seguridad y nunca identificadores primarios. No todos los pacientes tendrán DNI ni otro documento.

1. Permitir un perfil de identidad mínima y un estado explícito de “identidad/documentación pendiente”, con los campos mínimos que apruebe la institución. No inventar valores de DNI ni reutilizar un identificador ficticio que parezca real.
2. Cuando exista documento verificable, conservar tipo, país/autoridad emisora, valor normalizado para comparación, valor de presentación protegido, fuente, estado de verificación, fecha y operador. No usar documento nacional como única clave; puede faltar, cambiar, estar mal transcripto o requerir tratamiento especial.
3. Definir unicidad acotada al ámbito institucional y al tipo/autoridad del documento solo para registros verificados, admitiendo excepciones justificadas y auditadas. La alternativa de ownership de F2-D-15 condiciona ese ámbito.
4. Antes de alta, buscar coincidencias exactas autorizadas y posibles duplicados por atributos mínimos (por ejemplo, nombre, fecha de nacimiento o contacto si están disponibles). La búsqueda difusa es una alerta para personal autorizado; no revela registros fuera de ámbito ni fusiona automáticamente.
5. Resolver duplicados mediante revisión humana con dos registros comparados, justificación, aprobador según política y resultado auditable. Una fusión lógica debe preservar IDs anteriores, referencias, autor, fecha, motivo y posibilidad de reconstruir la procedencia; no borrar ni reasignar historia silenciosamente.
6. Para evitar duplicados accidentales entre sedes, usar una búsqueda común dentro del ámbito aprobado y una clave estable de identidad solo cuando exista evidencia suficiente. Si no se puede resolver, crear caso de posible duplicado/revisión en vez de bloquear atención urgente o autoconfirmar coincidencia.

La obligatoriedad de nombre, fecha de nacimiento, sexo/género, documento, teléfono y domicilio; los casos de recién nacidos, NN, menores, tutores, personas migrantes y corrección de identidad requieren definición médica, administrativa, privacidad y jurídica. No definir algoritmos de fusión sin proceso aprobado.

## 4. Conservación, rectificación y eliminación — F2-D-10 / ARQ-D-11, D-19, D-20, D-21

La política institucional-jurídica debe establecer, por categoría, finalidad, custodio, evento inicial de plazo, regla de acceso/copia, retención, bloqueo, destrucción y evidencia: datos de contacto/identidad; historia clínica, evoluciones y adendas; documentos/objetos; auditoría; logs operativos; backups y snapshots. También debe cubrir rectificación, oposición/restricción si aplica, derechos de representantes, litigio/legal hold, incidente y terminación de la relación asistencial.

No se fija aquí plazo legal ni una regla de purga. La Ley 26.529 y normativa complementaria deben ser revisadas por asesoría jurídica para el sujeto obligado y jurisdicción concretos; el texto rector ya advierte un plazo mínimo de custodia que requiere interpretación y no debe convertirse en una purga automática. Los backups pueden conservar copias hasta su ciclo autorizado de expiración; restaurar una copia debe volver a aplicar supresiones/retenciones posteriores o un ledger de disposición aprobado.

La corrección clínica se registra como adenda o evento de rectificación sin sobrescribir la evidencia clínica cerrada. La rectificación de datos administrativos debe guardar quién, cuándo, motivo y valores previos con acceso restringido. La eliminación física exige evaluación legal, preservación de referencias/historial y proceso separado auditado; la baja lógica no satisface por sí sola una obligación de destrucción.

**Decisión de aprobación:** responsables institucionales de custodia, dirección médica, privacidad/seguridad y asesoría jurídica aprueban la tabla de retención por clase de datos y el proceso de solicitudes. Sin esto bloquean historia clínica, Storage clínico, auditoría durable, backups y la aplicación de baja/purga.

## 5. Contacto y comunicación — F2-D-09 / ARQ-D-17

Tratar teléfono, correo y contactos alternativos como datos personales de acceso administrativo limitado. Para cada medio registrar solo los atributos necesarios: tipo/valor normalizado, preferencia, estado de verificación, titular/relación si es alternativo, vigencia, fuente, consentimiento o base institucional aplicable, fecha y revocación. No asumir que contacto de emergencia autoriza a recibir información clínica ni representa legalmente al paciente.

Separar preferencia por canal, finalidad (por ejemplo, coordinación de turno), autorización/contactabilidad, idioma/accesibilidad si se aprueba, horario seguro y restricción de contenido. Respetar revocación y actualización; minimizar contenido y previsualización en pantallas compartidas. Las comunicaciones no deben contener diagnóstico, especialidad sensible, motivo clínico, adjuntos ni enlaces de acceso a historia clínica. Evitar revelar que una persona es paciente cuando el canal no se haya verificado.

Las notificaciones externas, proveedores, plantillas, consentimiento, confirmación/cancelación, reintentos, fallas y evidencia de entrega quedan fuera del alcance de Fase 3.0. La propuesta es diseñar solo datos mínimos y una interfaz futura de outbox, sin elegir canal/proveedor ni enviar mensajes.

## 6. Relación entre documentos y eventos asistenciales — F2-D-16

Se mantienen las invariantes rectoras: documento ligado obligatoriamente a paciente, atención opcional; bytes en Storage privado y metadatos/autorización en PostgreSQL. Las alternativas de F2-D-16 son:

| Alternativa conceptual | Ventaja | Límite |
|---|---|---|
| Paciente + atención opcional | Compatible con el rector y simple. | No indica qué evolución/evento originó el documento. |
| FK directa nullable a evolución | Integridad fuerte y consulta simple si existe un único vínculo clínico principal. | No representa varios eventos; exige validar paciente y atención coherentes con la evolución. |
| Relación explícita, tipada y con FK verificable a evento | Permite varios vínculos y procedencia sin FK polimórfica sin integridad. | Aumenta entidades/restricciones y debe justificarse por casos de uso reales. |

**Recomendación conceptual:** conservar paciente obligatorio y atención opcional; registrar versión/procedencia inmutable del objeto. Si el requisito aprobado es un evento clínico principal, usar relación directa a evolución con comprobación de coherencia. Solo si un mismo documento debe relacionarse con múltiples eventos, adoptar asociaciones tipadas con FK real para cada tipo utilizado. No implementar `entity_type/entity_id` polimórfico sin integridad ni crear una tabla de relación anticipadamente.

**Aprobación requerida:** dirección médica y custodio documental deciden cardinalidad, categorías, procedencia y correcciones; asesoría jurídica/privacidad resuelve conservación, acceso y rectificación. F2-D-16 continúa pendiente hasta esa aprobación.

## 7. Aprobación y registro

Registrar cada decisión con ID rector/Fase 2, alternativa elegida, alcance, responsable, fecha, fundamento y áreas consultadas. Si la decisión cambia el documento rector, tramitar una actualización versionada y aprobación correspondiente; este paquete no la modifica.
